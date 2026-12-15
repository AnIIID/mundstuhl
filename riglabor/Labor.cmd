@echo off
setlocal
cd /d "%~dp0.."
set "ANALYSE=_tools\venv\Scripts\python.exe"
set "ENCODER=D:\Projekte\ACC Tauri\output\qwen3-tts-spike\.venv\Scripts\python.exe"
set "OPTION="
if exist "%ENCODER%" if exist "%USERPROFILE%\.cache\huggingface\hub\models--openai--whisper-base\refs\main" set OPTION=--encoder "%ENCODER%"
if "%~1"=="" (
    "%ANALYSE%" -I riglabor\labor.py %OPTION% --audio audio\qwen-de-a.wav
) else (
    "%ANALYSE%" -I riglabor\labor.py %OPTION% %*
)
if errorlevel 1 (
    echo Versuch fehlgeschlagen. Hinweise stehen oben.
    pause
    exit /b 1
)
start "" "%~dp0index.html"
