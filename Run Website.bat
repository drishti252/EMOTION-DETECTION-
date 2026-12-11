@echo off
rem ============================================================================
rem  EmotionLens - Run Website
rem  Double-click to start the backend (port 8000) and the website (port 5173)
rem  in two windows, wait for the models to load, then open the browser.
rem  To stop the website, close the two server windows.
rem ============================================================================
title EmotionLens - Run Website
cd /d "%~dp0"

if not exist "backend\.venv\Scripts\python.exe" goto missing
if not exist "frontend\node_modules\vite\bin\vite.js" goto missing
where node >nul 2>nul
if errorlevel 1 goto missing

echo.
echo  EmotionLens - starting the website
echo  ----------------------------------

rem ---- Backend (FastAPI + models): start it unless it is already running
curl -s -o nul --max-time 3 http://127.0.0.1:8000/api/health
if errorlevel 1 (
  echo  Starting the backend window...
  start "EmotionLens backend (port 8000)" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python -m uvicorn app.main:app --port 8000"
) else (
  echo  The backend is already running.
)

rem ---- Website (Vite dev server): start it unless port 5173 is already in use
netstat -ano | findstr /r /c:":5173 .*LISTENING" >nul
if errorlevel 1 (
  echo  Starting the website window...
  rem Same as "npm run dev", but works even when npm.cmd is missing.
  start "EmotionLens website (port 5173)" cmd /k "cd /d "%~dp0frontend" && node node_modules\vite\bin\vite.js"
) else (
  echo  The website is already running.
)

echo.
echo  Loading the AI models. This takes about 30-60 seconds...
set /a tries=0
:wait
set /a tries+=1
curl -s -o nul --max-time 3 http://127.0.0.1:8000/api/health
if not errorlevel 1 goto ready
if %tries% geq 120 goto slow
ping -n 3 127.0.0.1 >nul
goto wait

:slow
echo  The backend is taking longer than usual. Opening the website anyway;
echo  the status pill turns green when the models are ready.

:ready
echo  Opening http://localhost:5173 in your browser.
start "" "http://localhost:5173/"
ping -n 4 127.0.0.1 >nul
exit /b 0

:missing
echo.
echo  The dependencies are not installed yet.
echo  Double-click "Download all the dependencies" first, then run this again.
echo.
pause
exit /b 1
