"""State shared by the face and text model services."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from pathlib import Path

from .config import MockMode, Settings
from .schemas import ModelHealth

logger = logging.getLogger("emotionlens")

# Where the served weights come from:
#   project      - the research team's own trained model (default when no model_card.json is present)
#   reproduction - re-trained for this demo by re-running the project's documented pipeline
#   substitute   - a different, publicly available model with the same label set
PROVENANCES = {"project", "reproduction", "substitute"}


@dataclass
class ModelStatus:
    loaded: bool = False
    mock: bool = False
    reason: str | None = None

    @property
    def available(self) -> bool:
        return self.loaded or self.mock


class ModelService:
    """Loads once at startup; falls back to mock.py according to MOCK_MODE."""

    display_name = "model"
    kind = "model"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.status = ModelStatus(reason="not loaded yet")
        self.classes: list[str] = []
        self.card: dict | None = None
        self.provenance: str | None = None

    @staticmethod
    def _read_card(folder: Path) -> dict | None:
        """Optional model_card.json describing where a model folder's weights come from."""
        path = folder / "model_card.json"
        if not path.exists():
            return None
        try:
            card = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            logger.warning("Ignoring unreadable %s", path)
            return None
        if card.get("provenance") not in PROVENANCES:
            card["provenance"] = "project"
        return card

    def _use_mock(self, reason: str) -> None:
        self.status = ModelStatus(loaded=False, mock=True, reason=reason)
        self.provenance, self.card = None, None
        logger.warning("%s model: serving SIMULATED predictions (%s)", self.kind, reason)

    def _fallback(self, reason: str) -> None:
        """A real model could not be loaded: mock it in auto mode, otherwise leave it unavailable."""
        if self.settings.mock_mode is MockMode.OFF:
            self.status = ModelStatus(loaded=False, mock=False, reason=reason)
            self.provenance, self.card = None, None
            logger.error("%s model NOT loaded and MOCK_MODE=0 (%s)", self.kind, reason)
        else:
            self._use_mock(reason)

    def _mark_loaded(self) -> None:
        self.status = ModelStatus(loaded=True, mock=False, reason=None)
        if self.provenance is None:
            self.provenance = "project"
        logger.info("%s model loaded [%s] %s (%d classes: %s)", self.kind, self.provenance, self.display_name,
                    len(self.classes), ", ".join(self.classes))

    def health(self) -> ModelHealth:
        return ModelHealth(
            name=self.display_name,
            loaded=self.status.loaded,
            mock=self.status.mock,
            available=self.status.available,
            reason=self.status.reason,
            classes=self.classes,
            provenance=self.provenance,
            card=self.card,
        )
