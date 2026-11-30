@echo off
echo ==============================================================================
echo   SmartHome Relay Web - Isolated Test Server
echo   Port: 9350 (Isolated from live server on 9200)
echo ==============================================================================
echo.
echo   [1] Test ES Modular Version: http://localhost:9350/test.html
echo   [2] Test Bundled Version:    http://localhost:9350/test-bundle.html
echo.
echo   Press Ctrl+C to stop the test server anytime.
echo ==============================================================================
python -m http.server 9350 --directory web
