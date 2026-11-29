# SmartHome Feature Parity Audit: Relay Server vs Central Server

**Generated:** 2026-11-29  
**Reference Central Server:** `http://192.168.1.10:9100` (Node.js + Express + SQLite, Host PC)  
**Edge Relay Server:** `http://192.168.1.2:9200` (Go binary `smarthome-edge`, OpenWrt MT7986A Router)

---

## Executive Summary

| Category | Total Features | Completed in Relay Server | Incomplete / Partially Missing | Completion Rate |
| :--- | :---: | :---: | :---: | :---: |
| **1. Dashboard & System Metrics** | 6 | 6 | 0 | **100%** |
| **2. Device & Fleet Management** | 12 | 8 | 4 | **67%** |
| **3. Rooms & Properties (Homes)** | 9 | 7 | 2 | **78%** |
| **4. Relays & Appliance Control** | 6 | 5 | 1 | **83%** |
| **5. Smart Breaker & Energy Analytics** | 7 | 7 | 0 | **100%** |
| **6. LittleFS Filesystem Explorer** | 7 | 3 | 4 | **43%** |
| **7. OTA Firmware Updates** | 7 | 5 | 2 | **71%** |
| **8. IR Remote & Code Learner** | 4 | 1 | 3 | **25%** |
| **9. Sensors & Telemetry Monitoring** | 5 | 5 | 0 | **100%** |
| **10. Automations & Rules Engine** | 4 | 4 | 0 | **100%** |
| **11. System Logs, Events & Audit** | 5 | 5 | 0 | **100%** |
| **12. Edge-to-Central Offline Sync** | 4 | 4 | 0 | **100%** |
| **TOTALS** | **76** | **60** | **16** | **79%** |

---

## Detailed Feature Verification Matrix

### 1. Dashboard & System Overview

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Host System Telemetry** | ✅ Live (`/proc` on Linux / OS on PC) | ✅ Live MT7986A OpenWrt | **COMPLETED** | Reads real `/proc/loadavg`, `/proc/meminfo`, `/proc/uptime`, and USB storage on OpenWrt. |
| **Server Services Status** | ✅ Real-time status badges | ✅ Real-time status badges | **COMPLETED** | Monitors TCP, HTTP, WebSocket, MQTT, Device Manager, and Automation Engine. |
| **Network Throughput & Counters** | ✅ RX/TX bytes and messages | ✅ RX/TX bytes and messages | **COMPLETED** | Live network charts and throughput counters. |
| **Quick Relays Dashboard Control** | ✅ Instant toggle on cards | ✅ Instant toggle on cards | **COMPLETED** | Filters strictly to online nodes with DOM optimistic toggle. |
| **Timezone Alignment** | ✅ Local time (IST +5:30) | ✅ Local time (IST +5:30) | **COMPLETED** | Embedded `tzdata` in Go binary ensures `Asia/Kolkata` functions natively on OpenWrt. |
| **Overview Device Summary Table** | ✅ Online/offline breakdown | ✅ Online/offline breakdown | **COMPLETED** | Device rows match 1-to-1 with active fleet. |

---

### 2. Device & Fleet Management

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Probe & Register Node** | ✅ `POST /nodes/add` | ✅ `POST /api/v1/nodes/add` | **COMPLETED** | Probes hardware node `/api/status`, auto-extracts channels and registers node. |
| **Quarantined Node Deletion** | ✅ `DELETE /nodes/:id` | ✅ `DELETE /api/v1/nodes/:id` | **COMPLETED** | Archives node to `deleted_nodes` table, purges from fleet, and cascades to Central. |
| **Suppression of Auto-Resurrection** | ✅ Heartbeats update quarantine | ✅ Heartbeats update quarantine | **COMPLETED** | Deleted nodes transmitting UDP/TCP telemetry do NOT auto-reappear in fleet. |
| **Restore Deleted Device Modal** | ✅ `POST /nodes/:id/restore` | ✅ `POST /api/v1/nodes/:id/restore` | **COMPLETED** | `🗑️ Deleted Devices` badge button opens modal; 1-click restore immediately re-probes LAN IP. |
| **Main Breaker Deletion Lock** | ✅ Strict delete lock | ✅ Strict delete lock (`HTTP 400`) | **COMPLETED** | `NODE-30487DE85D5C` is software-protected against deletion. |
| **Batch Ping Fleet** | ✅ `POST /nodes/batch-ping` | ✅ `POST /api/v1/nodes/batch-ping` | **COMPLETED** | Concurrently probes all online nodes and refreshes response latency. |
| **Batch Sync Pins** | ✅ `POST /nodes/batch-sync-pins` | ✅ `POST /api/v1/nodes/batch-sync-pins` | **COMPLETED** | Queries `/api/gpio` on all active nodes and updates local channel maps. |
| **Edit Node Settings Modal** | ✅ Full settings editor | ✅ Full settings editor | **COMPLETED** | Modifies friendly name, IP address, room partition, home ID, and auth credentials. |
| **Reboot Hardware Node** | ✅ `POST /nodes/:id/reboot` | ❌ Not routed (`404`) | **REMAINING** | Central calls node `/api/system/reboot`; Relay Server lacks the reboot endpoint handler. |
| **Hardware Serial Logs Modal** | ✅ `GET /nodes/:id/logs` | ❌ Not routed (`404`) | **REMAINING** | Central proxies microcontroller serial log buffer; Relay Server lacks `/logs` handler. |
| **I2C Bus Scan & PCF8574 Channels** | ✅ `/i2c/scan`, `/auto-channels` | ❌ Not routed (`404`) | **REMAINING** | Central can scan I2C bus and auto-provision 8 PCF channels; Relay Server lacks handlers. |
| **Key Exchange (Pair / Unpair)** | ✅ `/nodes/:id/pair` | ❌ Not routed (`404`) | **REMAINING** | Central pairs node with `server_key`; Relay Server relies on Basic Auth or open API. |

---

### 3. Rooms & Properties (Homes) Management

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **List Homes & Rooms** | ✅ `GET /homes`, `/rooms` | ✅ `GET /api/v1/homes`, `/rooms` | **COMPLETED** | Populates room tabs and filter selectors. |
| **Create Room** | ✅ `POST /homes/:id/rooms` | ✅ `POST /api/v1/homes/:id/rooms` | **COMPLETED** | Creates room partition with name, floor level, and icon. |
| **Modify Room (Edit Room Modal)** | ✅ `PUT /rooms/:id` | ✅ `PUT /api/v1/rooms/:id` | **COMPLETED** | Dark modal `#0f172a`; updates room name with automatic cascade renaming to all nodes & relays. |
| **Delete Room with Validation** | ✅ `DELETE /rooms/:id` | ✅ `DELETE /api/v1/rooms/:id` | **COMPLETED** | Validates assigned nodes; returns `HTTP 400` if nodes are assigned to prevent orphaned devices. |
| **Assign Whole Device to Room** | ✅ `POST /nodes/:id/assign` | ✅ `POST /api/v1/nodes/:id/assign` | **COMPLETED** | Assigns hardware node to room or shared utility (`General`, `Mains`, `1st Floor Common`). |
| **Assign Individual Relay Channels** | ✅ `POST /rooms/:id/assign-devices` | ✅ `POST /api/v1/rooms/:id/assign-devices` | **COMPLETED** | Remaps specific relay channels (e.g. Channel 3 to Kitchen, Channel 4 to Living Room). |
| **Save Room 2D/3D Layout & Staging** | ✅ `POST /rooms/:id/layout` | ✅ `POST /api/v1/rooms/:id/layout` | **COMPLETED** | Persists appliance coordinates and rotation stage in `rooms.layout_json`. |
| **Modify Home / Site Details** | ✅ `PUT /homes/:id` | ❌ Missing route (`404`) | **REMAINING** | Relay Server cannot edit Home name/address from UI. |
| **Delete Home / Site** | ✅ `DELETE /homes/:id` | ❌ Missing route (`404`) | **REMAINING** | Relay Server cannot delete an entire Home entry. |

---

### 4. Relays & Actuators Control

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Relay State Toggle** | ✅ Direct LAN + TCP fallback | ✅ Direct LAN + TCP fallback | **COMPLETED** | Low-latency direct HTTP POST to node `/api/gpio/state`. |
| **Batch Room Switch** | ✅ `POST /relays/batch-room` | ✅ `POST /api/v1/relays/batch-room` | **COMPLETED** | Turns all appliances in a room ON/OFF simultaneously. |
| **Batch Property / Home Switch** | ✅ `POST /relays/batch-home` | ✅ `POST /api/v1/relays/batch-home` | **COMPLETED** | Master property-wide ON/OFF switch. |
| **Channel State Synchronization** | ✅ `POST /relays/sync` | ✅ `POST /api/v1/relays/sync` | **COMPLETED** | Syncs hardware pin states with local SQLite state. |
| **Relay Event Audit Logging** | ✅ Logs every toggle in DB | ✅ Logs every toggle in DB | **COMPLETED** | Every manual or automated relay toggle is logged to `relay_events`. |
| **Relay Advanced Channel Config** | ✅ Pushes name/icon to node | ⚠️ Updates local DB only | **PARTIALLY COMPLETED** | Relay Server updates local channel info but does not push `/api/config` back to node LittleFS. |

---

### 5. Smart Breaker & Energy Analytics

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Real-time Electrical Telemetry** | ✅ V, A, W, Hz, mA, °C live | ✅ V, A, W, Hz, mA, °C live | **COMPLETED** | Live updates over WebSocket from LAN bridge (`192.168.1.25:8085`). |
| **Breaker Protection Policy** | ✅ Permanent ON lock | ✅ Permanent ON lock | **COMPLETED** | Accidental trips and deletion requests are blocked. |
| **Energy Integration Engine** | ✅ Power accumulation in DB | ✅ Power accumulation in DB | **COMPLETED** | Background integration logs active wattage and delta kWh. |
| **24-Hour Hourly Profile Profile** | ✅ Hourly consumption breakdown | ✅ Hourly consumption breakdown | **COMPLETED** | IST (+5:30) aligned timeline matching current local evening hours. |
| **7-Day & 30-Day Energy Views** | ✅ Daily & weekly aggregation | ✅ Daily & weekly aggregation | **COMPLETED** | Aggregated consumption and demand peak tracking. |
| **Cost & Tariff Settings** | ✅ Configurable per-kWh rate | ✅ Configurable per-kWh rate | **COMPLETED** | Calculates estimated expenditure based on local power rate. |
| **Breaker LAN Device Selector** | ✅ `/breaker/devices/select` | ✅ `/api/v1/breaker/devices/select` | **COMPLETED** | Selects target Tuya breaker on the local subnet. |

---

### 6. LittleFS Filesystem Explorer

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **List Partition Files** | ✅ Real `/api/fs/list` | ✅ Proxies `/api/fs/list` | **COMPLETED** | Shows file names, sizes, partition usage, and free flash memory. |
| **Inspect File Content** | ✅ Reads raw JSON/text file | ✅ Reads raw JSON/text file | **COMPLETED** | Fetches file content via `/api/fs/download` and renders in editor. |
| **Fast-Path Edit & Save Content** | ✅ Direct save `< 5KB` | ✅ Direct save `< 5KB` | **COMPLETED** | Proxies edit to node `/api/fs/save-content` without flash corruption. |
| **Download Binary / File from Node** | ✅ Streams file from node | ⚠️ Mock binary download | **INCOMPLETE IN RELAY** | Relay Server returns static dummy bytes instead of streaming real file from node. |
| **Upload File to Flash** | ✅ Multi-part upload to node | ❌ Handler missing | **MISSING IN RELAY** | Relay Server has no handler for uploading new files to LittleFS. |
| **Delete File from Flash** | ✅ Calls node `/api/fs/delete` | ⚠️ Mock `{ "success": true }` | **INCOMPLETE IN RELAY** | Relay Server returns mock success without forwarding delete call to node. |
| **Flash Partition Backup / Snapshot** | ✅ Full snapshot in DB | ⚠️ Mock backup record | **INCOMPLETE IN RELAY** | Does not backup real file bundle to database. |

---

### 7. OTA Firmware Updates

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Firmware Catalog & Listing** | ✅ `GET /firmware` | ✅ `GET /api/v1/firmware` | **COMPLETED** | Lists uploaded firmware binaries, version tags, and hardware models. |
| **Firmware Binary Upload** | ✅ Multi-part binary upload | ✅ Multi-part binary upload | **COMPLETED** | Stores binary on disk with SHA256 verification and version comparison. |
| **Firmware Binary Download** | ✅ Streams `.bin` file | ✅ Streams `.bin` file | **COMPLETED** | `GET /api/v1/firmware/:id/download` streams firmware binary. |
| **Firmware Binary Delete** | ✅ Removes binary & DB row | ✅ Removes binary & DB row | **COMPLETED** | `DELETE /api/v1/firmware/:id` cleans up stored binary files. |
| **OTA Pre-Check & Diagnostics** | ✅ Checks heap, flash, RSSI | ✅ Checks heap, flash, RSSI | **COMPLETED** | Pre-check ensures node has sufficient free RAM/flash for OTA upgrade. |
| **OTA Live Deployment** | ✅ Direct push to node `/update` | ⚠️ Audit logged, deploy partial | **PARTIALLY COMPLETED** | Handles deploy options and logs audit, but direct flash stream to node needs live link. |
| **OTA History & Node Backups** | ✅ Backup & history records | ✅ Backup & history records | **COMPLETED** | `GET /api/v1/ota/history` and `/api/v1/ota/backups` working. |

---

### 8. IR Remote & Code Learner

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Virtual Remotes in Room Layout** | ✅ Saved in DB per room | ✅ Saved in `rooms.remotes_json` | **COMPLETED** | TV, AC, and Fan remote widgets render on Room View. |
| **Transmit IR Code** | ✅ `POST /nodes/:id/ir/transmit` | ❌ Route missing in `router.go` | **MISSING IN RELAY** | Frontend attempts to send IR command, but Relay Server returns `404`. |
| **Live IR Training / Learning** | ✅ `/ir/train/start`, `/stop`, `/result` | ❌ Routes missing in `router.go` | **MISSING IN RELAY** | Capturing new remote codes from physical IR receiver is missing in Relay Server. |
| **Custom Remote Button Editor** | ✅ Saves button name, icon, code | ❌ Missing backend handlers | **MISSING IN RELAY** | Cannot map new buttons to virtual remotes on Relay Server. |

---

### 9. Sensors & Dedicated Telemetry UI

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Decoupled Sensors Tab** | ✅ `GET /sensors` | ✅ `GET /api/v1/sensors` | **COMPLETED** | Separates sensor inputs (analog, digital, voltage) from switches. |
| **AC RMS / DC Voltage Telemetry** | ✅ Live voltage readings | ✅ Live voltage readings | **COMPLETED** | Real-time voltage display and calculation. |
| **Sensor Telemetry Ingestion** | ✅ `POST /telemetry` | ✅ `POST /api/v1/telemetry` | **COMPLETED** | Ingests sensor payloads and stores in `telemetry_logs`. |
| **Telemetry History Graph** | ✅ Charting endpoints | ✅ Charting endpoints | **COMPLETED** | Real-time graphs for sensor values. |
| **Voltage Calibration Modal** | ✅ Calibration multiplier editor | ✅ Calibration multiplier editor | **COMPLETED** | Adjusts calibration multipliers for ADC sensors. |

---

### 10. Automations & Rules Engine

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **List Automations** | ✅ `GET /automations` | ✅ `GET /api/v1/automations` | **COMPLETED** | Lists edge automation rules with triggers and actions. |
| **Create Automation Rule** | ✅ `POST /automations` | ✅ `POST /api/v1/automations` | **COMPLETED** | Saves time, sensor, or threshold triggers with target actions. |
| **Toggle Automation Rule** | ✅ `POST /automations/:id/toggle` | ✅ `POST /api/v1/automations/:id/toggle` | **COMPLETED** | Enables or disables rules. |
| **Delete Automation Rule** | ✅ `DELETE /automations/:id` | ✅ `DELETE /api/v1/automations/:id` | **COMPLETED** | Removes automation rule from DB and engine. |

---

### 11. System Logs, Events, Notifications & Audit

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Audit Logs** | ✅ `GET /system/logs` | ✅ `GET /api/v1/system/logs` | **COMPLETED** | Logs user logins, device modifications, deletions, and commands. |
| **System Events** | ✅ `GET /system/events` | ✅ `GET /api/v1/system/events` | **COMPLETED** | Logs hardware connection drops, errors, and system warnings. |
| **Notifications Inbox** | ✅ `GET /system/notifications` | ✅ `GET /api/v1/system/notifications` | **COMPLETED** | Shows alerts with severity badges. |
| **Unread Notification Badge** | ✅ Live counter | ✅ Live counter | **COMPLETED** | Displays badge count on bell icon in top header. |
| **Database Vacuum & Clear Logs** | ✅ `/database/vacuum`, `/clear-logs` | ✅ `/database/vacuum`, `/clear-logs` | **COMPLETED** | Prevents SQLite database growth on router USB flash. |

---

### 12. Edge-to-Central Offline Sync

| Feature / Action | Central Server (`9100`) | Relay Server (`9200`) | Status | Verification Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Autonomous Local Control** | N/A (Server Hub) | ✅ 100% Autonomous | **COMPLETED** | Relay Server operates all LAN devices even if Central Server is completely offline. |
| **Telemetry Spooler** | N/A | ✅ RAM + Disk Spool | **COMPLETED** | Buffers offline events in SQLite and spools to Central when connection restores. |
| **Config Cache Persistence** | N/A | ✅ `config_cache.json` | **COMPLETED** | Stores state snapshot locally on router so reboot recovers all mappings instantly. |
| **Bidirectional State Sync** | ✅ Ingests edge snapshots | ✅ Syncs relay & pin changes | **COMPLETED** | Real-time sync between Central and Relay Server. |

---

## Roadmap of Remaining Features to Implement in Relay Server

These **16 remaining items** are organized in order of priority:

### Priority 1: High-Impact Daily Features (Devices & Files)
1. **Node Reboot (`POST /api/v1/nodes/:id/reboot`)**:
   - Forward HTTP POST `/api/system/reboot` to the physical microcontroller.
2. **Hardware Serial Logs (`GET /api/v1/nodes/:id/logs`)**:
   - Proxy the node's live serial ring buffer from `http://<node-ip>/api/logs` so the Hardware Logs modal works.
3. **LittleFS Real Download & Delete**:
   - In `handleLittleFSProxy`, proxy `/api/fs/download` and `/api/fs/delete` directly to the node instead of returning static stubs.
4. **LittleFS Upload (`POST /api/v1/nodes/:id/fs/upload`)**:
   - Implement multi-part form upload forwarding to the node.

### Priority 2: Home & Remote Controls
5. **IR Transmit (`POST /api/v1/nodes/:id/ir/transmit`)**:
   - Forward NEC/RC5 code payload to `http://<node-ip>/api/ir/send`.
6. **IR Code Learner (`/api/v1/nodes/:id/ir/train/*`)**:
   - Implement `start`, `stop`, and `result` endpoints for recording remote buttons.
7. **Home Edit & Delete (`PUT /api/v1/homes/:id`, `DELETE /api/v1/homes/:id`)**:
   - Add routes and DB operations for modifying or removing Home entries.

### Priority 3: Hardware Diagnostics & Security
8. **I2C Bus Scan & Auto-Provision (`/api/v1/nodes/:id/i2c/*`)**:
   - Scan I2C addresses on ESP nodes and auto-configure PCF8574 expander pins.
9. **Node Pairing Handshake (`POST /api/v1/nodes/:id/pair`)**:
   - Exchange authentication tokens with physical nodes.
10. **OTA Direct Flash Stream**:
    - Finalize streaming upload to node `/update` directly from the router.
