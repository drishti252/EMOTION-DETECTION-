"""Text emotion model(s): loading, cleaning and prediction (spec sections 4.2 and 13.2).

The served model is either models/text_distilbert/ (one fine-tuned 13-class classifier) or, when
models/text_ensemble.json exists, several models whose 13-class probabilities are averaged. Member kinds:
  classifier - fine-tuned sequence classifier over the same 13 labels
  zeroshot   - NLI model scoring "This text expresses <emotion>." for each of the 13 labels
  mapped     - classifier with another label set, summed onto the 13 labels with a fixed mapping
"""

from __future__ import annotations

import json
import logging
import re
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import contractions
import numpy as np

from .config import MockMode
from .errors import APIError
from .mock import mock_probabilities
from .model_base import ModelService

logger = logging.getLogger("emotionlens")


def clean_text(t: str) -> str:
    """Spec section 4.2 / Appendix 13.2, in this exact order. Also used by training/train_text_model.py."""
    t = re.sub(r"http\S+|www\.\S+", " ", t)   # remove URLs
    t = re.sub(r"@\w+", " ", t)               # remove @mentions
    t = t.replace("#", "")                     # drop '#' but keep the word
    t = contractions.fix(t)                    # expand contractions
    t = re.sub(r"[^A-Za-z0-9\s]", " ", t)     # remove non-alphanumeric characters
    t = re.sub(r"\s+", " ", t).strip().lower() # collapse whitespace, lowercase
    return t


# scikit-learn LabelEncoder order (alphabetical). Used only when text_label_classes.json is missing.
FALLBACK_TEXT_CLASSES = [
    "anger", "boredom", "empty", "enthusiasm", "fun", "happiness", "hate",
    "love", "neutral", "relief", "sadness", "surprise", "worry",
]


@dataclass
class _TextMember:
    name: str
    kind: str  # classifier | zeroshot | mapped
    tokenizer: Any
    model: Any
    weight: float = 1.0
    use_clean: bool = True  # feed clean_text() output (True) or the original text (False)
    order: list[int] | None = None  # classifier: model output index for each of our classes
    hypotheses: list[str] | None = None  # zeroshot: one hypothesis per class
    entail: int | None = None  # zeroshot: index of the entailment logit
    matrix: np.ndarray | None = None  # mapped: (model labels x our classes) 0/1 matrix
    sigmoid: bool = False  # mapped: multi-label model (sigmoid) or single-label (softmax)
    extras: dict = field(default_factory=dict)


class TextModel(ModelService):
    kind = "text"

    def __init__(self, settings) -> None:
        super().__init__(settings)
        self.members: list[_TextMember] = []
        self.tokenizer = None  # tokenizer used for the token count shown in the UI
        self.classes = list(FALLBACK_TEXT_CLASSES)
        self._lock = threading.Lock()

    @property
    def display_name(self) -> str:  # type: ignore[override]
        if self.status.mock:
            return "Simulated output (demo mode)"
        if self.card:
            return f"{self.card.get('short_name', 'DistilBERT')} (13 classes)"
        return "DistilBERT (13 classes)"

    # ---- loading -------------------------------------------------------------------------

    def _read_classes(self) -> list[str]:
        path = self.settings.text_label_classes_path
        if not path.exists():
            logger.warning("%s not found; falling back to the default alphabetical class order", path.name)
            return list(FALLBACK_TEXT_CLASSES)
        with open(path, encoding="utf-8") as fh:
            classes = json.load(fh)
        if not isinstance(classes, list) or not all(isinstance(c, str) for c in classes):
            raise ValueError(f"{path.name} must be a JSON list of class names")
        if len(classes) != 13:
            raise ValueError(f"{path.name} lists {len(classes)} classes; expected 13")
        return classes

    def _load_member(self, spec: dict) -> _TextMember:
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        folder: Path = Path(spec["path"]) if "path" in spec else self.settings.models_dir / spec["dir"]
        tok = AutoTokenizer.from_pretrained(str(folder))
        model = AutoModelForSequenceClassification.from_pretrained(str(folder)).eval()
        labels = [str(model.config.id2label[i]) for i in range(model.config.num_labels)]
        kind = spec.get("kind", "classifier")
        m = _TextMember(name=spec.get("name", spec["dir"]), kind=kind, tokenizer=tok, model=model,
                        weight=float(spec.get("weight", 1.0)), use_clean=spec.get("input", "clean") == "clean")
        if kind == "classifier":
            if sorted(labels) != sorted(self.classes):
                raise ValueError(f"{spec['dir']}: labels {labels} differ from the 13 classes")
            m.order = [labels.index(c) for c in self.classes]
        elif kind == "zeroshot":
            verbal = spec.get("verbal", {})
            m.hypotheses = [spec.get("template", "This text expresses {}.").format(verbal.get(c, c)) for c in self.classes]
            m.entail = {v.lower(): k for k, v in model.config.id2label.items()}["entailment"]
        elif kind == "mapped":
            mapping = spec["mapping"]
            m.matrix = np.zeros((len(labels), len(self.classes)))
            for i, name in enumerate(labels):
                if mapping.get(name) in self.classes:
                    m.matrix[i, self.classes.index(mapping[name])] = 1.0
            m.sigmoid = spec.get("activation", "softmax") == "sigmoid"
        else:
            raise ValueError(f"unknown member kind {kind!r}")
        return m

    def load(self) -> None:
        try:
            self.classes = self._read_classes()
        except Exception as exc:
            self.classes = list(FALLBACK_TEXT_CLASSES)
            self._fallback(f"invalid text_label_classes.json ({exc})")
            return

        if self.settings.mock_mode is MockMode.ON:
            self._use_mock("MOCK_MODE is enabled")
            return

        ensemble_file: Path = self.settings.models_dir / "text_ensemble.json"
        model_dir: Path = self.settings.text_model_dir
        if not ensemble_file.exists() and not (model_dir / "config.json").exists():
            self._fallback(f"model folder not found: models/{model_dir.name}/")
            return

        try:
            import torch  # noqa: F401
            import transformers  # noqa: F401
        except ImportError:
            self._fallback("PyTorch / Transformers are not installed (pip install -r requirements-ml.txt)")
            return

        try:
            if ensemble_file.exists():
                spec = json.loads(ensemble_file.read_text(encoding="utf-8"))
                members = [self._load_member(s) for s in spec["members"]]
                card = {k: v for k, v in spec.items() if k != "members"}
                card["members"] = [{"dir": s["dir"], "name": s.get("name", s["dir"]), "kind": s.get("kind", "classifier"),
                                    "weight": s.get("weight", 1.0)} for s in spec["members"]]
            else:
                members = [self._load_member({"path": str(model_dir), "dir": model_dir.name, "kind": "classifier", "input": "clean"})]
                card = self._read_card(model_dir)
            self.members = members
            # Token counts follow the project's DistilBERT tokenizer when it is a member (spec 4.2).
            primary = next((m for m in members if m.kind == "classifier"), members[0])
            self.tokenizer = primary.tokenizer
            if self.settings.warmup:
                self.probabilities("warm up", "warm up")
            self.card = card
            self.provenance = (card or {}).get("provenance", "project")
            self._mark_loaded()
        except Exception as exc:
            logger.exception("Failed to load the text model(s)")
            self.members = []
            self._fallback(f"failed to load the text model ({type(exc).__name__}: {exc})")

    # ---- inference -----------------------------------------------------------------------

    def _token_stats(self, cleaned: str) -> tuple[int, bool, bool]:
        """(tokens used, truncated?, approximate?) for max_length truncation (spec 4.2)."""
        limit = self.settings.max_tokens
        if self.tokenizer is not None:
            full = len(self.tokenizer(cleaned)["input_ids"])
            return min(full, limit), full > limit, False
        # Demo mode without a tokenizer: a lower bound (one token per word + [CLS] and [SEP]).
        full = len(cleaned.split()) + 2
        return min(full, limit), full > limit, True

    def _member_probs(self, m: _TextMember, text: str) -> np.ndarray:
        import torch

        limit = self.settings.max_tokens
        if m.kind == "zeroshot":
            enc = m.tokenizer([text] * len(m.hypotheses), m.hypotheses, truncation=True, max_length=limit + 64,
                              padding=True, return_tensors="pt")
            z = m.model(**enc).logits[:, m.entail]
            return torch.softmax(z, dim=-1).numpy()
        enc = m.tokenizer(text, truncation=True, max_length=limit, return_tensors="pt")
        logits = m.model(**enc).logits[0]
        if m.kind == "classifier":
            return torch.softmax(logits, dim=-1).numpy()[m.order]
        p = (torch.sigmoid(logits) if m.sigmoid else torch.softmax(logits, dim=-1)).numpy() @ m.matrix
        return p / max(p.sum(), 1e-9)

    def probabilities(self, cleaned: str, raw: str | None = None) -> tuple[list[float], int, list[dict] | None]:
        """Averaged probabilities over the classes, model time in ms, and per-member votes (ensembles only)."""
        if self.status.mock:
            t = time.perf_counter()
            probs = mock_probabilities(b"text|" + cleaned.encode("utf-8"), len(self.classes))
            return probs, int((time.perf_counter() - t) * 1000), None
        import torch

        raw = raw if raw is not None else cleaned
        total, votes = np.zeros(len(self.classes)), []
        with self._lock, torch.no_grad():
            t = time.perf_counter()
            for m in self.members:
                p = self._member_probs(m, cleaned if m.use_clean else raw)
                total += m.weight * p
                votes.append({"name": m.name, "predicted_label": self.classes[int(p.argmax())], "confidence": round(float(p.max()), 4)})
            ms = int((time.perf_counter() - t) * 1000)
        probs = total / sum(m.weight for m in self.members)
        return probs.tolist(), ms, (votes if len(self.members) > 1 else None)

    def predict(self, text: str) -> dict:
        cleaned = clean_text(text)
        if not cleaned:
            raise APIError(422, "EMPTY_TEXT", "Text has no usable content after cleaning.")
        num_tokens, truncated, approximate = self._token_stats(cleaned)
        probs, ms, votes = self.probabilities(cleaned, text)
        i = max(range(len(probs)), key=probs.__getitem__)
        return {
            "modality": "text",
            "input_text": text,
            "cleaned_text": cleaned,
            "num_tokens": num_tokens,
            "truncated": truncated,
            "tokens_approximate": approximate,
            "max_tokens": self.settings.max_tokens,
            "predicted_label": self.classes[i],
            "confidence": round(float(probs[i]), 4),
            "probabilities": [{"label": c, "score": round(float(s), 4)} for c, s in zip(self.classes, probs)],
            "inference_ms": ms,
            "model": self.display_name,
            "provenance": self.provenance,
            "ensemble": votes,
            "mock": self.status.mock,
        }
