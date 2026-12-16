# Central Server Feature Documentation & Actionable Roadmap (`central-server/`)

**Synced against:** Central Server v2.7.0 & Node Firmware v1.6.0 (`esp8266_4m` & `nodemcu_pcf8574`)  
**Target Systems:** Central Edge Server (`central-server/`), SQLite Database, Web Dashboard, and PWA  
**Status:** All core P0, P1, P2, and GUI/PWA milestone tasks completed & live-verified.

---

## 1. Feature Documentation: Recently Implemented Features

### 1.1 Progressive Web App (PWA) & Mobile/Tablet Optimization
- **PWA Manifest & Meta Tags:**
  - Added [`manifest.json`](public/manifest.json) with `standalone` display mode, `#0b0f19` theme colors, and multi-resolution maskable SVG/PNG icon support for native-like home screen installation on iOS and Android.
  - Added mobile viewport meta tags with `viewport-fit=cover`, `apple-mobile-web-app-capable`, `mobile-web-app-capable`, and `theme-color` in [`index.html`](public/index.html).
- **Service Worker (`sw.js`):**
  - Implemented offline-resilient caching with a network-first fetch strategy in [`sw.js`](public/sw.js) for core assets (`/`, `/assets/style.css`, `/assets/app.js`, `/assets/logo.svg`, `/manifest.json`), while strictly bypassing dynamic API endpoints (`/api/*`) and WebSocket connections (`/ws`).
- **Off-Canvas Mobile Drawer Navigation:**
  - Built a slide-out sidebar drawer for viewports `<= 992px` triggered by a mobile hamburger menu button (`☰`).
  - Added a smooth animated dark backdrop overlay (`#sidebar-backdrop`) with tap-to-dismiss behavior.
  - Implemented automatic drawer auto-close upon tapping any navigation link in [`public/assets/app.js`](public/assets/app.js#L506-L515).
- **Condensed Mobile Topbar & Touch Targets:**
  - Condensed topbar metric badges on screens `<= 768px` to preserve screen real estate while keeping view title, notifications, and user avatar prominent.
  - Ensured minimum 40px–44px touch targets across all buttons, inputs, and segmented controls for touch devices (`@media (pointer: coarse)`).

---

### 1.2 Interactive 2D & 3D Room Management & Blueprint Stage
- **Homes & Rooms Hierarchy:**
  - Full relational database grouping: `Homes -> Rooms -> Nodes -> Relays/Sensors`.
  - Added cascading dropdowns when creating/editing rooms and adding devices: selecting a Home dynamically filters available Rooms; selecting a Node dynamically filters available Channels.
- **2D Architectural Blueprint Canvas:**
  - Realistic architectural blueprint view rendering walls, bay window, door swing arc, smart TV, AC unit, couch, coffee table, live glowing light bulbs, and animated spinning ceiling fans.
  - Proportional dynamic scaling via `transform: scale(calc((100vw - 44px) / 520))` ensuring zero horizontal overflow on smartphones down to 320px width.
- **3D Isometric Room Visualizer:**
  - Interactive 3D perspective stage with customizable rotation (`↺`, `↻`, `Reset`).
  - Proportional mobile scaling (`scale(0.68)`) preserving full 3D rotation and touch controls.
- **Home Mains & Floor Common Utilities Bar:**
  - Automatically surfaces home-level and floor-level common devices (Mains smart breaker, voltage sensors, common hallway switches) directly within any room GUI belonging to that home/floor.
- **Virtual IR Remote Dock & Appliances List:**
  - Automatically stacks beneath the canvas on mobile/tablet screens (`<= 1024px`) via responsive `.room-gui-main-split`.
  - Features dedicated D-Pad, Volume/Channel rockers, Power, Source, and Mute buttons communicating directly with ESP8266 IR transmitters.

---

### 1.3 Appliance Customization Modal & Relay Mapping
- **Direct Canvas Appliance Configuration:**
  - Tapping any appliance in Edit Mode (`[✏️ Edit Mode]`) or clicking its gear badge (`⚙️`) opens the `Configure Appliance & Relay` modal (`openEditRoomApplianceModal`).
  - **15+ Appliance Presets:** Light 💡, Chandelier 🏮, Lamp 🛋️, Ceiling Fan 🌀, Exhaust Fan 💨, TV 📺, AC ❄️, Heater ♨️, Socket 🔌, Pump 🚰, Curtain/Gate 🚪, Doorbell 🔔, Breaker ⚡, Sensor 📊, IR 📡.
  - **25+ Quick Emoji Picker Pills** plus custom emoji/text icon input.
  - **Live Hardware Reassignment:** Dropdown to dynamically bind/unbind any appliance to any physical node and relay channel in the fleet.
- **Strict Clean Normal Mode:**
  - Setting gear icons (`⚙️`) and pencil edit tags (`✏️`) have `display: none !important;` in normal mode (even on hover), guaranteeing a pristine clean viewing and switching experience.

---

### 1.4 Tuya Smart Circuit Breaker Local LAN Integration
- **Isolated LAN Bridge:**
  - Direct integration on port 8085 with `NODE-30487DE85D5C` at `192.168.1.25`.
  - Real-time electrical telemetry polling: Voltage (V), Current (A), Active Power (kW), Frequency (Hz), Leakage Current (mA), and Internal Temperature (°C).
  - Strict software interlock safeguarding the breaker from accidental toggling during automation or batch operations.

---

## 2. Completed Priority Checklist

### P0 — Telemetry Ingestion & Real-Time Sensor Events
- [x] **Handle `eventType === "sensor_event"` & forward `sensors[]` in `src/nodeManager.js`** *(Verified)*
- [x] **Normalize `VOLTAGE_ADC` vs `VOLTAGE` & Persist `acRms` / `dcVoltage`** *(Verified)*
- [x] **Persist and emit live Tuya Circuit Breaker electrical metrics** *(Verified)*

### P1 — Command Dispatch, LittleFS & Hardware Control
- [x] **Expose Unified Node Actions (`send_ir`, `configure_pin`, `read_sensor`) in Central Dispatch & UI** *(Verified)*
- [x] **Direct Node LittleFS Fast-Path (`POST /api/fs/save-content`) for files `<= 5KB`** *(Verified)*
- [x] **Cascading Hardware Dropdown Filter in Device / Room Modals** *(Verified)*

### P2 — Dashboard UX, Room GUI & PWA
- [x] **Dedicated Sensors & Telemetry Tab & Decouple from Relay Actuators** *(Verified)*
- [x] **Interactive 2D Architectural Blueprint & 3D Isometric Room GUI** *(Verified)*
- [x] **In-Canvas Appliance Customization Modal (Icon, Type, Relay Assignment)** *(Verified)*
- [x] **Progressive Web App (PWA) Manifest, Service Worker & Mobile Off-Canvas Drawer** *(Verified)*
- [x] **Strict Clean Normal Mode vs Edit Mode in Room GUI** *(Verified)*

### P3 — Advanced Energy Analytics & Historical Reporting
- [x] **Task CS-F1: Long-Term Power & Energy Consumption Analytics (Hourly / Daily kWh)** *(Implemented, Fixed & Verified)*
  - **Status:** Added `energy_history` and `energy_settings` SQLite tables with auto-downsampling. Implemented REST API (`GET /api/v1/analytics/energy/summary`, `GET /api/v1/analytics/energy/history`, `POST /api/v1/analytics/energy/settings`). Built interactive SVG bar charts (24h hourly, 7d/30d daily), KPI cards (Today kWh, Yesterday, Month-to-date, Projected budget), and dynamic tariff/budget editor modal in `app.js` and `style.css`.
  - **Bug Fix & Enhancements (Today's Energy & 24h Hourly Report):**
    * **Today's Energy Glitch Resolution:** Eliminated the spurious `+9.11 kWh` jump caused by `smart_breaker_portal/server.py` default mock fallback (`51.43` kWh). Upgraded `recordEnergySnapshot` with an anomaly rejection threshold and high-resolution active power trapezoidal integration: $E = \frac{P_{\text{avg}} \times \Delta t}{3,600,000}\text{ kWh}$, accurately reflecting real-time consumption (~0.28 kWh).
    * **Continuous 24-Hour Timeline:** Upgraded `getEnergyHistory('24h')` to construct a complete, continuous 24-hour hourly series (from 23 hours ago up to current hour) with zero-filled baseline slots and peak demand curves.
    * **Mean Metrics & Summary Footer:** Added `last_24h` mean hourly metrics (`mean_hourly_kwh`, `mean_power_w`, `peak_w`, `mean_voltage_v`) in API summary, and an illuminated `Total & Period Mean` summary footer row in the intervals breakdown table. Fully verified in live browser UI.

### P3 — Bidirectional Relay Server Synchronization & Offline Ingestion
- [x] **Task CS-F7: Offline Replayed Events Ingestion (`POST /api/v1/system/sync-events`)** *(Implemented & Verified)*
  - **Status:** Added `events` table (Table 37) in SQLite schema with unique constraint and indexing. Added `POST /api/v1/system/sync-events` route to ingest spooled events replayed by the Relay Server. Dynamically synchronizes relay state transitions, breaker trips, and logs audit events. Live-verified: 25 offline events successfully ingested and audited.
- [x] **Task CS-F8: Edge Live State Snapshot on Reconnect (`eventType === "edge_snapshot"`)** *(Implemented & Verified)*
  - **Status:** Added `edge_snapshot` telemetry handler in `NodeManager.processTelemetry()` in `nodeManager.js`. Synchronizes all node online statuses, channel states, and Tuya circuit breaker readings immediately upon PC startup. Added `GET /api/v1/system/sync-status` reporting live sync health. Live-verified with edge broker.

### P4 — OTA Multi-Version Visibility & Release Sync (Parity with Relay Server)
- [x] **Task CS-OTA1: "Show All Firmware Versions" Toggle & Repo Release Sync** *(Implemented & Verified)*
  - Added SemVer-descending sorting, `"Show All Versions (include older builds)"` filter + search + hardware pills in `public/js/features/firmware/firmware.js` (Catalog & OTA Wizard Step 2) and rebuilt `public/js/dist/app.bundle.js`.
  - Added `POST /api/v1/firmware/sync-releases` in `src/routes/v1Router.js` (mirrored to `prod/central-server/`) to register `node-firmware/releases/` (`v1.6.0`, `v1.7.0`, `v1.8.0`) idempotently without deleting repo archives on catalog delete.

---

## 3. Central Server Memory, Stability & Performance TODO (Parity with Relay Server)

### P0 — SQLite WAL, Indexing & Retention Optimization (`src/database.js`)
- [ ] **Task CS-MEM1: SQLite PRAGMA & Index Tuning**
  - Add `PRAGMA synchronous = NORMAL;`, `PRAGMA cache_size = -2000;`, `PRAGMA wal_autocheckpoint = 200;`, and `PRAGMA temp_store = FILE;` alongside `journal_mode = WAL` in `FleetDatabase` (`src/database.js`).
  - Add missing indexes on `telemetry_logs(epoch)`, `telemetry_logs(node_id, epoch)`, and `system_events(created_at)` to speed up history scans and prevent full-table scans.
- [ ] **Task CS-MEM2: Background WAL Checkpoint & 72h Telemetry Retention Loop**
  - Add a 5-minute background maintenance interval that prunes `telemetry_logs` older than `72h` and runs `PRAGMA wal_checkpoint(PASSIVE)` so `fleet.db-wal` and memory cache stay bounded during multi-day runs.
- [ ] **Task CS-MEM3: TTL Cache on Energy Analytics Queries**
  - Add a 15-second in-memory TTL cache (invalidated on `recordEnergySnapshot` / `clearLogs` if needed) on `getEnergyHistory()` and `getEnergySummary()` in `src/database.js` so dashboard polling bursts don't re-scan SQLite repeatedly.

### P1 — Node.js Heap, SSE/WS & Telemetry Write Path (`src/nodeManager.js`, `src/tuyaBridge.js`, `src/routes/v1Router.js`, `server.js`)
- [ ] **Task CS-MEM4: Zero-Client Skip & Listener Cleanup in `NodeManager.broadcast()`**
  - Skip `JSON.stringify({ type: eventType, data })` when `wsClients.size === 0`, and skip SSE serialization when `sseClients.size === 0` in `src/nodeManager.js`.
  - Clean up SSE `keepAlive` timer in `/api/v1/mobile/stream` (`src/routes/v1Router.js`) on both `res.on('close')` and `res.on('error')`, and also remove broken `res` sockets in `addSseClient` on `res.on('error')`.
- [ ] **Task CS-MEM5: Transition-Only Breaker DB Writes & Poll Interval Guard (`src/tuyaBridge.js`)**
  - Ensure `TuyaBreakerBridge.syncToFleet()` persists `setNodeOnline` / static node metadata updates to SQLite only on actual state/online transitions rather than rewriting on every `2.5s` poll.
  - Bound `serialLogs` and any in-memory alert deduplication maps so long uptimes don't accumulate stale entries.
- [ ] **Task CS-MEM6: Runtime Memory & Connection Telemetry Endpoint (`/api/v1/health`) + HTTP Timeouts**
  - Expose `process.memoryUsage()` (`rssMb`, `heapUsedMb`, `heapTotalMb`, `externalMb`), `wsClients`, `sseClients`, `uptimeSec`, and `dbWalBytes` in `GET /api/v1/health` (`src/routes/v1Router.js`).
  - Configure HTTP server timeouts in `server.js` (`headersTimeout`, `keepAliveTimeout`) matching `relay-server`'s bounded socket behavior (keep SSE routes exempt from `requestTimeout`).

### P2 — Automated Verification, Stress Suite & Prod Mirror (`tests/`, `prod/central-server/`)
- [ ] **Task CS-TEST1: Automated Node Test & Memory Stress Suite (`npm test`)**
  - Add repeatable tests in `central-server/tests/` (using `node --experimental-sqlite`) covering:
    1. `TuyaBreakerBridge.evaluateBreakerAlerts` (DP 26 faults, offline power-loss, mains voltage loss/recovery, recovery).
    2. `/api/v1/mobile/bootstrap`, `/api/v1/mobile/stream` SSE `fleet_update` push on room/device assignment, and `/api/v1/firmware/sync-releases`.
    3. Concurrent SSE connect/drop churn + Keep-Alive HTTP storm + telemetry burst checking `heapUsed` / `rss` return cleanly after GC (`--expose-gc` check) with zero leaked `sseClients`/`wsClients`.
- [ ] **Task CS-PROD1: Mirror All `central-server` Optimizations to `prod/central-server/`**
  - Sync updated `src/` and rebuilt `public/js/dist/app.bundle.js` into `prod/central-server/` cleanly after each verified milestone.

---

## 4. Future Central Server Feature Roadmap (TODO)

### P3 — Advanced Energy Analytics & Safety Automation
- [ ] **Task CS-F2: Electrical Safety Alarm Triggers**
  - Add configurable threshold alerts in Automation engine for over-voltage (> 250V), under-voltage (< 190V), high leakage current (> 30mA), and power spikes.

### P4 — Floor Plan Importer & Custom Blueprints
- [ ] **Task CS-F3: Custom SVG / Floor Plan Image Upload**
  - Allow users to upload architectural SVG blueprints or JPG/PNG floor plans as room background.
  - Allow arbitrary freeform placement and scaling of appliance icons across multi-room apartments.
- [ ] **Task CS-F4: Multi-Room House Overview Canvas**
  - Top-level interactive floor map showing all rooms at once with aggregate room active-device counts and live status glows.

### P5 — Push Notifications & Access Control
- [ ] **Task CS-F5: Web Push Notifications (Push API)**
  - Implement Web Push in Service Worker (`sw.js`) for critical alarms (breaker trip, door sensor open, motion while away).
- [ ] **Task CS-F6: Granular Role-Based Room Permissions**
  - Restrict guest users to specific assigned rooms while preserving full administrative control for admin.

---

## 5. Direct Tuya Smart Breaker Integration Plan (Eliminate Port `8085` / `smart_breaker_portal`)

> **Goal:** Replace the separate Python microservice ([`smart_breaker_portal/server.py`](../smart_breaker_portal/server.py) on port `8085`) with native Node.js Tuya Protocol v3.5 (`6668`) + UDP discovery (`6666`/`6667`/`7000`) directly inside `central-server`, so `central-server` has zero Python/`tinytuya` dependency and opens no separate `:8085` portal.

### Architecture & Implementation Plan
1. **Native Tuya v3.5 Socket Client (`src/tuyaClient.js`):** Implement pure Node.js (`node:net` + `node:crypto`) Tuya v3.5 (`0x6699` frame, HMAC-SHA256 + AES-256-GCM session key negotiation, `CmdDPQueryNew` / `CmdUpdateDPS` / `CmdControlNew`) modeled on [`relay-server/internal/tuya/client.go`](../relay-server/internal/tuya/client.go), plus UDP LAN broadcast scanner (`node:dgram` on ports `6666`/`6667`/`7000`).
2. **DP Decoder & Fault Mapper (`src/tuyaDecoder.js`):** Port `decode_dp102`, `decode_fault_bitmap`, `DP 109`/`110` threshold decoding, `DP 115` power factor, `DP 107` leakage, `DP 126` notice bits, and contactor DP (`108` with fallback `1`/`16`/`103`) from `smart_breaker_portal/server.py`. Remove fake/mock `get_reference_dps()` fallback so unreachable hardware accurately reports `online: false`.
3. **Wire `TuyaBreakerBridge` Directly (`src/tuyaBridge.js`):** Replace `httpGet`/`httpPost` calls to `127.0.0.1:8085`, `pingPortal()`, and `spawnPollerService()` with direct `TuyaClient` calls (`poll`, `toggleSwitch`, `setDp`, `refresh`, `testConnection`, `scanLan`, `applyDeviceConfigToPoller`). Read `/api/v1/breaker/history` directly from SQLite `energy_history` instead of `breaker_readings.csv`.
4. **Config, Settings UI & Cleanup (`src/routes/v1Router.js`, `public/js/features/settings/settings.js`):** Remove `tuya_portal_host` / `tuya_portal_port` (`8085`) settings fields and update `getStatus()` (`transport: 'direct_tuya_v35'` instead of `portalUrl`), then rebuild `public/js/dist/app.bundle.js`.
5. **Verification & Deployment:** Test live breaker telemetry, contact toggle (with DP `40` maintenance-lock check), DP write, LAN scan, offline alerts, and multi-device switch; mirror updates to `prod/central-server/` and retire `smart_breaker_portal/` from `central-server` startup.

### Actionable TODO Checklist
- [x] **Task CS-BRK1: Implement Native Node.js Tuya Protocol v3.5 Client (`src/tuyaClient.js`)** *(Completed & Verified)*
  - Implemented `0x6699` packet framing, 3-step AES-GCM + HMAC-SHA256 session-key handshake (`CmdSessKeyNegStart`/`Resp`/`Finish`), `queryStatus()` + `updatedps()`, `setDP()`, `testConnection()`, and short-lived serialized socket handling (`connect → command → close`) to avoid contention with `relay-server`.
  - Added pure Node.js UDP LAN scanner (`scanLan()`) on ports `6666`, `6667`, and `7000` replacing `tinytuya.deviceScan()`.
- [x] **Task CS-BRK2: Port Tuya DP & Fault Decoder Module (`src/tuyaDecoder.js`)** *(Completed & Verified)*
  - Ported `decodeDp102` (V/I/W), `decodeFaultBitmap` (DP `26`), `DP 109`/`110` packed thresholds, `DP 115` PF, `DP 107` leakage, `DP 126` notices, and switch state (`108`/`1`/`16`/`103`) from `smart_breaker_portal/server.py`.
  - Offline sockets report `online: false` cleanly without `snapshot.json` mock fallback values.
- [x] **Task CS-BRK3: Refactor `TuyaBreakerBridge` to Direct Socket Mode (`src/tuyaBridge.js`)** *(Completed & Verified)*
  - Removed `portalHost`, `portalPort` (`8085`), `portalUrl`, `pingPortal()`, `spawnPollerService()`, `httpGet()`, and `httpPost()`.
  - Routed `poll()`, `toggleSwitch()`, `setDp()`, `refresh()`, `testConnection()`, `scanLan()`, and `saveDevice()`/`setActiveDevice()` directly to `TuyaClient` with DP `40` Maintenance Lock protection.
  - Served `getHistory()` from SQLite (`db.getRecentEnergySamples()`) instead of `smart_breaker_portal` CSV.
- [x] **Task CS-BRK4: Clean Up Settings API & Web UI (`src/routes/v1Router.js`, `public/js/features/settings/settings.js`)** *(Completed & Verified)*
  - Removed `tuya_portal_host` / `tuya_portal_port` (`8085`) from `/api/v1/system/settings` GET/POST and Settings UI ("Tuya Direct LAN Socket & Smart Circuit Breaker"); kept poll interval, voltage/current limits, and `Test Breaker LAN Connection`.
  - Updated `TuyaBreakerBridge.getStatus()` to omit `portalUrl` (exposes `transport: 'direct_tuya_v35'`) and rebuilt `public/js/dist/app.bundle.js`.
- [x] **Task CS-BRK5: Verify Direct Hardware Control & Retire `smart_breaker_portal` Dependency** *(Completed & Verified)*
  - Verified mock Tuya v3.5 toggle/DP write/DP `40` lock rejection + live read-only poll, `POST /api/v1/breaker/refresh`, `POST /api/v1/breaker/devices/test`, `POST /api/v1/breaker/devices/scan`, `GET /api/v1/breaker/history`, and `GET /api/v1/system/settings` on port `9100` with port `8085` stopped.
  - Mirrored updated `src/` and `public/js/dist/app.bundle.js` to `prod/central-server/`.

---

## 6. Everyday Home Split-View, Multi-Board Switchboards, Scenes & Automation UI (Parity with Relay Server)

> **Goal:** Upgrade `central-server/` web dashboard to match the consumer-friendly everyday UI built in `relay-server/` (while keeping all admin/engineering tabs intact), organized cleanly in modular ES6 files (`public/js/features/rooms-homes/`, `public/js/features/scenes/`).

### Actionable TODO Checklist (`central-server/`)
- [ ] **Task CS-UI1: Backend Room Layout Merge & Real Scene/Automation Execution (`src/database.js`, `src/routes/v1Router.js`)**
  - Add `mergeRoomLayout(roomId, patch)` in `database.js` so saving `scenes` or `boardMeta` via `POST /api/v1/rooms/:id/layout` never overwrites existing `appliances` 2D coordinates (and emits `room_updated` + `fleet_update` over WS/SSE).
  - Add `POST /api/v1/automations/:id/trigger` (and `PUT /api/v1/automations/:id`) in `v1Router.js` executing real relay actions (`nodeManager.dispatchCommand` / `broadcastCommand`) and incrementing `execution_count`.
- [ ] **Task CS-UI2: Modular Switchboard & Room Classifier Helpers (`public/js/features/rooms-homes/`)**
  - Extract pure `room-classifier.js` (`classifyRelayCategory` into `fan`/`light`/`socket`/`media`/`sensor`, `groupRelaysByBoard`, `computeRoomStats`).
  - Build `switchboards.js` rendering per-node Wall Switchboard Gang Cards (`Board 1 - Name (4CH)`, Online dot, RSSI, `X/Y ON`, `Rename Board`, `Board ON`, `Board OFF`), category filter chips + batch action (`Turn OFF All Lights`), and tactile glowing switch tiles (`⋮` quick edit).
- [ ] **Task CS-UI3: Per-Room Scenes Strip & Dedicated Multi-Room `Scenes` Screen (`room-scenes.js`, `public/js/features/scenes/scenes.js`)**
  - Add 1-tap `🌙 Sleep Mode`, `🎬 Movie / TV`, `🚪 Leave Room`, and `+ Save as Scene` persisted in `rooms.layout_json`.
  - Add top-level `✨ Scenes` sidebar screen with whole-home presets (`Good Morning`, `Goodnight`, `Away / Lockup`), custom multi-room SQLite scenes, and per-room scene shortcuts.
- [ ] **Task CS-UI4: Everyday `Home` Split-View & Role-Clean Navigation (`home-control.js`, `public/index.html`, `public/js/features/automation/automation.js`)**
  - Build 2-column `Home` Split-View (`My Home` room selector rail with live category counts, quick icons & `⏻ All OFF` + Right Room Hero with live Mains Voltage/Load/Breaker bar & `Switchboards | 2D Blueprint | 3D Isometric` switcher).
  - Use collapsible 3-section sidebar (`EVERYDAY`, `MONITORING`, `ADMINISTRATION` with `.admin-only-nav`), keeping consumer control inside `Home` and reserving Edit Mode & room/board setup inside `Manage Rooms & Homes`.
  - Replace hardcoded `232V` / `1.45 kW` / fixed `Sony IR` placeholders in `rooms-homes.js`, expand 2D auto-grid for 8–20 appliances, rebuild `public/js/dist/app.bundle.js`, and mirror to `prod/central-server/`.
- [ ] **Task CS-UI5: Normalized Metric `(x, y, z)` 2D/3D Room Layout Schema & Visual Polish (`room-visual-stage.js`, `v1Router.js`)**
  - Store `rooms.layout_json` using `{ view, dimensions: { width, depth, height }, appliances: { "<nodeId>:<channelId>": { nodeId, channelId, x, y, z } } }` and merge `view` + `dimensions` cleanly in `POST /api/v1/rooms/:id/layout` for Web + Android two-way sync.
  - Render 2D meter rulers (`5.00m × 4.00m`), Status + Switchboard (`B1`/`B2`) legend bar, 3D elevation (`translateZ`), right-hand Board mini-cards & Room Appliances toggle list.
- [ ] **Task CS-UI6: Pending Tasks Scheduler, Auto-Retry & Timed Scenes/Rules (`scheduled_tasks`, `/api/v1/tasks`)**
  - Persist delayed relay commands (`scheduled_tasks` SQLite table) with live countdown UI under `EVERYDAY -> Pending Tasks`.
  - Support `delay_sec` on Scene/Rule actions and triggers (`time_window` Evening-ON / Morning-OFF `{ on_time, off_time, days }`, `timer`, `time` HH:MM, `relay_on`, `relay_off`, `motion`, `voltage`).
  - Verify delivery to ESP node on schedule; automatically schedule 1 retry (`RETRYING` after 15s) if first attempt fails, and fire an `ERROR` notification (`TASK_FAILED`) + WS/push alert if the retry also fails.
- [ ] **Task CS-UI7: Self-Service Profile, Session Viewer & Strict RBAC Parity (Matching Relay Server `v2.9.9`)**
  - Add `PUT /api/v1/auth/profile` (own display name & email update), `GET /api/v1/auth/sessions`, and `POST /api/v1/auth/sessions/revoke-others` endpoints alongside user modal session management (`UsersScreen` + Account modal).
  - Restrict `FAMILY_MEMBER` & `GUEST` accounts strictly to **Home** (relay ON/OFF + Switchboards/2D/3D view) & **Play Scenes** (`+ Save as Scene`, `+ Create/Delete Scene`, `Automation`, `Pending Tasks`, `Monitoring`, and `Administration` hidden in UI + blocked with `403 Forbidden` at REST API).
