@echo off
rem ============================================================================
rem  EmotionLens - Download all the dependencies
rem  One-time setup on a new computer. Needs an internet connection and about
rem  6 GB of free disk space; the first run takes roughly 10-30 minutes.
rem  Safe to run again: anything already installed is skipped.
rem ============================================================================
title EmotionLens - Download all the dependencies
cd /d "%~dp0"

echo.
echo  EmotionLens - downloading all the dependencies
echo  ==============================================
echo  This needs an internet connection and about 6 GB of free disk space.
echo  The first run can take 10-30 minutes. Please keep this window open.
echo.

rem ---- Check Python 3.10+ -----------------------------------------------------
set "PY="
python -c "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)" >nul 2>nul && set "PY=python"
if not defined PY py -3 -c "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)" >nul 2>nul && set "PY=py -3"
if not defined PY goto no_python
echo  Found Python:
%PY% --version

rem ---- Check Node.js -------------------------------------------------------------
where node >nul 2>nul
if errorlevel 1 goto no_node
rem Some Node.js installs lack npm.cmd; fall back to running npm-cli.js with node.
set "NPM=npm"
where npm.cmd >nul 2>nul
if not errorlevel 1 goto npm_ok
for %%N in (node.exe) do set "NODEDIR=%%~dp$PATH:N"
if not exist "%NODEDIR%node_modules\npm\bin\npm-cli.js" goto no_node
set NPM=node "%NODEDIR%node_modules\npm\bin\npm-cli.js"
:npm_ok
echo  Found Node.js:
node --version
echo.

rem ---- 1. Python virtual environment --------------------------------------------
if exist "backend\.venv\Scripts\python.exe" goto venv_ok
echo  [1/5] Creating the Python virtual environment...
%PY% -m venv backend\.venv
if errorlevel 1 goto failed
goto pip
:venv_ok
echo  [1/5] Python virtual environment already exists.

:pip
rem ---- 2. Backend packages ------------------------------------------------------
echo.
echo  [2/5] Installing the backend packages: FastAPI, OpenCV, Pillow and others...
backend\.venv\Scripts\python -m pip install --upgrade pip
if errorlevel 1 goto failed
backend\.venv\Scripts\python -m pip install -r backend\requirements.txt
if errorlevel 1 goto failed

rem ---- 3. AI packages --------------------------------------------------------------
echo.
echo  [3/5] Installing the AI packages: PyTorch and Transformers, about 1 GB...
backend\.venv\Scripts\python -m pip install -r backend\requirements-ml.txt
if errorlevel 1 goto failed

rem ---- 4. Facial emotion models ----------------------------------------------------
echo.
echo  [4/5] Downloading the facial emotion models, about 1.5 GB...
backend\.venv\Scripts\python training\download_face_model.py
if errorlevel 1 goto failed

rem ---- 5. Website packages -----------------------------------------------------------
echo.
echo  [5/5] Installing the website packages with npm...
pushd frontend
call %NPM% install
if errorlevel 1 (
  popd
  goto failed
)
popd

rem ---- Text model check ---------------------------------------------------------------
echo.
if exist "backend\models\text_distilbert\config.json" goto all_done
echo  NOTE: the text emotion model is missing from backend\models\text_distilbert.
echo  It was trained for this project and cannot be downloaded. Either copy the
echo  text_distilbert folder and text_label_classes.json from the original
echo  computer into backend\models, or re-create them with this command
echo  (about 3 hours on a laptop):
echo      backend\.venv\Scripts\python training\train_text_model.py --epochs 3
echo  Until then the text page runs in demo mode with simulated results.

:all_done
echo.
echo  ==============================================
echo  All the dependencies are installed.
echo  Double-click "Run Website" to start the website.
echo  ==============================================
echo.
if /i not "%~1"=="/nopause" pause
exit /b 0

:no_python
echo.
echo  Python 3.10 or newer was not found.
echo  Install it from https://www.python.org/downloads/
echo  and tick "Add python.exe to PATH" during setup, then run this again.
goto stop

:no_node
echo.
echo  Node.js was not found.
echo  Install the LTS version from https://nodejs.org/ then run this again.
goto stop

:failed
echo.
echo  Something went wrong. Read the message above, check your internet
echo  connection and free disk space, then run this file again.
echo  Steps that already finished are skipped next time.

:stop
echo.
if /i not "%~1"=="/nopause" pause
exit /b 1
