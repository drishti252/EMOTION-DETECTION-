import io
import tempfile

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import BACKEND_DIR, MockMode
from app.main import create_app

from .conftest import make_settings

FACE_CLASSES = ["angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"]
LIMIT = 5 * 1024 * 1024


def image_bytes(fmt: str = "PNG", size=(320, 240), color=(180, 140, 120), exif_orientation: int | None = None) -> bytes:
    img = Image.new("RGB", size, color)
    buf = io.BytesIO()
    kwargs = {}
    if exif_orientation is not None:
        exif = Image.Exif()
        exif[0x0112] = exif_orientation
        kwargs["exif"] = exif
    img.save(buf, format=fmt, **kwargs)
    return buf.getvalue()


def post_face(client, data: bytes, filename="face.png", content_type="image/png", **form):
    return client.post("/api/predict/face", files={"file": (filename, data, content_type)}, data=form)


# ---- valid predictions (mock mode) ---------------------------------------------------------

def test_face_prediction_valid_image(client):
    r = post_face(client, image_bytes())
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["modality"] == "face"
    assert body["mock"] is True and body["provenance"] is None
    assert [p["label"] for p in body["probabilities"]] == FACE_CLASSES  # class order, not sorted
    scores = [p["score"] for p in body["probabilities"]]
    assert all(0 <= s <= 1 for s in scores) and abs(sum(scores) - 1) < 0.01
    assert body["predicted_label"] == FACE_CLASSES[int(np.argmax(scores))]
    assert body["confidence"] == max(scores)
    assert body["image_size"] == {"w": 320, "h": 240}
    assert body["face_detected"] is False and body["face_box"] is None  # a flat colour has no face
    assert body["auto_crop"] is True
    assert isinstance(body["inference_ms"], int)


@pytest.mark.parametrize("fmt,ctype", [("JPEG", "image/jpeg"), ("WEBP", "image/webp")])
def test_face_prediction_accepts_jpeg_and_webp(client, fmt, ctype):
    r = post_face(client, image_bytes(fmt), filename=f"x.{fmt.lower()}", content_type=ctype)
    assert r.status_code == 200, r.text


def test_mock_face_prediction_is_deterministic(client):
    data = image_bytes(color=(10, 200, 90))
    a = post_face(client, data).json()
    b = post_face(client, data).json()
    c = post_face(client, image_bytes(color=(200, 10, 90))).json()
    assert a["probabilities"] == b["probabilities"]
    assert a["probabilities"] != c["probabilities"]


def test_auto_crop_can_be_disabled(client):
    body = post_face(client, image_bytes(), auto_crop="false").json()
    assert body["auto_crop"] is False and body["face_detected"] is False


def test_exif_orientation_is_applied(client):
    # Orientation 6 = rotate 90°: a 320×240 file is displayed as 240×320.
    body = post_face(client, image_bytes("JPEG", exif_orientation=6), content_type="image/jpeg").json()
    assert body["image_size"] == {"w": 240, "h": 320}


# ---- invalid input ---------------------------------------------------------------------------

def test_face_prediction_rejects_non_image(client):
    r = post_face(client, b"definitely not an image", filename="fake.jpg", content_type="image/jpeg")
    assert r.status_code == 415
    assert r.json()["error"]["code"] == "INVALID_FILE"


def test_face_prediction_rejects_unsupported_format(client):
    r = post_face(client, image_bytes("GIF"), filename="anim.gif", content_type="image/gif")
    assert r.status_code == 415
    assert "GIF" in r.json()["error"]["message"]


def test_face_prediction_rejects_empty_file(client):
    r = post_face(client, b"")
    assert r.status_code == 415
    assert r.json()["error"]["code"] == "INVALID_FILE"


def test_face_prediction_rejects_file_just_over_limit(client):
    r = post_face(client, image_bytes() + b"\0" * (LIMIT + 1))
    assert r.status_code == 413
    assert r.json()["error"] == {"code": "FILE_TOO_LARGE", "message": "File is larger than the 5 MB limit."}


def test_face_prediction_rejects_far_oversized_body(client):
    r = post_face(client, b"\0" * (LIMIT * 2))
    assert r.status_code == 413
    assert r.json()["error"]["code"] == "FILE_TOO_LARGE"


def test_face_prediction_requires_file_field(client):
    r = client.post("/api/predict/face", data={"auto_crop": "true"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_face_prediction_503_when_model_missing_and_mock_off(empty_models_dir):
    with TestClient(create_app(make_settings(empty_models_dir, MockMode.OFF))) as c:
        r = post_face(c, image_bytes())
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "MODEL_NOT_LOADED"


# ---- privacy -----------------------------------------------------------------------------------

def test_large_upload_is_never_spooled_to_disk(client, monkeypatch):
    """A ~4 MB upload must stay in memory: fail if Starlette tries to roll it over to a temp file."""
    def no_disk(self):
        raise AssertionError("upload was spooled to disk")

    monkeypatch.setattr(tempfile.SpooledTemporaryFile, "rollover", no_disk)
    noise = np.random.default_rng(0).integers(0, 256, (1150, 1150, 3), dtype=np.uint8)
    buf = io.BytesIO()
    Image.fromarray(noise).save(buf, format="PNG")
    data = buf.getvalue()
    assert 3 * 1024 * 1024 < len(data) < LIMIT
    r = post_face(client, data)
    assert r.status_code == 200, r.text


# ---- face auto-crop on a real photograph ---------------------------------------------------------

SAMPLE = BACKEND_DIR.parent / "frontend" / "public" / "samples" / "sample-1.jpg"


@pytest.mark.skipif(not SAMPLE.exists(), reason="bundled sample photo not present")
def test_auto_crop_finds_face_in_sample_photo(client):
    body = post_face(client, SAMPLE.read_bytes(), filename="sample-1.jpg", content_type="image/jpeg").json()
    assert body["face_detected"] is True
    box, size = body["face_box"], body["image_size"]
    # Box is expanded around the face but always clamped inside the image.
    assert box["x"] >= 0 and box["y"] >= 0
    assert box["x"] + box["w"] <= size["w"] and box["y"] + box["h"] <= size["h"]
    assert box["w"] < size["w"] and box["h"] < size["h"]


# ---- real (non-mock) model sanity check ------------------------------------------------------

HF_FACE_DIR = BACKEND_DIR / "models" / "face_vit"


@pytest.mark.skipif(not (HF_FACE_DIR / "config.json").exists(), reason="substitute face model not downloaded")
def test_substitute_face_model_serves_real_predictions(tmp_path):
    pytest.importorskip("torch")
    pytest.importorskip("transformers")
    settings = make_settings(tmp_path)  # no project CNN here ...
    settings.face_hf_dir = HF_FACE_DIR  # ... but the substitute model is available
    with TestClient(create_app(settings)) as c:
        health = c.get("/api/health").json()["face"]
        body = post_face(c, image_bytes()).json()
    assert health["loaded"] is True and health["mock"] is False
    assert health["provenance"] == "substitute"
    assert health["card"]["source_url"].startswith("https://huggingface.co/")
    assert body["mock"] is False and body["provenance"] == "substitute"
    assert sorted(p["label"] for p in body["probabilities"]) == FACE_CLASSES
    assert abs(sum(p["score"] for p in body["probabilities"]) - 1) < 0.01
    assert body["ensemble"] is None  # single model: no per-model votes


@pytest.mark.skipif(not (HF_FACE_DIR / "config.json").exists(), reason="substitute face model not downloaded")
def test_face_ensemble_averages_members(tmp_path, write_json):
    pytest.importorskip("torch")
    import shutil

    models = tmp_path / "models"
    models.mkdir()
    for d in ("a", "b"):  # two copies of the same model: the average must equal the single model
        shutil.copytree(HF_FACE_DIR, models / d, ignore=shutil.ignore_patterns("model_card.json"))
    write_json(models / "face_ensemble.json", {
        "provenance": "substitute", "name": "Test ensemble", "short_name": "Test ensemble",
        "members": [{"dir": "a", "name": "Model A"}, {"dir": "b", "name": "Model B", "weight": 2}],
    })
    single = make_settings(tmp_path / "none")
    single.face_hf_dir = HF_FACE_DIR
    with TestClient(create_app(single)) as c:
        ref = post_face(c, image_bytes()).json()
    with TestClient(create_app(make_settings(models))) as c:
        health = c.get("/api/health").json()["face"]
        body = post_face(c, image_bytes()).json()
    assert health["name"] == "Test ensemble (7 classes)" and [m["name"] for m in health["card"]["members"]] == ["Model A", "Model B"]
    assert [v["name"] for v in body["ensemble"]] == ["Model A", "Model B"]
    assert body["predicted_label"] == ref["predicted_label"]
    for p, q in zip(body["probabilities"], ref["probabilities"]):
        assert p["label"] == q["label"] and abs(p["score"] - q["score"]) < 1e-3
