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
