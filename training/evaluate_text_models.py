"""Benchmark candidate text-emotion models, all producing probabilities over the project's 13 labels.

Test sets
  crowdflower : the held-out test split used by train_text_model.py (same seed) - exact 13-class accuracy.
                Its crowd labels are noisy, which caps every model's accuracy.
  dair        : dair-ai/emotion test set (clean labels, 6 emotions) - "coarse" accuracy after mapping the
                13 labels onto those 6 groups.

Candidates
  distilbert-13    our fine-tuned DistilBERT (backend/models/text_distilbert), on clean_text() input
  zs-deberta-base  MoritzLaurer/deberta-v3-base-zeroshot-v2.0, zero-shot over the 13 label names
  zs-deberta-large MoritzLaurer/deberta-v3-large-zeroshot-v2.0, zero-shot over the 13 label names
  goemotions       SamLowe/roberta-base-go_emotions (28 labels) summed onto the 13 labels
  + every averaged combination of the above

Usage:  backend/.venv/Scripts/python training/evaluate_text_models.py [--n 800] [--models a,b]
Output: training/eval/text_results.json, training/eval/text_probs.npz
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.request
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.environ.setdefault("HF_HOME", str(ROOT / "training" / ".hf-cache"))
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "training"))
OUT = ROOT / "training" / "eval"
DAIR = ROOT / "training" / "data" / "dair_emotion_test.parquet"
DAIR_API = "https://huggingface.co/api/datasets/dair-ai/emotion/parquet/split/test"

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import torch  # noqa: E402
from sklearn.metrics import accuracy_score, f1_score  # noqa: E402
from sklearn.model_selection import train_test_split  # noqa: E402
from transformers import AutoModelForSequenceClassification, AutoTokenizer  # noqa: E402

from app.text_model import clean_text  # noqa: E402

CLASSES = ["anger", "boredom", "empty", "enthusiasm", "fun", "happiness", "hate", "love", "neutral", "relief", "sadness", "surprise", "worry"]
DAIR_NAMES = ["sadness", "joy", "love", "anger", "fear", "surprise"]
# 13 project labels -> the 6 dair-ai emotions (neutral/boredom have no counterpart and always count as wrong).
TO_COARSE = {"happiness": "joy", "fun": "joy", "enthusiasm": "joy", "relief": "joy", "love": "love", "sadness": "sadness",
             "empty": "sadness", "anger": "anger", "hate": "anger", "worry": "fear", "surprise": "surprise"}
VERBAL = {"anger": "anger", "boredom": "boredom", "empty": "emptiness", "enthusiasm": "enthusiasm", "fun": "fun",
          "happiness": "happiness", "hate": "hate", "love": "love", "neutral": "no particular emotion", "relief": "relief",
          "sadness": "sadness", "surprise": "surprise", "worry": "worry"}
TEMPLATE = "This text expresses {}."
# GoEmotions (28) -> project labels. boredom and empty have no GoEmotions counterpart.
GO_TO_13 = {
    "anger": "anger", "annoyance": "anger", "disgust": "hate", "disapproval": "hate",
    "excitement": "enthusiasm", "desire": "enthusiasm", "optimism": "enthusiasm", "amusement": "fun",
    "joy": "happiness", "gratitude": "happiness", "pride": "happiness", "admiration": "happiness", "approval": "happiness",
    "love": "love", "caring": "love", "neutral": "neutral", "realization": "neutral", "curiosity": "neutral",
    "relief": "relief", "sadness": "sadness", "grief": "sadness", "disappointment": "sadness", "remorse": "sadness",
    "surprise": "surprise", "fear": "worry", "nervousness": "worry", "confusion": "worry", "embarrassment": "worry",
}


def crowdflower_test(n: int) -> tuple[list[str], np.ndarray]:
    import train_text_model as t

    df, _ = t.load_data()
    classes = sorted(df["label"].unique())
    assert classes == CLASSES
    y = df["label"].map({c: i for i, c in enumerate(classes)}).to_numpy()
    idx = np.arange(len(df))
    _, rest = train_test_split(idx, test_size=0.2, stratify=y, random_state=t.SEED)
    _, te = train_test_split(rest, test_size=0.5, stratify=y[rest], random_state=t.SEED)
    rng = np.random.default_rng(0)
    te = rng.choice(te, size=min(n, len(te)), replace=False) if n else te
    return df["text"].iloc[te].tolist(), y[te]


def dair_test(n: int) -> tuple[list[str], np.ndarray]:
    if not DAIR.exists():
        url = json.load(urllib.request.urlopen(DAIR_API, timeout=60))[0]
        urllib.request.urlretrieve(url, DAIR)
    df = pd.read_parquet(DAIR)
    if n and n < len(df):
        df = df.sample(n=n, random_state=0)
    return df["text"].tolist(), df["label"].to_numpy()


@torch.no_grad()
def run_distilbert(texts: list[str]) -> np.ndarray:
    d = ROOT / "backend" / "models" / "text_distilbert"
    tok, model = AutoTokenizer.from_pretrained(d), AutoModelForSequenceClassification.from_pretrained(d).eval()
    out = []
    for i in range(0, len(texts), 32):
        cleaned = [clean_text(t) or "." for t in texts[i : i + 32]]
        enc = tok(cleaned, truncation=True, max_length=128, padding=True, return_tensors="pt")
        out.append(torch.softmax(model(**enc).logits, -1).numpy())
    return np.concatenate(out)


@torch.no_grad()
def run_zeroshot(repo: str, texts: list[str], batch: int = 26) -> np.ndarray:
    tok, model = AutoTokenizer.from_pretrained(repo), AutoModelForSequenceClassification.from_pretrained(repo).eval()
    ent = {v.lower(): k for k, v in model.config.id2label.items()}["entailment"]
    hyps = [TEMPLATE.format(VERBAL[c]) for c in CLASSES]
    pairs = [(t, h) for t in texts for h in hyps]
    logits = []
    for i in range(0, len(pairs), batch):
        chunk = pairs[i : i + batch]
        enc = tok([p[0] for p in chunk], [p[1] for p in chunk], truncation=True, max_length=192, padding=True, return_tensors="pt")
        logits.append(model(**enc).logits[:, ent].numpy())
        if (i // batch) % 40 == 0:
            print(f"    {repo.split('/')[-1]}: {i // len(hyps)}/{len(texts)} texts", flush=True)
    z = np.concatenate(logits).reshape(len(texts), len(CLASSES))
    z = np.exp(z - z.max(1, keepdims=True))
    return z / z.sum(1, keepdims=True)


@torch.no_grad()
def run_goemotions(texts: list[str]) -> np.ndarray:
    repo = "SamLowe/roberta-base-go_emotions"
    tok, model = AutoTokenizer.from_pretrained(repo), AutoModelForSequenceClassification.from_pretrained(repo).eval()
    names = [model.config.id2label[i] for i in range(model.config.num_labels)]
    m = np.zeros((len(names), len(CLASSES)))
    for i, n in enumerate(names):
        m[i, CLASSES.index(GO_TO_13[n])] = 1.0
    out = []
    for i in range(0, len(texts), 32):
        enc = tok(texts[i : i + 32], truncation=True, max_length=128, padding=True, return_tensors="pt")
        p = torch.sigmoid(model(**enc).logits).numpy() @ m
        out.append(p / p.sum(1, keepdims=True))
    return np.concatenate(out)


RUNNERS = {
    "distilbert-13": run_distilbert,
    "zs-deberta-base": lambda t: run_zeroshot("MoritzLaurer/deberta-v3-base-zeroshot-v2.0", t),
    "zs-deberta-large": lambda t: run_zeroshot("MoritzLaurer/deberta-v3-large-zeroshot-v2.0", t),
    "goemotions": run_goemotions,
}


def scores(probs_cf: np.ndarray, y_cf: np.ndarray, probs_dair: np.ndarray, y_dair: np.ndarray) -> dict:
    pred_cf = probs_cf.argmax(1)
    coarse = [TO_COARSE.get(CLASSES[i]) for i in probs_dair.argmax(1)]
    gold = [DAIR_NAMES[i] for i in y_dair]
    return {
        "crowdflower_accuracy": round(float(accuracy_score(y_cf, pred_cf)), 4),
        "crowdflower_macro_f1": round(float(f1_score(y_cf, pred_cf, average="macro", zero_division=0)), 4),
        "dair_coarse_accuracy": round(float(np.mean([c == g for c, g in zip(coarse, gold)])), 4),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=800)
    ap.add_argument("--models", default=",".join(RUNNERS))
    args = ap.parse_args()
    torch.set_num_threads(os.cpu_count() or 4)
    OUT.mkdir(parents=True, exist_ok=True)

    cf_x, cf_y = crowdflower_test(args.n)
    dair_x, dair_y = dair_test(args.n)
    print(f"crowdflower test: {len(cf_x)} · dair test: {len(dair_x)}")
    pf = OUT / "text_probs.npz"
    saved = dict(np.load(pf)) if pf.exists() else {}
    results = json.loads((OUT / "text_results.json").read_text()) if (OUT / "text_results.json").exists() else {}

    for key in args.models.split(","):
        print(f"== {key}", flush=True)
        t0 = time.perf_counter()
        p_cf, p_dair = RUNNERS[key](cf_x), RUNNERS[key](dair_x)
        sec = (time.perf_counter() - t0) / (len(cf_x) + len(dair_x))
        saved[f"{key}|cf"], saved[f"{key}|dair"] = p_cf, p_dair
        results[key] = {**scores(p_cf, cf_y, p_dair, dair_y), "sec_per_text_cpu": round(sec, 3)}
        print(f"   {results[key]}", flush=True)
        np.savez(pf, cf_y=cf_y, dair_y=dair_y, **{k: v for k, v in saved.items() if "|" in k})
        (OUT / "text_results.json").write_text(json.dumps(results, indent=2))

    keys = sorted({k.split("|")[0] for k in saved if "|" in k})
    ens = {}
    for r in range(2, len(keys) + 1):
        for combo in combinations(keys, r):
            p_cf = np.mean([saved[f"{k}|cf"] for k in combo], 0)
            p_dair = np.mean([saved[f"{k}|dair"] for k in combo], 0)
            ens["+".join(combo)] = scores(p_cf, cf_y, p_dair, dair_y)
    results["ensembles"] = ens
    (OUT / "text_results.json").write_text(json.dumps(results, indent=2))
    print("\nSUMMARY  crowdflower acc / macro-F1 | dair coarse acc")
    for k in keys:
        r = results[k]
        print(f"  {k:20s} {r['crowdflower_accuracy']:.4f} / {r['crowdflower_macro_f1']:.4f} | {r['dair_coarse_accuracy']:.4f}  ({r['sec_per_text_cpu']}s/text)")
    for k, r in sorted(ens.items(), key=lambda kv: -(kv[1]["crowdflower_accuracy"] + kv[1]["dair_coarse_accuracy"])):
        print(f"  ENS {k:50s} {r['crowdflower_accuracy']:.4f} / {r['crowdflower_macro_f1']:.4f} | {r['dair_coarse_accuracy']:.4f}")


if __name__ == "__main__":
    main()
