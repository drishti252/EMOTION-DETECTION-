from fastapi.testclient import TestClient

from app.config import MockMode
from app.main import create_app
from app.mock import mock_probabilities

from .conftest import make_settings

FACE_CLASSES = ["angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"]
TEXT_CLASSES = ["anger", "boredom", "empty", "enthusiasm", "fun", "happiness", "hate",
                "love", "neutral", "relief", "sadness", "surprise", "worry"]


# ---- health / model loading --------------------------------------------------------------

def test_health_reports_mock_mode_when_model_files_missing(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["mock_mode"] is True
    assert body["face_model_loaded"] is False
    assert body["text_model_loaded"] is False
    assert body["face"]["mock"] is True and body["face"]["available"] is True
    assert body["text"]["mock"] is True and body["text"]["available"] is True
    assert "not found" in body["face"]["reason"]
    assert body["face"]["classes"] == FACE_CLASSES
    assert body["text"]["classes"] == TEXT_CLASSES
    assert body["limits"] == {"max_upload_bytes": 5 * 1024 * 1024, "max_text_chars": 1000,
                              "max_tokens": 128, "batch_max_rows": 500}
    assert set(body["versions"]) >= {"api", "python", "tensorflow", "torch", "transformers"}


def test_mock_mode_on_forces_simulation(empty_models_dir):
    with TestClient(create_app(make_settings(empty_models_dir, MockMode.ON))) as c:
        body = c.get("/api/health").json()
    assert body["mock_mode_setting"] == "on"
    assert body["face"]["reason"] == "MOCK_MODE is enabled"
    assert body["text"]["reason"] == "MOCK_MODE is enabled"


def test_mock_mode_off_leaves_missing_models_unavailable(empty_models_dir):
    with TestClient(create_app(make_settings(empty_models_dir, MockMode.OFF))) as c:
        body = c.get("/api/health").json()
    assert body["mock_mode"] is False
    assert body["face"]["available"] is False and body["face"]["mock"] is False
    assert body["text"]["available"] is False and body["text"]["mock"] is False


def test_class_order_is_read_from_exported_files(empty_models_dir, write_json):
    # Deliberately non-alphabetical indices: the backend must follow the file, sorted by index.
    face_indices = {name: i for i, name in enumerate(reversed(FACE_CLASSES))}
    write_json(empty_models_dir / "face_class_indices.json", face_indices)
    write_json(empty_models_dir / "text_label_classes.json", list(reversed(TEXT_CLASSES)))
    with TestClient(create_app(make_settings(empty_models_dir))) as c:
        body = c.get("/api/health").json()
    assert body["face"]["classes"] == list(reversed(FACE_CLASSES))
    assert body["text"]["classes"] == list(reversed(TEXT_CLASSES))


def test_malformed_class_file_is_reported(empty_models_dir, write_json):
    write_json(empty_models_dir / "text_label_classes.json", ["anger", "joy"])  # wrong length
    with TestClient(create_app(make_settings(empty_models_dir))) as c:
        body = c.get("/api/health").json()
    assert "invalid text_label_classes.json" in body["text"]["reason"]
    assert body["text"]["classes"] == TEXT_CLASSES  # mock falls back to the documented order


# ---- metrics -------------------------------------------------------------------------------

def test_face_metrics_match_spec(client):
    r = client.get("/api/metrics/face")
    assert r.status_code == 200
    m = r.json()
    assert m["classes"] == FACE_CLASSES
    assert m["dataset"] == {"train": 12271, "val": 1533, "test": 1535}
    assert m["overall"]["accuracy"] == 0.823
    assert m["overall"]["macro_f1"] == 0.78
    assert m["overall"]["weighted_f1"] == 0.82
    assert m["notes"] == {"best_epoch": 17, "stopped_epoch": 21, "params": 9827655}
    assert [p["label"] for p in m["per_class"]] == FACE_CLASSES
    happy = next(p for p in m["per_class"] if p["label"] == "happy")
    assert (happy["precision"], happy["recall"], happy["f1"]) == (0.91, 0.93, 0.92)
    assert m["confusion_matrix"] is None and m["training_history"] is None


def test_text_metrics_match_spec(client):
    r = client.get("/api/metrics/text")
    assert r.status_code == 200
    m = r.json()
    assert m["classes"] == TEXT_CLASSES
    assert m["overall"]["accuracy"] == 0.8040
    assert m["overall"]["macro_f1"] == 0.75
    assert m["overall"]["weighted_f1"] == 0.80
    assert m["notes"]["max_len"] == 128
    assert m["dataset"]["train"] == 31936
    assert sum(p["support"] for p in m["per_class"]) == m["overall"]["evaluated_samples"] == 2535
    empty = next(p for p in m["per_class"] if p["label"] == "empty")
    assert (empty["f1"], empty["support"]) == (0.62, 37)


def test_missing_metrics_file_returns_error_shape(empty_models_dir, tmp_path):
    settings = make_settings(empty_models_dir)
    settings.metrics_dir = tmp_path / "no-metrics"
    with TestClient(create_app(settings)) as c:
        r = c.get("/api/metrics/face")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "METRICS_NOT_FOUND"


def test_deployed_metrics_204_until_exported(empty_models_dir, tmp_path, write_json):
    settings = make_settings(empty_models_dir)
    settings.metrics_dir = tmp_path / "metrics"
    settings.metrics_dir.mkdir()
    with TestClient(create_app(settings)) as c:
        assert c.get("/api/metrics/text/deployed").status_code == 204
        write_json(settings.metrics_dir / "text_metrics_deployed.json", {"model": "x", "classes": []})
        r = c.get("/api/metrics/text/deployed")
        assert r.status_code == 200 and r.json()["model"] == "x"
        assert c.get("/api/metrics/audio/deployed").status_code == 404


# ---- errors / mock -------------------------------------------------------------------------

def test_unknown_route_uses_error_shape(client):
    r = client.get("/api/does-not-exist")
    assert r.status_code == 404
    assert r.json() == {"error": {"code": "NOT_FOUND", "message": "Not Found"}}


def test_mock_probabilities_are_deterministic_and_valid():
    a = mock_probabilities(b"same input", 7)
    b = mock_probabilities(b"same input", 7)
    c = mock_probabilities(b"other input", 7)
    assert a == b
    assert a != c
    assert len(a) == 7 and all(0.0 <= p <= 1.0 for p in a)
    assert abs(sum(a) - 1.0) < 1e-9
