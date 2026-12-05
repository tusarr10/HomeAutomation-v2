# TUYA SMART CIRCUIT BREAKER — DATA POINTS (DPs), API TYPES & POST EXAMPLES

**Scope:** Verified technical reference compiled from [`example/`](file:///d:/ai/HomeAutomation%20v2/example) and the local HTTP bridge [`smart_breaker_portal/server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py) in `d:\ai\HomeAutomation v2`.

**Primary Source Files (All Verified Present):**
- Live device & TinyTuya captures:
  - [`example/data/smartlife/devices.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/devices.json)
  - [`example/data/smartlife/tuya-raw.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/tuya-raw.json)
  - [`example/data/smartlife/snapshot.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/snapshot.json)
  - [`example/data/smartlife/dps_diagnostic.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/dps_diagnostic.json)
  - [`example/data/smartlife/dp102_samples.jsonl`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/dp102_samples.jsonl)
  - [`example/data/smartlife/dp_snapshots.jsonl`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/dp_snapshots.jsonl)
  - [`example/data/smartlife/tinytuya.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/tinytuya.json)
  - [`example/data/smartlife/app.py`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/app.py), [`dr.py`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/dr.py), [`diagnose_dps.py`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/diagnose_dps.py), [`observe_dps.py`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/observe_dps.py)
- Extracted Smart Life MiniApp bundle:
  - [`example/data/A96CC3BEEB77E6C12E6A49489880332D/Resources/1.2.10_6Atwjeh5s6G8NERj/main.js`](file:///d:/ai/HomeAutomation%20v2/example/data/A96CC3BEEB77E6C12E6A49489880332D/Resources/1.2.10_6Atwjeh5s6G8NERj/main.js)
  - [`example/data/A96CC3BEEB77E6C12E6A49489880332D/Common/I18N/z5humpatqlqefnfe_0_en_GB.json`](file:///d:/ai/HomeAutomation%20v2/example/data/A96CC3BEEB77E6C12E6A49489880332D/Common/I18N/z5humpatqlqefnfe_0_en_GB.json)
- Local HTTP Bridge:
  - [`smart_breaker_portal/server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py)
  - [`smart_breaker_portal/device_config.json`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/device_config.json)

---

## 1. Two DP Schemas in `example/`

The `example/` folder contains **two distinct DP numbering schemes**:

1. **Live Physical Breaker (`tdq`, model `KB-A1H-A` / `B-B1-M`, product ID `zbk13wyhyhjrrtvu`, protocol `3.5`)** — the real DPs returned by your hardware on LAN (`192.168.1.25:6668` in [`device_config.json`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/device_config.json#L5); historically `192.168.1.100:6668` in [`devices.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/devices.json#L215)).
2. **Tuya MiniApp & Virtual `dlq` Schema (`yspll4ox6nsjjge0` and `main.js`)** — the generic single-phase circuit breaker schema used by the Smart Life MiniApp panel and the virtual test device (`vdevo179252300265134`) in [`devices.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/devices.json#L1-L135).

> **Note:** Several DP IDs overlap numerically between the two schemas with different meanings (for example, `102` is the 8-byte V/I/P packet on the live `tdq` breaker vs. `timer_on` in `main.js`; `108` is the main breaker switch on live `tdq` vs. `loop_countdown` in `main.js`).

---

## 2. Live Breaker Data Points (`z5humpatqlqefnfe` / `zbk13wyhyhjrrtvu`)

Verified against the official Tuya Thing Model (`/v2.0/cloud/thing/d705ffaccaf4d0f1b1addg/model` & `shadow/properties`), [`snapshot.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/snapshot.json), [`dps_diagnostic.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/dps_diagnostic.json), [`devices.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/devices.json#L137-L217), [`dp102_samples.jsonl`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/dp102_samples.jsonl), [`dp_snapshots.jsonl`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/dp_snapshots.jsonl), live hardware query on `192.168.1.25`, and decoded in [`server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py#L82-L315):

| DP ID | Official Thing Model Code | Data Type | Observed Values | Scaling / Decoding |
|---|---|---|---|---|
| **17** | `add_ele` (Incremental energy) | Integer (`ro`) | `6`, `7`, `8`, `9`, `10`, `14` | `min: 0`, `max: 500000`, `scale: 3` (`k·wh`) |
| **26** | `fault` (Fault / alarm bitmap) | Bitmap (`ro`) | `0` | 12-bit alarm mask (see Section 2.2) |
| **38** | `relay_status` (Power-on recovery state) | Enum (`rw`) | `"memory"`, `"on"` | Thing Model `["off", "on", "memory"]` (`devices.json` `["0", "1", "2"]`) |
| **40** | `child_lock` (Maintenance lock) | Boolean (`rw`) | `false` | `true` locks breaker open (blocks turning ON) |
| **41** | `cycle_time` (Cycle schedule string) | String (`rw`) | `""` | `maxlen: 255` |
| **101** | `total_forward_energy` | Integer (`ro`) | `5085`, `5141`–`5159`, `11538` | `scale: 2` → `÷ 100` (`115.38 kW·h`) |
| **102** | `phase_a` (Live V / I / P packet) | Raw (`ro`) | `"CdgACZsAAmQ="`, `"CgoADhEAAwo="` | 8-byte big-endian payload; requested via `updatedps` (see Section 2.1) |
| **103** | `switch_prepayment` | Boolean (`rw`) | `false`, `true` | Prepaid electricity switch |
| **104** | `clear_energy` | Boolean (`rw`) | `false` | Write `true` to clear remaining prepaid balance |
| **105** | `balance_energy` | Integer (`ro`) | `0` | `scale: 2` → `÷ 100` (`kW·h`) |
| **106** | `charge_energy` | Integer (`rw`) | `0` | `scale: 2` → recharge amount |
| **107** | `leakage_current` (**Real residual leakage**) | Integer (`ro`) | `0` | `min: 0`, `max: 999`, `scale: 0`, unit: **`mA`** |
| **108** | `switch` (Main contactor switch) | Boolean (`rw`) | `true`, `false` | `true` = ON (closed), `false` = OFF (open) |
| **109** | `alarm_set_1` (Protection rules) | Raw (`rw`) | `"AwLqYAQAAB4FAQBkBwJEwA=="` | Packed 4-byte rules: Over-energy (`60000 kWh`), **Leakage (`30 mA`)**, Over-temp (`100 °C`), Over-power (`17600 W`) |
| **110** | `alarm_set_2` (Protection rules) | Raw (`rw`) | `"AQAAPwMBAQ4EAQCq"` | Packed 4-byte rules: **Over-current (`63 A`)**, **Over-voltage (`270 V`)**, **Under-voltage (`170 V`)** |
| **111** | `breaker_id` | String (`ro`) | `"KB-A1H-A  "`, `"B-B1-M"` | Hardware model identifier (`maxlen: 255`) |
| **112** | `supply_frequency` | Integer (`ro`) | `499`, `500`, `501` | `scale: 1` → `÷ 10` (`49.9 Hz`, `50.0 Hz`, `50.1 Hz`) |
| **113** | `countdown` | Integer (`rw`) | `0` | Seconds (`0`–`86400 s`) |
| **114** | `temp_value` (Internal temperature) | Integer (`ro`) | `32`, `35`, `36` | `scale: 0`, `unit: "°C"` (`-99999`..`99999`) |
| **115** | `power_factor` | Integer (`ro`) | `92`, `93`, `97`–`100` | `scale: 2` → `÷ 100` (`92` = `0.92`) |
| **116** | `timer_on` (Power-on delay) | Integer (`rw`) | `5` | Seconds (`1`–`999 s`) |
| **117** | `over_vol_protect_time` | Integer (`rw`) | `1` | Over/under-voltage trip delay (`1`–`999 s`) |
| **118** | `over_vol_recovery_time` | Integer (`rw`) | `30` | Over/under-voltage recovery delay (`1`–`999 s`) |
| **119** | `energy_mode` | Boolean (`rw`) | `true` | Power-saving / backlight mode |
| **120** | `over_cul` | Integer (`rw`) | `1` | Over-current setting (`1`–`200 A`) |
| **121** | `over_vol` | Integer (`ro`) | `14144` | Over-voltage raw register (`V`) |
| **122** | `loop_countdown` | Integer (`rw`) | `0` | Loop countdown (`0`–`59940` min) |
| **123** | `insufficient_threshold` | Integer (`rw`) | `1000` | `scale: 2` → `10.00 kW·h` low-balance threshold |
| **124** | `custom_raw` | Raw (`rw`) | `"AQA/AgAAAwEs..."` | Custom hardware limits table |
| **125** | `product_class` | Raw (`ro`) | `"AgL9"` | Hex `02 02 fd` (`2_2_253`) |
| **126** | `notice_display` (**NOT leakage!**) | Bitmap (`ro`) | `0`, `1` | 3-bit notice flags: bit `0` = `outagepwoer_notice`, bit `1` = `arrearage_notice`, bit `2` = `Insufficient_notice` |
| **127** | `sync_dp_info` | Boolean (`rw`) | `true` | Sync DP info flag |
| **129** | `oc_protection_delay` | Integer (`rw`) | `1` | Over-current protection trip delay (`1`–`999 s`) |
| **130** | `oc_recovery_delay` | Integer (`rw`) | `30` | Over-current recovery delay (`1`–`999 s`) |
| **131** | `oc_count` | Integer (`rw`) | `0` | Continuous over-current count (`0`–`20`) |
| **132** | `leakage_recovery_delay` | Integer (`rw`) | `10`, `200` | Leakage recovery delay (`1`–`999 s`) |
| **133** | `leakage_count` | Integer (`rw`) | `3`, `10` | Continuous leakage count (`0`–`20`) |

### 2.1 DP `102` Binary Layout (8 Bytes, Big-Endian)

Implemented in [`decode_dp102`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py#L82-L99) and [`app.py`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/app.py#L69-L92):

| Byte Offset | Length | Field | Formula | Capture 1 (`09 d8 00 09 9b 00 02 64` / `"CdgACZsAAmQ="`) | Live Capture (`0a 0a 00 0e 11 00 03 0a` / `"CgoADhEAAwo="`) |
|---|---|---|---|---|---|
| `0..1` | 2 bytes (`uint16` BE) | Voltage | `raw / 10.0` (`V`) | `0x09d8 = 2520` → `252.0 V` | `0x0a0a = 2570` → `257.0 V` |
| `2..4` | 3 bytes (`uint24` BE) | Current | `raw / 1000.0` (`A`) | `0x00099b = 2459` → `2.459 A` | `0x000e11 = 3601` → `3.601 A` |
| `5..7` | 3 bytes (`uint24` BE) | Active Power | `raw` (`W`) / `raw / 1000.0` (`kW`) | `0x000264 = 612` → `612 W` (`0.612 kW`) | `0x00030a = 778` → `778 W` (`0.778 kW`) |

Derived values in [`server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py#L221-L222):
- `apparent_power_va = voltage * current`
- `power_factor = round(power_w / apparent_power_va, 3)`

### 2.2 DP `26` (`fault`) 12-Bit Alarm Bitmap

From [`devices.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/devices.json#L162-L180) and [`decode_fault_bitmap`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py#L101-L118):

| Bit | Mask (`1 << bit`) | Tuya Label (`devices.json`) | Decoded Key in `server.py` |
|---|---|---|---|
| `0` | `1` | `leakagecurr_alarm` | `leakage_alarm` |
| `1` | `2` | `ov_cr` | `overcurrent_alarm` |
| `2` | `4` | `ov_vol` | `overvoltage_alarm` |
| `3` | `8` | `undervoltage_alarm` | `undervoltage_alarm` |
| `4` | `16` | `credit_alarm` | `credit_alarm` |
| `5` | `32` | `higtemp_early_warning` | `high_temp_alarm` |
| `6` | `64` | `unbalance_alarm` | `unbalance_alarm` |
| `7` | `128` | `miss_phase_alarm` | `phase_loss_alarm` |
| `8` | `256` | `reverse_phase_alarm` | `reverse_phase_alarm` |
| `9` | `512` | `over_pow_alarm` | `overpower_alarm` |
| `10` | `1024` | `overload_alarm` | `overload_alarm` |
| `11` | `2048` | `relay_failure_alarm` | `relay_failure_alarm` |

---

## 3. Tuya MiniApp (`main.js`) & `dlq` (`yspll4ox6nsjjge0`) Schema DPs

Extracted from [`main.js`](file:///d:/ai/HomeAutomation%20v2/example/data/A96CC3BEEB77E6C12E6A49489880332D/Resources/1.2.10_6Atwjeh5s6G8NERj/main.js) (`e_f`, `e_p`, and `ebA` version mappings) and [`tuya-raw.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/tuya-raw.json#L71-L188):

### 3.1 MiniApp Telemetry, Control & Config DPs

| DP ID (`e_p` / `e_f`) | `yspll4ox6nsjjge0` DP ID | DP Name (`dpName` / `code`) | Type / Format | Validation / Notes |
|---|---|---|---|---|
| **1** | **17** | `total_forward_energy` / `forward_energy_total` | Integer (`scale: 2`) | Total kW·h (`÷ 100`) |
| **6** | **54** | `phase_a` | Hex string | `slice(0,4)` = V (`÷10`), `slice(4,10)` = A (`÷1000`), `slice(10,16)` = kW (`÷1000`) |
| **9** | **26** | `fault` | Bitmap | 12-bit (`e_p` / `ebz`) or 24-bit (`yspll4ox6nsjjge0`) |
| **11** | — | `switch_prepayment,prepayment_switch` | Boolean | Enable prepaid electricity mode (`version_tdq`: DP `103`) |
| **12** | — | `clear_energy` | Boolean | Write `true` to zero energy counter (`version_tdq`: DP `104`) |
| **13** | — | `balance_energy` | Integer (`scale: 2`) | Remaining prepaid kW·h |
| **14** | — | `charge_energy,energy_charge` | Integer (`scale: 2`) | Recharge amount (`1`–`1000` kW·h, up to 2 decimals; `version_tdq`: DP `106`) |
| **15** | — | `leakage_current` | Integer | Residual current (`mA`) |
| **16** | — | `switch` | Boolean | Contactor ON/OFF (`version_tdq`: DP `108`) |
| **17** (`e_f`) / **109** (`e_p`) | **50** | `alarm_set_1` | Raw (Hex) | Packed 4-byte alarm rules (see Section 3.2) |
| **18** (`e_f`) / **110** (`e_p`) | **51** | `alarm_set_2` | Raw (Hex) | Packed 4-byte alarm rules (see Section 3.2) |
| **19** | **62** | `breaker_id` / `breaker_number` | String | Hardware serial / breaker ID |
| — | **21** | `test_bit` | Integer (`0..5`) | Diagnostic test bit |
| **32** | **56** | `supply_frequency` | Integer | `scale: 1` (`e_p`) / `scale: 2` (`yspll4ox6nsjjge0`) |
| **36** | — | `child_lock` | Boolean | Maintenance lock (`e_f` uses `36`; `e_p` uses `40`) |
| **47** | **58** | `temp_value` | Integer | `-100` renders `"--"` (`e_p`); `scale: 1` (`yspll4ox6nsjjge0`) |
| — | **48** | `reverse_energy_total` | Integer (`scale: 2`) | Reverse kW·h |
| **50** | — | `power_factor` | Integer (`scale: 2`) | Power factor |
| — | **59** | `online_state` | Enum | `"online"` / `"offline"` |
| **61** | — | `relay_status` | Enum | `"off"`, `"on"`, `"memory"` |
| **101** | — | `energy_mode` | Boolean | Power-saving backlight mode |
| **102** | — | `timer_on` | Integer | Startup delay (`1`–`999` s) |
| **104** | — | `over_vol_protect_time` | Integer | Over/under voltage trip delay (`1`–`30` s) |
| **105** | — | `over_vol_recovery_time` | Integer | Over/under voltage recovery delay (`1`–`999` s) |
| **108** | — | `loop_countdown` | Integer | Momentary / cycle countdown (`1`–`59940` min) |
| **109** | — | `insufficient_threshold` | Integer (`scale: 2`) | Low balance alert (`1`–`100` kW·h in `e_f`; `e_p` uses `123`) |
| **121** | — | `over_vol` | Integer | Over-voltage threshold (`e_p`) |
| **125** | — | `product_class` | String | Product classification (`e_p`) |
| **129** | — | `oc_protection_delay` | Integer | Over-current trip delay (`1`–`30` s) |
| **130** | — | `oc_recovery_delay` | Integer | Over-current recovery delay (`1`–`500` s) |
| **131** | — | `oc_count` | Integer | Continuous over-current count (`1`–`20`) |
| **132** | — | `leakage_recovery_delay` | Integer | Leakage recovery delay (`1`–`999` s) |
| **133** | — | `leakage_count` | Integer | Continuous leakage count (`1`–`20`) |
| **160** | — | `custom_raw` | Raw (Hex) | 3-byte records (`[1B id][2B uint16 BE]`, decoded by `ebq`) |
| **162** | — | `notice_display` | Integer | 32-bit bitmask (`ebV`) |

### 3.2 Packed Hex Format for `alarm_set_1` & `alarm_set_2`

From `ebj` / `ebF` in [`main.js`](file:///d:/ai/HomeAutomation%20v2/example/data/A96CC3BEEB77E6C12E6A49489880332D/Resources/1.2.10_6Atwjeh5s6G8NERj/main.js):
Each rule is **8 hex characters (4 bytes)**: `[TT][SS][VVVV]`
- `TT` (1 byte): Alarm type index
- `SS` (1 byte): `00` = Alarm only, `01` = Alarm + Trip switch, `02` = Disabled
- `VVVV` (2 bytes, big-endian): Threshold value (signed `int16` for temperature)

| DP | Type Byte (`TT`) | Setting | Validated Range in `main.js` |
|---|---|---|---|
| `alarm_set_1` | `03` | Over-energy alarm | `1` – `60000` kW·h |
| `alarm_set_1` | `04` | Leakage alarm | `10` – `300` mA |
| `alarm_set_1` | `05` | Over-temperature alarm | `-20` – `150` °C |
| `alarm_set_1` | `07` | Over-power alarm | `1` – `17600` W |
| `alarm_set_2` | `01` | Over-current alarm | `1` – `63` A |
| `alarm_set_2` | `03` | Over-voltage alarm | `110` – `300` V |
| `alarm_set_2` | `04` | Under-voltage alarm | `85` – `220` V |

---

## 4. API Request Types

### Type 1: Local LAN Protocol (TinyTuya v3.5 over TCP Port `6668`)
Used in [`app.py`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/app.py), [`dr.py`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/dr.py), and [`server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py#L165-L193):

```python
import tinytuya

dev = tinytuya.OutletDevice(
    dev_id="d705ffaccaf4d0f1b1addg",
    address="192.168.1.25",
    local_key="gp->j2_X[Bx=.ovC",
    version=3.5,
)
dev.set_socketTimeout(3.0)

# 1. Read standard DPs
status = dev.status()

# 2. Force-refresh live telemetry (DP 102) + key DPs
refreshed = dev.updatedps([17, 26, 38, 40, 101, 102, 103, 112, 114, 115, 126, 132])

# 3. Write a DP (example: switch ON/OFF on DP 108)
dev.set_value("108", True)
```

### Type 2: Local HTTP Bridge REST API (`http://127.0.0.1:8085`)
Implemented in [`PortalHandler`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py#L325-L569):

| Method | Path | Description | Request Body (JSON) |
|---|---|---|---|
| `GET` | `/` or `/index.html` | Web dashboard UI | — |
| `GET` | `/static/<path>` | Dashboard JS/CSS assets | — |
| `GET` | `/api/status` | Config + latest `dps` and `decoded` reading | — |
| `GET` | `/api/history` | Last 40 rows from `breaker_readings.csv` | — |
| `GET` | `/api/scan` | LAN UDP discovery via `tinytuya.deviceScan` | — |
| `POST` | `/api/refresh` | Force immediate LAN poll | `{}` |
| `POST` | `/api/toggle` | Toggle or set switch (`108` / fallback `103`) | `{"state": true}` or `{}` |
| `POST` | `/api/control` | Write any DP ID & value | `{"dp": "38", "value": "memory"}` |
| `POST` | `/api/config` | Save `device_config.json` and re-poll | `{"ip_address": "...", "poll_interval_sec": 3}` |
| `POST` | `/api/test-connection` | Probe target device socket | `{"ip_address": "...", "device_id": "...", "local_key": "...", "protocol_version": 3.5}` |
| `POST` | `/api/scan` | LAN UDP discovery | `{}` |

### Type 3: Tuya Cloud / MiniApp APIs (from `main.js` & `tinytuya.json`)
Used by the Smart Life app bundle ([`main.js`](file:///d:/ai/HomeAutomation%20v2/example/data/A96CC3BEEB77E6C12E6A49489880332D/Resources/1.2.10_6Atwjeh5s6G8NERj/main.js)) when online via Tuya Cloud (`apiRegion: "in"` in [`tinytuya.json`](file:///d:/ai/HomeAutomation%20v2/example/data/smartlife/tinytuya.json)):

- **ATOP RPC (`apiRequestByAtop`):**
  - `s.m.dev.dp.get` (`v2.0`) — fetch device DP definitions/values
  - `s.m.dev.dp.name.update` (`v1.0`) — rename DP
  - `m.smart.operate.log` (`v2.0`) & `m.smart.operate.publish.log` (`v1.0`) — alarm & operation logs
  - `m.energy.device.tariff.info.get` / `.save` (`v1.0`) — tariff config
  - `m.energy.device.properties.extend.get` / `.add` (`v1.0`) — device address metadata
- **Highway RESTful (`apiRequestByHighwayRestful`):**
  - `GET /v1.0/m/analytics/statistics/dev/config`
  - `GET /v1.0/m/analytics/statistics/rang/15m` (also `/hour`, `/day`, `/month`)
  - `POST /v1.0/m/analytics/statistics/export/hour` (also `/day`, `/month`)
  - `GET /v1.0/m/analytics/statistics/dev/reset`
  - `GET /v1.0/m/analytics/logs/publish/log` & `/v1.0/m/analytics/logs/status/log`
- **MiniApp Device SDK:** `publishDps`, `publishCommands`, `queryDps`

---

## 5. POST Request & HTML Form Examples

> **Important:** [`server.py`](file:///d:/ai/HomeAutomation%20v2/smart_breaker_portal/server.py#L412-L422) parses `POST` bodies using `json.loads(body.decode("utf-8"))`. Every `POST` request to the local bridge must send `Content-Type: application/json`.

### 5.1 `curl` POST Examples

**Toggle / Set Breaker Power (`POST /api/toggle`):**
```bash
curl -X POST http://127.0.0.1:8085/api/toggle \
  -H "Content-Type: application/json" \
  -d '{"state": true}'
```

**Set Any DP (`POST /api/control`):**
```bash
# Set over-current limit (DP 130) to 32 A
curl -X POST http://127.0.0.1:8085/api/control \
  -H "Content-Type: application/json" \
  -d '{"dp": "130", "value": 32}'

# Set power-on behavior (DP 38) to "memory"
curl -X POST http://127.0.0.1:8085/api/control \
  -H "Content-Type: application/json" \
  -d '{"dp": "38", "value": "memory"}'

# Toggle Maintenance / Child Lock (DP 40)
curl -X POST http://127.0.0.1:8085/api/control \
  -H "Content-Type: application/json" \
  -d '{"dp": "40", "value": false}'
```

**Force Poll Now (`POST /api/refresh`):**
```bash
curl -X POST http://127.0.0.1:8085/api/refresh \
  -H "Content-Type: application/json" \
  -d '{}'
```

**Update Local Config (`POST /api/config`):**
```bash
curl -X POST http://127.0.0.1:8085/api/config \
  -H "Content-Type: application/json" \
  -d '{"ip_address": "192.168.1.25", "poll_interval_sec": 3, "simulation_mode": false}'
```

**Test Socket Connection (`POST /api/test-connection`):**
```bash
curl -X POST http://127.0.0.1:8085/api/test-connection \
  -H "Content-Type: application/json" \
  -d '{"ip_address": "192.168.1.25", "device_id": "d705ffaccaf4d0f1b1addg", "local_key": "gp->j2_X[Bx=.ovC", "protocol_version": 3.5}'
```

### 5.2 HTML `<form method="POST">` Example

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Smart Breaker POST Form</title>
</head>
<body>
  <h3>Toggle Breaker (POST /api/toggle)</h3>
  <form id="toggleForm" method="POST" action="http://127.0.0.1:8085/api/toggle">
    <label>
      State:
      <select name="state">
        <option value="true">ON (Close)</option>
        <option value="false">OFF (Open)</option>
      </select>
    </label>
    <button type="submit">Apply</button>
  </form>

  <h3>Control Any DP (POST /api/control)</h3>
  <form id="controlForm" method="POST" action="http://127.0.0.1:8085/api/control">
    <label>DP ID: <input type="text" name="dp" value="130" required /></label>
    <label>Value: <input type="text" name="value" value="30" required /></label>
    <label>
      Type:
      <select name="type">
        <option value="number">Number</option>
        <option value="string">String</option>
        <option value="boolean">Boolean</option>
      </select>
    </label>
    <button type="submit">Send DP</button>
  </form>

  <pre id="output"></pre>

  <script>
    const out = document.getElementById("output");

    document.getElementById("toggleForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await fetch(e.target.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: fd.get("state") === "true" })
      });
      out.textContent = JSON.stringify(await res.json(), null, 2);
    });

    document.getElementById("controlForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      let value = fd.get("value");
      const kind = fd.get("type");
      if (kind === "number") value = Number(value);
      if (kind === "boolean") value = value.toLowerCase() === "true";

      const res = await fetch(e.target.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dp: fd.get("dp"), value })
      });
      out.textContent = JSON.stringify(await res.json(), null, 2);
    });
  </script>
</body>
</html>
```
