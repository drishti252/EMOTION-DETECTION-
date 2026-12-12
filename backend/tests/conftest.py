import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import BACKEND_DIR, MockMode, Settings
from app.main import create_app


def make_settings(models_dir: Path, mock_mode: MockMode = MockMode.AUTO) -> Settings:
    """Settings pointing at an isolated models folder, with the real metrics JSON files."""
    return Settings(mock_mode=mock_mode, models_dir=models_dir, metrics_dir=BACKEND_DIR / "metrics", warmup=False)


@pytest.fixture
def empty_models_dir(tmp_path: Path) -> Path:
    d = tmp_path / "models"
    d.mkdir()
    return d


@pytest.fixture
def client(empty_models_dir: Path):
    """App with no model files present, so both models fall back to MOCK_MODE."""
    with TestClient(create_app(make_settings(empty_models_dir))) as c:
        yield c


@pytest.fixture
def write_json():
    def _write(path: Path, data) -> Path:
        path.write_text(json.dumps(data), encoding="utf-8")
        return path

    return _write
