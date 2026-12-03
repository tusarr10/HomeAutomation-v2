@echo off
echo ============================================================
echo   Bundling Modular JavaScript (ES Modules -^> Bundle)
echo ============================================================
npx esbuild web/js/app.js --bundle --minify --outfile=web/js/dist/app.bundle.js --format=iife
if %ERRORLEVEL% EQU 0 (
  echo [SUCCESS] Bundle updated at web\js\dist\app.bundle.js
) else (
  echo [ERROR] Bundling failed. Check error output above.
)
