"""FastAPI application: CORS, lifespan model loading and API routes (spec section 5)."""

from __future__ import annotations

import json
import logging
import platform
from contextlib import asynccontextmanager
from importlib import metadata

from fastapi import APIRouter, FastAPI, File, Form, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool

from . import __version__
from .config import Settings
from .errors import (
    APIError,
    empty_text,
    file_too_large,
    install_error_handlers,
    invalid_file,
    model_not_loaded,
    text_too_long,
)
from .face_model import FaceModel
from .limits import MULTIPART_OVERHEAD, BodySizeLimitMiddleware, keep_uploads_in_memory
from .compare import agreement
from .schemas import ComparePrediction, FacePrediction, HealthResponse, Limits, TextPrediction, TextRequest
from .text_model import TextModel

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("emotionlens")

router = APIRouter(prefix="/api")


def _package_version(*names: str) -> str | None:
    for name in names:
        try:
            return metadata.version(name)
        except metadata.PackageNotFoundError:
            continue
    return None


def _versions() -> dict[str, str | None]:
    return {
        "api": __version__,
        "python": platform.python_version(),
        "fastapi": _package_version("fastapi"),
        "tensorflow": _package_version("tensorflow", "tensorflow-cpu", "tensorflow-intel"),
        "torch": _package_version("torch"),
        "transformers": _package_version("transformers"),
        "opencv": _package_version("opencv-python-headless", "opencv-python"),
    }


# ---- routes ------------------------------------------------------------------------------

@router.get("/health", response_model=HealthResponse)
async def health(request: Request) -> HealthResponse:
    state = request.app.state
    face, text = state.face.health(), state.text.health()
    settings: Settings = state.settings
    return HealthResponse(
        mock_mode=face.mock or text.mock,
        mock_mode_setting=settings.mock_mode.value,
        face_model_loaded=face.loaded,
        text_model_loaded=text.loaded,
        face=face,
        text=text,
        versions=state.versions,
        limits=Limits(
            max_upload_bytes=settings.max_upload_bytes,
            max_text_chars=settings.max_text_chars,
            max_tokens=settings.max_tokens,
            batch_max_rows=settings.batch_max_rows,
        ),
    )


def _read_metrics(request: Request, filename: str) -> dict:
    """Metrics are read on every request so a freshly exported JSON shows up without a restart."""
    path = request.app.state.settings.metrics_dir / filename
    if not path.exists():
        raise APIError(404, "METRICS_NOT_FOUND", f"metrics/{filename} was not found on the server.")
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except json.JSONDecodeError as exc:
        logger.error("metrics/%s is not valid JSON (line %d)", filename, exc.lineno)
        raise APIError(500, "INTERNAL", f"metrics/{filename} is not valid JSON.") from exc


@router.get("/metrics/face")
async def metrics_face(request: Request) -> dict:
    return _read_metrics(request, "face_metrics.json")


@router.get("/metrics/text")
async def metrics_text(request: Request) -> dict:
    return _read_metrics(request, "text_metrics.json")


@router.get("/metrics/{kind}/deployed", response_model=None)
async def metrics_deployed(kind: str, request: Request) -> dict | Response:
    """Measured metrics of the model actually serving live predictions (when it is not the project model).

    Returns 204 No Content while no such file exists yet (e.g. during re-training), so the dashboard can
    simply hide the view without the browser logging a failed request.
    """
    if kind not in {"face", "text"}:
        raise APIError(404, "NOT_FOUND", "Unknown metrics kind.")
    if not (request.app.state.settings.metrics_dir / f"{kind}_metrics_deployed.json").exists():
        return Response(status_code=204)
    return _read_metrics(request, f"{kind}_metrics_deployed.json")


@router.post("/predict/face", response_model=FacePrediction)
async def predict_face(
    request: Request,
    file: UploadFile = File(..., description="JPG, PNG or WebP image, at most 5 MB"),
    auto_crop: bool = Form(True),
) -> dict:
    face: FaceModel = request.app.state.face
    settings: Settings = request.app.state.settings
    if not face.status.available:
        raise model_not_loaded("facial", face.status.reason)
    raw = await file.read()
    await file.close()
    if len(raw) > settings.max_upload_bytes:
        raise file_too_large(settings.max_upload_bytes)
    if not raw:
        raise invalid_file("The uploaded file is empty.")
    # Decoding, face detection and inference are CPU-bound: keep them off the event loop.
    return await run_in_threadpool(face.predict, raw, auto_crop)


@router.post("/predict/text", response_model=TextPrediction)
async def predict_text(body: TextRequest, request: Request) -> dict:
    text_model: TextModel = request.app.state.text
    settings: Settings = request.app.state.settings
    if not body.text.strip():
        raise empty_text()
    if len(body.text) > settings.max_text_chars:
        raise text_too_long(settings.max_text_chars)
    if not text_model.status.available:
        raise model_not_loaded("text", text_model.status.reason)
    return await run_in_threadpool(text_model.predict, body.text)


@router.post("/predict/compare", response_model=ComparePrediction)
async def predict_compare(
    request: Request,
    file: UploadFile = File(..., description="Face image: JPG, PNG or WebP, at most 5 MB"),
    text: str = Form(...),
    auto_crop: bool = Form(True),
) -> dict:
    """Runs both models independently on their own inputs, then compares the labels heuristically."""
    state = request.app.state
    settings: Settings = state.settings
    face: FaceModel = state.face
    text_model: TextModel = state.text
    if not text.strip():
        raise empty_text()
    if len(text) > settings.max_text_chars:
        raise text_too_long(settings.max_text_chars)
    for which, model in (("facial", face), ("text", text_model)):
        if not model.status.available:
            raise model_not_loaded(which, model.status.reason)
    raw = await file.read()
    await file.close()
    if len(raw) > settings.max_upload_bytes:
        raise file_too_large(settings.max_upload_bytes)
    if not raw:
        raise invalid_file("The uploaded file is empty.")
    text_result = await run_in_threadpool(text_model.predict, text)
    face_result = await run_in_threadpool(face.predict, raw, auto_crop)
    return {
        "face": face_result,
        "text": text_result,
        "agreement": agreement(face_result["predicted_label"], text_result["predicted_label"]),
    }


# ---- app factory -------------------------------------------------------------------------

def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    face_model = FaceModel(settings)
    text_model = TextModel(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # Load each model once (blocking framework imports run off the event loop).
        await run_in_threadpool(face_model.load)
        await run_in_threadpool(text_model.load)
        logger.info(
            "Startup complete: face=%s, text=%s (MOCK_MODE=%s)",
            "real" if face_model.status.loaded else "mock" if face_model.status.mock else "unavailable",
            "real" if text_model.status.loaded else "mock" if text_model.status.mock else "unavailable",
            settings.mock_mode.value,
        )
        yield

    app = FastAPI(
        title="EmotionLens API",
        version=__version__,
        description="Facial (CNN) and text (DistilBERT) emotion detection. Two independent models; no fusion.",
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.face = face_model
    app.state.text = text_model
    app.state.versions = _versions()

    upload_limit = settings.max_upload_bytes + MULTIPART_OVERHEAD
    keep_uploads_in_memory(upload_limit)
    app.add_middleware(
        BodySizeLimitMiddleware,
        limits={
            "/api/predict/face": upload_limit,
            "/api/predict/compare": upload_limit,
            "/api/predict/text": 64 * 1024,
            "/api/explain/text": 64 * 1024,
            "/api/predict/text/batch": 2 * 1024 * 1024,
        },
        message=f"File is larger than the {settings.max_upload_bytes // (1024 * 1024)} MB limit.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )
    install_error_handlers(app)
    app.include_router(router)

    dist = settings.frontend_dist
    if dist is not None and (dist / "index.html").is_file():
        _serve_frontend(app, dist.resolve())
    else:

        @app.get("/", include_in_schema=False)
        async def root() -> dict:
            return {"name": "EmotionLens API", "version": __version__, "docs": "/docs", "health": "/api/health"}

    return app


def _serve_frontend(app: FastAPI, dist) -> None:
    """Production mode: serve the built single-page app next to the API from one origin."""
    index = dist / "index.html"

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str) -> FileResponse:
        if full_path == "api" or full_path.startswith("api/"):
            raise APIError(404, "NOT_FOUND", "Not Found")
        if full_path:
            candidate = (dist / full_path).resolve()
            # Real files (hashed assets, images, samples) are served directly; never outside dist.
            if candidate.is_file() and dist in candidate.parents:
                immutable = full_path.startswith("assets/")
                return FileResponse(candidate, headers={"Cache-Control": "public, max-age=31536000, immutable"} if immutable else None)
        # Every other path is a client-side route: return the app shell.
        return FileResponse(index, headers={"Cache-Control": "no-cache"})


app = create_app()
