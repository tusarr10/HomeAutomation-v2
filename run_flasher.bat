@echo off
setlocal
cd /d "%~dp0"
title SmartHome Node Flasher

echo ========================================================
echo   ⚡ Starting SmartHome Node Flasher & Serial Studio
echo ========================================================
echo.

where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Python is not found in your PATH.
    echo Please install Python 3.9+ from https://python.org or the Microsoft Store.
    echo.
    pause
    exit /b 1
)

python -c "import serial, esptool" >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo Installing required packages (pyserial, esptool)...
    python -m pip install -r node-flasher\requirements.txt
)

echo Launching Desktop GUI Flasher...
python node-flasher\main.py
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] The flasher exited with an error code (%ERRORLEVEL%).
    pause
)

exit /b 0
