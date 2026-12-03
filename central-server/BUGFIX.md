# Central Server Bugfix Log

---

## BUG-001: Tuya Smart Circuit Breaker False `1 mA` Earth Leakage Reading (DP 126 vs DP 107 Mis-Mapping)

- **Date Reported:** 2026-12-01
- **Status:** Fixed & Verified Live (Production Central Server + Tuya Local Bridge)
- **Affected Components:**
  - [`smart_breaker_portal/server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py) (spawned & consumed by `TuyaBreakerBridge`)
  - [`central-server/src/tuyaBridge.js`](file:///d:/ai/HomeAutomation%20v2/central-server/src/tuyaBridge.js)
  - [`central-server/public/assets/app.js`](file:///d:/ai/HomeAutomation%20v2/central-server/public/assets/app.js)
  - [`prod/central-server/`](file:///d:/ai/HomeAutomation%20v2/prod/central-server/) (synchronized production build)
  - [`TUYA_SMART_BREAKER_DP_REFERENCE.md`](file:///d:/ai/HomeAutomation%20v2/TUYA_SMART_BREAKER_DP_REFERENCE.md)

---

### 1. Symptom

On `2026-12-01`, the Central Server Smart Breaker dashboard began displaying:

- **Residual Earth Leakage:** `1 mA` (`⚠️ Residual Draw`)
- **Leakage Limit:** `200 mA`

However, at the exact same time:
- The physical Smart Circuit Breaker LCD display (`192.168.1.25`, `B-B1-M`) showed **`0 mA`**.
- The official Smart Life mobile app also showed **`0 mA`**.

Database inspection of `energy_history` in [`prod/central-server/data/fleet.db`](file:///d:/ai/HomeAutomation%20v2/prod/central-server/data/fleet.db) confirmed `leakage_current_ma` had been `0` across **33,534 samples** (`2026-11-26 21:23:31` to `2026-12-01 07:53:47`), and suddenly switched to `1` starting at `2026-12-01 10:45:26` after a power/session cycle.

---

### 2. Root Cause Analysis

A direct read-only Tuya LAN query (`tinytuya.OutletDevice.status()`) and an authoritative Tuya Cloud Thing Model inspection (`/v2.0/cloud/thing/d705ffaccaf4d0f1b1addg/model` and `/shadow/properties`, product ID `z5humpatqlqefnfe`) revealed that several custom vendor Data Points (DPs `107`–`133`) had been mis-mapped in [`smart_breaker_portal/server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py) and [`central-server/public/assets/app.js`](file:///d:/ai/HomeAutomation%20v2/central-server/public/assets/app.js):

| DP ID | Previous (Incorrect) Mapping | Official Tuya Thing Model (`z5humpatqlqefnfe`) | Live Hardware Value | Why Symptom Happened |
|---|---|---|---|---|
| **DP 107** | Ignored / assumed reserved counter | **`leakage_current`** (`剩余电流显示`, `mA`, `scale: 0`) | **`0`** (`0 mA`) | Real leakage sensor DP was never read |
| **DP 126** | `leakage_current_ma` (Residual Earth Leakage) | **`notice_display`** (`通知展示`, 3-bit bitmap: `outagepwoer_notice`, `arrearage_notice`, `Insufficient_notice`) | **`1`** (`bit 0 = 1`) | Power-off/on cycle set bit `0` (`outagepwoer_notice`), which `server.py` reported as `1 mA` leakage |
| **DP 115** | `high_temp_threshold_c` (`°C`) | **`power_factor`** (`总功率因数`, `scale: 2`) | **`92`–`93`** (`0.92`–`0.93`) | Power factor fluctuated (`99 → 93 → 92`) and was shown as temperature cutoff |
| **DP 127** | `leakage_master_enabled` | **`sync_dp_info`** (`bool`) | `true` | Sync flag, not leakage switch |
| **DP 129** | `leakage_delay_s` | **`oc_protection_delay`** (`s`) | `1` | Over-current protection delay |
| **DP 130** | `overcurrent_limit_a` (`30 A`) | **`oc_recovery_delay`** (`s`) | `30` | Over-current recovery delay (`30 s`), not `30 A` |
| **DP 131** | `overcurrent_delay_s` | **`oc_count`** (count) | `0` | Continuous over-current count |
| **DP 132** | `leakage_threshold_ma` (`200 mA`) | **`leakage_recovery_delay`** (`s`) | `200` | Leakage recovery delay (`200 s`), not `200 mA` |
| **DP 133** | `auto_reclose_attempts` | **`leakage_count`** (count) | `10` | Continuous leakage event count |
| **DP 109** | Ignored | **`alarm_set_1`** (packed 4-byte rules) | `"AwLqYAQAAB4FAQBkBwJEwA=="` | Contains real thresholds: **Leakage = `30 mA`**, Over-temp = `100 °C`, Over-power = `17600 W`, Over-energy = `60000 kWh` |
| **DP 110** | Ignored | **`alarm_set_2`** (packed 4-byte rules) | `"AQAAPwMBAQ4EAQCq"` | Contains real thresholds: **Over-current = `63 A`**, **Over-voltage = `270 V`**, **Under-voltage = `170 V`** |

---

### 3. Fix Implemented

1. **Tuya Local Bridge ([`smart_breaker_portal/server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py#L185-L345)):**
   - Added `107`, `109`, `110` to `dev.updatedps(...)` refresh list (`#L185`).
   - Changed `leakage_ma` (`leakage_current_ma`) to read **`DP 107`** (`dps.get("107", 0)`) instead of `DP 126` (`#L242`, `#L276`, and `#L335` startup reference cache).
   - Decoded **`DP 126`** into `notice_display_raw` and `outage_power_notice` (`bool(notice_raw & 1)`) (`#L243`, `#L295-L296`).
   - Decoded **`DP 115`** as `power_factor = round(int(dps.get("115")) / 100.0, 2)` when present, falling back to `power_w / apparent_va` (`#L222-L226`).
   - Added packed 4-byte decoder for **`DP 109`** (`alarm_set_1`) and **`DP 110`** (`alarm_set_2`) with accurate defaults (`leakage_threshold_ma = 30`, `high_temp_threshold_c = 100`, `overcurrent_limit_a = 63` / `DP 120`) (`#L246-L264`), plus Thing Model delay/count fields (`leakage_recovery_delay_s`, `leakage_count`, `oc_protection_delay_s`, `oc_recovery_delay_s`, `oc_count`) (`#L278-L283`).

2. **Central Server Bridge Logger ([`central-server/src/tuyaBridge.js`](file:///d:/ai/HomeAutomation%20v2/central-server/src/tuyaBridge.js#L237-L238)):**
   - Updated `logSerial('RX', 'STATUS', ...)` and `logSerial('RX', 'PROTECT', ...)` to log `DP 107` as `EarthLeakage`, `DP 126` as `NoticeBit`, `DP 115` as `PF`, and `Cutoff=${decoded.high_temp_threshold_c || 100}°C`.

3. **Central Server Dashboard UI ([`central-server/public/assets/app.js`](file:///d:/ai/HomeAutomation%20v2/central-server/public/assets/app.js)):**
   - Updated `BREAKER_DP_NAMES` (`#L12084-L12113`) for DPs `103`–`133` to match the official Thing Model definitions.
   - Updated Residual Earth Leakage card threshold fallback from `200 mA` to `30 mA` (`#L12362-L12372`).
   - Updated Serial Console quick command chips (`get 107 (Leakage mA)`, `get 115 (Power Factor)`, `get 126 (Notice)`, `get 132 (Leakage Delay)`, `get 130 (OC Delay)`) (`#L12839-L12847`).
   - Updated Electrical Safety Matrix reference panel (`#L12966-L12971`).

4. **Documentation & Production Sync:**
   - Updated [`TUYA_SMART_BREAKER_DP_REFERENCE.md`](file:///d:/ai/HomeAutomation%20v2/TUYA_SMART_BREAKER_DP_REFERENCE.md#L37-L76) with the complete verified DP mapping table.
   - Synchronized [`central-server/src/tuyaBridge.js`](file:///d:/ai/HomeAutomation%20v2/central-server/src/tuyaBridge.js) and [`central-server/public/assets/app.js`](file:///d:/ai/HomeAutomation%20v2/central-server/public/assets/app.js) into [`prod/central-server/`](file:///d:/ai/HomeAutomation%20v2/prod/central-server/) and restarted the production Central Server (`task-5584`) and Python bridge.

---

### 4. Verification Results

1. **Syntax Checks:**
   - `python -m py_compile "smart_breaker_portal\server.py"` → exit code `0`
   - `node -c "central-server\src\tuyaBridge.js"` → exit code `0`
   - `node -c "central-server\public\assets\app.js"` → exit code `0`

2. **Live Bridge & Central Server Output (verified after restart):**
   - `http://127.0.0.1:8085/api/status`:
     - `reading.online`: `true` (`source: "live_device"`)
     - `dps["107"]`: `0` → `decoded.leakage_current_ma`: **`0`** (`0 mA`)
     - `decoded.leakage_threshold_ma`: **`30`** (`30 mA`)
     - `dps["126"]`: `1` → `decoded.notice_display_raw`: `1`, `decoded.outage_power_notice`: `true`
     - `dps["115"]`: `93` → `decoded.power_factor`: `0.93`
   - `http://localhost:9100/api/v1/breaker/status`:
     - `decoded.leakage_current_ma`: **`0`**
     - `decoded.leakage_threshold_ma`: **`30`**
     - `decoded.power_factor`: `0.93`

---

### 5. Follow-Up Note (Protection & Thresholds Write Controls)

The editable form controls in the `Protection & Thresholds` subtab ([`central-server/public/assets/app.js`](file:///d:/ai/HomeAutomation%20v2/central-server/public/assets/app.js#L12451-L12690) and `#L14155-L14175`) still target individual DP writes (`115`, `127`, `132`, `129`, `130`, `133`). On `z5humpatqlqefnfe` (`B-B1-M`) hardware, modifying alarm thresholds (`30 mA` leakage, `100 °C` thermal cutoff, `63 A` overcurrent, `270 V` / `170 V`) requires encoding packed 4-byte rules into **`DP 109`** (`alarm_set_1`) and **`DP 110`** (`alarm_set_2`) rather than writing `DP 115` / `DP 132` / `DP 130`. Updating those write handlers is tracked as a separate enhancement so live protection threshold behavior stays safe and predictable.
