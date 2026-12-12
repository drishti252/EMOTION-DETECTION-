"""Assemble the Hugging Face Space folder (deploy/.space/) from the project.

  backend/.venv/Scripts/python deploy/build_space.py            # build the frontend + stage everything
  backend/.venv/Scripts/python deploy/build_space.py --skip-web # reuse an existing frontend/dist

Then upload it (see README "Deploying to Hugging Face Spaces").
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STAGE = ROOT / "deploy" / ".space"
BACKEND = ROOT / "backend"
TEXT_MODEL = BACKEND / "models" / "text_distilbert"
TEXT_CLASSES = BACKEND / "models" / "text_label_classes.json"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-web", action="store_true", help="do not rebuild the frontend")
    ap.add_argument("--allow-interim", action="store_true", help="allow an interim (not final) text checkpoint")
    args = ap.parse_args()

    if not (TEXT_MODEL / "config.json").exists() or not TEXT_CLASSES.exists():
        sys.exit("Text model missing: backend/models/text_distilbert/ and text_label_classes.json are required.")
    card = json.loads((TEXT_MODEL / "model_card.json").read_text(encoding="utf-8")) if (TEXT_MODEL / "model_card.json").exists() else {}
    if "test_accuracy" not in card.get("measured_metrics", {}) and not args.allow_interim:
        sys.exit("The text model is an interim checkpoint (no measured test accuracy yet). Wait for training to finish, or pass --allow-interim.")

    if not args.skip_web:
        print("building frontend ...")
        subprocess.run("npm run build", cwd=ROOT / "frontend", shell=True, check=True)
    dist = ROOT / "frontend" / "dist"
    if not (dist / "index.html").exists():
        sys.exit("frontend/dist is missing; run without --skip-web.")

    if STAGE.exists():
        shutil.rmtree(STAGE)
    ignore = shutil.ignore_patterns("__pycache__", "*.pyc", ".pytest_cache")
    shutil.copytree(BACKEND / "app", STAGE / "backend" / "app", ignore=ignore)
    shutil.copytree(BACKEND / "metrics", STAGE / "backend" / "metrics")
    shutil.copy2(BACKEND / "requirements.txt", STAGE / "backend" / "requirements.txt")
    (STAGE / "backend" / "models").mkdir(parents=True)
    shutil.copytree(TEXT_MODEL, STAGE / "backend" / "models" / "text_distilbert")
    shutil.copy2(TEXT_CLASSES, STAGE / "backend" / "models" / "text_label_classes.json")
    (STAGE / "scripts").mkdir()
    shutil.copy2(ROOT / "training" / "download_face_model.py", STAGE / "scripts" / "download_face_model.py")
    shutil.copytree(dist, STAGE / "frontend_dist")
    shutil.copy2(ROOT / "deploy" / "Dockerfile", STAGE / "Dockerfile")
    shutil.copy2(ROOT / "deploy" / "space_README.md", STAGE / "README.md")

    size = sum(p.stat().st_size for p in STAGE.rglob("*") if p.is_file())
    print(f"staged {STAGE} ({size / 1e6:.0f} MB)")


if __name__ == "__main__":
    main()
