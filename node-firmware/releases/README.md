# SmartHome Node Firmware Releases Archive

All firmware binaries, LittleFS filesystem images (`2,072,576` bytes / `4m2m`), standalone Web UI assets (`web-assets/`), and MD5/SHA256 checksums organized by version.

---

## Version Matrix

| Version | Folder | Firmware Binaries | LittleFS Images (`2,072,576 B`) | Web Assets |
| :--- | :--- | :--- | :--- | :--- |
| **`v1.8.0`** *(Latest)* | `v1.8.0/` | `firmware-esp8266_4m-v1.8.0.bin`<br>`firmware-nodemcu_pcf8574-v1.8.0.bin` | `littlefs-esp8266_4m-v1.8.0.bin`<br>`littlefs-nodemcu_pcf8574-v1.8.0.bin` | `v1.8.0/web-assets/` (`index.html`, `app.js`, `style.css`) |
| **`v1.7.0`** | `v1.7.0/` | `firmware-esp8266_4m-v1.7.0.bin`<br>`firmware-nodemcu_pcf8574-v1.7.0.bin` | `littlefs-esp8266_4m-v1.7.0.bin`<br>`littlefs-nodemcu_pcf8574-v1.7.0.bin` | `v1.7.0/web-assets/` (`index.html`, `app.js`, `style.css`) |
| **`v1.6.0`** | `v1.6.0/` | `firmware-esp8266_4m-v1.6.0.bin`<br>`firmware-esp01_1m-v1.6.0.bin` | `littlefs-esp8266_4m-v1.6.0.bin` | `v1.6.0/web-assets/` (`index.html`, `app.js`, `style.css`) |

*(Node backups are stored separately under `../backups/`.)*

---

## Safe Flashing / Updating Guide

### Option A: Web OTA Update (Preserves Wi-Fi & Relay Configs)
1. **Update Web UI without wiping `/config/*`:** Upload `web-assets/index.html`, `web-assets/app.js`, and `web-assets/style.css` via the dashboard's **LittleFS File Manager** (or `POST /api/fs/upload`).
2. **Update Firmware:** Upload `firmware-esp8266_4m-vX.Y.Z.bin` via **OTA Firmware Update** (or `POST /api/ota/upload?type=firmware`).

> [!WARNING]
> Flashing `littlefs-*.bin` via Web OTA or USB replaces the entire 2 MB LittleFS partition and **wipes `/config/wifi.json`, `/config/gpio.json`, etc.** Always export a configuration backup first (`/api/backup/download`) if flashing a full `littlefs-*.bin`.

### Option B: Full Fresh Flash via USB (`node-flasher` or `esptool`)
* `node-flasher` automatically discovers all packages inside `node-firmware/releases/`.
* Manual `esptool` offsets for 4MB ESP8266 (`4m2m`):
  * Firmware: `0x00000` (`firmware-*.bin`)
  * LittleFS: `0x200000` (`littlefs-*.bin`)
