@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 run_local.py
) else (
  python run_local.py
)
if errorlevel 1 (
  echo Python 3 not available. Opening index.html for manual IRData selection.
  start "" "%~dp0index.html"
)
