# Central Server Frontend - Modular Architecture

## Overview
The Central Server frontend JavaScript has been refactored from the 14,217-line monolith (`public/assets/app.js`) into a feature-driven, layered ES module structure without altering the live `index.html` or `assets/app.js`.

## Directory Layout
- `public/js/app.js` — Main ES module entry point & bootstrapper
- `public/js/core/` — `config.js`, `state.js`, `event-bus.js`, `lifecycle.js`
- `public/js/api/` — `http-client.js`, `auth-api.js`, `devices-api.js`, `rooms-api.js`, `sync-api.js`
- `public/js/services/` — `auth.service.js`, `websocket.service.js`, `realtime.service.js`
- `public/js/shared/` — `dom.js`, `formatters.js`, `modal.js`, `toast.js`
- `public/js/features/` — 19 domain-isolated modules (`dashboard`, `devices`, `relays`, `rooms-homes`, `sensors`, `automation`, `breaker`, `firmware`, `telemetry`, `events`, `notifications`, `network`, `users`, `littlefs`, `config-sync`, `commands`, `database`, `settings`, `logs`)
- `public/js/compatibility/legacy-globals.js` — Window/state bindings for inline HTML handlers
- `public/js/dist/app.bundle.js` — Compiled IIFE bundle via `esbuild`

## Testing Without Affecting Live Production
1. Run `central-server\start_test_server.bat` (serves `public/` on port `9360`)
2. Open:
   - `http://localhost:9360/test.html` (ES Modules)
   - `http://localhost:9360/test-bundle.html` (Compiled Bundle)

## Re-bundling & Restore Points
- Rebuild bundle: `central-server\bundle_web.bat`
- Pre-refactor backup: `central-server\public_backup_pre_refactor\`
- Git tag: `backup-pre-central-js-refactor-20261204`
