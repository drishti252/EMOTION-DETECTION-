@echo off
rem Starts the EmotionLens backend and frontend in two windows, then opens the website.
rem Close the two server windows to stop the site.
cd /d "%~dp0"

if not exist "backend\.venv\Scripts\python.exe" (
  echo Backend virtual environment not found. See README.md, section "1. Backend".
  pause
  exit /b 1
)
if not exist "frontend\node_modules" (
  echo Installing frontend dependencies...
  pushd frontend && call npm install && popd
)

start "EmotionLens backend (port 8000)" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python -m uvicorn app.main:app --port 8000"
start "EmotionLens frontend (port 5173)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo Waiting for the models to load (about 30 seconds)...
set /a tries=0
:wait
set /a tries+=1
curl -s -o nul http://127.0.0.1:8000/api/health && goto ready
if %tries% geq 90 goto ready
timeout /t 2 /nobreak >nul
goto wait

:ready
start "" "http://localhost:5173/face"
