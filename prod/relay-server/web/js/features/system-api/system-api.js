/**
 * Feature: SYSTEM-API
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// 19. SYSTEM ARCHITECTURE & DEVELOPER API TESTING HUB
// ==============================================================================
let activeApiDocTab = "mobile";
let lastTesterResult = null;

function loadSystemApiHub() {
  currentView = "system";
  const titleEl = document.getElementById("view-title");
  if (titleEl) titleEl.innerText = "System Architecture & Developer APIs";

  const container = document.getElementById("content-area");
  if (!container) return;

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 20px;">
      <!-- Top Overview Banner -->
      <div class="metric-card" style="background: linear-gradient(135deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.9)); border: 1px solid rgba(59, 130, 246, 0.3);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px;">
          <div>
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
              <span style="font-size: 24px;">⚡</span>
              <h2 style="font-size: 20px; font-weight: 700; margin: 0; color: #f8fafc;">System Architecture & Developer API Hub</h2>
              <span class="status-badge badge-online" style="font-size: 10px; padding: 2px 8px;">v1.0.0-edge</span>
            </div>
            <p style="color: #94a3b8; font-size: 13px; margin: 0; max-width: 820px; line-height: 1.6;">
              Production reference, interactive endpoint testing console, JSON schemas, and developer integration instructions for 
              <strong>Mobile Applications (iOS/Android)</strong>, <strong>Microcontroller Fleet Nodes (ESP8266/ESP32)</strong>, and <strong>Central/Edge Servers</strong>.
            </p>
          </div>
          <div style="display: flex; gap: 10px;">
            <button class="btn btn-secondary" onclick="switchApiDocTab('tester')">🧪 Open API Console</button>
            <button class="btn btn-primary" onclick="switchApiDocTab('guide')">📘 Developer Guide</button>
          </div>
        </div>

        <!-- Metrics Bar -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-top: 18px; padding-top: 16px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600;">Edge Host</div>
            <div style="font-size: 14px; font-weight: 600; color: #38bdf8; font-family: monospace;">http://${window.location.host}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600;">TCP Telemetry Port</div>
            <div style="font-size: 14px; font-weight: 600; color: #34d399; font-family: monospace;">2000 / 2001 (NDJSON)</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600;">Realtime SSE Stream</div>
            <div style="font-size: 14px; font-weight: 600; color: #fbbf24; font-family: monospace;">/api/v1/mobile/stream</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600;">Embedded Storage</div>
            <div style="font-size: 14px; font-weight: 600; color: #a78bfa; font-family: monospace;">SQLite (fleet_edge.db)</div>
          </div>
        </div>
      </div>

      <!-- Navigation Tabs -->
      <div style="display: flex; gap: 8px; border-bottom: 1px solid var(--border-color); padding-bottom: 10px; flex-wrap: wrap;">
        <button class="btn ${activeApiDocTab === 'mobile' ? 'btn-primary' : 'btn-secondary'}" onclick="switchApiDocTab('mobile')">📱 Mobile App APIs (9)</button>
        <button class="btn ${activeApiDocTab === 'node' ? 'btn-primary' : 'btn-secondary'}" onclick="switchApiDocTab('node')">🖧 Microcontroller Node APIs (6)</button>
        <button class="btn ${activeApiDocTab === 'server' ? 'btn-primary' : 'btn-secondary'}" onclick="switchApiDocTab('server')">🖥️ Server & Fleet APIs (10)</button>
        <button class="btn ${activeApiDocTab === 'tester' ? 'btn-primary' : 'btn-secondary'}" onclick="switchApiDocTab('tester')">🧪 Live Endpoint Tester</button>
        <button class="btn ${activeApiDocTab === 'guide' ? 'btn-primary' : 'btn-secondary'}" onclick="switchApiDocTab('guide')">📘 Developer Guide & Flow</button>
      </div>

      <!-- Tab Content Area -->
      <div id="api-doc-tab-content">
        ${renderApiDocTabContent(activeApiDocTab)}
      </div>
    </div>
  `;
}

function switchApiDocTab(tab) {
  activeApiDocTab = tab;
  loadSystemApiHub();
}

function renderApiDocTabContent(tab) {
  switch (tab) {
    case "mobile": return renderMobileApisHtml();
    case "node": return renderNodeApisHtml();
    case "server": return renderServerApisHtml();
    case "tester": return renderApiTesterHtml();
    case "guide": return renderDeveloperGuideHtml();
    default: return renderMobileApisHtml();
  }
}

// ----------------- 1. MOBILE APIS -----------------
function renderMobileApisHtml() {
  const endpoints = [
    {
      method: "POST",
      path: "/api/v1/mobile/login",
      title: "Mobile App Authentication & Scoped Token",
      desc: "Authenticates client against local SQLite credentials and issues a fast session token with role metadata.",
      req: { username: "admin", password: "admin123" },
      res: { success: true, token: "edge_session_a1b2c3d4...", user: { id: "usr-1", username: "admin", role: "super_admin" }, server: { name: "SmartHome Go Edge Gateway", version: "1.0.0-edge", centralOnline: true } },
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/mobile/bootstrap",
      title: "All-in-One Mobile Bootstrap State",
      desc: "Returns the complete residential state (homes, rooms, online nodes, live relay matrix, and circuit breaker metrics) in a single high-speed roundtrip. Ideal for mobile app cold start.",
      req: null,
      res: { success: true, serverTime: 1732560000, centralOnline: true, homes: [{ id: "home-1", name: "Primary Residence" }], rooms: [{ id: "room-1", name: "Living Room", icon: "couch" }], nodes: [{ nodeId: "ESP8266_NODE_01", isOnline: true, rssi: -55 }], relays: [{ id: "ESP8266_NODE_01_ch1", name: "Ceiling Light", state: true }], breaker: { online: true, voltageV: 232.4, currentA: 4.15, powerW: 964.5 } },
      testable: true
    },
    {
      method: "POST",
      path: "/api/v1/mobile/relays/ESP8266_NODE_01/1/toggle",
      title: "Ultra-Fast Single-Tap Relay Toggle",
      desc: "Instantly toggles or sets target channel state. Initiates dual-path dispatch: sub-30ms direct LAN HTTP push + queued TCP command + SQLite logging.",
      req: { state: true },
      res: { success: true, nodeId: "ESP8266_NODE_01", channelId: 1, state: true, command: { action: "setState", channel: 1, state: true } },
      testable: true
    },
    {
      method: "POST",
      path: "/api/v1/mobile/relays/ESP8266_NODE_01/1/state",
      title: "Explicit Relay State Assignment",
      desc: "Assigns explicit binary state (true/false or 1/0) to the targeted relay channel.",
      req: { state: 1 },
      res: { success: true, nodeId: "ESP8266_NODE_01", channelId: 1, state: true },
      testable: true
    },
    {
      method: "POST",
      path: "/api/v1/mobile/breaker/switch",
      title: "Wi-Fi Smart Circuit Breaker Contact Switch",
      desc: "Direct native socket command over AES-128-ECB to open (trip) or close (energize) the main circuit breaker contact.",
      req: { state: true },
      res: { success: true, switchState: true },
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/mobile/status",
      title: "Fast Ping & Gateway Health Check",
      desc: "Ultra-lightweight ping endpoint for mobile connection monitoring and background reachability verification.",
      req: null,
      res: { online: true, server: "SmartHome Edge Relay Server", uptimeSec: 1250, centralOnline: true },
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/mobile/stream",
      title: "Server-Sent Events (SSE) Real-Time Stream",
      desc: "Continuous unidirectional event stream pushing live pin changes, hardware status, and breaker telemetry to mobile listeners.",
      req: null,
      res: "event: pin_update\ndata: {\"nodeId\":\"ESP8266_NODE_01\",\"channelId\":1,\"state\":true}\n\nevent: breaker_telemetry\ndata: {\"voltageV\":231.8,\"powerW\":850.2}",
      testable: false,
      sse: true
    },
    {
      method: "GET",
      path: "/api/v1/mobile/rooms",
      title: "Room-Centric Aggregated Matrix",
      desc: "Returns residential rooms aggregated with their assigned relays and sensors for rapid mobile tab rendering.",
      req: null,
      res: [{ id: "room-1", name: "Living Room", icon: "couch", relays: [{ id: "ESP8266_NODE_01_ch1", name: "Fan", state: false }] }],
      testable: true
    },
    {
      method: "POST",
      path: "/api/v1/mobile/automations/1/trigger",
      title: "Quick Scene & Automation Execution",
      desc: "Triggers a predefined automation rule or scene from a mobile shortcut widget.",
      req: null,
      res: { success: true, message: "Automation triggered successfully" },
      testable: true
    }
  ];

  return `
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        These endpoints are designed specifically for <strong>Android, iOS, and Flutter mobile apps</strong>. They support scoped authentication, instant sub-30ms switching, all-in-one bootstrap payloads, and live SSE streaming over LAN or WAN.
      </div>
      ${endpoints.map(ep => renderEndpointCard(ep)).join("")}
    </div>
  `;
}

// ----------------- 2. NODE APIS -----------------
function renderNodeApisHtml() {
  const nodeEndpoints = [
    {
      method: "TCP",
      path: "0.0.0.0:2000 (NDJSON Line Stream)",
      title: "Hardware Node Periodic Heartbeat & Telemetry",
      desc: "ESP8266/ESP32 microcontrollers open a raw TCP socket and transmit a newline-delimited JSON frame every 10–15s containing hardware metrics and relay pin states.",
      req: {
        nodeId: "NODE-8C4F00565D72",
        name: "Living Room Controller",
        ip: "192.168.1.150",
        mac: "8C:4F:00:56:5D:72",
        rssi: -58,
        uptime: 1420,
        freeHeap: 28450,
        channels: [
          { id: 1, pin: 12, name: "Ceiling Light", state: false },
          { id: 2, pin: 13, name: "Wall Fan", state: true }
        ],
        acks: [{ command_uuid: "cmd-17325600123", success: true }]
      },
      res: {
        status: "ok",
        commands: [
          { command_uuid: "cmd-17325600456", action: "setState", channel: 1, pin: 12, state: true }
        ]
      },
      testable: false
    },
    {
      method: "POST",
      path: "http://<node-ip>/api/gpio/state",
      title: "Direct LAN Fast-Path Relay Actuation (<30ms)",
      desc: "Relay Server immediately dispatches an asynchronous HTTP POST directly to the microcontroller LAN IP for deterministic sub-30ms switching without waiting for TCP heartbeat.",
      req: { id: 1, state: true, action: "setState" },
      res: { success: true, id: 1, state: 1, pin: 12 },
      testable: false
    },
    {
      method: "GET",
      path: "http://<node-ip>/api/status",
      title: "Node Diagnostic & Memory Status",
      desc: "Direct HTTP status endpoint on microcontroller returning Wi-Fi RSSI, free heap, firmware version, LittleFS metrics, and I2C PCF8574 status.",
      req: null,
      res: { deviceId: "NODE-8C4F00565D72", uptimeSec: 1420, freeHeap: 28450, wifiSSID: "Home_5G", pcf8574Detected: true },
      testable: false
    },
    {
      method: "GET",
      path: "http://<node-ip>/api/fs",
      title: "LittleFS Internal Filesystem Catalog",
      desc: "Lists files, sizes, and flash utilization on node LittleFS SPI flash storage.",
      req: null,
      res: { files: [{ name: "/config.json", size: 384 }, { name: "/wifi.json", size: 128 }], totalBytes: 1048576, usedBytes: 512 },
      testable: false
    },
    {
      method: "POST",
      path: "http://<node-ip>/api/system/restart",
      title: "Remote Soft Reboot",
      desc: "Dispatches soft microcontroller reboot command over HTTP or queued TCP command.",
      req: {},
      res: { success: true, message: "Rebooting node..." },
      testable: false
    },
    {
      method: "CONFIG",
      path: "Firmware Dual-Server Failover Configuration",
      title: "ESP8266/ESP32 Receiver Targeting Configuration",
      desc: "Set in microcontroller Web UI (Settings -> Central Receiver) or config.h to automatically target the router with Central Server fallback.",
      req: {
        serverHost: "192.168.1.1 (Router Gateway)",
        serverPort: 2000,
        protocol: "Raw TCP Socket (0)",
        intervalSec: 10,
        fallbackHost: "192.168.1.10 (Central PC)",
        fallbackPort: 2000
      },
      res: "If 3 consecutive connection attempts to router fail, node automatically fails over to Central PC.",
      testable: false
    }
  ];

  return `
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        These specifications cover the <strong>ESP8266, ESP-01S + PCF8574T, and ESP32</strong> hardware protocols. Microcontrollers communicate via high-speed raw TCP NDJSON lines and accept direct sub-30ms LAN HTTP commands.
      </div>
      ${nodeEndpoints.map(ep => renderEndpointCard(ep)).join("")}
    </div>
  `;
}

// ----------------- 3. SERVER APIS -----------------
function renderServerApisHtml() {
  const serverEndpoints = [
    {
      method: "GET",
      path: "/api/v1/health",
      title: "Gateway Health & Runtime Diagnostics",
      desc: "Returns server memory allocation, goroutine count, uptime, and Central Server connectivity status.",
      req: null,
      res: { status: "healthy", uptimeSec: 120, memory: { allocMb: "1.08 MB", sysMb: "11.27 MB", goroutines: 14 }, centralOnline: true },
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/overview",
      title: "System Overview & Real-Time Metrics",
      desc: "Returns summary counts for online/offline nodes, relay states, connected sensors, alerts, and active server protocols.",
      req: null,
      res: { nodes: { total: 2, online: 2, offline: 0 }, relays: { total: 8, on: 3, off: 5 }, sensors: { total: 4 }, alerts: { unread: 0 } },
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/nodes",
      title: "Fleet Node Directory & Hardware Metrics",
      desc: "Lists registered microcontroller nodes with IP addresses, MACs, signal strength (RSSI), uptime, and channel definitions.",
      req: null,
      res: [{ id: "ESP8266_NODE_01", name: "Living Room Node", ip: "192.168.1.150", is_online: 1, channels: [] }],
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/relays",
      title: "Global Relay Channel Matrix",
      desc: "Lists all physical and expansion relay channels across the home with state, room assignment, and icon.",
      req: null,
      res: [{ id: "ESP8266_NODE_01_ch1", nodeId: "ESP8266_NODE_01", channelId: 1, name: "Gate Light", state: true, room: "Living Room" }],
      testable: true
    },
    {
      method: "POST",
      path: "/api/v1/relays/ESP8266_NODE_01/1/command",
      title: "Relay Command Dispatcher",
      desc: "Central & edge actuation command executor supporting setState, toggle, and pulse actions.",
      req: { action: "setState", state: true },
      res: { success: true, state: true, command: { action: "setState", channel: 1 } },
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/breaker/status",
      title: "Tuya Circuit Breaker Live Registers",
      desc: "Real-time voltage, current, active power, total energy (kWh), leakage current, and trip state from direct Tuya v3.5 socket.",
      req: null,
      res: { success: true, reading: { online: true, decoded: { switch_state: true, voltage_v: 232.1, current_a: 3.8, power_w: 882.0, total_energy_kwh: 148.6 } } },
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/automations",
      title: "Automation Rules Directory",
      desc: "Lists active conditional automations and rule triggers.",
      req: null,
      res: [{ id: 1, name: "Circuit Breaker High Load Safety Trip", trigger_type: "GPIO State Change", enabled: 1 }],
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/system/logs",
      title: "Security & Audit Event Trail",
      desc: "Returns security audit logs and system startup/authentication records from SQLite audit_logs table.",
      req: null,
      res: [{ id: 1, timestamp: "2026-11-26T01:03:05Z", category: "SERVER_START", message: "Relay Edge Server DB initialized" }],
      testable: true
    },
    {
      method: "GET",
      path: "/api/v1/system/events",
      title: "Chronological Relay Transition Log",
      desc: "Returns chronological history of all relay state changes with timestamp, source, and old/new states.",
      req: null,
      res: [{ id: 1, node_id: "ESP8266_NODE_01", channel_id: 1, old_state: 0, new_state: 1, trigger_source: "mobile_app" }],
      testable: true
    },
    {
      method: "POST",
      path: "/api/v1/system/sync-events",
      title: "Bidirectional Reconnection Reconciliation",
      desc: "Ingests batches of spooled offline events replayed by Relay Server when Central Server reconnects.",
      req: { source: "smarthome-edge", events: [{ type: "RELAY_TRANSITION", nodeId: "ESP8266_NODE_01", data: { channelId: 1, state: true } }] },
      res: { success: true, count: 1 },
      testable: true
    }
  ];

  return `
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        Complete Central and Edge Server REST API catalog. These endpoints manage device registration, relay actuation, telemetry streaming, audit trails, and two-way reconciliation.
      </div>
      ${serverEndpoints.map(ep => renderEndpointCard(ep)).join("")}
    </div>
  `;
}

// ----------------- ENDPOINT CARD RENDERER -----------------
function renderEndpointCard(ep) {
  const methodColor = {
    GET: "#38bdf8",
    POST: "#34d399",
    PUT: "#fbbf24",
    DELETE: "#f87171",
    TCP: "#a78bfa",
    CONFIG: "#818cf8"
  }[ep.method] || "#94a3b8";

  const cardId = "card-" + ep.path.replace(/[^a-zA-Z0-9]/g, "_");

  return `
    <div class="metric-card" id="${cardId}" style="border: 1px solid rgba(255, 255, 255, 0.08); background: rgba(15, 23, 42, 0.6); padding: 18px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span style="background: ${methodColor}22; color: ${methodColor}; border: 1px solid ${methodColor}66; padding: 3px 8px; border-radius: 4px; font-size: 12px; font-weight: 700; font-family: monospace;">
            ${ep.method}
          </span>
          <span style="font-family: monospace; font-size: 14px; font-weight: 600; color: #f8fafc;">
            ${escapeHtml(ep.path)}
          </span>
        </div>
        ${ep.testable ? `
          <button class="btn btn-secondary" style="padding: 4px 10px; font-size: 12px;" onclick="runQuickEndpointTest('${ep.method}', '${ep.path}', ${ep.req ? JSON.stringify(JSON.stringify(ep.req)) : 'null'}, '${cardId}')">
            🧪 Test Endpoint
          </button>
        ` : (ep.sse ? `
          <span style="font-size: 11px; color: #fbbf24; background: rgba(251, 191, 36, 0.1); border: 1px solid rgba(251, 191, 36, 0.3); padding: 3px 8px; border-radius: 4px;">
            📡 Live Stream (SSE)
          </span>
        ` : '')}
      </div>

      <div style="font-size: 14px; font-weight: 600; margin-top: 10px; color: #e2e8f0;">
        ${escapeHtml(ep.title)}
      </div>
      <div style="font-size: 13px; color: #94a3b8; margin-top: 4px; line-height: 1.5;">
        ${escapeHtml(ep.desc)}
      </div>

      <!-- Collapsible Request & Response Details -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 12px; margin-top: 14px;">
        ${ep.req ? `
          <div style="background: rgba(0,0,0,0.3); padding: 12px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05);">
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600; margin-bottom: 6px;">Request Payload Schema (JSON)</div>
            <pre style="margin: 0; font-size: 12px; color: #38bdf8; font-family: monospace; max-height: 180px; overflow-y: auto;">${escapeHtml(JSON.stringify(ep.req, null, 2))}</pre>
          </div>
        ` : ''}

        <div style="background: rgba(0,0,0,0.3); padding: 12px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); ${!ep.req ? 'grid-column: 1 / -1;' : ''}">
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600; margin-bottom: 6px;">Sample Response (JSON)</div>
          <pre style="margin: 0; font-size: 12px; color: #34d399; font-family: monospace; max-height: 180px; overflow-y: auto;">${escapeHtml(typeof ep.res === 'string' ? ep.res : JSON.stringify(ep.res, null, 2))}</pre>
        </div>
      </div>

      <!-- Test Output Container (Populated when Test button is clicked) -->
      <div id="${cardId}-test-result" style="display: none; margin-top: 14px; padding: 12px; border-radius: 6px; border: 1px solid rgba(59, 130, 246, 0.3); background: rgba(15, 23, 42, 0.9);">
      </div>
    </div>
  `;
}

// ----------------- 4. LIVE API TESTER -----------------
function renderApiTesterHtml() {
  return `
    <div style="display: flex; flex-direction: column; gap: 20px;">
      <div class="metric-card">
        <h3 style="margin-bottom: 12px; font-size: 16px; font-weight: 600;">Interactive API Console & Runner</h3>
        <p style="font-size: 13px; color: #94a3b8; line-height: 1.5; margin-bottom: 16px;">
          Execute live HTTP requests directly against your running Relay Server. Measure round-trip execution latency and inspect real responses.
        </p>

        <form onsubmit="handleCustomApiSubmit(event)" style="display: flex; flex-direction: column; gap: 14px;">
          <!-- Method & URL -->
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <select id="tester-method" style="background: var(--bg-secondary); border: 1px solid var(--border-color); color: #f8fafc; padding: 8px 14px; border-radius: 6px; font-weight: 700; outline: none;">
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>
            <input type="text" id="tester-url" value="/api/v1/mobile/bootstrap" placeholder="/api/v1/..." style="flex: 1; min-width: 250px; background: var(--bg-secondary); border: 1px solid var(--border-color); color: #f8fafc; padding: 8px 14px; border-radius: 6px; font-family: monospace; outline: none;">
            <button type="submit" id="tester-send-btn" class="btn btn-primary" style="padding: 8px 20px;">
              ⚡ Send Request
            </button>
          </div>

          <!-- Quick Presets -->
          <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
            <span style="font-size: 12px; color: #94a3b8;">Quick Presets:</span>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/mobile/bootstrap', '')">Mobile Bootstrap</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/mobile/status', '')">Mobile Status</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('POST', '/api/v1/mobile/breaker/switch', '{\\n  \"state\": true\\n}')">Breaker Close</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/overview', '')">Overview</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/nodes', '')">Nodes List</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/relays', '')">Relays List</button>
          </div>

          <!-- JSON Request Body -->
          <div>
            <label style="display: block; font-size: 12px; font-weight: 600; color: #94a3b8; margin-bottom: 6px;">
              Request Body (JSON for POST/PUT)
            </label>
            <textarea id="tester-body" rows="4" placeholder="{}" style="width: 100%; box-sizing: border-box; background: rgba(0,0,0,0.3); border: 1px solid var(--border-color); color: #38bdf8; padding: 10px; border-radius: 6px; font-family: monospace; font-size: 12px; outline: none; resize: vertical;"></textarea>
          </div>
        </form>

        <!-- Live Output Terminal -->
        <div id="tester-output-box" style="margin-top: 16px; display: none;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div id="tester-status-badge" style="font-family: monospace; font-size: 13px; font-weight: 700;"></div>
            <div id="tester-latency-badge" style="font-size: 12px; color: #94a3b8; font-family: monospace;"></div>
          </div>
          <pre id="tester-response-json" style="background: rgba(0,0,0,0.5); padding: 14px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.08); color: #34d399; font-family: monospace; font-size: 12px; max-height: 350px; overflow: auto; margin: 0;"></pre>
        </div>
      </div>
    </div>
  `;
}

function loadTesterPreset(method, url, body) {
  const m = document.getElementById("tester-method");
  const u = document.getElementById("tester-url");
  const b = document.getElementById("tester-body");
  if (m) m.value = method;
  if (u) u.value = url;
  if (b) b.value = body;
}

async function handleCustomApiSubmit(e) {
  e.preventDefault();
  const method = document.getElementById("tester-method").value;
  const url = document.getElementById("tester-url").value.trim();
  const bodyText = document.getElementById("tester-body").value.trim();

  let body = null;
  if (method === "POST" || method === "PUT") {
    if (bodyText) {
      try {
        body = JSON.parse(bodyText);
      } catch (err) {
        alert("Invalid JSON format in Request Body: " + err.message);
        return;
      }
    }
  }

  const outBox = document.getElementById("tester-output-box");
  const statusEl = document.getElementById("tester-status-badge");
  const latencyEl = document.getElementById("tester-latency-badge");
  const jsonEl = document.getElementById("tester-response-json");
  const sendBtn = document.getElementById("tester-send-btn");

  if (outBox) outBox.style.display = "block";
  if (statusEl) statusEl.innerHTML = `<span style="color:#fbbf24;">Executing ${method} ${url}...</span>`;
  if (jsonEl) jsonEl.innerText = "Waiting for response...";
  if (sendBtn) sendBtn.disabled = true;

  const t0 = performance.now();
  try {
    const headers = { "Content-Type": "application/json" };
    if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

    const opts = { method, headers };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(url, opts);
    const latency = Math.round(performance.now() - t0);
    const text = await res.text();

    let formatted = text;
    try {
      formatted = JSON.stringify(JSON.parse(text), null, 2);
    } catch {}

    const isSuccess = res.status >= 200 && res.status < 300;
    statusEl.innerHTML = `<span style="color: ${isSuccess ? '#34d399' : '#f87171'};">HTTP ${res.status} ${res.statusText || (isSuccess ? 'OK' : 'Error')}</span>`;
    latencyEl.innerText = `⏱️ Latency: ${latency} ms`;
    jsonEl.innerText = formatted;
  } catch (err) {
    const latency = Math.round(performance.now() - t0);
    statusEl.innerHTML = `<span style="color: #f87171;">Network Error</span>`;
    latencyEl.innerText = `⏱️ Latency: ${latency} ms`;
    jsonEl.innerText = err.message;
  } finally {
    if (sendBtn) sendBtn.disabled = false;
  }
}

async function runQuickEndpointTest(method, path, bodyJsonStr, cardId) {
  const resultBox = document.getElementById(`${cardId}-test-result`);
  if (!resultBox) return;

  resultBox.style.display = "block";
  resultBox.innerHTML = `<div style="color: #38bdf8; font-size: 12px; font-family: monospace;">⏳ Executing ${method} ${path}...</div>`;

  const t0 = performance.now();
  try {
    const headers = { "Content-Type": "application/json" };
    if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

    const opts = { method, headers };
    if (bodyJsonStr && (method === "POST" || method === "PUT")) {
      opts.body = bodyJsonStr;
    }

    const res = await fetch(path, opts);
    const latency = Math.round(performance.now() - t0);
    const text = await res.text();

    let formatted = text;
    try {
      formatted = JSON.stringify(JSON.parse(text), null, 2);
    } catch {}

    const isSuccess = res.status >= 200 && res.status < 300;
    resultBox.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <span style="font-weight: 700; font-family: monospace; font-size: 12px; color: ${isSuccess ? '#34d399' : '#f87171'};">
          HTTP ${res.status} ${res.statusText || (isSuccess ? 'OK' : 'Failed')}
        </span>
        <span style="font-size: 11px; color: #94a3b8; font-family: monospace;">⏱️ ${latency} ms</span>
      </div>
      <pre style="margin: 0; font-size: 11px; color: #f8fafc; font-family: monospace; max-height: 180px; overflow: auto; background: rgba(0,0,0,0.4); padding: 8px; border-radius: 4px;">${escapeHtml(formatted)}</pre>
    `;
  } catch (err) {
    const latency = Math.round(performance.now() - t0);
    resultBox.innerHTML = `
      <div style="color: #f87171; font-size: 12px; font-weight: 700; font-family: monospace;">Execution Failed: ${escapeHtml(err.message)}</div>
      <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">Latency: ${latency} ms</div>
    `;
  }
}

// ----------------- 5. DEVELOPER GUIDE -----------------
function renderDeveloperGuideHtml() {
  return `
    <div style="display: flex; flex-direction: column; gap: 20px;">
      <!-- Mobile Integration Guide -->
      <div class="metric-card">
        <h3 style="margin-bottom: 12px; font-size: 16px; font-weight: 600; color: #38bdf8;">
          📱 Mobile App Integration Flow (Android / iOS / Flutter)
        </h3>
        <ol style="font-size: 13px; color: #cbd5e1; line-height: 1.8; margin: 0; padding-left: 20px;">
          <li>
            <strong>Authentication:</strong> On login screen, issue <code>POST /api/v1/mobile/login</code>. Store the returned <code>token</code> in Keychain or EncryptedSharedPreferences. Pass <code>Authorization: Bearer &lt;token&gt;</code> in subsequent calls.
          </li>
          <li>
            <strong>Cold-Start Bootstrap:</strong> On app launch, execute <code>GET /api/v1/mobile/bootstrap</code>. Populate your entire state store (homes, rooms, nodes, relays, and breaker) from this single roundtrip.
          </li>
          <li>
            <strong>Real-Time SSE Subscription:</strong> Establish a background listener to <code>GET /api/v1/mobile/stream</code>. When <code>pin_update</code> or <code>breaker_telemetry</code> events arrive, update your reactive UI state instantly without polling.
          </li>
          <li>
            <strong>Instant Relay Control:</strong> When a user taps a switch toggle, immediately update the UI state optimistically and dispatch <code>POST /api/v1/mobile/relays/:nodeId/:channelId/toggle</code>. The Relay Server handles sub-30ms LAN dispatch.
          </li>
        </ol>
      </div>

      <!-- Firmware Integration Guide -->
      <div class="metric-card">
        <h3 style="margin-bottom: 12px; font-size: 16px; font-weight: 600; color: #34d399;">
          🖧 Microcontroller Node Developer Guide (ESP8266 / ESP32)
        </h3>
        <ol style="font-size: 13px; color: #cbd5e1; line-height: 1.8; margin: 0; padding-left: 20px;">
          <li>
            <strong>Receiver Targeting:</strong> Configure the ESP node's Central Receiver host to the router gateway IP (e.g. <code>192.168.1.1</code>) and port <code>2000</code> over raw TCP.
          </li>
          <li>
            <strong>Heartbeat Line Protocol:</strong> Every 10–15 seconds, transmit a single newline-terminated JSON object (NDJSON) over the socket.
          </li>
          <li>
            <strong>Command Reception & ACK Loop:</strong> The server will respond with queued commands in the heartbeat response or push them over TCP. Execute <code>GpioManager::setState()</code> and record the <code>command_uuid</code> to include in your next frame's <code>acks</code> array.
          </li>
          <li>
            <strong>Direct Fast-Path Listener:</strong> Ensure the node's local web server listens on port 80 for <code>POST /api/gpio/state</code> to support sub-30ms direct switching.
          </li>
        </ol>
      </div>

      <!-- Central Server Integration Guide -->
      <div class="metric-card">
        <h3 style="margin-bottom: 12px; font-size: 16px; font-weight: 600; color: #fbbf24;">
          🖥️ Central Server Upstream Synchronization Guide
        </h3>
        <p style="font-size: 13px; color: #cbd5e1; line-height: 1.6;">
          When the Central Server PC powers on, the Relay Server automatically executes two-way reconciliation:
        </p>
        <ul style="font-size: 13px; color: #cbd5e1; line-height: 1.8; margin: 0; padding-left: 20px;">
          <li>Replays all spooled offline state transitions to Central Server's <code>POST /api/v1/system/sync-events</code>.</li>
          <li>Transmits an <code>edge_snapshot</code> telemetry frame to sync live status registers.</li>
          <li>Pulls updated master room, device, and automation definitions from Central Server to update the local SQLite database (<code>fleet_edge.db</code>).</li>
        </ul>
      </div>
    </div>
  `;
}


export {
  handleCustomApiSubmit,
  loadSystemApiHub,
  loadTesterPreset,
  renderApiDocTabContent,
  renderApiTesterHtml,
  renderDeveloperGuideHtml,
  renderEndpointCard,
  renderMobileApisHtml,
  renderNodeApisHtml,
  renderServerApisHtml,
  runQuickEndpointTest,
  switchApiDocTab
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    handleCustomApiSubmit,
  loadSystemApiHub,
  loadTesterPreset,
  renderApiDocTabContent,
  renderApiTesterHtml,
  renderDeveloperGuideHtml,
  renderEndpointCard,
  renderMobileApisHtml,
  renderNodeApisHtml,
  renderServerApisHtml,
  runQuickEndpointTest,
  switchApiDocTab
  });
}

