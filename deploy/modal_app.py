"""Deploy EmotionLens (website + API in one container) to Modal.

  cd frontend && npm run build          # refresh frontend/dist first
  modal deploy deploy/modal_app.py      # from the project root

The facial models are downloaded while the image builds (pinned revisions); the text model,
metrics, backend code and built frontend are uploaded from this folder. The container scales to
zero when idle, so the first visit after a quiet spell waits ~30-60 s while the models load.
"""

from __future__ import annotations

from pathlib import Path

import modal

ROOT = Path(__file__).resolve().parent.parent
SRV = "/srv/emotionlens"  # backend at SRV/backend, built site at SRV/frontend_dist

image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("libglib2.0-0", "libgomp1")  # runtime libraries for opencv-python-headless and PyTorch
    # CPU-only PyTorch (the default wheel bundles GBs of CUDA). Versions match local testing.
    .pip_install("torch==2.14.0", "torchvision==0.29.1", index_url="https://download.pytorch.org/whl/cpu")
    .pip_install_from_requirements(str(ROOT / "backend" / "requirements.txt"))
    .pip_install("transformers==5.17.0")
    # Facial ensemble (ViT + BEiT-Large), fetched at build time: writes SRV/backend/models/face_*.
    .add_local_file(ROOT / "training" / "download_face_model.py", f"{SRV}/scripts/download_face_model.py", copy=True)
    .run_commands(f"python {SRV}/scripts/download_face_model.py")
    .env({
        "MOCK_MODE": "auto",
        "WARMUP": "1",
        "HF_HOME": "/tmp/hf-cache",
        "FRONTEND_DIST": f"{SRV}/frontend_dist",
    })
    .add_local_dir(ROOT / "backend" / "app", f"{SRV}/backend/app", ignore=["__pycache__", "*.pyc"])
    .add_local_dir(ROOT / "backend" / "metrics", f"{SRV}/backend/metrics")
    .add_local_dir(ROOT / "backend" / "models" / "text_distilbert", f"{SRV}/backend/models/text_distilbert")
    .add_local_file(ROOT / "backend" / "models" / "text_label_classes.json", f"{SRV}/backend/models/text_label_classes.json")
    .add_local_dir(ROOT / "frontend" / "dist", f"{SRV}/frontend_dist")
)

app = modal.App("emotionlens", image=image)


@app.function(cpu=2.0, memory=6144, timeout=600, scaledown_window=300, max_containers=2)
@modal.concurrent(max_inputs=8)
@modal.asgi_app(label="emotionlens")
def web():
    import sys

    sys.path.insert(0, f"{SRV}/backend")
    from app.main import app as fastapi_app  # the backend package, not this Modal app

    return fastapi_app
