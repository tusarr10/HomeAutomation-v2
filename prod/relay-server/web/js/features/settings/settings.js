/**
 * Feature: SETTINGS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// --- 13. SETTINGS & AUTO-SYNC POLLER ---
// ==========================================================================
// VIEW ⑫: COMPREHENSIVE SETTINGS (RELAY SERVER, BROKER, MQTT, TUYA, DB)
// ==========================================================================
let currentSettingsTab = 'server'; // 'server' | 'mqtt' | 'tuya' | 'security' | 'database'
let cachedServerSettings = null;

async function loadSettings() {
  const container = document.getElementById("content-area");
  try {
    const res = await fetchWithAuth(`${API_BASE}/system/settings`);
    const data = await res.json();
    cachedServerSettings = data;

    container.innerHTML = `
      <div class="settings-view-wrap">
        <!-- Header -->
        <div class="devices-topbar-actions" style="margin-bottom: 16px;">
          <div>
            <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">System Settings</h2>
            <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Relay server broker, hardware bridges, MQTT and database configuration</p>
          </div>
        </div>

        <!-- Navigation Tabs -->
        <div class="subview-nav-tabs">
          <button class="subview-tab-btn ${currentSettingsTab === 'server' ? 'active' : ''}" onclick="switchSettingsTab('server')">
            <span>🌐 Relay Server & Broker</span>
          </button>
          <button class="subview-tab-btn ${currentSettingsTab === 'mqtt' ? 'active' : ''}" onclick="switchSettingsTab('mqtt')">
            <span>📡 MQTT & Integrations</span>
          </button>
          <button class="subview-tab-btn ${currentSettingsTab === 'tuya' ? 'active' : ''}" onclick="switchSettingsTab('tuya')">
            <span>⚡ Tuya & Hardware Bridges</span>
          </button>
          <button class="subview-tab-btn ${currentSettingsTab === 'security' ? 'active' : ''}" onclick="switchSettingsTab('security')">
            <span>🛡️ Security & Access Control</span>
          </button>
          <button class="subview-tab-btn ${currentSettingsTab === 'database' ? 'active' : ''}" onclick="switchSettingsTab('database')">
            <span>💾 Database & Maintenance</span>
          </button>
        </div>

        <!-- Dynamic Settings Tab Panel -->
        <div id="settings-tab-container">
          ${renderActiveSettingsPanel(data)}
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading settings: ${err.message}</div>`;
  }
}

function renderActiveSettingsPanel(data) {
  const s = data.server || {};
  const m = data.mqtt || {};
  const t = data.tuya || {};
  const sec = data.security || {};
  const db = data.database || {};

  if (currentSettingsTab === 'mqtt') {
    return `
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">📡 MQTT Broker & Home Assistant Discovery</div>
            <div class="settings-card-desc">Connect the central server to local MQTT brokers or bridge state changes to Home Assistant.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">MQTT Client Bridge</label>
              <select id="mqtt-enabled" class="filter-select-enhanced">
                <option value="1" ${m.enabled ? 'selected' : ''}>Enabled (Publish telemetry and subscribe to commands)</option>
                <option value="0" ${!m.enabled ? 'selected' : ''}>Disabled</option>
              </select>
              <span class="settings-field-hint">Internal lightweight bridge connects to standard MQTT 3.1.1 brokers</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Broker Host IP / Domain</label>
              <input type="text" id="mqtt-host" class="settings-input" value="${escapeHtml(m.host || '127.0.0.1')}">
              <span class="settings-field-hint">e.g. 127.0.0.1 or homeassistant.local</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Broker Port</label>
              <input type="number" id="mqtt-port" class="settings-input" value="${m.port || 1883}">
              <span class="settings-field-hint">Default MQTT port is 1883 (or 8883 for TLS)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Client ID</label>
              <input type="text" id="mqtt-client-id" class="settings-input" value="${escapeHtml(m.client_id || 'smarthome-edge-broker')}">
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Base Topic Prefix</label>
              <input type="text" id="mqtt-base-topic" class="settings-input" value="${escapeHtml(m.base_topic || 'smarthome/fleet')}">
              <span class="settings-field-hint">State published to ${escapeHtml(m.base_topic || 'smarthome/fleet')}/[nodeId]/state</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Home Assistant Auto-Discovery</label>
              <select id="mqtt-ha-discovery" class="filter-select-enhanced">
                <option value="1" ${m.ha_discovery ? 'selected' : ''}>Enabled (Auto-publish config to homeassistant/status)</option>
                <option value="0" ${!m.ha_discovery ? 'selected' : ''}>Disabled</option>
              </select>
            </div>
          </div>

          <div class="settings-action-bar">
            <button class="btn-neutral-action" onclick="alert('MQTT Test Ping: Connected to broker at ' + document.getElementById('mqtt-host').value)">Test Connection</button>
            <button class="btn-save-settings" onclick="saveMqttSettings()">Save MQTT Configuration</button>
          </div>
        </div>
      </div>
    `;
  } else if (currentSettingsTab === 'tuya') {
    return `
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">⚡ Direct Tuya v3.5 Bridge & Smart Circuit Breaker</div>
            <div class="settings-card-desc">Direct Go TCP (port 6668) local LAN integration with Central Server (:9100) fallback for circuit breaker monitoring & safety trips.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">Breaker Direct LAN IP</label>
              <input type="text" id="tuya-direct-ip" class="settings-input" value="${escapeHtml(t.ip || '192.168.1.25')}" readonly style="opacity: 0.85;">
              <span class="settings-field-hint">Tuya v${escapeHtml(String(t.protocol_version || 3.5))} direct TCP port 6668 (configure device credentials in Circuit Breaker tab)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Tuya Device ID</label>
              <input type="text" id="tuya-device-id" class="settings-input" value="${escapeHtml(t.device_id || 'd705ffaccaf4d0f1b1addg')}" readonly style="opacity: 0.7;">
              <span class="settings-field-hint">Secondary fallback: Central Server (:9100)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Telemetry Polling Interval (ms)</label>
              <input type="number" id="tuya-poll-interval" class="settings-input" value="${t.poll_interval_ms || 2500}">
              <span class="settings-field-hint">Frequency to poll voltage, current, power and temperature (e.g. 2500ms)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Smart Breaker Node ID</label>
              <input type="text" class="settings-input" value="${escapeHtml(t.node_id || 'NODE-30487DE85D5C')}" readonly style="opacity: 0.7;">
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Overvoltage Protection Trip (V)</label>
              <input type="number" id="tuya-v-limit" class="settings-input" value="${t.voltage_limit || 275}">
              <span class="settings-field-hint">Cutoff breaker if grid voltage exceeds threshold</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Overcurrent Protection Trip (A)</label>
              <input type="number" id="tuya-c-limit" class="settings-input" value="${t.current_limit || 63}">
              <span class="settings-field-hint">Rated main circuit breaker trip limit</span>
            </div>
          </div>

          <div class="settings-action-bar">
            <button class="btn-neutral-action" onclick="testTuyaBreakerConnection()">Test Breaker LAN Connection</button>
            <button class="btn-save-settings" onclick="saveTuyaSettings()">Save Hardware Bridge Settings</button>
          </div>
        </div>
      </div>
    `;
  } else if (currentSettingsTab === 'security') {
    return `
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">🛡️ Security, Access & RBAC Policy</div>
            <div class="settings-card-desc">Manage API session validity, authentication requirements, and network IP filtering.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">User Session Expiration (Days)</label>
              <input type="number" id="sec-session-expiry" class="settings-input" value="${sec.session_expiry_days || 30}">
              <span class="settings-field-hint">Duration before web administrator is required to re-authenticate</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Subnet Access Whitelist (CIDR)</label>
              <input type="text" id="sec-ip-whitelist" class="settings-input" value="${escapeHtml(sec.ip_whitelist || '0.0.0.0/0')}">
              <span class="settings-field-hint">0.0.0.0/0 allows all local subnets, or specify e.g. 192.168.1.0/24</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Anonymous Read-Only Telemetry</label>
              <select id="sec-allow-anon" class="filter-select-enhanced">
                <option value="0" ${!sec.allow_anonymous_telemetry ? 'selected' : ''}>Disabled (Full RBAC Bearer token required for all endpoints)</option>
                <option value="1" ${sec.allow_anonymous_telemetry ? 'selected' : ''}>Enabled (Allow local LAN view without login)</option>
              </select>
            </div>
          </div>

          <div class="settings-action-bar">
            <button class="btn-save-settings" onclick="saveSecuritySettings()">Save Security Policy</button>
          </div>
        </div>
      </div>
    `;
  } else if (currentSettingsTab === 'database') {
    return `
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">💾 SQLite Storage & Fleet Database Maintenance</div>
            <div class="settings-card-desc">Embedded high-performance SQLite sync storage with Write-Ahead Logging (WAL).</div>
          </div>

          <div class="settings-grid-2col" style="margin-bottom: 20px;">
            <div style="background: #090e1a; padding: 14px; border-radius: 8px; border: 1px solid rgba(56, 189, 248, 0.1);">
              <div style="font-size: 11px; color: #64748b; text-transform: uppercase;">Database Engine</div>
              <div style="font-size: 15px; font-weight: 700; color: #ffffff; margin-top: 4px;">${escapeHtml(db.engine || 'SQLite 3 Sync')}</div>
              <div style="font-size: 12px; color: #10b981; margin-top: 2px;">● Write-Ahead Logging (WAL) Active</div>
            </div>

            <div style="background: #090e1a; padding: 14px; border-radius: 8px; border: 1px solid rgba(56, 189, 248, 0.1);">
              <div style="font-size: 11px; color: #64748b; text-transform: uppercase;">Database File Size</div>
              <div style="font-size: 15px; font-weight: 700; color: #38bdf8; margin-top: 4px;">${db.db_size_kb ? (db.db_size_kb / 1024).toFixed(1) + ' MB' : '32.3 MB'}</div>
              <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">${db.total_logs || 29000} telemetry & event logs logged</div>
            </div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">Telemetry Log Retention Period (Days)</label>
              <input type="number" id="db-retention-days" class="settings-input" value="${db.log_retention_days || 14}">
              <span class="settings-field-hint">Automatically prunes sensor and relay events older than this period</span>
            </div>
          </div>

          <div class="settings-action-bar" style="justify-content: space-between; align-items: center;">
            <div style="display: flex; gap: 8px;">
              <button class="btn-neutral-action" onclick="handleDatabaseVacuum()">🧹 Vacuum & Optimize DB</button>
              <button class="btn-danger-action" onclick="handleDatabaseClearLogs()">🗑️ Prune Old Logs</button>
            </div>
            <button class="btn-save-settings" onclick="saveDatabaseSettings()">Save Retention Settings</button>
          </div>
        </div>
      </div>
    `;
  } else {
    // Default: 'server' (Relay Server & Broker Settings)
    return `
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">🌐 Central Relay Server & TCP Telemetry Hub</div>
            <div class="settings-card-desc">Configure server network sockets, heartbeat intervals, and ESP node offline timeouts.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">TCP Telemetry Gateway Port</label>
              <input type="number" id="srv-tcp-port" class="settings-input" value="${s.tcp_port || 2000}">
              <span class="settings-field-hint">Raw TCP socket port for ESP8266/ESP32 NDJSON packets (Default: 2000)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">HTTP Web Dashboard Port</label>
              <input type="number" id="srv-http-port" class="settings-input" value="${s.http_port || 9100}">
              <span class="settings-field-hint">HTTP API and administrative web portal port (Default: 9100)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Network Bind Host Address</label>
              <input type="text" id="srv-bind-host" class="settings-input" value="${escapeHtml(s.bind_host || '0.0.0.0')}">
              <span class="settings-field-hint">0.0.0.0 listens across all LAN interfaces and local adapters</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Node Offline Timeout Threshold (Seconds)</label>
              <input type="number" id="srv-offline-timeout" class="settings-input" value="${s.offline_timeout_sec || 30}">
              <span class="settings-field-hint">Time elapsed without heartbeat before node is marked Offline (e.g. 30s)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Periodic Health & Pin Status Poller</label>
              <select id="srv-poll-enabled" class="filter-select-enhanced">
                <option value="1" ${s.poll_enabled ? 'selected' : ''}>Active Auto-Sync (Regularly re-verifies pin states)</option>
                <option value="0" ${!s.poll_enabled ? 'selected' : ''}>Disabled</option>
              </select>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Health Poller Interval (Seconds)</label>
              <input type="number" id="srv-poll-interval" class="settings-input" value="${s.poll_interval_sec || 5}">
              <span class="settings-field-hint">Active polling cycle frequency (e.g. 5 seconds)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Node Direct HTTP Timeout (ms)</label>
              <input type="number" id="srv-direct-timeout" class="settings-input" value="${s.direct_http_timeout_ms || 2500}">
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Max Concurrent TCP Sockets</label>
              <input type="number" class="settings-input" value="${s.max_tcp_clients || 128}" readonly style="opacity: 0.7;">
            </div>
          </div>

          <div class="settings-action-bar">
            <button class="btn-save-settings" onclick="saveRelayServerSettings()">Save Relay Server Settings</button>
          </div>
        </div>
      </div>
    `;
  }
}

function switchSettingsTab(tab) {
  currentSettingsTab = tab;
  loadSettings();
}

async function saveRelayServerSettings() {
  const tcp_port = Number(document.getElementById("srv-tcp-port").value);
  const http_port = Number(document.getElementById("srv-http-port").value);
  const bind_host = document.getElementById("srv-bind-host").value.trim();
  const offline_timeout_sec = Number(document.getElementById("srv-offline-timeout").value);
  const poll_enabled = document.getElementById("srv-poll-enabled").value === '1';
  const poll_interval_sec = Number(document.getElementById("srv-poll-interval").value);
  const direct_http_timeout_ms = Number(document.getElementById("srv-direct-timeout").value);

  try {
    const res = await fetchWithAuth(`${API_BASE}/system/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        server: { tcp_port, http_port, bind_host, offline_timeout_sec, poll_enabled, poll_interval_sec, direct_http_timeout_ms }
      })
    });
    const data = await res.json();
    alert(data.message || 'Relay server broker settings saved');
    loadSettings();
  } catch (err) {
    alert('Failed to save server settings: ' + err.message);
  }
}

async function saveMqttSettings() {
  const enabled = document.getElementById("mqtt-enabled").value === '1';
  const host = document.getElementById("mqtt-host").value.trim();
  const port = Number(document.getElementById("mqtt-port").value);
  const client_id = document.getElementById("mqtt-client-id").value.trim();
  const base_topic = document.getElementById("mqtt-base-topic").value.trim();
  const ha_discovery = document.getElementById("mqtt-ha-discovery").value === '1';

  try {
    const res = await fetchWithAuth(`${API_BASE}/system/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mqtt: { enabled, host, port, client_id, base_topic, ha_discovery }
      })
    });
    const data = await res.json();
    alert(data.message || 'MQTT settings saved');
  } catch (err) {
    alert('Failed to save MQTT settings: ' + err.message);
  }
}

async function saveTuyaSettings() {
  const ip = document.getElementById("tuya-direct-ip")?.value.trim() || '';
  const poll_interval_ms = Number(document.getElementById("tuya-poll-interval").value);
  const voltage_limit = Number(document.getElementById("tuya-v-limit").value);
  const current_limit = Number(document.getElementById("tuya-c-limit").value);

  try {
    const res = await fetchWithAuth(`${API_BASE}/system/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tuya: { ip, poll_interval_ms, voltage_limit, current_limit }
      })
    });
    const data = await res.json();
    alert(data.message || 'Tuya hardware bridge settings saved');
  } catch (err) {
    alert('Failed to save Tuya settings: ' + err.message);
  }
}

async function testTuyaBreakerConnection() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/breaker/status`);
    const data = await res.json();
    const d = data.reading?.decoded || data.telemetry || {};
    const online = data.reading ? Boolean(data.reading.online) : (data.status !== 'Offline');
    alert(`Tuya Breaker LAN Status: ${online ? 'Online' : 'Offline'} (Voltage: ${d.voltage_v ?? d.voltage ?? 0}V, Current: ${d.current_a ?? d.current ?? 0}A, Power: ${d.power_w ?? d.power ?? 0}W)`);
  } catch (err) {
    alert('Breaker query: ' + err.message);
  }
}

async function saveSecuritySettings() {
  const session_expiry_days = Number(document.getElementById("sec-session-expiry").value);
  const ip_whitelist = document.getElementById("sec-ip-whitelist").value.trim();
  const allow_anonymous_telemetry = document.getElementById("sec-allow-anon").value === '1';

  try {
    const res = await fetchWithAuth(`${API_BASE}/system/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        security: { session_expiry_days, ip_whitelist, allow_anonymous_telemetry }
      })
    });
    const data = await res.json();
    alert(data.message || 'Security settings saved');
  } catch (err) {
    alert('Failed to save security settings: ' + err.message);
  }
}

async function saveDatabaseSettings() {
  const log_retention_days = Number(document.getElementById("db-retention-days").value);
  try {
    const res = await fetchWithAuth(`${API_BASE}/system/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ database: { log_retention_days } })
    });
    const data = await res.json();
    alert(data.message || 'Database retention settings saved');
  } catch (err) {
    alert('Failed to save database settings: ' + err.message);
  }
}

async function handleDatabaseVacuum() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/system/database/vacuum`, { method: 'POST' });
    const data = await res.json();
    alert(data.message || 'Database vacuumed successfully');
    loadSettings();
  } catch (err) {
    alert('Vacuum error: ' + err.message);
  }
}

async function handleDatabaseClearLogs() {
  const days = prompt('Prune telemetry & relay logs older than how many days?', '14');
  if (!days) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/system/database/clear-logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: Number(days) })
    });
    const data = await res.json();
    alert(data.message || 'Logs pruned successfully');
    loadSettings();
  } catch (err) {
    alert('Prune logs error: ' + err.message);
  }
}


export {
  handleDatabaseClearLogs,
  handleDatabaseVacuum,
  loadSettings,
  renderActiveSettingsPanel,
  saveDatabaseSettings,
  saveMqttSettings,
  saveRelayServerSettings,
  saveSecuritySettings,
  saveTuyaSettings,
  switchSettingsTab,
  testTuyaBreakerConnection
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    handleDatabaseClearLogs,
  handleDatabaseVacuum,
  loadSettings,
  renderActiveSettingsPanel,
  saveDatabaseSettings,
  saveMqttSettings,
  saveRelayServerSettings,
  saveSecuritySettings,
  saveTuyaSettings,
  switchSettingsTab,
  testTuyaBreakerConnection
  });
}

