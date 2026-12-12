"""Runtime configuration, read from environment variables (and an optional backend/.env file).

MOCK_MODE controls how models are served:
  auto (default) - use a real model when its files load successfully, otherwise serve that model from mock.py
  1 / true / on  - always serve simulated predictions, even if model files exist
  0 / false / off - never simulate; a model that fails to load returns 503 MODEL_NOT_LOADED
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


class MockMode(str, Enum):
    AUTO = "auto"
    ON = "on"
    OFF = "off"


def _load_dotenv(path: Path) -> None:
    """Minimal KEY=VALUE loader; variables already set in the real environment win."""
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def _parse_mock_mode(raw: str | None) -> MockMode:
    value = (raw or "auto").strip().lower()
    if value in {"1", "true", "yes", "on"}:
        return MockMode.ON
    if value in {"0", "false", "no", "off"}:
        return MockMode.OFF
    return MockMode.AUTO


def _path(env_name: str, default: Path) -> Path:
    raw = os.environ.get(env_name)
    if not raw:
        return default
    p = Path(raw)
    return p if p.is_absolute() else BACKEND_DIR / p


@dataclass
class Settings:
    mock_mode: MockMode = MockMode.AUTO
    models_dir: Path = BACKEND_DIR / "models"
    metrics_dir: Path = BACKEND_DIR / "metrics"
    face_model_path: Path | None = None  # resolved in __post_init__: face_cnn.keras, else face_cnn.h5
    face_class_indices_path: Path | None = None
    face_hf_dir: Path | None = None  # substitute Hugging Face image classifier (used if the CNN is missing)
    text_model_dir: Path | None = None
    text_label_classes_path: Path | None = None

    max_upload_bytes: int = 5 * 1024 * 1024
    max_text_chars: int = 1000
    max_tokens: int = 128
    batch_max_rows: int = 500
    explain_max_words: int = 40
    face_input_size: int = 224

    warmup: bool = True
    # Built frontend (vite build output). When it exists, the API also serves the website (production mode).
    frontend_dist: Path | None = None
    cors_origins: list[str] = field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )

    def __post_init__(self) -> None:
        if self.face_model_path is None:
            keras_path = self.models_dir / "face_cnn.keras"
            h5_path = self.models_dir / "face_cnn.h5"
            self.face_model_path = h5_path if (not keras_path.exists() and h5_path.exists()) else keras_path
        if self.face_class_indices_path is None:
            self.face_class_indices_path = self.models_dir / "face_class_indices.json"
        if self.face_hf_dir is None:
            self.face_hf_dir = self.models_dir / "face_vit"
        if self.text_model_dir is None:
            self.text_model_dir = self.models_dir / "text_distilbert"
        if self.text_label_classes_path is None:
            self.text_label_classes_path = self.models_dir / "text_label_classes.json"

    @classmethod
    def from_env(cls) -> "Settings":
        _load_dotenv(BACKEND_DIR / ".env")
        models_dir = _path("MODELS_DIR", BACKEND_DIR / "models")
        face_model = os.environ.get("FACE_MODEL_PATH")
        origins = os.environ.get("CORS_ORIGINS")
        return cls(
            mock_mode=_parse_mock_mode(os.environ.get("MOCK_MODE")),
            models_dir=models_dir,
            metrics_dir=_path("METRICS_DIR", BACKEND_DIR / "metrics"),
            frontend_dist=_path("FRONTEND_DIST", BACKEND_DIR.parent / "frontend" / "dist"),
            face_model_path=_path("FACE_MODEL_PATH", models_dir / "face_cnn.keras") if face_model else None,
            warmup=os.environ.get("WARMUP", "1").strip().lower() not in {"0", "false", "no", "off"},
            cors_origins=[o.strip() for o in origins.split(",") if o.strip()] if origins else
            ["http://localhost:5173", "http://127.0.0.1:5173"],
        )
