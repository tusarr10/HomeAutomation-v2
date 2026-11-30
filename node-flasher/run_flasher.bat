@echo off
setlocal
cd /d "%~dp0"
title SmartHome Node Flasher

where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Python is not found in your PATH.
    pause
    exit /b 1
)

python -c "import serial, esptool" >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo Installing dependencies...
    python -m pip install -r requirements.txt
)

python main.py
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] The flasher exited with an error code (%ERRORLEVEL%).
    pause
)
exit /b 0
