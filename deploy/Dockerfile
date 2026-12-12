# EmotionLens: one container serving the website and the API (Hugging Face Spaces, Docker SDK).
# Build context = the staging folder produced by deploy/build_space.py.
FROM python:3.10-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/tmp/hf-cache \
    PORT=7860 \
    MOCK_MODE=auto \
    FRONTEND_DIST=/home/user/app/frontend_dist

# Runtime libraries needed by opencv-python-headless and PyTorch.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libglib2.0-0 libgomp1 \
 && rm -rf /var/lib/apt/lists/*

# Hugging Face Spaces run containers as uid 1000.
RUN useradd -m -u 1000 user
USER user
ENV PATH="/home/user/.local/bin:$PATH"
WORKDIR /home/user/app

# CPU-only PyTorch (the default wheel bundles ~2.5 GB of CUDA libraries). Versions match local testing.
COPY --chown=user backend/requirements.txt backend/requirements.txt
RUN pip install --user --index-url https://download.pytorch.org/whl/cpu torch==2.14.0 torchvision==0.29.1 \
 && pip install --user -r backend/requirements.txt transformers==5.17.0

# Substitute facial model, pinned revision (fetched at build time instead of being uploaded).
COPY --chown=user scripts/download_face_model.py scripts/download_face_model.py
RUN python scripts/download_face_model.py

COPY --chown=user backend/ backend/
COPY --chown=user frontend_dist/ frontend_dist/

EXPOSE 7860
CMD ["sh", "-c", "exec uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT}"]
