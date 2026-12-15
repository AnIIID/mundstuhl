@echo off
setlocal
cd /d "%~dp0..\.."
"_tools\venv\Scripts\python.exe" -I riglabor\bewegung\start.py --open
if errorlevel 1 pause
