# Relay Server Frontend - Modular Architecture

## Overview
The frontend JavaScript has been refactored from a 14,738-line monolith (`assets/app.js`) into a clean, feature-driven, layered modular structure following clean frontend architecture principles.

---

## Directory Layout

```text
relay-server/web/
│
├── index.html                   # Production HTML entry (points to assets/app.js)
├── test.html                    # Test page for Native ES Modules (/js/app.js)
├── test-bundle.html             # Test page for Bundled Version (/js/dist/app.bundle.js)
│
├── assets/
│   ├── css/
│   ├── logo.svg
│   └── app.js                   # Original live production bundle (preserved)
│
└── js/
    ├── app.js                   # Main application entry point & bootstrapper
    │
    ├── core/
    │   ├── config.js            # API_BASE, WS reconnect intervals, polling timers
    │   ├── state.js             # Reactive centralized application state store
    │   ├── event-bus.js         # Pub/Sub event bus for inter-module decoupling
    │   └── lifecycle.js         # SPA routing, view switching & lifecycle boot
    │
    ├── api/
    │   ├── http-client.js       # Fetch client with Bearer auth & 401 interceptor
    │   ├── auth-api.js          # Authentication endpoint methods
    │   ├── devices-api.js       # Device fleet endpoint methods
    │   ├── rooms-api.js         # Rooms & homes endpoint methods
    │   └── sync-api.js          # Configuration sync endpoint methods
    │
    ├── services/
    │   ├── auth.service.js      # Session handling, login/logout, password change
    │   ├── websocket.service.js # Live WebSocket engine, status & event dispatch
    │   ├── realtime.service.js  # Realtime IR & telemetry listener handlers
    │   └── notification.service.js # Notification polling & badge counters
    │
    ├── shared/
    │   ├── dom.js               # DOM query selectors ($, $$) & manipulation helpers
    │   ├── formatters.js        # formatBytes, formatUptime, formatPinBadge, timeAgo, escapeHtml
    │   ├── modal.js             # openModal, closeModal utilities
    │   └── toast.js             # showToast notification alerts
    │
    ├── features/                # Domain-isolated modules
    │   ├── dashboard/           # Overview, server metrics & quick relays
    │   ├── devices/             # Device discovery scanner, node cards, reboot
    │   ├── relays/              # Relay switches, multi-view & pin matrix
    │   ├── rooms-homes/         # Rooms/homes cards & 3D isometric room visualizer
    │   ├── sensors/             # Sensor classification & telemetry
    │   ├── automation/          # Automation rule editor & scenes
    │   ├── breaker/             # Tuya Smart Circuit Breaker integration
    │   ├── firmware/            # LTS OTA catalog, wizard, backups & guides
    │   ├── telemetry/           # Streaming telemetry charts
    │   ├── events/              # System events log
    │   ├── notifications/       # Notification center
    │   ├── network/             # Network diagnostics & Wi-Fi scanner
    │   ├── users/               # RBAC user administration & permissions
    │   ├── littlefs/            # LittleFS embedded filesystem manager
    │   ├── config-sync/         # Device config synchronization engine
    │   ├── commands/            # Command center & ACK tracker
    │   ├── database/            # Database stats & maintenance
    │   ├── settings/            # System preferences & auto-sync poller
    │   ├── logs/                # Audit trail & log viewer
    │   └── system-api/          # Developer API testing hub & documentation
    │
    ├── compatibility/
    │   └── legacy-globals.js    # Bridges module exports to window.* for inline HTML onclick handlers
    │
    └── dist/
        └── app.bundle.js        # High-performance compiled bundle (generated via esbuild)
```

---

## How to Test Without Affecting Production

The live server runs on port `9200` using `index.html`. 
To verify the refactored code without touching production:

1. Double-click or run:
   ```cmd
   .\start_test_server.bat
   ```
2. Open in your browser:
   - **ES Modules (Modern):** [http://localhost:9350/test.html](http://localhost:9350/test.html)
   - **Compiled Bundle:** [http://localhost:9350/test-bundle.html](http://localhost:9350/test-bundle.html)

---

## How to Re-bundle

Whenever you make changes to files inside `web/js/`, rebuild the bundle by running:
```cmd
.\bundle_web.bat
```
*(Runs in under 35 milliseconds using `esbuild`).*

---

## Restore Points & Backups

- Full pre-refactor backup saved at: `relay-server/web_backup_pre_refactor/`
- Git restore tag created: `backup-pre-js-refactor-20261127`
- Original `index.html` and `assets/app.js` left intact for zero risk.
