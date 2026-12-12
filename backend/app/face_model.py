"""Facial emotion model: loading, preprocessing and prediction (spec sections 4.1 and 13.1).

Backends, in priority order:
  1. keras - the project's custom CNN (models/face_cnn.keras or .h5): RGB -> 224x224 -> /255
  2. hf    - a Hugging Face image-classification folder (models/face_vit/), used as a clearly labelled
             substitute when the project CNN is unavailable; it uses its own preprocessor_config.json
  3. mock  - deterministic simulated output (MOCK_MODE)
Optional face auto-crop (Haar cascade, largest face, +20% margin) is shared by all backends.
"""

from __future__ import annotations

import io
import json
import logging
import os
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from .config import MockMode
from .errors import invalid_file
from .mock import mock_probabilities
from .model_base import ModelService

logger = logging.getLogger("emotionlens")

# Keras flow_from_directory order (alphabetical). Used only when face_class_indices.json is missing.
FALLBACK_FACE_CLASSES = ["angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"]

# Label spellings used by different checkpoints, mapped to ours.
LABEL_ALIASES = {"anger": "angry", "happiness": "happy", "sadness": "sad", "disgusted": "disgust",
                 "fearful": "fear", "surprised": "surprise"}

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_PIXELS = 40_000_000     # reject decompression bombs before decoding
DETECT_MAX_SIDE = 1024      # Haar detection runs on a downscaled copy of very large photos


class HFImagePreprocessor:
    """ViTImageProcessor semantics (resize -> rescale -> normalise) implemented with PIL + NumPy.

    Reads the model's own preprocessor_config.json, so the substitute model gets exactly the input
    format it was trained with, without requiring torchvision.
    """

    def __init__(self, cfg: dict) -> None:
        size = cfg.get("size", 224)
        if isinstance(size, dict):
            h = size.get("height") or size.get("shortest_edge") or 224
            w = size.get("width") or size.get("shortest_edge") or 224
        else:
            h = w = int(size)
        self.size = (int(w), int(h))
        self.do_resize = cfg.get("do_resize", True)
        self.resample = int(cfg.get("resample", Image.BILINEAR))
        self.do_rescale = cfg.get("do_rescale", True)
        self.rescale_factor = float(cfg.get("rescale_factor", 1 / 255))
        self.do_normalize = cfg.get("do_normalize", True)
        self.mean = np.asarray(cfg.get("image_mean", [0.5, 0.5, 0.5]), dtype="float32")
        self.std = np.asarray(cfg.get("image_std", [0.5, 0.5, 0.5]), dtype="float32")

    def __call__(self, img: Image.Image) -> np.ndarray:
        if self.do_resize:
            img = img.resize(self.size, resample=self.resample)
        x = np.asarray(img, dtype="float32")
        if self.do_rescale:
            x = x * self.rescale_factor
        if self.do_normalize:
            x = (x - self.mean) / self.std
        return x.transpose(2, 0, 1)[None, ...]  # (1, 3, H, W)


@dataclass
class _Member:
    """One model of the (possibly single-member) substitute ensemble."""
    name: str
    model: Any
    processor: Callable[[Image.Image], Any]  # PIL image -> pixel_values tensor (1, 3, H, W)
    order: list[int]  # model output index for each of our classes
    weight: float


def _make_processor(folder: Path) -> Callable[[Image.Image], Any]:
    """The checkpoint's official image processor when available (exact resize / crop / normalisation),
    otherwise the PIL + NumPy re-implementation of its preprocessor_config.json."""
    import torch

    try:
        from transformers import AutoConfig, AutoImageProcessor

        try:
            proc = AutoImageProcessor.from_pretrained(str(folder))
        except ValueError:  # deprecated processor names in older checkpoints
            from transformers import BeitImageProcessor, ConvNextImageProcessor, ViTImageProcessor

            cls = {"beit": BeitImageProcessor, "convnextv2": ConvNextImageProcessor, "convnext": ConvNextImageProcessor,
                   "vit": ViTImageProcessor}[AutoConfig.from_pretrained(str(folder)).model_type]
            proc = cls.from_pretrained(str(folder))
        return lambda img: proc(images=img, return_tensors="pt")["pixel_values"]
    except Exception:
        fallback = HFImagePreprocessor(json.loads((folder / "preprocessor_config.json").read_text(encoding="utf-8")))
        return lambda img: torch.from_numpy(fallback(img))


def decode_image(raw: bytes) -> Image.Image:
    """Bytes -> RGB PIL image. Raises INVALID_FILE (415) for anything that is not a JPG/PNG/WebP image."""
    try:
        img = Image.open(io.BytesIO(raw))
        if img.format not in ALLOWED_FORMATS:
            raise invalid_file(f"Unsupported image format ({img.format or 'unknown'}). Please use JPG, PNG or WebP.")
        if img.width * img.height > MAX_PIXELS:
            raise invalid_file("Image dimensions are too large. Please use a smaller image.")
        # Apply the EXIF orientation so the face box matches what the browser displays
        # (a no-op for images without orientation metadata, such as webcam captures).
        img = ImageOps.exif_transpose(img)
        return img.convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise invalid_file() from None


class FaceModel(ModelService):
    kind = "face"

    def __init__(self, settings) -> None:
        super().__init__(settings)
        self.backend: str | None = None
        self.model = None  # project Keras CNN
        self.members: list[_Member] = []  # substitute Hugging Face model(s)
        self.cascade = None
        self.classes = list(FALLBACK_FACE_CLASSES)
        self._lock = threading.Lock()

    @property
    def display_name(self) -> str:  # type: ignore[override]
        if self.backend == "hf" and self.card:
            return f"{self.card.get('short_name', 'Substitute model')} (7 classes)"
        if self.backend == "keras":
            return "Custom CNN (7 classes)"
        return "Simulated output (demo mode)" if self.status.mock else "Custom CNN (7 classes)"

    # ---- loading -------------------------------------------------------------------------

    def _read_class_indices(self) -> list[str]:
        """Class order from face_class_indices.json ({"angry": 0, ...}), sorted by index."""
        path = self.settings.face_class_indices_path
        if not path.exists():
            logger.warning("%s not found; falling back to the default alphabetical class order", path.name)
            return list(FALLBACK_FACE_CLASSES)
        with open(path, encoding="utf-8") as fh:
            indices = json.load(fh)
        if not isinstance(indices, dict) or sorted(indices.values()) != list(range(len(indices))):
            raise ValueError(f"{path.name} must map each class name to a unique index 0..n-1")
        classes = [name for name, _ in sorted(indices.items(), key=lambda kv: kv[1])]
        if len(classes) != 7:
            raise ValueError(f"{path.name} lists {len(classes)} classes; expected 7")
        return classes

    def _load_cascade(self) -> None:
        try:
            import cv2

            cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
            self.cascade = None if cascade.empty() else cascade
        except Exception:
            self.cascade = None
        if self.cascade is None:
            logger.warning("OpenCV Haar cascade unavailable: face auto-crop is disabled")

    def _try_keras(self) -> str | None:
        """Load the project CNN. Returns a failure reason, or None on success."""
        path = self.settings.face_model_path
        if not path.exists():
            return f"model file not found: models/{path.name}"
        try:
            classes = self._read_class_indices()
        except Exception as exc:
            return f"invalid face_class_indices.json ({exc})"
        try:
            os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
            import tensorflow as tf
        except ImportError:
            return "TensorFlow is not installed (needed for face_cnn.keras)"
        try:
            model = tf.keras.models.load_model(str(path), compile=False)
            out_dim = int(model.output_shape[-1])
            if out_dim != len(classes):
                raise ValueError(f"model outputs {out_dim} classes but the class file lists {len(classes)}")
            if self.settings.warmup:
                size = self.settings.face_input_size
                model(np.zeros((1, size, size, 3), dtype="float32"), training=False)
        except Exception as exc:
            logger.exception("Failed to load the face CNN")
            return f"failed to load {path.name} ({type(exc).__name__})"
        self.model, self.classes, self.backend = model, classes, "keras"
        self.card = None
        self.provenance = "project"
        return None

    def _load_member(self, folder: Path, weight: float = 1.0, labels: list[str] | None = None) -> "_Member":
        """One Hugging Face image classifier, its own preprocessing, and its label order mapped to ours."""
        import torch
        from transformers import AutoModelForImageClassification

        model = AutoModelForImageClassification.from_pretrained(str(folder)).eval()
        raw = labels or [str(model.config.id2label[i]) for i in range(model.config.num_labels)]
        names = [LABEL_ALIASES.get(s.lower(), s.lower()) for s in raw]
        if sorted(names) != sorted(FALLBACK_FACE_CLASSES):
            raise ValueError(f"{folder.name}: labels {names} do not match the 7 facial emotions")
        member = _Member(
            name=folder.name,
            model=model,
            processor=_make_processor(folder),
            order=[names.index(c) for c in FALLBACK_FACE_CLASSES],
            weight=float(weight),
        )
        if self.settings.warmup:
            with torch.no_grad():
                model(pixel_values=member.processor(Image.new("RGB", (224, 224))))
        return member

    def _try_hf(self) -> str | None:
        """Substitute model(s): models/face_ensemble.json (several averaged models) or models/face_vit/."""
        ensemble_file: Path = self.settings.models_dir / "face_ensemble.json"
        folder: Path = self.settings.face_hf_dir
        if not ensemble_file.exists() and not (folder / "config.json").exists():
            return f"model folder not found: models/{folder.name}/"
        try:
            import torch  # noqa: F401
            import transformers  # noqa: F401
        except ImportError:
            return "PyTorch / Transformers are not installed (pip install -r requirements-ml.txt)"
        try:
            if ensemble_file.exists():
                spec = json.loads(ensemble_file.read_text(encoding="utf-8"))
                members = [self._load_member(self.settings.models_dir / m["dir"], m.get("weight", 1.0), m.get("labels"))
                           for m in spec["members"]]
                card = {k: v for k, v in spec.items() if k != "members"}
                card["members"] = [{"dir": m["dir"], "name": m.get("name", m["dir"]), "weight": m.get("weight", 1.0)} for m in spec["members"]]
            else:
                members = [self._load_member(folder)]
                card = self._read_card(folder)
        except Exception as exc:
            logger.exception("Failed to load the substitute face model(s)")
            return f"failed to load the substitute face model ({type(exc).__name__}: {exc})"
        self.members, self.classes, self.backend = members, list(FALLBACK_FACE_CLASSES), "hf"
        self.card = card
        self.provenance = (card or {}).get("provenance", "substitute")
        return None

    def load(self) -> None:
        self._load_cascade()
        self.backend, self.model, self.members, self.card, self.provenance = None, None, [], None, None
        try:
            self.classes = self._read_class_indices()
        except Exception as exc:
            self.classes = list(FALLBACK_FACE_CLASSES)
            logger.error("invalid face_class_indices.json (%s)", exc)

        if self.settings.mock_mode is MockMode.ON:
            self._use_mock("MOCK_MODE is enabled")
            return

        keras_reason = self._try_keras()
        if keras_reason is None:
            self._mark_loaded()
            return
        hf_reason = self._try_hf()
        if hf_reason is None:
            logger.warning("face: project CNN unavailable (%s); serving the SUBSTITUTE model in %s/",
                           keras_reason, self.settings.face_hf_dir.name)
            self._mark_loaded()
            return
        self._fallback(keras_reason if not self.settings.face_hf_dir.exists() else f"{keras_reason}; {hf_reason}")

    # ---- inference -----------------------------------------------------------------------

    def crop_face(self, img: Image.Image) -> tuple[Image.Image, dict | None]:
        """Largest Haar-cascade face, expanded by 20% of its larger side on each side, clamped to the image."""
        if self.cascade is None:
            return img, None
        import cv2

        scale = min(1.0, DETECT_MAX_SIDE / max(img.width, img.height))
        probe = img if scale == 1.0 else img.resize((round(img.width * scale), round(img.height * scale)))
        grey = cv2.cvtColor(np.asarray(probe), cv2.COLOR_RGB2GRAY)
        faces = self.cascade.detectMultiScale(grey, scaleFactor=1.1, minNeighbors=5, minSize=(48, 48))
        if len(faces) == 0:
            return img, None
        x, y, w, h = (v / scale for v in max(faces, key=lambda f: f[2] * f[3]))
        m = int(0.2 * max(w, h))
        x0, y0 = max(0, int(x) - m), max(0, int(y) - m)
        x1, y1 = min(img.width, int(x + w) + m), min(img.height, int(y + h) + m)
        return img.crop((x0, y0, x1, y1)), {"x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0}

    def _probabilities(self, face_img: Image.Image) -> tuple[list[float], int, list[dict] | None]:
        size = self.settings.face_input_size
        if self.status.mock:
            # Seed from the pixels the model would see: same image + same crop -> same output.
            seed = b"face|" + np.asarray(face_img.resize((size, size)), dtype=np.uint8).tobytes()
            t = time.perf_counter()
            probs = mock_probabilities(seed, len(self.classes))
            return probs, int((time.perf_counter() - t) * 1000), None

        if self.backend == "keras":
            # Spec 13.1: resize to 224x224, float32, /255, batch dimension. No mean/std normalisation.
            # (PIL's default resampling, as in the spec; Keras flow_from_directory itself defaults to
            # "nearest" - align this with the training notebook if predictions differ.)
            x = np.asarray(face_img.resize((size, size)), dtype="float32") / 255.0
            with self._lock:
                t = time.perf_counter()
                p = self.model(x[None, ...], training=False).numpy()[0]
                ms = int((time.perf_counter() - t) * 1000)
            return [float(v) for v in p], ms, None

        import torch

        total = np.zeros(len(self.classes))
        votes = []
        with self._lock, torch.no_grad():
            t = time.perf_counter()
            for m in self.members:
                p = torch.softmax(m.model(pixel_values=m.processor(face_img)).logits, dim=-1)[0].numpy()[m.order]
                total += m.weight * p
                votes.append({"name": self._member_label(m.name), "predicted_label": self.classes[int(p.argmax())],
                              "confidence": round(float(p.max()), 4)})
            ms = int((time.perf_counter() - t) * 1000)
        return (total / sum(m.weight for m in self.members)).tolist(), ms, (votes if len(self.members) > 1 else None)

    def _member_label(self, dir_name: str) -> str:
        for m in (self.card or {}).get("members", []):
            if m.get("dir") == dir_name:
                return m.get("name", dir_name)
        return dir_name

    def predict(self, raw: bytes, auto_crop: bool = True) -> dict:
        img = decode_image(raw)
        face_img, box = self.crop_face(img) if auto_crop else (img, None)
        probs, ms, votes = self._probabilities(face_img)
        i = int(np.argmax(probs))
        return {
            "modality": "face",
            "predicted_label": self.classes[i],
            "confidence": round(float(probs[i]), 4),
            "probabilities": [{"label": c, "score": round(float(s), 4)} for c, s in zip(self.classes, probs)],
            "face_detected": box is not None,
            "face_box": box,
            "auto_crop": auto_crop,
            "image_size": {"w": img.width, "h": img.height},
            "inference_ms": ms,
            "model": self.display_name,
            "provenance": self.provenance,
            "ensemble": votes,
            "mock": self.status.mock,
        }
