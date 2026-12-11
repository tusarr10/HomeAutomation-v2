# Relay Server Feature Documentation & Actionable Roadmap (`relay-server/`)

> **Binary:** `smarthome-edge` (Go native static binary, ARM64 OpenWrt & AMD64 Windows)  
> **Role:** Complete Autonomous SmartHome Server on Edge Router (MediaTek Filogic 830 MT7986A Jio AX6000), embedded pure-Go SQLite database (`fleet_edge.db`), full 17-view Web UI (Port 9200), dedicated Mobile APIs (`/api/v1/mobile/*`), direct Tuya socket bridge (Port 6668), and two-way upstream Central Server sync.  
> **Current Version:** v1.2.0  
> **Status:** All core edge broker, database, web dashboard, mobile API, and sync modules are 100% complete & verified.

---

## 1. Feature Documentation: Implemented Edge Server Capabilities

### 1.1 Embedded Pure-Go SQLite Database (`internal/db/fleet_edge.db`)
- **Zero CGO Dependency (`CGO_ENABLED=0`):**
  - 100% portable across Linux ARM64 (OpenWrt) and Windows AMD64.
  - Schema tables mirroring Central Server: `nodes`, `relays`, `relay_events`, `sensors`, `telemetry_logs`, `audit_logs`, `system_events`, `notifications`, `automations`, `firmware`, `users`, `roles`, `permissions`, `homes`, `rooms`, `tuya_devices`, `system_settings`, `offline_sync_spool`, `energy_history`, and `energy_settings`.
- **Lean RAM Footprint:**
  - Enforced `PRAGMA cache_size = -2000` (2 MB cache) and WAL journal mode.
  - Total binary resident memory: ~28 MB on ARM64 OpenWrt router.
- **Autonomous Seed Initialization:**
  - Pre-seeds superuser (`admin`/`admin123`), default home (`Primary Residence`), rooms (`Living Room`, `Master Bedroom`), and smart circuit breaker device.

---

### 1.2 Full 17-Module Web Dashboard (Port 9200) & PWA Parity
- **Independent Local Web Dashboard:**
  - Complete SPA frontend embedded directly in Relay Server: Overview, Relays (Grid & Matrix), Nodes, Automations, Schedules, Energy Monitor, Tuya Smart Breaker, Security, LittleFS file manager, Device Config Sync, Audit Logs, and User Management.
  - Functions 100% autonomously: if the Central Server is unreachable or powered down, Relay Server continues serving the UI and handling local home automation without degradation.
- **PWA & Mobile Optimization:**
  - Mobile responsive drawer navigation (`☰`) for smartphone and tablet viewports.
  - Standalone PWA installability with offline service worker asset caching.
- **Verified Zero-Degradation UI Parity:**
  - Overview: Registered Nodes, Relay Channels, Connected Sensors, Port 2000 TCP listener, Quick Relay Cards.
  - Rooms & Homes: Hierarchical grouping of nodes, relays, and appliances by room.
  - Sensors & Telemetry: Live AC RMS, DC voltage, and IR receiver codes.

---

### 1.3 High-Performance Mobile API Suite (`/api/v1/mobile/...`)
- `POST /api/v1/mobile/login`: Authenticates mobile app clients against SQLite database, returns session tokens.
- `GET /api/v1/mobile/bootstrap`: Ultra-fast single-roundtrip payload returning homes, rooms, nodes, relays, breaker metrics, and automations.
- `POST /api/v1/mobile/relays/:nodeId/:channelId/toggle`: Instant relay toggle (inverts state or applies target state).
- `POST /api/v1/mobile/relays/:nodeId/:channelId/state`: Explicit state write (`{ "state": 1 }`).
- `POST /api/v1/mobile/breaker/switch`: Instant contact trip/close (DP 108) with safety lockout verification.
- `GET /api/v1/mobile/status`: Lightweight health ping for mobile connection monitoring.
- `GET /api/v1/mobile/stream`: Server-Sent Events (SSE) live push stream emitting `pin_update`, `node_status`, `breaker_telemetry`.
- `GET /api/v1/mobile/rooms`: Room-centric aggregates with assigned channels for rapid mobile tab rendering.
- `POST /api/v1/mobile/automations/:id/trigger`: Instant scene/automation trigger from mobile shortcuts.

---

### 1.4 Sub-Millisecond Raw TCP NDJSON Gateway (Port 2000)
- Bidirectional TCP socket listener communicating directly with ESP8266, ESP32, and PCF8574 expansion boards with ACK tracking.
- Dual-path command dispatch: direct HTTP LAN push (<30ms) + queued TCP command fallback.

---

### 1.5 Two-Way Central Server Synchronization (`internal/syncer`)
- Live state push & configuration pull when Central Server is online.
- Reconnection reconciliation: automatically flushes spooled offline events, pushes live state snapshot, and updates local SQLite database.

---

### 1.6 Native Tuya Protocol v3.5 Direct Socket & Electrical Metrology
- Direct AES-128-ECB socket to Wi-Fi smart circuit breaker on port 6668.
- Real-time electrical telemetry polling (V, A, W, Hz, mA, °C), forward cumulative energy DP 101 (0.01 kWh resolution), and contactor control (DP 108).
- Strict software interlock safeguarding the breaker from accidental toggling during automation or batch operations.

---

## 2. Completed Milestones Checklist

- [x] **RS-1: Embedded Pure-Go SQLite Database (`fleet_edge.db`)** *(Verified on ARM64 & Windows)*
- [x] **RS-2: Full 17-View Web UI on Port 9200 with Zero CGO** *(Verified)*
- [x] **RS-3: Mobile REST API & SSE Real-Time Streaming Suite (`/api/v1/mobile/*`)** *(Verified)*
- [x] **RS-4: Sub-Millisecond Raw TCP Telemetry Engine on Port 2000** *(Verified)*
- [x] **RS-5: Two-Way Synchronization with Central Server (`internal/syncer`)** *(Verified)*
- [x] **RS-6: Native AES-128 Local Tuya Socket Bridge on Port 6668** *(Verified)*
- [x] **RS-7: Static Binary Cross-Compilation for ARM64 OpenWrt & Windows** *(Verified)*
- [x] **RS-8: PWA & Mobile Viewport Optimization for Embedded UI** *(Verified)*

---

## 3. Future Relay Server Tasks & Actionable Roadmap (TODO)

### P3 — System Resilience & Router Integration
- [x] **Task RS-F1: OpenWrt `procd` Watchdog Integration** *(Completed 2026-11-26)*
  - Implemented `/api/health/watchdog` and `/api/v1/system/watchdog` endpoints reporting DB connectivity (`ok`), goroutines count, memory usage (`alloc_mb`), tracked nodes, and uptime (`status: "healthy"`).
  - Provided production OpenWrt `procd` init script with watchdog capability (`scripts/init.d/smarthome-edge` and `openwrt/smarthome-edge.init`) featuring `check_health` command to automatically restart degraded instances.
- [x] **Task RS-F2: Zero-Trust Remote Access Package (WireGuard / Tailscale)** *(Completed 2026-11-26)*
  - Created automated OpenWrt setup scripts `openwrt/setup-wireguard.sh` and `openwrt/setup-tailscale.sh`.
  - Configures UCI network interface (`wg0`), inbound firewall rules for ports 9200 (HTTP/WS) and 2001 (NDJSON TCP), client keypair generation, and auto-generated mobile app QR codes for zero-port-forwarding remote access.

### P4 — Network Security & TLS Termination
- [x] **Task RS-F3: Native HTTPS / TLS Termination on Port 9443** *(Completed 2026-11-26)*
  - Added optional `https_listen`, `tls_cert_file`, and `tls_key_file` support to `ServerConfig` and `main.go`. Serves direct HTTPS on port 9443 without requiring external reverse proxies.
- [x] **Task RS-F4: Rate Limiting & IP Brute-Force Guard** *(Completed 2026-11-26)*
  - Implemented thread-safe in-memory sliding window rate limiter (`IPRateLimiter`) in `internal/httpapi/router.go`.
  - Enforced 10 attempts/minute threshold on `/api/v1/auth/login` and `/api/v1/mobile/login`. Returns HTTP 429 Too Many Requests upon flood detection with automatic lockout and recovery.

### P5 — Offline Spooling, Flash Safety & Edge Energy Analytics
- [ ] **Task RS-F5: Compressed Telemetry Spooling for Long WAN Outages**
  - When the Central Server is unreachable for extended periods (> 24 hours), gzip-compress spooled electrical and sensor events in `offline_sync_spool` to minimize flash storage writes on the router's NAND flash.
- [x] **Task RS-F6: Autonomous Edge Energy Analytics & Flash-Safe RAM Logging** *(Completed 2026-11-26)*
  - Created embedded SQLite tables `energy_history` and `energy_settings` in `data/fleet_edge.db`.
  - Implemented high-resolution background power integration sampler ($E = \frac{P \times \Delta t}{3,600,000}$) in `internal/db/operations.go`.
  - Exposed `GET /api/v1/analytics/energy/summary`, `GET /api/v1/analytics/energy/history` (24h/7d/30d continuous time-series slots), and `POST /api/v1/analytics/energy/settings`.
  - Deployed full frontend UI parity in `web/assets/app.js` and `web/assets/style.css` (4 live KPI cards, interactive SVG 24h consumption profile chart, intervals table, and tariff modal). Verified live in browser.
- [ ] **Task RS-F7: Two-Way Edge-to-Central Energy History Sync**
  - When Relay Server operates during WAN outages, sync the edge-calculated hourly energy summaries back to Central Server upon link restoration.

### P6 — Remove Legacy Port `8085` Portal Fallback (Align with Central Server Direct Tuya)
- [x] **Task RS-BRK1: Remove `:8085` Portal Fallback from Syncer & Config (`internal/syncer/syncer.go`, `internal/config/config.go`, `config/config.json`)** *(Completed & Unit-Tested)*
  - Removed `PortalURL` (`http://192.168.1.10:8085`), `127.0.0.1:8085`, and `192.168.1.2:8085` candidate loops in `pollBreaker()`, replaced `/api/control` portal fallback in `SetBreakerDP()` with Central Server `POST /api/v1/breaker/control`, and removed `portal_url` from `config.json`.
  - Keeps native Go Tuya v3.5 direct TCP (`6668`) as primary and Central Server `GET /api/v1/breaker/status` (port `9100`) as secondary fallback.
- [x] **Task RS-BRK2: Remove Hardcoded `portalUrl` in HTTP API (`internal/httpapi/router.go`)** *(Completed)*
  - Removed `"portalUrl": "http://127.0.0.1:8085"` from `/api/v1/breaker` / `/api/v1/breaker/status` and added `"transport": "direct_tuya_v35"` and `"fallbackTransport": "central_http"`.
- [x] **Task RS-BRK3: Clean Up Edge Settings UI (`web/js/features/settings/settings.js`, `web/js/dist/app.bundle.js`)** *(Completed)*
  - Removed `tuya-portal-host` and `tuya-portal-port` (`8085`) inputs from the Relay Server Settings UI (replaced with direct LAN IP & Device ID readouts matching `/api/v1/system/settings`) and rebuilt `web/js/dist/app.bundle.js`.
- [x] **Task RS-BRK4: Rebuild Production Binaries & Sync `prod/relay-server/`** *(Completed)*
  - Rebuilt Windows/ARM64/Linux production binaries (`build_production.ps1`), synced binaries + `settings.js` + `app.bundle.js` + cleaned `config.json` / `config.openwrt.json` into `prod/relay-server/`, and updated `CHECKSUMS.txt`.

### P7 — Everyday Home Split-View, Multi-Board Switchboards, Scenes & Automation (`RS-UI1` – `RS-UI4`)
- [x] **Task RS-UI1: Backend Room Layout Merge, Pin Sync Fix & Automation Execution (`internal/db/operations.go`, `internal/httpapi/router.go`)** *(Completed & Unit-Tested)*
  - Added `MergeRoomLayout` (merges `appliances`, `scenes`, `boardMeta`, `boardOrder` safely in SQLite `rooms.layout_json` without `null` overwrites and emits `fleet_update`), wired SQLite persistence into `POST/PUT/toggle/DELETE /api/v1/automations`, and implemented `POST /api/v1/automations/:id/trigger` & `/api/v1/mobile/automations/:id/trigger` executing real relay/room actions.
  - Fixed `SyncNodeRelaysFromHardware` (`overwriteMeta`) + `PollSingleNode` + added `POST /api/v1/relays/:nodeId/:channelId/advanced-config` & `POST /api/v1/nodes/:id/pins` pushing updates directly to ESP nodes (`192.168.1.31`).
- [x] **Task RS-UI2: Modular Switchboard & Scene JS Modules (`web/js/features/rooms-homes/room-classifier.js`, `switchboards.js`, `room-scenes.js`)** *(Completed)*
  - Split classification/board grouping (`room-classifier.js`), tactile board gang-panels + category pills + `Board ON/OFF` + `Rename Board` (`switchboards.js`), and per-room scenes (`🌙 Sleep Mode`, `🎬 Movie / TV`, `🚪 Leave Room`, `+ Save as Scene` in `room-scenes.js`).
- [x] **Task RS-UI3: Everyday `Home` Split-View & Dedicated `Scenes` Screen (`home-control.js`, `scenes.js`, `automation.js`, `rooms-homes.js`, `index.html`, `style.css`)** *(Completed)*
  - Added consumer-friendly 2-column `Home` Split-View (Left `My Home` room selector rail with live counts, quick icons & `All OFF`; Right active room panel with live breaker Voltage/Load/Status, `Switchboards | 2D Blueprint | 3D Isometric`, category filters, scenes strip, and switchboard gang cards).
  - Upgraded `Automation` sub-tabs (`Automations`, `Scenes`, `Schedules`, `Templates`) + real condition/action rule editor, removed hardcoded `232V` / `1.45 kW` / fixed `IR` placeholders, and wired zero-flicker WebSocket DOM updates for switchboard tiles & mains bar.
- [x] **Task RS-UI4: Rebundle ES Modules, Build Production Binaries & Deploy to `192.168.1.2`** *(Completed)*
  - Rebuilt `app.bundle.js`, cross-compiled Windows/ARM64/Linux binaries, synced `prod/relay-server/`, and deployed live to `192.168.1.2:9200`.
