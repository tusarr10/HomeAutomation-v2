# ⚡ SmartHome Node Flasher & Serial Studio

A dedicated, cross-platform programmer and debugging tool designed for flashing ESP8266 (ESP-01 1MB & NodeMCU 4MB) and ESP32 nodes over USB-UART COM ports.

---

## ✨ Features

- **Intuitive GUI Interface**:
  - **1. Firmware Selection**: Instant dropdown with ready-to-flash official releases (`Release v1.7.0 ESP8266 4MB`, `NodeMCU + PCF8574`) and local PlatformIO builds (`.pio/build`), or browse custom `.bin` files.
  - **2. LittleFS Filesystem Management**: Direct control over LittleFS `/data` web dashboard image (`littlefs-esp8266_4m-v1.7.0.bin` at `0x200000`).
  - **3. Clean Firmware Installation Options**:
    - 🌟 **Clean Install (Full Wipe + Firmware + LittleFS)**: Erases the entire chip first, then writes firmware and LittleFS. Perfect for resolving corrupted settings or bad NVS keys.
    - ⚡ **Standard Flash (Firmware + LittleFS)**: Fast flash without full chip erase.
    - 🚀 **Firmware Only (0x0)**: Updates executable code while preserving stored LittleFS configurations, tokens, and Wi-Fi credentials.
    - 📁 **Filesystem Only (0x200000)**: Updates Web Dashboard UI assets (`/data`) without touching firmware.
    - 🧹 **Factory Wipe**: Erases all flash memory.
- **Auto COM Port Detection**: Automatically enumerates all connected USB-UART bridges (FTDI, CH340, CP2102, Prolific) with hardware device descriptors.
- **Hardware Interrogation**: One-click **"Detect Chip"** queries and displays chip type (e.g. `ESP8266EX`), MAC address, Crystal frequency, Flash memory size, and silicon features.
- **Interactive Serial Monitor**:
  - Built-in terminal running at selectable baud rates (`115200`, `74880`, `9600`, etc.).
  - Hardware line pulsing: **Pulse RTS (Reset)** and **DTR (Bootloader)**.
  - Quick command shortcuts (`STATUS`, `REBOOT`, `HELP`, `PING`).
  - Auto-switches to Serial Monitor after flashing finishes so you can view boot logs immediately.
- **Chip Erase & Safeguards**: Cleanly erase SPI flash memory before writing to fix corrupted LittleFS or NVS configs.
- **Dual Interface**:
  - **Desktop GUI**: Native, responsive Slate/Dark Tkinter interface.
  - **Web Studio**: Modern browser UI with live WebSockets on `http://127.0.0.1:8088`.
  - **CLI Mode**: Automated command-line flashing for build scripts.

---

## 🚀 How to Run

### Method 1: Desktop GUI (Recommended)
Double-click `run_flasher.bat` in the repository root or run:
```bash
python node-flasher/main.py
```

### Method 2: Web Browser Interface
Double-click `run_web_flasher.bat` or run:
```bash
python node-flasher/main.py --web
```
Open **`http://127.0.0.1:8088`** in any web browser.

### Method 3: Command Line (CLI)
```bash
# List all connected COM ports:
python node-flasher/main.py --ports

# Probe connected chip hardware:
python node-flasher/main.py --detect -p COM6

# Flash firmware + LittleFS:
python node-flasher/main.py --cli -p COM6 --fw node-firmware/releases/v1.7.0/firmware-esp8266_4m-v1.7.0.bin --fs node-firmware/releases/v1.7.0/littlefs-esp8266_4m-v1.7.0.bin --reset

# Completely erase flash:
python node-flasher/main.py --erase -p COM6
```

---

## 📦 Directory Structure

```text
node-flasher/
├── flasher_backend.py    # esptool execution, COM port scanning, chip probing
├── serial_monitor.py     # Threaded serial terminal & RTS/DTR pin control
├── flasher_gui.py        # Desktop Tkinter GUI (Slate/Dark theme)
├── flasher_web.py        # FastAPI + WebSockets browser dashboard
├── main.py               # Unified CLI/GUI entry point
├── requirements.txt      # Python dependencies (pyserial, esptool, fastapi, etc.)
├── run_flasher.bat       # Windows one-click batch launcher
└── README.md             # Documentation
```
