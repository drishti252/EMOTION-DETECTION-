"""Re-train the 13-class text emotion model for the live demo.

The project's original DistilBERT checkpoint is not available, so this script re-creates one by
following the pipeline documented in the build specification (sections 4.2, 7.3 and 10.2):

  data      CrowdFlower "Emotion in Text" tweets (40,000 rows, 13 labels),
            Hugging Face mirror tasksource/crowdflower, config text_emotion
  cleaning  backend/app/text_model.clean_text (the exact function used at inference time)
  labels    alphabetical order (scikit-learn LabelEncoder)
  split     stratified 80 / 10 / 10, seed 42
  model     distilbert-base-uncased + sequence-classification head, max length 128
  training  AdamW, lr 2e-5, weight decay 0.01, batch 16 (eval 32), linear decay; best checkpoint by
            validation accuracy

Deviations from the original setup (recorded in the exported metrics): CPU instead of a Tesla T4,
fp32 instead of fp16, and a small number of epochs because of CPU time.

Outputs
  backend/models/text_distilbert/            save_pretrained model + tokenizer + model_card.json
  backend/models/text_label_classes.json     class order
  backend/metrics/text_metrics_deployed.json measured test metrics (spec Appendix 13.4 format)

Usage (from the project root, with the backend virtualenv):
  backend/.venv/Scripts/python training/train_text_model.py [--epochs 2] [--benchmark]
"""

from __future__ import annotations

import argparse
import json
import math
import os
import random
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
DATA = ROOT / "training" / "data" / "text_emotion.parquet"
DATA_URL = "https://huggingface.co/datasets/tasksource/crowdflower/resolve/main/text_emotion/train.parquet"
OUT_MODEL = BACKEND / "models" / "text_distilbert"
OUT_CLASSES = BACKEND / "models" / "text_label_classes.json"
OUT_METRICS = BACKEND / "metrics" / "text_metrics_deployed.json"
CHECKPOINT = ROOT / "training" / "checkpoints" / "text_best"

# Keep downloads off the (nearly full) system drive.
os.environ.setdefault("HF_HOME", str(ROOT / "training" / ".hf-cache"))
sys.path.insert(0, str(BACKEND))

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import torch  # noqa: E402
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix  # noqa: E402
from sklearn.model_selection import train_test_split  # noqa: E402
from torch.utils.data import DataLoader  # noqa: E402
from transformers import (  # noqa: E402
    AutoModelForSequenceClassification,
    AutoTokenizer,
    DataCollatorWithPadding,
    get_linear_schedule_with_warmup,
)

from app.text_model import clean_text  # noqa: E402

BASE_MODEL = "distilbert-base-uncased"
MAX_LEN = 128
LR = 2e-5
WEIGHT_DECAY = 0.01
TRAIN_BATCH = 16
EVAL_BATCH = 32
SEED = 42


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def set_seed(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)


# ClassLabel names of the mirror's integer "label" column, from its dataset_info metadata
# (datasets-server.huggingface.co/info?dataset=tasksource/crowdflower&config=text_emotion).
MIRROR_LABEL_NAMES = ["sadness", "empty", "relief", "hate", "worry", "enthusiasm", "happiness",
                      "neutral", "love", "fun", "anger", "surprise", "boredom"]


def load_data() -> tuple[pd.DataFrame, dict]:
    if not DATA.exists():
        import urllib.request

        DATA.parent.mkdir(parents=True, exist_ok=True)
        log(f"downloading dataset from {DATA_URL}")
        urllib.request.urlretrieve(DATA_URL, DATA)
    raw = pd.read_parquet(DATA)
    text_col = "content" if "content" in raw.columns else "text"
    label_col = "sentiment" if "sentiment" in raw.columns else "label"
    labels = raw[label_col]
    if pd.api.types.is_integer_dtype(labels):
        labels = labels.map(lambda i: MIRROR_LABEL_NAMES[int(i)])
    df = pd.DataFrame({"text": raw[text_col].astype(str), "label": labels.astype(str)})
    n_original = len(df)
    df["clean"] = df["text"].map(clean_text)
    df = df[df["clean"].str.len() > 0]
    n_non_empty = len(df)
    df = df.drop_duplicates(subset=["clean", "label"]).reset_index(drop=True)
    counts = {"original": n_original, "non_empty_after_cleaning": n_non_empty, "after_cleaning": len(df)}
    log(f"rows: {counts}")
    return df, counts


class Encoded(torch.utils.data.Dataset):
    def __init__(self, enc: dict, labels: np.ndarray) -> None:
        self.enc, self.labels = enc, labels

    def __len__(self) -> int:
        return len(self.labels)

    def __getitem__(self, i: int) -> dict:
        item = {k: v[i] for k, v in self.enc.items()}
        item["labels"] = int(self.labels[i])
        return item


@torch.no_grad()
def evaluate(model, loader) -> tuple[float, float, np.ndarray]:
    model.eval()
    total_loss, n, preds = 0.0, 0, []
    for batch in loader:
        out = model(**batch)
        total_loss += out.loss.item() * len(batch["labels"])
        n += len(batch["labels"])
        preds.append(out.logits.argmax(-1).numpy())
    model.train()
    preds_arr = np.concatenate(preds)
    labels = np.concatenate([b["labels"].numpy() for b in loader])
    return total_loss / n, float((preds_arr == labels).mean()), preds_arr


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--epochs", type=float, default=2.0)
    ap.add_argument("--evals-per-epoch", type=int, default=4)
    ap.add_argument("--benchmark", action="store_true", help="time 20 training steps and exit")
    args = ap.parse_args()

    set_seed(SEED)
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    df, counts = load_data()

    classes = sorted(df["label"].unique())  # LabelEncoder order
    assert len(classes) == 13, classes
    y = df["label"].map({c: i for i, c in enumerate(classes)}).to_numpy()
    idx = np.arange(len(df))
    tr, rest = train_test_split(idx, test_size=0.2, stratify=y, random_state=SEED)
    va, te = train_test_split(rest, test_size=0.5, stratify=y[rest], random_state=SEED)
    log(f"split train/val/test = {len(tr)}/{len(va)}/{len(te)}")

    tok = AutoTokenizer.from_pretrained(BASE_MODEL)
    texts = df["clean"].tolist()

    def make(ids: np.ndarray, shuffle: bool, bs: int) -> DataLoader:
        enc = tok([texts[i] for i in ids], truncation=True, max_length=MAX_LEN)
        ds = Encoded(enc, y[ids])
        g = torch.Generator().manual_seed(SEED)
        return DataLoader(ds, batch_size=bs, shuffle=shuffle, generator=g, collate_fn=DataCollatorWithPadding(tok))

    train_dl = make(tr, True, TRAIN_BATCH)
    val_dl = make(va, False, EVAL_BATCH)
    test_dl = make(te, False, EVAL_BATCH)

    model = AutoModelForSequenceClassification.from_pretrained(
        BASE_MODEL,
        num_labels=len(classes),
        id2label=dict(enumerate(classes)),
        label2id={c: i for i, c in enumerate(classes)},
    )
    no_decay = ("bias", "LayerNorm.weight")
    params = [
        {"params": [p for n, p in model.named_parameters() if not n.endswith(no_decay)], "weight_decay": WEIGHT_DECAY},
        {"params": [p for n, p in model.named_parameters() if n.endswith(no_decay)], "weight_decay": 0.0},
    ]
    optim = torch.optim.AdamW(params, lr=LR)
    steps_per_epoch = len(train_dl)
    total_steps = math.ceil(args.epochs * steps_per_epoch)
    sched = get_linear_schedule_with_warmup(optim, num_warmup_steps=0, num_training_steps=total_steps)
    eval_every = max(1, steps_per_epoch // args.evals_per_epoch)
    log(f"steps/epoch={steps_per_epoch} total={total_steps} eval_every={eval_every} threads={torch.get_num_threads()}")

    model.train()
    history = {"epoch": [], "accuracy": [], "val_accuracy": [], "loss": [], "val_loss": []}
    best_acc, best_epoch = -1.0, None
    run_loss = run_correct = run_n = 0
    step, t0 = 0, time.time()
    done = False
    while not done:
        for batch in train_dl:
            out = model(**batch)
            out.loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optim.step()
            sched.step()
            optim.zero_grad()
            step += 1
            bs = len(batch["labels"])
            run_loss += out.loss.item() * bs
            run_correct += int((out.logits.argmax(-1) == batch["labels"]).sum())
            run_n += bs

            if args.benchmark and step == 20:
                per_step = (time.time() - t0) / 20
                log(f"benchmark: {per_step:.2f} s/step -> ~{per_step * steps_per_epoch / 60:.0f} min/epoch")
                return
            if step % 50 == 0:
                el = time.time() - t0
                log(f"step {step}/{total_steps} loss={run_loss / run_n:.4f} acc={run_correct / run_n:.4f} "
                    f"elapsed={el / 60:.1f}m eta={el / step * (total_steps - step) / 60:.1f}m")
            # Evaluate every `eval_every` steps; the final evaluation absorbs any leftover steps so the
            # history never ends with a near-empty window.
            if (step % eval_every == 0 and total_steps - step >= eval_every) or step == total_steps:
                val_loss, val_acc, _ = evaluate(model, val_dl)
                ep = round(step / steps_per_epoch, 2)
                history["epoch"].append(ep)
                history["loss"].append(round(run_loss / run_n, 4))
                history["accuracy"].append(round(run_correct / run_n, 4))
                history["val_loss"].append(round(val_loss, 4))
                history["val_accuracy"].append(round(val_acc, 4))
                log(f"eval @ epoch {ep}: train_loss={run_loss / run_n:.4f} train_acc={run_correct / run_n:.4f} "
                    f"val_loss={val_loss:.4f} val_acc={val_acc:.4f}")
                run_loss = run_correct = run_n = 0
                if val_acc > best_acc:
                    best_acc, best_epoch = val_acc, ep
                    model.save_pretrained(CHECKPOINT)
                    tok.save_pretrained(CHECKPOINT)
                    log(f"  new best (val_acc={val_acc:.4f}) saved")
            if step >= total_steps:
                done = True
                break

    train_minutes = (time.time() - t0) / 60
    log(f"training done in {train_minutes:.1f} min; best val_acc={best_acc:.4f} at epoch {best_epoch}")

    model = AutoModelForSequenceClassification.from_pretrained(CHECKPOINT)
    test_loss, test_acc, preds = evaluate(model, test_dl)
    y_true = y[te]
    rep = classification_report(y_true, preds, labels=list(range(len(classes))), target_names=classes,
                                output_dict=True, zero_division=0)
    log(f"TEST accuracy={test_acc:.4f} macro_f1={rep['macro avg']['f1-score']:.4f} "
        f"weighted_f1={rep['weighted avg']['f1-score']:.4f}")

    OUT_MODEL.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(OUT_MODEL)
    tok.save_pretrained(OUT_MODEL)
    OUT_CLASSES.write_text(json.dumps(classes), encoding="utf-8")

    r4 = lambda v: round(float(v), 4)  # noqa: E731
    metrics = {
        "model": "DistilBERT (re-trained for this demo)",
        "source": "Measured on this deployment's held-out test split by training/train_text_model.py "
                  f"on {date.today().isoformat()}.",
        "classes": classes,
        "dataset": {"original": counts["original"], "after_cleaning": counts["after_cleaning"],
                    "train": int(len(tr)), "val": int(len(va)), "test": int(len(te))},
        "display": {"accuracy_decimals": 2},
        "overall": {
            "accuracy": r4(accuracy_score(y_true, preds)),
            "loss": r4(test_loss),
            "macro_precision": r4(rep["macro avg"]["precision"]),
            "macro_recall": r4(rep["macro avg"]["recall"]),
            "macro_f1": r4(rep["macro avg"]["f1-score"]),
            "weighted_f1": r4(rep["weighted avg"]["f1-score"]),
            "evaluated_samples": int(len(te)),
        },
        "per_class": [{"label": c, "precision": r4(rep[c]["precision"]), "recall": r4(rep[c]["recall"]),
                       "f1": r4(rep[c]["f1-score"]), "support": int(rep[c]["support"])} for c in classes],
        "confusion_matrix": confusion_matrix(y_true, preds, labels=list(range(len(classes)))).tolist(),
        "training_history": history,
        "notes": {
            "best_epoch": best_epoch,
            "lr": LR,
            "weight_decay": WEIGHT_DECAY,
            "max_len": MAX_LEN,
            "batch_size": f"{TRAIN_BATCH} / {EVAL_BATCH}",
            "fp16": False,
            "hardware": "CPU",
            "epochs": args.epochs,
            "train_minutes": round(train_minutes, 1),
            "dataset_source": "https://huggingface.co/datasets/tasksource/crowdflower (config text_emotion)",
            "deviations": "CPU and fp32 instead of Tesla T4 and fp16; far fewer epochs; exact duplicates "
                          "(same cleaned text and label) removed before splitting.",
        },
        "architecture": {"framework": "PyTorch + Hugging Face Transformers", "base_model": BASE_MODEL},
    }
    OUT_METRICS.write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    card = {
        "provenance": "reproduction",
        "name": "DistilBERT re-trained for this demo (13 classes)",
        "short_name": "DistilBERT (re-trained)",
        "summary": "Fine-tuned for this website by re-running the project's documented pipeline on the public "
                   "CrowdFlower 'Emotion in Text' tweets. It is NOT the project's original checkpoint, so its "
                   "measured accuracy differs from the figures reported in the paper.",
        "architecture": "distilbert-base-uncased (6 transformer blocks, 768-d) + sequence-classification head",
        "preprocessing": "clean_text (spec 4.2) → WordPiece tokenizer, truncation at 128 tokens",
        "training_data": "CrowdFlower 'Emotion in Text' (tasksource/crowdflower, text_emotion)",
        "source_url": "https://huggingface.co/distilbert-base-uncased",
        "license": "Apache-2.0 (base model)",
        "measured_metrics": {"test_accuracy": metrics["overall"]["accuracy"],
                             "macro_f1": metrics["overall"]["macro_f1"],
                             "weighted_f1": metrics["overall"]["weighted_f1"],
                             "test_samples": int(len(te)),
                             "source": "backend/metrics/text_metrics_deployed.json"},
    }
    (OUT_MODEL / "model_card.json").write_text(json.dumps(card, indent=2), encoding="utf-8")
    log(f"exported model to {OUT_MODEL} and metrics to {OUT_METRICS}")


if __name__ == "__main__":
    main()
