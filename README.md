# EmotionLens: Multimodal Emotion Detection Using Facial Images and Text

Web application for the Manav Rachna University research project by **Drishti & Gunjan**
(guide: **Dr. Roshi Saxena**, Mr. Ashish Rai co-author: **Dr. Urmila Pilania**).

It serves two **independent** models:

| | Facial branch | Text branch |
|---|---|---|
| Model | Custom CNN (TensorFlow / Keras) | Fine-tuned DistilBERT (PyTorch + Transformers) |
| Classes | 7: angry, disgust, fear, happy, neutral, sad, surprise | 13: anger, boredom, empty, enthusiasm, fun, happiness, hate, love, neutral, relief, sadness, surprise, worry |
| Input | Face image → RGB 224×224, /255 | Text → cleaned, tokenised (max 128) |

There is **no fused multimodal model**.

> Research prototype for educational purposes. Not a medical or psychological diagnostic tool.

---

## Build status

| Phase | Scope | Status |
|---|---|---|
| 1 | Scaffold, `/api/health`, `/api/metrics/*`, MOCK_MODE, navbar, footer, health pill | ✅ Done |
| 2 | Facial prediction API + `/face` dashboard (upload, webcam, auto-crop, analytics) | ✅ Done |
| 3 | Text prediction API + `/text` dashboard | ⏳ Next (text model re-training in progress) |
| 4 | Home and Research pages | ⏳ |
| 5 | Optional extras (the Compare page was built, then removed at the team's request) | — |
| 6 | Polish, accessibility, full docs | ⏳ |

---

## Quick start (Windows)

Two double-click files in the project folder:

| File | What it does |
|---|---|
| **Download all the dependencies** | One-time setup on a new computer: checks Python 3.10+ and Node.js, creates `backend\.venv`, installs the backend and AI packages, downloads the face models and installs the website packages. Safe to run again; finished steps are skipped. |
| **Run Website** | Starts the backend (port 8000) and the website (port 5173) in two windows, waits for the models to load, then opens <http://localhost:5173>. If the site is already running it just opens the browser. Close the two windows to stop it. |

The trained text model (`backend\models	ext_distilbert`) cannot be downloaded: copy it from the original computer or re-train it (see "Models used in this build").

## Requirements

- Python **3.10+**
- Node.js **20.19+** (tested with Node 25)
- Windows, macOS or Linux

## 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows (PowerShell):   .venv\Scripts\Activate.ps1
# Windows (cmd):          .venv\Scripts\activate.bat
# macOS / Linux:          source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

`requirements.txt` holds everything needed for **demo mode** and the tests. For **real inference**,
also install the ML runtimes (PyTorch CPU + Transformers, about 1 GB):

```bash
pip install -r requirements-ml.txt
python ../training/download_face_model.py     # substitute facial model, ~340 MB (see "Models" below)
```

The first start takes 20–30 s while the models load and warm up.

API docs (Swagger UI): <http://127.0.0.1:8000/docs>

## 2. Frontend (React + Vite)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. The dev server proxies `/api` to the backend on port 8000.

## 3. Tests

```bash
cd backend
.venv\Scripts\python -m pytest        # Windows
.venv/bin/python -m pytest            # macOS / Linux
```

---

## Models used in this build (important for presentations)

The research team's trained weights (`face_cnn.keras`, the original DistilBERT checkpoint) were not
available when this website was built. So that the site can still make real predictions, it uses
stand-ins, and it labels them everywhere they appear: the navbar pill, a banner on each dashboard,
a badge on every result, and the "Live model" card.

| Branch | Live model | Provenance | Its own accuracy |
|---|---|---|---|
| Facial | [`trpakov/vit-face-expression`](https://huggingface.co/trpakov/vit-face-expression): ViT-base fine-tuned on FER-2013, same 7 labels, Apache-2.0 | **substitute**: a different public model, not the project CNN | 71.16% on FER-2013 test (reported by its author) |
| Text | DistilBERT re-trained by `training/train_text_model.py` on the CrowdFlower "Emotion in Text" tweets, following the project's documented pipeline | **reproduction**: same recipe, not the original checkpoint | measured on its own held-out split; written to `backend/metrics/text_metrics_deployed.json` |

The **Model performance** sections always show the figures reported in the project paper
(`backend/metrics/*_metrics.json`), with a note that they describe the project models, not the
stand-ins. Dropping the project's own files into `backend/models/` switches the site back to them
automatically. The Keras CNN takes priority over the substitute, and a folder without a
`model_card.json` is treated as the project model.

Reproduce the stand-ins:

```bash
backend/.venv/Scripts/python training/download_face_model.py         # facial substitute (pinned revision)
backend/.venv/Scripts/python training/train_text_model.py --epochs 3  # text reproduction (~2.5 h on a laptop CPU)
```

## Model files and MOCK_MODE

Copy the artefacts exported from the training notebooks into `backend/models/`
(details in [backend/models/README.md](backend/models/README.md)):

```
backend/models/face_cnn.keras          (or face_cnn.h5)
backend/models/face_class_indices.json
backend/models/text_distilbert/        (config.json, model.safetensors, tokenizer files)
backend/models/text_label_classes.json
```

Class order is always read from the two JSON files. The alphabetical defaults are used only
when a file is missing, and a warning is logged when that happens.

`MOCK_MODE` is set via an environment variable or `backend/.env` (see `backend/.env.example`):

| Value | Behaviour |
|---|---|
| `auto` (default) | Each model runs for real if its files load; otherwise that model is simulated. |
| `1` | Always simulate (demo mode), even when model files exist. |
| `0` | Never simulate; a model that cannot load returns `503 MODEL_NOT_LOADED`. |

Simulated predictions are deterministic (same input → same output). Every simulated response has
`"mock": true`, the navbar pill shows **Demo mode (mock)**, and dashboards show an amber
**"Demo mode: predictions are simulated"** banner. Restart the backend after copying model files.

## Evaluation metrics

Dashboards render `backend/metrics/face_metrics.json` and `backend/metrics/text_metrics.json`
(served by `GET /api/metrics/face` and `GET /api/metrics/text`). The initial values come from
the research paper (spec section 10). To show fresh results, overwrite these files with the notebook
export (spec Appendix 13.4). They are re-read on every request, so no restart is needed. The React
code contains no metric values.

The confusion matrices and training histories are `null` until they are exported, and the UI then
shows a placeholder instead of made-up values.

---

## Project structure

```
backend/
  app/
    main.py          FastAPI app, CORS, lifespan model loading, routes
    config.py        paths, MOCK_MODE, limits (env vars / .env)
    schemas.py       Pydantic response models
    errors.py        {"error": {code, message}} handlers
    model_base.py    shared load / mock-fallback / provenance logic
    face_model.py    Keras CNN or substitute ViT, Haar face crop, preprocessing, prediction
    text_model.py    DistilBERT loading, clean_text (prediction in phase 3)
    limits.py        request-size limits that keep uploads in memory
    mock.py          deterministic simulated probabilities
  models/            trained artefacts go here (not committed)
  metrics/           face_metrics.json, text_metrics.json
  tests/             pytest suite
  requirements.txt, requirements-ml.txt
training/
  download_face_model.py   fetches the substitute facial model (pinned revision)
  train_text_model.py      re-trains the 13-class text model with the documented pipeline
frontend/
  src/
    api/             typed fetch client + response types
    components/      layout, UI primitives, charts, face input/result
    context/         backend-health polling, in-memory session history
    data/            emotion colours/emoji, project details
    hooks/           useMetrics
    lib/             formatting and colour helpers
    pages/           Home, FaceDashboard, TextDashboard, Research
  tailwind.config.js design tokens (spec section 11)
  vite.config.ts     /api proxy → 127.0.0.1:8000
```

## Deploying to Hugging Face Spaces

In production, one container serves both the website and the API: FastAPI serves the built frontend
(`FRONTEND_DIST`) next to `/api`. The facial model is downloaded from Hugging Face while the image
builds (pinned revision); the text model is uploaded with the code.

```powershell
# 1. one-time: log in with a *write* token from https://huggingface.co/settings/tokens
backend\.venv\Scripts\hf.exe auth login

# 2. stage the Space (builds the frontend, copies backend, metrics and the text model)
backend\.venv\Scripts\python deploy\build_space.py

# 3. create the Space once, then upload (re-run steps 2-3 to redeploy)
backend\.venv\Scripts\hf.exe repos create <username>/emotionlens --type space --sdk docker --public
backend\.venv\Scripts\hf.exe upload <username>/emotionlens deploy\.space . --repo-type space
```

The Space builds itself (a few minutes) and is then available at
`https://<username>-emotionlens.hf.space`. Free Spaces sleep after about 48 hours without visitors and
wake up on the next visit, which takes a minute or two while the models load.

To run the production build locally without Docker:

```powershell
backend\.venv\Scripts\python deploy\build_space.py --skip-web   # after `npm run build`
$env:FRONTEND_DIST = "$PWD\frontend\dist"
backend\.venv\Scripts\python -m uvicorn app.main:app --app-dir backend --port 7860   # http://localhost:7860
```

## Implementation notes

- **Face auto-crop** follows spec 4.1: OpenCV Haar cascade on a greyscale copy, largest face, box
  expanded by 20% on each side and clamped to the image. Very large photos are downscaled for
  detection only. `opencv-python-headless` is pinned below 5.0 because 5.x no longer ships the
  cascade files.
- **EXIF orientation** is applied before cropping, so the face box matches the photo as the browser
  shows it. This has no effect on images without orientation metadata, such as webcam frames.
- **Webcam** frames are mirrored like the live preview, and the camera stops after capture, on tab
  change and on leaving the page.
- **Text cleaning** is the spec's `clean_text` (Appendix 13.2) unchanged. With the current
  `contractions` library, "can't" expands to "cannot" (the spec's example output shows "can not").

## Sample images

The four sample faces on the facial dashboard come from Wikimedia Commons (three CC0, one CC BY 2.0,
resized). Authors and links are in `frontend/public/samples/samples.json` and under "Image credits"
on the page.

## Privacy

Uploaded images and text are processed in memory only. They are never written to disk and never
logged. Starlette's multipart spooling threshold is raised above the upload limit, and oversized
bodies are rejected before parsing; a test checks that uploads never touch disk. Error responses
never echo request content. Session history lives in React state only (no localStorage).
