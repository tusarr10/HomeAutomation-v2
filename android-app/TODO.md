# SmartHome Android App - Master Implementation Checklist

**Design Reference:** Professional 10-Screen Suite (Local • Secure • Offline First)  
**Target Platform:** Pure Native Android (Kotlin + Jetpack Compose + Material 3)  
**Connected Backend:** Edge Relay Server (`relay-server/` Port 9200) & Central Server (`central-server/` Port 9100)  
**Live Target Host:** `http://192.168.1.2:9200` (Configurable to any IP, TLS 9443, or Web URL)  
**Data Binding:** **100% Pure Live Server Telemetry + Real-Time SSE Streaming**  

---

## 📋 Implementation Progress

| # | Screen / Module | Live Backend Endpoint & SSE | Status | Real-Time Capabilities |
|:---:|:---|:---|:---:|:---|
| **1** | **Dashboard (Home)** | `GET /api/v1/mobile/bootstrap` + `/api/v1/breaker` + SSE | ✅ Live | Real-time KPI grid, live SSE badge, connection latency pill, 4 Quick Controls (`All ON`, `All OFF`, `Home`, `Away`) |
| **2** | **Rooms & Homes** | `GET /api/v1/mobile/bootstrap` | ✅ Live | Homes / Rooms tabs, active room emerald glow, live device & ON counts |
| **3** | **Room Control** | `POST /api/v1/mobile/relays/:nodeId/:channelId/toggle` | ✅ Live | Hero room banner, `All ON`/`All OFF` boolean batch commands, GPIO pin labels |
| **4** | **Devices (ESP Nodes)** | `GET /api/v1/mobile/bootstrap` + `/api/v1/nodes/batch-ping` | ✅ Live | Search, All/Online/Offline filters, ESP nodes + Smart Breaker card, live Fleet Ping |
| **5** | **Smart Breaker & Protection** | `GET /api/v1/breaker` + `POST .../switch` + `.../control` | ✅ Live | Live nested `breaker_telemetry` SSE updates, Voltage/Current/Power/Energy, Protection Dialog, DP 9 Countdown, DP 40 Lock |
| **6** | **Automation & Scenes** | `GET/POST /api/v1/automations` + `POST .../toggle` | ✅ Live | Flexible SQLite int/bool parsing, Rules/Scenes/Schedules tabs, `+ Add Rule` dialog |
| **7** | **Energy & Consumption** | `GET /api/v1/analytics/energy/history` & `.../summary` | ✅ Live | 24h/7d/30d tabs, smooth spline chart with Y-axis scale, % delta vs yesterday, Est. Bill |
| **8** | **Floor Plan (2D & 3D)** | Dynamic pin assignment from real room relays | ✅ Live | Interactive 2D Blueprint & tilted 3D View, dynamic relay pins, live room batch toolbar |
| **9** | **Settings & Management** | `More` 5th tab hub + `System & Network` | ✅ Live | Profile card, full navigation to Breaker, Analytics, Sensors, Relays, Rooms, Users, Network IP/URL |
| **10**| **Users & Access Control** | `GET /api/v1/admin/users` | ✅ Live | Live RBAC user list from SQLite with role badges & avatars |

---

## 🛠️ Real-Time Fixes Applied
- [x] **SSE `breaker_telemetry` Fix:** Updated `BreakerTelemetryEvent` to parse nested `decoded` (`voltage_v`, `current_a`, `power_w`, `total_energy_kwh`, `switch_state`, `temperature_c`, `leakage_current_ma`, `frequency_hz`) emitted by `relay-server/internal/state/state.go`.
- [x] **SSE `telemetry_update` & `relay_sync` Fix:** Added live handlers in `SseStreamManager` and `SmartHomeRepository` so ESP8266 RSSI, freeHeap, uptime, channels, and sensor readings update in real time.
- [x] **5-Second Live Sync Safety Loop + `/api/v1/breaker` Poller:** Periodically syncs full breaker details (temperature, thresholds, IP) alongside SSE.
- [x] **Ping Bug Fix:** Separated `pingClient` from `dynamicUrlInterceptor` in `NetworkClient` so `Test Ping` and Remote URL failover test the exact target host.
- [x] **Batch Room / Home Fix:** Fixed `/api/v1/relays/batch-room` and `/api/v1/relays/batch-home` payloads to send JSON boolean `state` (`true`/`false`) instead of strings.
- [x] **SQLite Flexible Serialization:** Added `FlexibleBooleanSerializer` and `FlexibleStringSerializer` so integer IDs and `0`/`1` flags from SQLite (`AutomationRecord`, `SensorModel`, `UserRecordModel`) never fail parsing.
- [x] **Server-Pushed Offline, Fault & Power-Restored Notifications:** Added `notification` SSE listener (`SseStreamManager` + `ServerNotificationEvent` + `PowerNodeAlertTracker.onServerNotification`) with 10s deduplication window so node offline, breaker offline (fault/power loss), mains voltage outage, and power-restored alerts push immediately to Android from both Relay Server (`:9200`) and Node Central Server (`:9100`).
- [x] **Live Room & Device Config Auto-Sync:** Enriched `/api/v1/mobile/bootstrap` with full DB `homes`, `rooms`, `nodes` (`room`, `room_id`, `home_id`, `home_name`, `hardware_type`, `firmware_version`), and `relays`; added `fleet_update` / `room_updated` / `home_updated` / `node_updated` SSE broadcasts on Relay Server & Central Server and wired `SseStreamManager.onHierarchyUpdated` + `SmartHomeRepository.scheduleHierarchySync` + clean bootstrap merge so any server-side room/device assignment auto-reflects in Android immediately.

---

## 📱 Mobile App Development TODO List (Roadmap & Next Tasks)

### Phase 0 — Real-Time Room, Home & Device Configuration Sync
- [x] Enriched `/api/v1/mobile/bootstrap` & SSE `fleet_update`/`room_updated`/`home_updated`/`node_updated` auto-refresh in Android
- [x] **Offline Room/Device Cache (`DataStore JSON`):** Persist `homes`, `rooms`, `nodes`, and `relays` locally in `SettingsRepository` + `SmartHomeRepository` so the app opens with the last known layout immediately even before the first network frame arrives
- [x] **Channel-Level Room Reassignment in `RoomsScreen` & `NodeDetailScreen`:** Added UI dialogs to assign/move individual relay channels (`Ch 1..N`) to any room directly from the mobile app (`POST /api/v1/rooms/{id}/assign-devices`)
- [x] **Create / Rename / Delete Room & Home Modals on Mobile:** Support managing rooms (`POST/PUT/DELETE /api/v1/rooms/{id}`) and homes (`POST/PUT /api/v1/homes/{id}`) directly in `RoomsScreen` with instant optimistic UI + server sync
- [x] **Sync Banner Indicator:** Shows a brief auto-dismissing banner (`"Rooms & devices updated from Relay Server"`) in `DashboardScreen` & `RoomsScreen` when `onHierarchyUpdated` applies a remote layout/assignment change
- [x] **Unit Tests for Bootstrap & SSE Serialization:** Added JVM tests (`SseAndSerializationTest`) covering nested telemetry, flexible SQLite flags, `NodeStatusEvent`, `ServerNotificationEvent`, and assigned rooms/relays parsing

### Phase 1 — Push Notifications & Power Outage Intelligence
- [x] Real-time SSE listener (`event: notification`, `node_status`, `breaker_telemetry`) in `SseStreamManager` & `SmartHomeRepository`
- [x] High-priority Android notification channel (`Power & Node Alerts`) with sound, vibration, lockscreen visibility, and deep-link navigation (`breaker`, `devices`, `dashboard`)
- [x] Local + server-pushed transition detection for ESP Node Offline/Back Online, Circuit Breaker Offline (Fault / Power Loss), Mains Voltage Drop (< 50V), DP 26 Hardware Faults, Unexpected Trip, and Power Restored
- [x] Foreground monitoring service (`SmartHomeMonitorService`) with persistent live summary of online nodes + mains breaker voltage/state
- [x] **Boot Auto-Start (`BootCompletedReceiver`):** Registered `RECEIVE_BOOT_COMPLETED` in `AndroidManifest.xml` so `SmartHomeMonitorService` & `SmartHomeSyncJobService` restart automatically after device reboot when background monitoring is enabled
- [x] **Doze / Background `JobScheduler` Fallback (`SmartHomeSyncJobService`):** Scheduled periodic `15-min` network-aware background check against `/api/v1/mobile/bootstrap`, `/api/v1/breaker`, and `/api/v1/system/notifications`
- [ ] **Remote WAN Push (FCM / UnifiedPush / Central Webhook):** Add device token registration (`POST /api/v1/mobile/push-token`) on `central-server` and `relay-server` + `FirebaseMessagingService` (or Ntfy/UnifiedPush self-hosted bridge) so critical power-loss / breaker-fault alerts still arrive even when the phone is on cellular data away from home LAN (including Gateway-Unreachable alerts from cloud/central monitor if home ISP/router power drops)
- [x] **Battery Optimization Exemption Prompt:** Guided banner & button in `AlertsScreen` checking `PowerManager.isIgnoringBatteryOptimizations()` to keep background monitoring unrestricted

### Phase 2 — In-App Notifications & Alert History Center
- [x] **Persistent Local Alert History (`DataStore JSON`):** Persists up to 80 alerts locally on device across app restarts in `SmartHomeNotificationManager` + `SettingsRepository`
- [x] **Two-Way Server Notification Sync:** Fetches `GET /api/v1/system/notifications` on connect/refresh and syncs `POST /api/v1/system/notifications/mark-read` + `DELETE /api/v1/system/notifications/{id}` / clear-all
- [x] **Dedicated `AlertsScreen` View:** Full filterable Notifications screen with filter chips (`All`, `Breaker & Power`, `Nodes Offline`, `System`) accessible from Dashboard Bell dialog & More tab
- [x] **Offline Power-Loss Correlation Timeline:** Tags simultaneous `"Breaker Offline"` + `"Node Offline"` events as `"POWER OUTAGE LINKED"` with correlated incident summary banner in `AlertsScreen`

### Phase 3 — Notification Controls, Thresholds & UX Polish
- [x] **Per-Category Alert Toggles:** Individually enable/disable push alerts for Critical Faults, Breaker Offline / Power Loss, Power Restored, ESP Node Offline/Online, and Routine Warnings in `AlertsScreen`
- [x] **Configurable Warning Thresholds UI:** Editable alert thresholds for High/Low Voltage (`265V` / `185V`), Earth Leakage (`15mA`), and High Temp (`65°C`) evaluated in `PowerNodeAlertTracker`
- [x] **Critical Alert Sound & Override DND Option:** Dedicated critical alarm notification channel (`smarthome_critical_alarms`) with `setBypassDnd(true)` and high-priority vibration
- [x] **Full Fault Diagnostics Card in `BreakerScreen`:** Renders all 12 `DP 26` hardware fault indicators (`Leakage`, `Overcurrent`, `Overvoltage`, `Undervoltage`, `Credit/Tariff`, `High Temp`, `Unbalance`, `Phase Loss`, `Rev Phase`, `Overpower`, `Overload`, `Relay Fault`) natively in Compose

### Phase 4 — Home Screen Widgets, Wearables & QA
- [ ] **Jetpack Glance Home-Screen Widget:** Quick-glance widget displaying Mains Voltage (V), Load Power (W), Online Nodes (`X/Y`), and Breaker Online/Tripped badge with 1-tap refresh
- [ ] **Quick Settings Tile (`TileService`):** Android pull-down Quick Settings tile to toggle favorite room lights or inspect breaker power status without opening the app
- [x] **Unit Tests (`PowerNodeAlertTrackerTest` & `SseAndSerializationTest`):** Added 10 JVM tests covering offline, fault, power-loss correlation, power-restored, category toggles, 10s dedup, and JSON event parsing
- [ ] **Release Signing & Auto-Update Check:** Configure release keystore signing config in `build.gradle.kts` and host signed APK version metadata for in-app update prompts


---

### Phase 5 — Multi-Board Switchboards, Room Scenes & Home Control UX (Parity with Relay Server Web UI)
- [x] **Board-Grouped `RoomControlScreen` (`Switchboards` Layout):**
  - Grouped room relays by `resolvedNodeId` (physical ESP switchboard) in `RoomControlScreen.kt`, displaying each switchboard card with `B1`/`B2` badge, board name, online dot, `active/total ON`, `Board ON`/`Board OFF` batch buttons, and tap-to-open `NodeDetailScreen`.
  - Added horizontal **Category Filter Chips** (`All`, `Fans`, `Lights`, `Media`, `Sockets`) + `All ON` / `All OFF` controls.
  - Added tap-to-configure **Appliance Edit Dialog** calling `POST /api/v1/relays/{nodeId}/{chId}/advanced-config` (`name`, `function`, `icon`).
- [x] **Enhanced `RoomsScreen` Summary Cards (`My Home` Parity):**
  - Upgraded room cards in `RoomsScreen.kt` with live category counters (`Lightbulb`, `Toys` Fan, `Tv` Media, `Outlet` Socket active/total badges), switchboard count (`boards`), up to 3 quick inline toggle icon buttons directly on every room card, and a 1-tap **`All OFF` / `All ON`** batch toggle.
- [x] **Per-Room Scenes & Multi-Room Scenes Execution:**
  - [x] Parsed `layout_json.scenes` in `RoomLayoutModels.kt` & surfaced `Sleep Mode`, `Movie / TV`, `Leave Room`, custom saved room scenes, and `+ Save Scene` dialog inside `FloorPlanScreen.kt` / `RoomControlScreen.kt` synced via `POST /api/v1/rooms/{id}/layout`.
  - [x] Wired multi-room `Scenes` execution (`▶ Run` -> `POST /api/v1/mobile/automations/{id}/trigger`), trigger rule deletion, and whole-home quick presets (`Home`, `All ON`, `Goodnight`, `Away Mode`) in `AutomationScreen.kt`.
- [ ] **Hardware Pin Sync & Inline Pin Naming on Mobile:**
  - Add a **🔄 Sync Pins** action inside `NodeDetailScreen` and `RoomControlScreen` (`POST /api/v1/nodes/{id}/sync-pins`) plus pin rename/function editor (`POST /api/v1/relays/{nodeId}/{chId}/advanced-config`) so pin updates between ESP nodes (`192.168.1.31`) and Android stay 100% two-way synchronized.
- [x] **Normalized Metric 2D Blueprint & True 3D Isometric Room GUI (`rooms[].layout_json`):**
  - Parsed canonical metric room layout (`view`, `dimensions`, `appliances["<nodeId>:<ch>"] = { x, y, z, scale }`, `furniture[]`, `scenes[]`) plus backward-compatible fallback for legacy `posX`/`posY` arrays in `RoomLayoutModels.kt`.
  - Built `RoomStage3D.kt` with interactive **3D Isometric** (360° camera orbit, zoom, dynamic back-wall culling, 3D extruded furniture boxes, ceiling appliance stems, rotating fans, floor glow pools) and **2D Blueprint** top-down projection.
  - Added full **Edit Layout** support (`FloorPlanScreen.kt`): every furniture item (`Bed`, `Sofa`, `Wardrobe`, `TV & Console`, `Coffee Table`, `Desk`, `Split AC`, `Plant`, `Custom Block`) and every appliance node can be dragged on the floor (`unprojectFloorDelta`), rotated `45°`, elevated (`Y`), added/deleted, resized via **direct corner drag knob** or precision **W / D / H / Elev Y / Scale sliders**, and saved two-way via `POST /api/v1/rooms/{id}/layout`.
- [ ] **Role-Clean Navigation (`EVERYDAY` / `MONITORING` / `ADMINISTRATION`):**
  - Group Android drawer / navigation tabs into **Everyday** (`Home`, `Scenes`, `Automation`, `Pending Tasks`), **Monitoring** (`Smart Breaker`, `Sensors`, `Events`, `Notifications`), and admin-only **Administration** (`Manage Rooms & Homes`, `Devices`, `OTA`, `Settings`).

---

### Phase 6 — Vector Icons, Timed Scenes, Trigger Rules & Pending Tasks Queue (Added Dec 10, 2026)

> **Backend Parity Reference:** Implemented live on `relay-server` (`v2.9.6`, `192.168.1.2:9200`). Android client should implement matching UI, icon rendering, and SSE/REST bindings below.

- [x] **Smart Vector Icon Pack & Glow Parity (`RoomStage3D` & `RoomControlScreen`):**
  - Mapped appliance categories & semantic icons (`Lightbulb`, rotating `Toys` fan blades, `Tv`, `AcUnit`, `Outlet`, `Sensors`) with category ON-state accents (warm amber glow for lights, spinning cyan fan blades, blue/green active halos).
- [ ] **Consumer Everyday Control vs Admin Setup Separation:**
  - Keep `Home` / `RoomControlScreen` focused on everyday control (`Switchboards | 2D Blueprint | 3D Isometric`, hiding `Edit Layout`, `+ Add Pin`, `Rename Board` for non-admin users).
  - Restrict Room/Home creation, deletion, and board/pin assignment into admin-gated **Manage Rooms & Homes** (`isAdmin` check).
- [x] **Pending Tasks Screen (`GET / POST / DELETE /api/v1/tasks`):**
  - Added **`Tasks`** tab inside `AutomationScreen.kt` with live active queue count badge (`pending_count + retrying_count`).
  - Bound `GET /api/v1/tasks` (`tasks[]`, `nowEpoch`, `pending_count`, `retrying_count`, `failed_count`, `completed_count`) with a 1-second Compose UI countdown ticker (`"OFF in 1h 43m 58s"`, `"Retrying (1/2) in 12s"`).
  - Built **Quick Timer Scheduler** dialog: Relay selector, `Turn ON`/`Turn OFF`, quick delay chips (`1m`, `15m`, `30m`, `44m`, `1h`, `1h 44m`, `2h`), custom `Hours`/`Minutes`, or `HH:MM` clock time posting to `POST /api/v1/tasks`.
  - Added color-coded status pills (`PENDING`, `RETRYING`, `COMPLETED`, `FAILED`), **`Run Now`** (`POST /api/v1/tasks/{id}/run`), **`Cancel`** (`DELETE /api/v1/tasks/{id}`), and **`Clear History`** (`DELETE /api/v1/tasks/clear`).
- [ ] **Timed Scenes, Room Auto-OFF & Relay/Sensor Event Triggers:**
  - Support per-action **`delay_sec`** (`0` = immediate, `> 0` = queued in `scheduled_tasks` on Relay Server) when creating/triggering Multi-Room Scenes (`POST /api/v1/automations` + `POST /api/v1/automations/{id}/trigger`) and Room Scenes (`layout_json.scenes[]` -> enqueue delayed steps via `POST /api/v1/tasks`).
  - Support optional **"Auto-OFF Timer"** (`15m`, `30m`, `44m`, `1h`, `1h 44m`) in `+ Save as Scene` dialog.
  - Upgrade `AutomationAndScenesScreen` rule editor **IF** triggers & **THEN** delays:
    - Triggers: `time_window` (**Evening ON → Morning OFF**, e.g. `{ type: "time_window", on_time: "18:30", off_time: "06:30", days: ["fri"] }` with weekday chips + overnight wrap so morning `06:30` turns OFF cleanly), `timer` (countdown -> auto-queued on save as `PENDING` task), `time` (daily `HH:MM`), `relay_on` / `relay_off` (pick watched `node_id` + `channel_id`), `motion` (PIR/motion sensor), `voltage` (`>` threshold), `manual`.
    - Actions: include `After __ hr __ min` (`delay_sec`) on each action row (e.g., *"When Light turns ON → Turn OFF Relay 8 after 1h 44m"*).
- [x] **Real-Time SSE `task_update` & Failure Push Notifications (`TASK_FAILED`):**
  - Handled `event: task_update` in `SseStreamManager.kt` & `SmartHomeRepository.kt` to live-refresh Pending Tasks UI & active badge without manual polling.
  - Handled server `notification` events with `category == "TASK_FAILED"` in `PowerNodeAlertTracker.kt` to raise an immediate high-priority alert routed to `automation`.

---

### Phase 7 — Commercial 2D CAD Blueprint, Filament SceneView PBR 3D & Unified Room Modes (Completed)
- [x] **Unified 3-Mode Room Experience (`Switchboard` | `2D Blueprint` | `3D View`):** Preserved shared room configuration, relay telemetry, live REST/SSE toggles, and board/channel assignments across all 3 views (`RoomControlScreen.kt`, `FloorPlanScreen.kt`, `RoomLayoutInspectorAndDialogs.kt`).
- [x] **Redesigned Architectural 2D Blueprint (`RoomBlueprint2DCanvas.kt`):** Added dark navy CAD walls, double-line framing, window mullions, door swing arc, metric scale rulers (`0.5m` / `1.0m` grid), restrained furniture silhouettes, iterative collision avoidance (`RoomStageProjection.resolveMarkerCollisions`) with leader lines, pan/pinch-zoom/reset controls, compact markers, and a floating selection card with live Switch toggle.
- [x] **Google Filament / SceneView `2.2.1` PBR 3D Renderer & Reusable `.glb` Library (`RoomScene3DView.kt`, `RoomModelLibrary.kt`):** Integrated 14 multi-part PBR `.glb` models (`app/src/main/assets/models/*.glb`) with async memory + disk HTTP caching (`cacheDir/glb_models/`), dynamic `LightNode(POINT)` + PBR emissive factor state binding, smooth `onFrame` ceiling fan rotation, camera orbit/pan/zoom + instant `jumpToBookmark` reset, and raycast `collisionSystem.hitTest(...)` tap selection + live Switch control.
- [x] **Fan Vector Icon & Android 15+ FGS Stability Fix:** Replaced `Icons.Default.Toys` with `Icons.Default.Cyclone` across room/dashboard/stage views and handled `dataSync` quota exhaustion (`ForegroundServiceStartNotAllowedException` / `onTimeout`) safely in `SmartHomeMonitorService.kt`.
