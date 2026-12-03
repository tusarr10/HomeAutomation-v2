@echo off
echo ==============================================================================
echo   SmartHome Central Server Web - Isolated Test Server
echo   Port: 9360 (Isolated from live central server on 9100)
echo ==============================================================================
echo.
echo   [1] Test ES Modular Version: http://localhost:9360/test.html
echo   [2] Test Bundled Version:    http://localhost:9360/test-bundle.html
echo.
echo   Press Ctrl+C to stop the test server anytime.
echo ==============================================================================
python -m http.server 9360 --directory public
