"""Download the substitute facial-expression model into backend/models/face_vit/.

The project's own custom CNN (face_cnn.keras) is not available, so the live demo uses a publicly
available Vision Transformer fine-tuned on FER-2013 with the same seven labels, pinned to a fixed
revision. The backend labels every prediction from it as coming from a *substitute* model.

Usage (from the project root):  backend/.venv/Scripts/python training/download_face_model.py
"""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

REPO = "trpakov/vit-face-expression"
REVISION = "ef0bc6fc34241b6587e7e009e7711357be28c024"
FILES = ["config.json", "preprocessor_config.json", "model.safetensors"]
OUT = Path(__file__).resolve().parent.parent / "backend" / "models" / "face_vit"

CARD = {
    "provenance": "substitute",
    "name": f"ViT-base facial expression model ({REPO})",
    "short_name": "ViT-base (FER-2013)",
    "summary": "Publicly available Vision Transformer fine-tuned on FER-2013 with the same seven emotion labels. "
               "It is used for live demos because the project's custom CNN weights (face_cnn.keras) are not "
               "available. It is NOT the project's CNN.",
    "architecture": "Vision Transformer (ViT-base, 16×16 patches, 224×224 input), fine-tuned from "
                    "google/vit-base-patch16-224-in21k",
    "preprocessing": "RGB → resize 224×224 (bilinear) → scale to [0, 1] → normalise with mean 0.5, std 0.5 "
                     "(the model's own preprocessor_config.json)",
    "training_data": "FER-2013",
    "source_url": f"https://huggingface.co/{REPO}",
    "revision": REVISION,
    "license": "Apache-2.0",
    "reported_metrics": {
        "test_accuracy": 0.7116,
        "val_accuracy": 0.7113,
        "dataset": "FER-2013",
        "source": "Model card on Hugging Face (reported by the model author, not re-measured here)",
    },
}


BEIT_REPO = "Tanneru/Facial-Emotion-Detection-FER-RAFDB-AffectNet-BEIT-Large"
BEIT_REVISION = "68cbe4de6a93da0ec70267ab792b539311ad3d3f"
ENSEMBLE = {
    "provenance": "substitute",
    "name": "Ensemble of two public facial-expression models",
    "short_name": "Facial ensemble",
    "summary": "Equal-weight average of two publicly available facial-expression models with the same seven labels. "
               "Chosen because it was the most accurate option measured on FER-2013 test images that neither model was trained on.",
    "members": [
        {"dir": "face_vit", "name": "ViT-base (FER-2013)", "weight": 1.0},
        {"dir": "face_beit", "name": "BEiT-Large (FER-2013, RAF-DB, AffectNet)", "weight": 1.0,
         "labels": ["anger", "disgust", "fear", "happy", "neutral", "sad", "surprise"]},
    ],
    "sources": [
        {"repo": REPO, "revision": REVISION, "license": "Apache-2.0"},
        {"repo": BEIT_REPO, "revision": BEIT_REVISION, "license": "Apache-2.0"},
    ],
    "license": "Apache-2.0 (both members)",
    "measured_metrics": {"test_accuracy": 0.7347, "macro_f1": 0.7212, "test_images": 1500,
                         "dataset": "FER-2013 PrivateTest (random 1,500)", "single_model_accuracy": 0.7087,
                         "source": "training/eval/face_results.json (training/evaluate_face_models.py)"},
}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name in FILES:
        target = OUT / name
        if target.exists() and target.stat().st_size > 0:
            print(f"exists  {target.relative_to(OUT.parent.parent.parent)}")
            continue
        url = f"https://huggingface.co/{REPO}/resolve/{REVISION}/{name}"
        print(f"fetch   {url}")
        urllib.request.urlretrieve(url, target)
    (OUT / "model_card.json").write_text(json.dumps(CARD, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"done    {OUT}")

    # Second ensemble member (chosen by training/evaluate_face_models.py) and the ensemble definition.
    beit = OUT.parent / "face_beit"
    beit.mkdir(parents=True, exist_ok=True)
    for name in FILES:
        target = beit / name
        if target.exists() and target.stat().st_size > 0:
            continue
        url = f"https://huggingface.co/{BEIT_REPO}/resolve/{BEIT_REVISION}/{name}"
        print(f"fetch   {url}")
        urllib.request.urlretrieve(url, target)
    (OUT.parent / "face_ensemble.json").write_text(json.dumps(ENSEMBLE, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"done    {beit} + face_ensemble.json")


if __name__ == "__main__":
    main()
