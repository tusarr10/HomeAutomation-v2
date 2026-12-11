# ESP8266 Node Heap, Fragmentation & Crash Audit Report

**Audit Date:** `2026-12-11`  
**Scope:** Live telemetry from all online ESP8266 nodes (`192.168.1.27`, `192.168.1.29`, `192.168.1.30`, `192.168.1.31`), compiled `esp8266_4m` ELF memory analysis (`firmware.elf`), and source-code review of `node-firmware/src/`.

---

## 1. Executive Summary

All 4 online ESP8266 nodes are running with **only ~20–22 KB of free heap at idle** (out of 81,920 bytes total DRAM), which drops as low as **7,080–10,176 bytes** under normal dashboard/API/TCP load.  
Every single node has experienced **fatal crashes** confirmed by `resetReason` / `resetRaw`:

1. **`Fatal exception:29` (`StoreProhibited` — NULL pointer write at ROM `0x4000df64`, `excvaddr: 0x00000000`)** on `192.168.1.27` and `192.168.1.31`.
2. **`Fatal exception:4` (`Hardware Watchdog` lockup at IRAM `0x401039c9` in `wDev_ProcessFiq`)** on `192.168.1.29` and `192.168.1.30`.

The primary causes are:
* **40.4 KB (49.3%) static DRAM consumed before `setup()` starts**, leaving only ~43.2 KB total for SDK Wi-Fi + stack + heap.
* **SoftAP + Captive DNS (`WIFI_AP_STA`, `wifiMode=2`) permanently active 24/7** even when connected to the home router (~8–10 KB heap overhead).
* **Oversized single-block `DynamicJsonDocument` heap allocations (`3072 B`, `4096 B`, `6144 B`)** combined with heap fragmentation (`37%` on `192.168.1.27`, `maxFreeBlock = 6,152 B`).
* **Unbuffered `serializeJson(doc, client)` and `String` concatenation**, plus **178 KB of uncompressed Web UI assets** (`app.js` 108.8 KB + `index.html` 58.2 KB + `style.css` 10.9 KB).
* **Synchronous blocking network/flash/ADC calls** (`WiFiClient::connect()`, `WiFi.scanNetworks()`, `sampleAnalogA0()` 19.2 ms busy-wait, `LittleFS` writes) and `WIFI_NONE_SLEEP` contributing to `wDev_ProcessFiq` hardware watchdog resets.

---

## 2. Live Fleet Snapshot (`2026-12-11 19:54 IST`)

| IP | Node ID | FW | Uptime | Boots | Last Crash (`resetRaw`) | Free Heap | Min Free Heap | Max Free Block | Frag | Mode / Services |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`192.168.1.27`** | `NODE-8C4F00565D72` | `v1.7.0` | `5585s` | `97` | `Fatal exception:29` (`epc1:0x4000df64`, `excvaddr:0x00000000`) | **`12,496 B`** | **`7,080 B`** | **`6,152 B`** | **`37%`** | `wifiMode=2`, `ap=True`, 4 ch, `rcvr=False` *(timed out on `/api/logs` & subsequent probe before recovering to `16,888 B`)* |
| **`192.168.1.29`** | `NODE-8C4F0055F58F` | `v1.8.0` | `21647s` | `66` | `Hardware Watchdog` (`epc1:0x401039c9` — `wDev_ProcessFiq`) | `22,232 B` | **`10,176 B`** | `19,640 B` | `7%` | `wifiMode=2`, `ap=True`, `rcvr=False` |
| **`192.168.1.30`** | `NODE-8C4F0056CCDD` | `v1.7.0` | `52943s` | `79` | `Hardware Watchdog` (`epc1:0x401039c9` — `wDev_ProcessFiq`) | `20,608 B` | **`10,016 B`** | `16,736 B` | `14%` | `wifiMode=2`, `ap=True`, `i2c=True`, `pcf=0x20` *(timed out on `/api/receiver` & `/api/automation`)* |
| **`192.168.1.31`** | `NODE-1C8F57F4247F` | `v1.8.0` | `1109s` | `37` | `Fatal exception:29` (`epc1:0x4000df64`, `excvaddr:0x00000000`) | `22,512 B` | `18,200 B` | `20,624 B` | `4%` | `wifiMode=2`, `ap=True`, `rcvr=True` (`192.168.1.2:2000`, `11` failed / `TCP ACK timeout x10`) |

> [!WARNING]
> On `192.168.1.27`, `maxFreeBlock` dropped to **`6,152 bytes`**, which is only **8 bytes larger** than `/api/gpio`'s `DynamicJsonDocument(6144)` allocation! Two minutes later, `192.168.1.27` timed out on `/api/status`, `/api/logs`, and `/api/gpio` until lwIP freed closed sockets (`freeHeap` recovered to `16,888 B`).

---

## 3. Why Free Heap Is So Low (Where the 80 KB DRAM Goes)

Compiled `esp8266_4m` ELF (`node-firmware/.pio/build/esp8266_4m/firmware.elf`) section breakdown:

| DRAM Section | Size (Bytes) | Share of 81,920 B |
| :--- | ---: | ---: |
| `.bss` | `30,680 B` | 37.5% |
| `.rodata` | `8,084 B` | 9.9% |
| `.data` | `1,640 B` | 2.0% |
| **Total Static RAM before `setup()`** | **`40,404 B`** | **49.3%** |
| Initial Heap (`_heap_start` at `0x3fff1e20`) | `~43,252 B` | 52.8% |

### Major Static & Runtime RAM Consumers Identified

1. **DRAM `.rodata` (`8,084 B`) — ArduinoJson Float Table & Non-PROGMEM Constants:**
   * `ArduinoJson::V6216JB2::detail::FloatTraits<float, 4u>::positiveBinaryPowersOfTen()::factors` occupies **`5,040 B`** in DRAM `.rodata` (`0x3ffe8b64`).
2. **Static `.bss` Buffers (`30,680 B` total):**
   * ESP8266 Wi-Fi SDK / PHY / lwIP static buffers (`WdevTimOffSet` region `14,488 B`, `buffed_eb_arr` `1,728 B`, `g_ic` `1,704 B`, `scannum` `1,044 B`, `event_TaskQueue` `720 B`, `resend_eapol` `716 B`, `dns_table` `432 B`, `arp_table` `240 B`, etc.).
   * `Logger::_logs`: **`2,208 B`** (`20` entries × `92` bytes in `src/web_server.h`).
   * Singletons & peripherals: `ReceiverClient` (`544 B`), `wvfState` (`512 B`), `WebServerManager` (`328 B`), `TwoWire` (`256 B`), `Update` (`228 B`), `WifiManager` (`200 B`), `ArduinoOTA` (`148 B`), `MDNS` (`96 B`), `IrManager` (`72 B`), `AuthManager` (`68 B`).
3. **Runtime Heap Overhead (~18–22 KB consumed after `setup()` completes):**
   * **Always-on SoftAP + Captive DNS (`wifiMode = 2`):** In `src/wifi_manager.cpp:920, 961`, `WIFI_MODE_AP_ROUTER` keeps `WiFi.softAP(...)`, DHCP server (`dhcps`), and `DNSServer` (`port 53`) running permanently alongside STA mode — costing **~8–10 KB** of heap on all 4 nodes.
   * **`LittleFS.begin()`** mount & file/cache buffers (~2–3 KB).
   * **`ArduinoOTA.begin()` + `ESP8266mDNS`:** `src/ota_manager.cpp:151` initializes mDNS responder + UDP listeners even though Web OTA (`/api/ota/upload`) is used.
   * **`IrManager` (`src/ir_manager.cpp:16`):** Always allocates `new decode_results()` on the heap in its constructor even when no IR pin is configured (`_rxPin == 255`).

---

## 4. Root Causes of Crashes & Timeouts

### Cause A: `Fatal exception:29` (`excvaddr: 0x00000000`, `epc1: 0x4000df64`)
`0x4000df64` is inside the ESP8266 ROM `ets_memcpy`/`memset` path, and `exccause: 29` (`StoreProhibitedCause`) with `excvaddr: 0x00000000` indicates a **NULL-pointer write when heap allocation fails**:

1. **Oversized Contiguous `DynamicJsonDocument` Allocations:**
   * `src/web_server.cpp:3221` (`/api/gpio`): `DynamicJsonDocument doc(6144)` — requires a single `6 KB` contiguous block on **every** dashboard/API poll.
   * `src/web_server.cpp:4030` (`/api/fs/save-content`): `DynamicJsonDocument doc(6144)` alongside a `6144 B` `String` request body (~12 KB peak).
   * `src/web_server.cpp:3849` (`/api/backup/restore`) & `:3938` (`/api/fs/list`): `DynamicJsonDocument(4096)`.
   * `src/web_server.cpp:3690` (`/api/logs`), `:4101` (`/api/commands/execute`), and `src/receiver_client.cpp:1066, 1271, 1301`: `DynamicJsonDocument(3072)` (allocated every 10s when `receiverEnabled` is true).
   * When `maxFreeBlock` drops near or below `6,144 B` (as observed on `192.168.1.27` at `6,152 B`), any concurrent lwIP TCP pbuf or `String` allocation causes OOM.

2. **Heap Fragmentation from `String` & Unbuffered Streaming:**
   * `sendJsonDoc()` (`src/web_server.cpp:2849-2855`) calls `serializeJson(doc, client)` directly on `WiFiClient` without a write buffer, issuing small unbuffered writes.
   * Frequent `String` concatenations (`Logger::log(String(...) + ...)`, `_lastServerResponse`, `WebServerManager::handleFileRead`) fragment the `umm_malloc` heap (observed `37%` fragmentation on `192.168.1.27`).

3. **Uncompressed 178 KB Web Assets on LittleFS:**
   * `app.js` (`108,820 B`), `index.html` (`58,212 B`), and `style.css` (`10,948 B`) are stored uncompressed even though `handleFileRead()` (`src/web_server.cpp:4391`) already supports `.gz` streaming.
   * Serving uncompressed assets keeps HTTP/TCP sockets open much longer and triggers multiple simultaneous lwIP TCP send buffers, driving `minFreeHeap` down to `7–10 KB`.

---

### Cause B: `Hardware Watchdog` (`Fatal exception:4`, `epc1: 0x401039c9` in `wDev_ProcessFiq`)
Both `192.168.1.29` (`v1.8.0`) and `192.168.1.30` (`v1.7.0`) locked up at the exact same IRAM function (`wDev_ProcessFiq`) and were reset by the ~6s hardware watchdog:

1. **`WIFI_NONE_SLEEP` + Dual `WIFI_AP_STA` (`src/wifi_manager.cpp:946, 961`):** Keeps the radio continuously active at full TX/RX duty cycle across both AP and STA interfaces, increasing FIQ load and 3.3V current spikes.
2. **Synchronous Blocking Operations Inside `loop()` / HTTP Handlers:**
   * `WiFi.scanNetworks(false, true)` (`src/wifi_manager.cpp:1152`) blocks the main loop for ~2–3 seconds.
   * `_tcpClient.connect(...)` (`src/receiver_client.cpp:1128`) blocks up to `800 ms` per unreachable target; `sendHttp()` (`HTTPClient`) blocks up to `2500 ms`.
   * `sampleAnalogA0()` (`src/gpio_manager.cpp:1058-1066`) busy-waits `64 × 300 µs = 19.2 ms` on every `/api/gpio` or `/api/sensors` call when an ADC channel is present.
   * `LittleFS` atomic writes (`saveToStorage()` via `.tmp` write + remove + rename) disable flash cache briefly during SPI flash erase/write.
3. **3.3V Power Supply Margin:** Sustained Wi-Fi TX bursts with `WIFI_NONE_SLEEP` can dip weak USB/AMS1117 3.3V rails, stalling Wi-Fi baseband (`wDev_ProcessFiq`) until hardware WDT triggers.

---

## 5. Recommended Fixes (Prioritized by Impact)

### Priority 1 — Immediate Configuration Fixes (Zero Code Changes)
1. **Switch Connected Nodes to Router-Only Mode (`wifiMode = 1`) once configured:**
   * Stops the unused SoftAP + DHCP server + Captive DNS (`port 53`) after STA connects (`src/wifi_manager.cpp:1108-1112`).
   * **Expected gain:** **+8 to +10 KB** free heap immediately (`~22 KB → ~30–32 KB`).
2. **Gzip Web UI Assets on LittleFS (`index.html.gz`, `app.js.gz`, `style.css.gz`):**
   * `WebServerManager::handleFileRead()` already checks `<path>.gz` first (`src/web_server.cpp:4391`).
   * Compressing `app.js` + `index.html` + `style.css` cuts ~178 KB down to ~40 KB, drastically reducing TCP socket lifetime and lwIP pbuf spikes.
3. **Ensure Stable 3.3V / 5V Power Supply** (good USB cable + 470 µF capacitor on 3.3V/5V rail) to prevent `wDev_ProcessFiq` brownout lockups.

### Priority 2 — Firmware Memory & Stability Fixes (`node-firmware/src/`)
1. **Shrink & Stream JSON Allocations:**
   * Replace `DynamicJsonDocument(6144)` on `/api/gpio` with a smaller buffer or chunked per-channel streaming (`2048 B` is sufficient for 4–8 channels; only expand if >8 channels).
   * Wrap `WiFiClient` in a small stack buffer (`WriteBufferingStream` / 256-byte chunked writer) inside `sendJsonDoc()` instead of unbuffered byte-by-byte writes.
   * Reduce `ReceiverClient` `DynamicJsonDocument(3072)` to `1536–2048 B` when channel count ≤ 8.
2. **Guard Optional Subsystems Behind Feature Flags / Lazy Allocation:**
   * Don't allocate `decode_results` or link `IRremoteESP8266` on relay-only builds (`-D FEATURE_IR=0`), freeing RAM and ~40 KB of flash.
   * Add `-D NO_GLOBAL_MDNS` in `platformio.ini` (or disable `ArduinoOTA` when Web OTA is sufficient) to reclaim UDP/mDNS RAM.
   * Move `Logger::_logs` (`2,208 B` static `.bss`) down to `12 × 72 B = 864 B` (`-1,344 B` static `.bss`).
   * Eliminate the `5,040 B` DRAM `ArduinoJson` float table by disabling float serialization where unneeded or storing/formatting floats manually as `int`/fixed-point strings.
3. **Eliminate Blocking Stalls & Watchdog Risk:**
   * Replace synchronous `WiFi.scanNetworks(false, true)` with async scanning (`WiFi.scanNetworks(true, true)` + polling `WiFi.scanComplete()`).
   * Add `ESP.wdtFeed()` / `yield()` in long loops and avoid blocking TCP connects in `loop()` (use non-blocking connect / exponential backoff when `192.168.1.2:2000` is unreachable, instead of retrying every 10s and logging `TCP ACK timeout`).
   * Make `WiFi.setSleepMode(WIFI_MODEM_SLEEP)` configurable instead of forcing `WIFI_NONE_SLEEP` to cut peak Wi-Fi current/heat.
4. **Defensive NULL/Capacity Checks on `DynamicJsonDocument`:**
   * Always check `if (doc.capacity() == 0)` after creating large `DynamicJsonDocument` instances and return `503 Service Unavailable` cleanly instead of writing into a zero-capacity / failed allocation.
