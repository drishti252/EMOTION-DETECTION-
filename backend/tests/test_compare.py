import io

import pytest
from PIL import Image

from app.compare import FACE_TO_TEXT, TEXT_TO_FACE, agreement

TEXT_CLASSES = ["anger", "boredom", "empty", "enthusiasm", "fun", "happiness", "hate",
                "love", "neutral", "relief", "sadness", "surprise", "worry"]


def test_mapping_covers_every_text_label_once():
    assert sorted(TEXT_TO_FACE) == TEXT_CLASSES
    assert FACE_TO_TEXT["disgust"] == []


@pytest.mark.parametrize("face,text,status", [
    ("happy", "enthusiasm", "consistent"),
    ("sad", "empty", "consistent"),
    ("fear", "worry", "consistent"),
    ("neutral", "boredom", "consistent"),
    ("sad", "happiness", "mismatch"),        # smiling text + sad face (spec phase 5 check)
    ("happy", "anger", "mismatch"),
    ("disgust", "hate", "not_comparable"),   # disgust has no text equivalent
    ("disgust", "neutral", "not_comparable"),
])
def test_agreement_states(face, text, status):
    a = agreement(face, text)
    assert a["status"] == status
    assert a["disclaimer"] == "Heuristic comparison of two independent models – not a fused prediction."


def test_mismatch_message_is_an_interpretation_not_a_conclusion():
    msg = agreement("sad", "happiness")["message"]
    assert "Text suggests happy but the face shows sad" in msg
    assert "possible interpretation" in msg and "may be masking" in msg


def _png() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (200, 160), (120, 130, 140)).save(buf, format="PNG")
    return buf.getvalue()


def test_compare_endpoint_runs_both_models(client):
    r = client.post("/api/predict/compare", files={"file": ("f.png", _png(), "image/png")},
                    data={"text": "Can't wait for the concert tonight!!", "auto_crop": "true"})
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["face"]["modality"] == "face" and len(b["face"]["probabilities"]) == 7
    assert b["text"]["modality"] == "text" and len(b["text"]["probabilities"]) == 13
    a = b["agreement"]
    assert a["face_label"] == b["face"]["predicted_label"] and a["text_label"] == b["text"]["predicted_label"]
    assert a["status"] in {"consistent", "mismatch", "not_comparable"}


@pytest.mark.parametrize("text,code", [("   ", "EMPTY_TEXT"), ("x" * 1001, "TEXT_TOO_LONG")])
def test_compare_validates_text(client, text, code):
    r = client.post("/api/predict/compare", files={"file": ("f.png", _png(), "image/png")}, data={"text": text})
    assert r.status_code == 422 and r.json()["error"]["code"] == code


def test_compare_validates_image(client):
    r = client.post("/api/predict/compare", files={"file": ("f.jpg", b"not an image", "image/jpeg")}, data={"text": "hello"})
    assert r.status_code == 415 and r.json()["error"]["code"] == "INVALID_FILE"
