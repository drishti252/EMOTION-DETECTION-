"""Pydantic response models (spec section 5)."""

from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel


class Probability(BaseModel):
    label: str
    score: float


class Box(BaseModel):
    x: int
    y: int
    w: int
    h: int


class ImageSize(BaseModel):
    w: int
    h: int


class MemberVote(BaseModel):
    """Top prediction of one model inside an averaged ensemble."""
    name: str
    predicted_label: str
    confidence: float


class FacePrediction(BaseModel):
    modality: Literal["face"] = "face"
    predicted_label: str
    confidence: float
    probabilities: list[Probability]
    face_detected: bool
    face_box: Optional[Box]
    auto_crop: bool
    image_size: ImageSize
    inference_ms: int
    model: str
    provenance: Optional[str]
    ensemble: Optional[list[MemberVote]] = None  # per-model votes when several models are averaged
    mock: bool


class TextPrediction(BaseModel):
    modality: Literal["text"] = "text"
    input_text: str
    cleaned_text: str
    num_tokens: int
    truncated: bool
    tokens_approximate: bool  # true only in demo mode when no tokenizer is available
    max_tokens: int
    predicted_label: str
    confidence: float
    probabilities: list[Probability]
    inference_ms: int
    model: str
    provenance: Optional[str]
    ensemble: Optional[list[MemberVote]] = None  # per-model votes when several models are averaged
    mock: bool


class Agreement(BaseModel):
    status: Literal["consistent", "mismatch", "not_comparable"]
    face_label: str
    text_label: str
    mapped_text_label: Optional[str]
    message: str
    disclaimer: str


class ComparePrediction(BaseModel):
    face: FacePrediction
    text: TextPrediction
    agreement: Agreement


class TextRequest(BaseModel):
    # Length and emptiness are checked in the route so they map to EMPTY_TEXT / TEXT_TOO_LONG.
    text: str


Provenance = Literal["project", "reproduction", "substitute"]


class ModelHealth(BaseModel):
    name: str
    loaded: bool       # real trained weights are in memory
    mock: bool         # predictions are simulated by mock.py
    available: bool    # predictions can be served (real or mock)
    reason: Optional[str]
    classes: list[str]
    provenance: Optional[Provenance] = None  # null when simulated / not loaded
    card: Optional[dict[str, Any]] = None    # contents of the model folder's model_card.json


class Limits(BaseModel):
    max_upload_bytes: int
    max_text_chars: int
    max_tokens: int
    batch_max_rows: int


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    mock_mode: bool            # true when any model is served by mock.py
    mock_mode_setting: str     # auto / on / off
    face_model_loaded: bool
    text_model_loaded: bool
    face: ModelHealth
    text: ModelHealth
    versions: dict[str, Optional[str]]
    limits: Limits


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail
