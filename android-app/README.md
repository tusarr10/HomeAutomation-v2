# SmartHome Native Android App (Kotlin & Jetpack Compose)

Modern, ultra-responsive native Android application engineered for the **SmartHome Edge Relay Server** (`relay-server`) and **Central Server**.

Built with **100% Pure Kotlin**, **Jetpack Compose (Material 3)**, **OkHttp3 + EventSource (SSE)** for zero-latency live telemetry push, and **Jetpack DataStore** for persistent connection profiles.

---

## 🌟 Key Features

1. **Dual-Route Connection Engine**:
   - **Local LAN IP**: Connects directly to router/gateway (`http://192.168.1.1:9200` or TLS `https://192.168.1.1:9443`) with sub-15ms response.
   - **Remote WAN Web URL**: Connects via WireGuard/Tailscale VPN or reverse proxy domain (`https://home.yourdomain.com`).
   - **Auto-Failover**: Pings LAN first; if on cellular/outside home, automatically switches to Remote URL.
2. **Real-Time State Streaming (SSE)**:
   - Maintains continuous SSE stream (`/api/v1/mobile/stream`).
   - Physical wall switch toggles reflect on screen instantly (<10ms) without manual refresh.
3. **Safety Breaker Slide-to-Unlock**:
   - High-voltage electrical circuit breaker contactor control protected by a deliberate drag-to-trip gesture.
4. **Live Radial Metrology**:
   - Real-time animated canvas power gauge for Active Watts ($W$), Mains Voltage ($V$), Current ($A$), Leakage ($mA$), Frequency ($Hz$), and Total Energy ($kWh$).
5. **Dark Glassmorphism Theme**:
   - Deep Obsidian background (`#090D16`), glowing emerald/cyan neon accents, and tactile haptic clicks.

---

## 🚀 How to Open in Android Studio

1. Open **Android Studio** (Hedgehog, Iguana, Jellyfish, Koala, Ladybug, or newer).
2. Click **File** ➔ **Open...**
3. Select the folder:
   ```
   D:\ai\HomeAutomation v2\android-app
   ```
4. Click **OK**. Android Studio will automatically recognize the Gradle project, download required dependencies, and sync project models.
5. Connect your Android phone via USB (with USB Debugging enabled) or start an Android Virtual Device (AVD).
6. Click the green **Run ▶** button (`Shift + F10`) to compile and launch the app!

---

## ⚙️ Initial Configuration in App

1. Once the app launches on your phone, tap the **Connection Pill** (e.g. `LAN • 12ms` or `Offline`) in the top-right corner to open **Server Connection Settings**.
2. Set:
   - **Local IP**: Your router / Edge Relay server IP (default: `192.168.1.1` or `192.168.1.x`).
   - **Port**: `9200` (or `9443` if TLS is enabled).
   - **Remote Web URL**: (Optional) Your Tailscale / WireGuard IP or public DDNS domain.
   - **Security Token**: (Optional) If token authentication is enabled.
3. Tap **Test Ping** to verify connectivity.
4. Tap **Save & Connect**.
