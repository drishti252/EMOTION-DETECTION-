import pytest
from fastapi.testclient import TestClient

from app.config import BACKEND_DIR, MockMode
from app.main import create_app
from app.text_model import clean_text

from .conftest import make_settings

TEXT_CLASSES = ["anger", "boredom", "empty", "enthusiasm", "fun", "happiness", "hate",
                "love", "neutral", "relief", "sadness", "surprise", "worry"]


def post_text(client, text):
    return client.post("/api/predict/text", json={"text": text})


# ---- cleaning (spec 4.2) ---------------------------------------------------------------------

@pytest.mark.parametrize("raw,expected", [
    ("I can't believe we won!! @sam https://t.co/x", "i cannot believe we won"),
    ("#blessed   day www.example.com", "blessed day"),
    ("I'm so bored, nothing to do today", "i am so bored nothing to do today"),
    ("@only @mentions http://x.y", ""),
    ("Worried about tomorrow's exam", "worried about tomorrow s exam"),
])
def test_clean_text_follows_spec_order(raw, expected):
    assert clean_text(raw) == expected


# ---- valid predictions (mock mode) -----------------------------------------------------------

def test_text_prediction_valid_input(client):
    r = post_text(client, "Finally submitted the project, what a relief")
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["modality"] == "text" and b["mock"] is True
    assert b["input_text"] == "Finally submitted the project, what a relief"
    assert b["cleaned_text"] == "finally submitted the project what a relief"
    assert [p["label"] for p in b["probabilities"]] == TEXT_CLASSES
    scores = [p["score"] for p in b["probabilities"]]
    assert abs(sum(scores) - 1) < 0.01 and b["confidence"] == max(scores)
    assert b["num_tokens"] > 0 and b["truncated"] is False and b["max_tokens"] == 128
    assert b["tokens_approximate"] is True  # demo mode without a tokenizer


def test_mock_text_prediction_is_deterministic(client):
    a = post_text(client, "I miss you so much it hurts").json()
    b = post_text(client, "I miss you so much it hurts").json()
    c = post_text(client, "Can't wait for the concert tonight!!").json()
    assert a["probabilities"] == b["probabilities"] != c["probabilities"]


def test_long_text_reports_truncation(client):
    body = post_text(client, " ".join(["word"] * 200)).json()  # 200 words + 2 special tokens > 128
    assert body["truncated"] is True and body["num_tokens"] == 128


# ---- validation errors -------------------------------------------------------------------------

@pytest.mark.parametrize("text", ["", "   ", "\n\t"])
def test_empty_text_is_rejected(client, text):
    r = post_text(client, text)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "EMPTY_TEXT"


def test_text_without_usable_content_is_rejected(client):
    r = post_text(client, "@someone https://example.com !!! ???")
    assert r.status_code == 422
    assert r.json()["error"] == {"code": "EMPTY_TEXT", "message": "Text has no usable content after cleaning."}


def test_text_over_1000_characters_is_rejected(client):
    assert post_text(client, "a" * 1000).status_code == 200
    r = post_text(client, "a" * 1001)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "TEXT_TOO_LONG"


def test_text_field_is_required(client):
    r = client.post("/api/predict/text", json={})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"


def test_text_503_when_model_missing_and_mock_off(empty_models_dir):
    with TestClient(create_app(make_settings(empty_models_dir, MockMode.OFF))) as c:
        r = post_text(c, "hello there")
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "MODEL_NOT_LOADED"


# ---- real (non-mock) model sanity check ------------------------------------------------------

TEXT_DIR = BACKEND_DIR / "models" / "text_distilbert"


@pytest.mark.skipif(not (TEXT_DIR / "config.json").exists(), reason="text model not trained/copied yet")
def test_trained_text_model_serves_real_predictions(tmp_path):
    pytest.importorskip("torch")
    settings = make_settings(tmp_path)
    settings.text_model_dir = TEXT_DIR
    settings.text_label_classes_path = BACKEND_DIR / "models" / "text_label_classes.json"
    with TestClient(create_app(settings)) as c:
        health = c.get("/api/health").json()["text"]
        body = post_text(c, "I can't believe we won!! @sam https://t.co/x").json()
    assert health["loaded"] is True and health["mock"] is False
    assert body["mock"] is False and body["tokens_approximate"] is False
    assert [p["label"] for p in body["probabilities"]] == TEXT_CLASSES
    assert 0 < body["num_tokens"] <= 128
