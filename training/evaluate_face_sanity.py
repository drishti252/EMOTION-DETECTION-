"""Real-photo sanity check for facial-emotion candidates (complements the FER-2013 benchmark).

Runs each candidate - and averaged combinations - on the openly licensed, unambiguous photos listed in
training/data/sanity/manifest.json, using the same Haar auto-crop as the live backend. Nine photos is a
sanity check that exposes gross failures on real colour photos; it is not a statistical benchmark.

Usage:  backend/.venv/Scripts/python training/evaluate_face_sanity.py
"""

from __future__ import annotations

import json
import os
import sys
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.environ.setdefault("HF_HOME", str(ROOT / "training" / ".hf-cache"))
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "training"))

import numpy as np  # noqa: E402
import torch  # noqa: E402
from PIL import Image  # noqa: E402
from transformers import AutoModelForImageClassification  # noqa: E402

from app.config import Settings  # noqa: E402
from app.face_model import FaceModel  # noqa: E402
from evaluate_face_models import CANDIDATES, CANON, load_processor, model_labels  # noqa: E402

SANITY = ROOT / "training" / "data" / "sanity"


@torch.no_grad()
def main() -> None:
    manifest = json.loads((SANITY / "manifest.json").read_text(encoding="utf-8"))
    cropper = FaceModel(Settings())
    cropper._load_cascade()
    faces = []
    for e in manifest:
        img = Image.open(SANITY / e["file"]).convert("RGB")
        crop, box = cropper.crop_face(img)
        faces.append(crop)
        e["face_found"] = box is not None
    gold = np.array([CANON.index(e["label"]) for e in manifest])

    probs = {}
    for key, repo in CANDIDATES.items():
        processor = load_processor(repo)
        model = AutoModelForImageClassification.from_pretrained(repo).eval()
        order = [model_labels(key, model).index(c) for c in CANON]
        p = torch.softmax(model(**processor(images=faces, return_tensors="pt")).logits, -1).numpy()[:, order]
        probs[key] = p
        del model

    def report(name: str, p: np.ndarray) -> int:
        pred = p.argmax(1)
        hits = int((pred == gold).sum())
        detail = ", ".join(f"{e['label'][:3]}->{CANON[k][:3]}" for e, k in zip(manifest, pred))
        print(f"{name:70s} {hits}/{len(gold)}  [{detail}]")
        return hits

    out = {}
    for k, p in probs.items():
        out[k] = report(k, p)
    keys = list(probs)
    for r in range(2, len(keys) + 1):
        for combo in combinations(keys, r):
            name = "+".join(combo)
            out[name] = report(name, np.mean([probs[k] for k in combo], 0))
    (ROOT / "training" / "eval" / "face_sanity.json").write_text(json.dumps({"n": len(gold), "faces_found": sum(e["face_found"] for e in manifest), "hits": out}, indent=2))


if __name__ == "__main__":
    main()
