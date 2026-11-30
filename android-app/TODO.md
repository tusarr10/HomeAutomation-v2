# SmartHome Android App - Master Implementation Checklist

**Design Reference:** Professional 10-Screen Suite (Local • Secure • Offline First)  
**Target Platform:** Pure Native Android (Kotlin + Jetpack Compose + Material 3)  
**Connected Backend:** Edge Relay Server (`relay-server/` Port 9200) & Central Server (`central-server/` Port 9100)  
**Live Target Host:** `http://192.168.1.2:9200` (Configurable to any IP, TLS 9443, or Web URL)  
**Data Binding:** **100% Pure Live Server Telemetry (Zero Dummy / Hardcoded Data)**  

---

## 📋 Implementation Progress

| # | Screen / Module | Live Backend Endpoint | Status | Real Data Mapping |
|:---:|:---|:---|:---:|:---|
| **1** | **Dashboard (Home)** | `GET /api/v1/mobile/bootstrap` | ✅ Live | Binds real active relays, live nodes count, breaker voltage ($V$), current ($A$), power ($W$), and kWh |
| **2** | **Rooms & Homes** | `GET /api/v1/mobile/bootstrap` | ✅ Live | Dynamically renders real rooms from server database or unique relay rooms, real device counts |
| **3** | **Room Control** | `POST /api/v1/mobile/relays/:nodeId/:channelId/toggle` | ✅ Live | Live relays for the room, real GPIO pins, optimistic sub-15ms toggle & rollback on failure |
| **4** | **Devices (ESP Nodes)** | `GET /api/v1/mobile/bootstrap` | ✅ Live | Real hardware nodes (`NODE-BCDDC223386C`, `NODE-68C63AF67479`, Tuya Breaker), real IP, RSSI & heap |
| **5** | **Relays & Actuators** | `GET /api/v1/mobile/bootstrap` & `POST .../batch-room` | ✅ Live | Real channels grouped by device, room, or function. Sub-15ms `Test All ON` and `Test All OFF` |
| **6** | **Smart Breaker / Energy**| `POST /api/v1/mobile/breaker/switch` | ✅ Live | Real contactor state (`switchState`), voltage ($V$), current ($A$), power ($W$), cumulative kWh |
| **7** | **Automation & Scenes** | `GET /api/v1/automations` & `POST .../toggle` | ✅ Live | Fetches real automation rules from SQLite database, live toggle, + Add Rule action |
| **8** | **Floor Plan (2D Blueprint)**| Dynamic pin assignment from real room relays | ✅ Live | Interactive architectural canvas mapping real room channels to interactive glowing pins |
| **9** | **Telemetry & Analytics**| `GET /api/v1/analytics/energy/history` & `.../summary` | ✅ Live | Real energy history slots from SQLite DB, live cubic bezier spline chart, real tariff billing cost |
| **10**| **Settings & Management**| `DataStore` + `SmartHomeRepository.evaluateAndConnect()` | ✅ Live | Connects directly to `192.168.1.2:9200` (or custom IP / Web URL), live ping tester & auto-reconnect |

---

## 🛠️ Step Execution Plan
- [x] **Step 1:** Configure default `192.168.1.2:9200` and ConnectionProfile in DataStore
- [x] **Step 2:** Align all Kotlin models (`BootstrapModels.kt`, `TelemetryEvents.kt`) with live Go server JSON schemas
- [x] **Step 3:** Implement real Retrofit API endpoints and SSE stream listeners for all 10 features
- [x] **Step 4:** Purge all dummy / sample fallback data from ViewModels, screens, and components
- [x] **Step 5:** Add genuine empty states, live connection banners, and retry/reconnect controls
- [x] **Step 6:** Verify Android Studio project build readiness and documentation
