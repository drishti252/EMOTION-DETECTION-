"""Single error shape for every failure: {"error": {"code": "...", "message": "..."}}.

Handlers never echo request bodies back, so user text or image data cannot leak into
responses or logs through validation errors.
"""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("emotionlens")


class APIError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def error_response(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"error": {"code": code, "message": message}})


# Convenience constructors for the codes defined in spec section 5.3.
def invalid_file(message: str = "Unsupported or corrupt image. Please upload a JPG, PNG or WebP file.") -> APIError:
    return APIError(415, "INVALID_FILE", message)


def file_too_large(limit_bytes: int) -> APIError:
    return APIError(413, "FILE_TOO_LARGE", f"File is larger than the {limit_bytes // (1024 * 1024)} MB limit.")


def empty_text(message: str = "Please enter some text to analyse.") -> APIError:
    return APIError(422, "EMPTY_TEXT", message)


def text_too_long(limit_chars: int) -> APIError:
    return APIError(422, "TEXT_TOO_LONG", f"Text must be at most {limit_chars:,} characters.")


def model_not_loaded(which: str, reason: str | None) -> APIError:
    detail = f" ({reason})" if reason else ""
    return APIError(503, "MODEL_NOT_LOADED", f"The {which} model is not loaded{detail}.")


_STATUS_CODES = {
    400: "BAD_REQUEST",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    413: "FILE_TOO_LARGE",
    415: "INVALID_FILE",
}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(APIError)
    async def _api_error(_: Request, exc: APIError) -> JSONResponse:
        return error_response(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Report which fields are wrong without echoing their values.
        fields = sorted({".".join(str(p) for p in err.get("loc", ())[1:]) or "body" for err in exc.errors()})
        return error_response(422, "VALIDATION_ERROR", f"Invalid or missing field(s): {', '.join(fields)}.")

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = _STATUS_CODES.get(exc.status_code, "HTTP_ERROR")
        message = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return error_response(exc.status_code, code, message)

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, exc: Exception) -> JSONResponse:
        # Log the exception type and traceback only; request data is never logged.
        logger.exception("Unhandled error: %s", type(exc).__name__)
        return error_response(500, "INTERNAL", "An unexpected server error occurred. Please try again.")
