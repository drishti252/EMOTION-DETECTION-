"""Benchmark candidate facial-emotion models on the FER-2013 PrivateTest split (the standard final test set).

Every model gets its own official preprocessing (AutoImageProcessor) and its predictions are mapped to the
7 canonical labels. Probabilities are saved so ensembles can be scored without re-running the models.

Usage:  backend/.venv/Scripts/python training/evaluate_face_models.py [--n 1500] [--models a,b]
Output: training/eval/face_results.json, training/eval/face_probs.npz
"""

from __future__ import annotations

import argparse
import io
import json
import os
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.environ.setdefault("HF_HOME", str(ROOT / "training" / ".hf-cache"))
OUT = ROOT / "training" / "eval"
DATA = ROOT / "training" / "data" / "fer2013_privatetest.parquet"
PARQUET_API = "https://huggingface.co/api/datasets/Aaryan333/fer2013_train_publicTest_privateTest/parquet/default/privateTest"

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import torch  # noqa: E402
from PIL import Image  # noqa: E402
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix  # noqa: E402
from transformers import AutoImageProcessor, AutoModelForImageClassification  # noqa: E402

CANON = ["angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"]
FER_NAMES = ["angry", "disgust", "fear", "happy", "sad", "surprise", "neutral"]  # dataset label order
ALIASES = {"anger": "angry", "happiness": "happy", "sadness": "sad"}

CANDIDATES = {
    "trpakov-vit": "trpakov/vit-face-expression",
    "dima806-vit": "dima806/facial_emotions_image_detection",
    "tanneru-beit-large": "Tanneru/Facial-Emotion-Detection-FER-RAFDB-AffectNet-BEIT-Large",
    "drgm-convnextv2-large": "DrGM/DrGM-ConvNeXt-V2L-Facial-Emotion-Recognition",
}
# Labels for checkpoints whose config only has LABEL_i names (order documented on the model card).
CARD_LABELS = {"tanneru-beit-large": ["anger", "disgust", "fear", "happy", "neutral", "sad", "surprise"]}


def load_test(n: int, seed: int = 0) -> tuple[list[Image.Image], np.ndarray]:
    if not DATA.exists():
        DATA.parent.mkdir(parents=True, exist_ok=True)
        url = json.load(urllib.request.urlopen(PARQUET_API, timeout=60))[0]
        print("downloading", url)
        urllib.request.urlretrieve(url, DATA)
    df = pd.read_parquet(DATA)
    if n and n < len(df):
        df = df.sample(n=n, random_state=seed).reset_index(drop=True)
    images = [Image.open(io.BytesIO(row["bytes"])).convert("RGB") for row in df["image"]]
    y = np.array([CANON.index(FER_NAMES[int(v)]) for v in df["label"]])
    return images, y


def model_labels(key: str, model) -> list[str]:
    raw = CARD_LABELS.get(key) or [str(model.config.id2label[i]) for i in range(model.config.num_labels)]
    labels = [ALIASES.get(s.lower(), s.lower()) for s in raw]
    assert sorted(labels) == sorted(CANON), (key, labels)
    return labels


def load_processor(repo: str):
    """Official preprocessing. Some older checkpoints use deprecated processor names that AutoImageProcessor
    no longer resolves; fall back to the processor class for the model's architecture."""
    try:
        return AutoImageProcessor.from_pretrained(repo)
    except ValueError:
        from transformers import AutoConfig, BeitImageProcessor, ConvNextImageProcessor, ViTImageProcessor

        cls = {"beit": BeitImageProcessor, "convnextv2": ConvNextImageProcessor, "vit": ViTImageProcessor}[AutoConfig.from_pretrained(repo).model_type]
        return cls.from_pretrained(repo)


@torch.no_grad()
def run(key: str, repo: str, images: list[Image.Image], batch: int = 16) -> tuple[np.ndarray, float]:
    processor = load_processor(repo)
    model = AutoModelForImageClassification.from_pretrained(repo).eval()
    labels = model_labels(key, model)
    order = [labels.index(c) for c in CANON]  # reorder model outputs to canonical order
    probs, t0 = [], time.perf_counter()
    for i in range(0, len(images), batch):
        inputs = processor(images=images[i : i + batch], return_tensors="pt")
        p = torch.softmax(model(**inputs).logits, dim=-1).numpy()
        probs.append(p[:, order])
        if i // batch % 20 == 0:
            print(f"  {key}: {i + len(images[i:i + batch])}/{len(images)}", flush=True)
    sec_per_img = (time.perf_counter() - t0) / len(images)
    del model
    return np.concatenate(probs), sec_per_img


def score(y: np.ndarray, probs: np.ndarray) -> dict:
    pred = probs.argmax(1)
    rep = classification_report(y, pred, labels=list(range(7)), target_names=CANON, output_dict=True, zero_division=0)
    return {
        "accuracy": round(float(accuracy_score(y, pred)), 4),
        "macro_f1": round(rep["macro avg"]["f1-score"], 4),
        "weighted_f1": round(rep["weighted avg"]["f1-score"], 4),
        "per_class_f1": {c: round(rep[c]["f1-score"], 4) for c in CANON},
        "per_class": [{"label": c, "precision": round(rep[c]["precision"], 4), "recall": round(rep[c]["recall"], 4),
                       "f1": round(rep[c]["f1-score"], 4), "support": int(rep[c]["support"])} for c in CANON],
        "confusion_matrix": confusion_matrix(y, pred, labels=list(range(7))).tolist(),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=1500, help="test images to use (0 = all 3,589)")
    ap.add_argument("--models", default=",".join(CANDIDATES))
    args = ap.parse_args()
    torch.set_num_threads(os.cpu_count() or 4)
    OUT.mkdir(parents=True, exist_ok=True)

    images, y = load_test(args.n)
    print(f"FER-2013 PrivateTest sample: {len(images)} images")
    probs_file = OUT / "face_probs.npz"
    saved = dict(np.load(probs_file)) if probs_file.exists() else {}
    results = json.loads((OUT / "face_results.json").read_text()) if (OUT / "face_results.json").exists() else {}

    for key in args.models.split(","):
        print(f"== {key}")
        probs, spi = run(key, CANDIDATES[key], images)
        saved[key] = probs
        results[key] = {"repo": CANDIDATES[key], "sec_per_image_cpu": round(spi, 3), **score(y, probs)}
        print(f"   accuracy={results[key]['accuracy']} macro_f1={results[key]['macro_f1']} ({spi:.2f}s/img)")
        np.savez(probs_file, y=y, **{k: v for k, v in saved.items() if k != "y"})
        (OUT / "face_results.json").write_text(json.dumps({"n": len(y), **{k: v for k, v in results.items() if k != "n"}}, indent=2))

    # Ensembles: mean of probabilities over every pair / triple of the evaluated models.
    from itertools import combinations
    keys = [k for k in saved if k != "y"]
    ens = {}
    for r in (2, 3, 4):
        for combo in combinations(keys, r):
            p = np.mean([saved[k] for k in combo], axis=0)
            s = score(y, p)
            ens["+".join(combo)] = {"accuracy": s["accuracy"], "macro_f1": s["macro_f1"]}
    results["ensembles"] = dict(sorted(ens.items(), key=lambda kv: -kv[1]["accuracy"]))
    (OUT / "face_results.json").write_text(json.dumps({"n": len(y), **{k: v for k, v in results.items() if k != "n"}}, indent=2))
    print("\nSUMMARY (accuracy / macro-F1):")
    for k in keys:
        print(f"  {k:24s} {results[k]['accuracy']:.4f} / {results[k]['macro_f1']:.4f}  ({results[k]['sec_per_image_cpu']}s/img)")
    for k, v in list(results["ensembles"].items())[:6]:
        print(f"  ENS {k:60s} {v['accuracy']:.4f} / {v['macro_f1']:.4f}")


if __name__ == "__main__":
    main()
