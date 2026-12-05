@echo off
echo ============================================================
echo   Central Server - Bundling Modular JS (ES Modules -^> IIFE)
echo ============================================================
npx esbuild public/js/app.js --bundle --outfile=public/js/dist/app.bundle.js --format=iife
if %ERRORLEVEL% EQU 0 (
  echo [SUCCESS] Bundle updated at public\js\dist\app.bundle.js
) else (
  echo [ERROR] Bundling failed. Check error output above.
)
