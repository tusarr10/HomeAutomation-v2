@echo off
setlocal
cd /d "%~dp0"
title SmartHome Node Flasher Web

echo ========================================================
echo   ⚡ Starting SmartHome Node Flasher Web Studio
echo   URL: http://127.0.0.1:8088
echo ========================================================
echo.

where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Python is not found in your PATH.
    pause
    exit /b 1
)

start http://127.0.0.1:8088
python node-flasher\main.py --web
pause
