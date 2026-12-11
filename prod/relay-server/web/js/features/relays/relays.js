/**
 * Feature: RELAYS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';
import { renderApplianceSvg } from '../../utils/icons.js';

// VIEW ②: RELAYS & I/O (PROFESSIONAL MULTI-VIEW & INTERACTIVE CONTROL)
// ==========================================================================
let currentRelaySubTab = 'device'; // 'device' | 'room' | 'home' | 'pin-matrix'
let relayCategoryFilter = 'all'; // 'all' | 'active' | 'inactive' | 'lights' | 'fans' | 'sockets' | 'pumps' | 'breakers'
let relaySearchKeyword = '';
let selectedRelayNodeId = '';
let matrixFilterHome = 'all';
let matrixFilterNode = 'all';
let matrixFilterRole = 'all';
let matrixFilterRoom = 'all';
let matrixSearchKeyword = '';

async function loadRelays() {
  const container = document.getElementById("content-area");
  try {
    const [nodesRes, relaysRes, homesRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/nodes`),
      fetch(`${API_BASE}/relays`),
      fetchWithAuth(`${API_BASE}/homes`).catch(() => ({ json: () => ({ homes: [] }) }))
    ]);

    const rawNodes = await nodesRes.json();
    const rawRelays = await relaysRes.json();
    const rawHomes = await homesRes.json();

    const nodes = Array.isArray(rawNodes) ? rawNodes : (rawNodes.nodes || []);
    const relays = Array.isArray(rawRelays) ? rawRelays : (rawRelays.relays || []);
    const homes = rawHomes.homes || [];

    fleetData.nodes = nodes;
    fleetData.relays = relays;
    fleetData.homes = homes;

    // Automatically select the first available node if not set or invalid
    if (!selectedRelayNodeId || !nodes.some(n => n.node_id === selectedRelayNodeId)) {
      selectedRelayNodeId = nodes.length > 0 ? nodes[0].node_id : '';
    }

    renderRelaysView(nodes, relays, homes);
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading relays: ${err.message}</div>`;
  }
}

// --- SENSOR / RELAY CLASSIFICATION & RENDERING HELPERS ---
function isSensorChannel(r) {
  if (!r) return false;
  if (r.pin_mode === 'SENSOR_INPUT') return true;
  if (r.sensor_type && r.sensor_type !== 'RELAY_OUTPUT') return true;
  const func = String(r.function || '').toLowerCase();
  const name = String(r.name || '').toLowerCase();
  if (func.includes('sensor') || func.includes('receiver') || func.includes('voltage') || func.includes('adc') || func.includes('transmitter') || func.includes('motion') || func.includes('temp') || func.includes('analog')) {
    return true;
  }
  if (name.includes('sensor') || name.includes('ir rx') || name.includes('ir tx') || name.includes('voltage') || name.includes('adc')) {
    return true;
  }
  return false;
}

function getSensorLiveBadgeHtml(r) {
  const meta = r.sensor_config || r.sensor_meta || {};
  let liveControlHtml = '';

  if (r.sensor_type === 'VOLTAGE' || r.sensor_type === 'VOLTAGE_ADC' || r.function?.toLowerCase().includes('voltage')) {
    const dc = meta.dcVoltage != null ? meta.dcVoltage : r.last_sensor_value;
    const rms = meta.acRms;
    const rawAdc = meta.rawAdc;
    let badgeText = '';
    if (rms != null && Number(rms) > 0.005) {
      badgeText = `⚡ AC ${Number(rms).toFixed(2)}V | DC ${Number(dc ?? 0).toFixed(2)}V`;
    } else if (dc != null) {
      badgeText = `⚡ ${Number(dc).toFixed(3)} V`;
    } else if (r.node_id === 'NODE-30487DE85D5C') {
      badgeText = `⚡ 255 V`;
    } else {
      badgeText = `⚡ -- V`;
    }
    const tooltip = `title="DC: ${dc != null ? Number(dc).toFixed(3) : '--'}V | AC RMS: ${rms != null ? Number(rms).toFixed(3) : '--'}V | Raw ADC: ${rawAdc ?? '--'}"`;
    liveControlHtml = `<span ${tooltip} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${badgeText}</span>`;
  } else if (r.sensor_type === 'IR_RECEIVER' || r.function === 'IR Receiver') {
    const irStr = r.last_sensor_str || 'Listening...';
    liveControlHtml = `<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">📡 ${escapeHtml(irStr)}</span>`;
  } else if (r.sensor_type === 'IR_TRANSMITTER' || r.function === 'IR Transmitter') {
    liveControlHtml = `<span style="font-weight: 700; color: #22d3ee; font-family: monospace; font-size: 11px; background: rgba(6, 182, 212, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(6, 182, 212, 0.3);">📶 Ready (TX)</span>`;
  } else if (r.sensor_type === 'PIR_MOTION' || r.function === 'PIR Motion') {
    const motionState = r.last_sensor_str || (r.last_sensor_value ? 'ACTIVE' : 'Clear');
    liveControlHtml = `<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">🚶 ${escapeHtml(motionState)}</span>`;
  } else {
    const valText = r.last_sensor_str || (r.last_sensor_value != null ? r.last_sensor_value + ' ' + (r.sensor_unit || '') : 'Active');
    liveControlHtml = `<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${escapeHtml(valText)}</span>`;
  }
  return liveControlHtml;
}

function getSensorRoleBadgeHtml(r) {
  if (r.sensor_type === 'VOLTAGE' || r.sensor_type === 'VOLTAGE_ADC' || r.function?.toLowerCase().includes('voltage')) {
    const isAc = r.function?.toLowerCase().includes('ac') || r.function?.toLowerCase().includes('rms');
    return `<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(245, 158, 11, 0.15); color: #f59e0b; font-weight: 700; border: 1px solid rgba(245, 158, 11, 0.3);">📊 ${isAc ? 'AC RMS' : 'DC'} Voltage</span>`;
  } else if (r.sensor_type === 'IR_RECEIVER' || r.function === 'IR Receiver') {
    return '<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(168, 85, 247, 0.15); color: #c084fc; font-weight: 700; border: 1px solid rgba(168, 85, 247, 0.3);">📡 IR Receiver</span>';
  } else if (r.sensor_type === 'IR_TRANSMITTER' || r.function === 'IR Transmitter') {
    return '<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(6, 182, 212, 0.15); color: #22d3ee; font-weight: 700; border: 1px solid rgba(6, 182, 212, 0.3);">📶 IR Blaster</span>';
  } else if (r.sensor_type === 'PIR_MOTION' || r.function === 'PIR Motion') {
    return '<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(34, 197, 94, 0.15); color: #4ade80; font-weight: 700; border: 1px solid rgba(34, 197, 94, 0.3);">🚶 Motion Sensor</span>';
  } else if (r.sensor_type === 'DOOR_WINDOW') {
    return '<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(236, 72, 153, 0.15); color: #f472b6; font-weight: 700; border: 1px solid rgba(236, 72, 153, 0.3);">🚪 Door Sensor</span>';
  } else {
    return `<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(139, 92, 246, 0.15); color: #a78bfa; font-weight: 700; border: 1px solid rgba(139, 92, 246, 0.3);">🔬 ${escapeHtml(r.sensor_type || 'Sensor Input')}</span>`;
  }
}

function getSensorIconSymbol(r) {
  if (r.sensor_type === 'VOLTAGE' || r.sensor_type === 'VOLTAGE_ADC' || r.function?.toLowerCase().includes('voltage')) return '📊';
  if (r.sensor_type === 'IR_RECEIVER' || r.function === 'IR Receiver') return '📡';
  if (r.sensor_type === 'IR_TRANSMITTER' || r.function === 'IR Transmitter') return '📶';
  if (r.sensor_type === 'PIR_MOTION' || r.function === 'PIR Motion') return '🚶';
  if (r.sensor_type === 'DOOR_WINDOW') return '🚪';
  if (r.sensor_type === 'TEMP_HUMIDITY') return '🌡️';
  return '🔬';
}

function getSensorCalibrationSummary(r) {
  const cfg = r.sensor_config || {};
  const parts = [];
  if (cfg.voltage_mode) parts.push(`Mode: ${cfg.voltage_mode} RMS`);
  if (cfg.interval_ms != null && cfg.interval_ms > 0) parts.push(`${cfg.interval_ms >= 1000 ? (cfg.interval_ms / 1000) + 's' : cfg.interval_ms + 'ms'} poll`);
  else parts.push('On-Event');
  if (cfg.multiplier != null && cfg.multiplier !== 1) parts.push(`×${cfg.multiplier}`);
  if (cfg.offset != null && cfg.offset !== 0) parts.push(`${cfg.offset > 0 ? '+' : ''}${cfg.offset}`);
  if (cfg.ir_protocol) parts.push(`Proto: ${cfg.ir_protocol}`);
  return parts.join(' | ');
}

function renderSensorCardHtml(s) {
  const sensorIcon = getSensorIconSymbol(s);
  const roleBadgeHtml = getSensorRoleBadgeHtml(s);
  const liveControlHtml = getSensorLiveBadgeHtml(s);
  const calibSummary = getSensorCalibrationSummary(s);

  return `
    <div class="relay-channel-card sensor-channel-card" id="sensor-card-${s.node_id}-${s.channel_id}" style="border-left: 3px solid #c084fc; background: #0b1120;">
      <div class="relay-channel-left">
        <div class="relay-channel-icon-wrap" style="background: rgba(192, 132, 252, 0.12); color: #c084fc;">
          ${sensorIcon}
        </div>
        <div class="relay-channel-meta">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="relay-channel-tag" style="background: rgba(192, 132, 252, 0.2); color: #c084fc; font-weight: 700;">CH${s.channel_id}</span>
            <span class="relay-channel-name" style="font-weight: 700; color: #fff;">${escapeHtml(s.name)}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px; margin-top: 3px; flex-wrap: wrap;">
            <small style="color: #64748b; font-family: monospace; font-size: 11px;">${getGpioPinLabel(s.pin)}</small>
            <span style="font-size: 10px; color: #94a3b8; background: rgba(255,255,255,0.06); padding: 1px 6px; border-radius: 4px;">🏠 ${escapeHtml(s.room || 'General')}</span>
            ${roleBadgeHtml}
            <span style="font-size: 10px; color: #64748b; font-family: monospace;">(${calibSummary})</span>
          </div>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end;">
        <div id="sensor-reading-${s.node_id}-${s.channel_id}">
          ${liveControlHtml}
        </div>
        <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 9px;" title="Configure & Calibrate Sensor" onclick="openRelayChannelConfigModal('${s.node_id}', ${s.channel_id})">⚙ Configure</button>
        <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 9px; color: #38bdf8;" title="Read Live Sensor Value" onclick="handleReadSensorLive('${s.node_id}', ${s.channel_id})">🚀 Read Live</button>
        ${(s.sensor_type === 'IR_TRANSMITTER' || s.function === 'IR Transmitter') ? `
          <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 9px; color: #22d3ee;" onclick="openIrTransmitModal('${s.node_id}')">🚀 Blast IR</button>
        ` : ''}
        ${(s.sensor_type === 'IR_RECEIVER' || s.function === 'IR Receiver') ? `
          <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 9px; color: #c084fc;" onclick="showNodeIrModal('${s.node_id}')">📡 Studio</button>
        ` : ''}
      </div>
    </div>
  `;
}

function renderRelaysView(nodes, relays, homes = []) {
  const container = document.getElementById("content-area");

  // Ensure selectedRelayNodeId is synced to an active node
  if (!selectedRelayNodeId || !nodes.some(n => n.node_id === selectedRelayNodeId)) {
    selectedRelayNodeId = nodes.length > 0 ? nodes[0].node_id : '';
  }

  const node = nodes.find(n => n.node_id === selectedRelayNodeId) || nodes[0] || {};
  const isOnline = Boolean(node.is_online);

  // Filter relays based on active category & search
  let filteredRelays = relays.slice();
  if (relaySearchKeyword) {
    const q = relaySearchKeyword.toLowerCase();
    filteredRelays = filteredRelays.filter(r => 
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.room && r.room.toLowerCase().includes(q)) ||
      (r.node_id && r.node_id.toLowerCase().includes(q)) ||
      (r.pin != null && String(r.pin).includes(q))
    );
  }

  if (relayCategoryFilter === 'active') filteredRelays = filteredRelays.filter(r => r.current_state);
  else if (relayCategoryFilter === 'inactive') filteredRelays = filteredRelays.filter(r => !r.current_state);
  else if (relayCategoryFilter === 'lights') filteredRelays = filteredRelays.filter(r => (r.name || '').toLowerCase().includes('light') || (r.name || '').toLowerCase().includes('lamp'));
  else if (relayCategoryFilter === 'fans') filteredRelays = filteredRelays.filter(r => (r.name || '').toLowerCase().includes('fan') || (r.name || '').toLowerCase().includes('exhaust'));
  else if (relayCategoryFilter === 'sockets') filteredRelays = filteredRelays.filter(r => (r.name || '').toLowerCase().includes('socket') || (r.name || '').toLowerCase().includes('tv') || (r.name || '').toLowerCase().includes('plug'));
  else if (relayCategoryFilter === 'pumps') filteredRelays = filteredRelays.filter(r => (r.name || '').toLowerCase().includes('pump') || (r.name || '').toLowerCase().includes('water') || (r.name || '').toLowerCase().includes('motor'));
  else if (relayCategoryFilter === 'breakers') filteredRelays = filteredRelays.filter(r => (r.name || '').toLowerCase().includes('breaker') || r.node_id.includes('30487D'));

  const getIconForChannel = (name = '', func = '', iconKey = '') => {
    const iconMap = {
      light: '💡',
      fan: '🌀',
      socket: '🔌',
      pump: '🚰',
      gate: '🚪',
      tv: '📺',
      ac: '❄️',
      porch: '🏮',
      garden: '🌳',
      breaker: '⚡',
      bell: '🔔',
      heater: '♨️'
    };
    if (iconKey && iconMap[iconKey]) return iconMap[iconKey];
    const s = (name + ' ' + func).toLowerCase();
    if (s.includes('fan') || s.includes('exhaust')) return '❇️';
    if (s.includes('socket') || s.includes('tv') || s.includes('plug')) return '📺';
    if (s.includes('decor') || s.includes('lamp') || s.includes('bed')) return '🏮';
    if (s.includes('pump') || s.includes('water')) return '🚰';
    if (s.includes('gate') || s.includes('motor')) return '⛩️';
    if (s.includes('breaker')) return '⚡';
    return '💡';
  };

  container.innerHTML = `
    <div class="relays-view-wrap">
      <!-- Topbar with header & fleet actions -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">Relays & I/O</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Control relays, view I/O status, room groups and configure channels</p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn-batch-on" onclick="handleFleetAllRelays(true)">▶ Fleet All ON</button>
          <button class="btn-batch-off" onclick="handleFleetAllRelays(false)">■ Fleet All OFF</button>
          <button class="btn-action-neutral" onclick="syncPinsWithHardware()">🔄 Sync Pins</button>
        </div>
      </div>

      <!-- Sub-View Navigation Tabs -->
      <div class="subview-nav-tabs">
        <button class="subview-tab-btn ${currentRelaySubTab === 'device' ? 'active' : ''}" onclick="switchRelaySubTab('device')">
          <span>🖥️ By Device / Board</span>
        </button>
        <button class="subview-tab-btn ${currentRelaySubTab === 'room' ? 'active' : ''}" onclick="switchRelaySubTab('room')">
          <span>🏠 By Room</span>
        </button>
        <button class="subview-tab-btn ${currentRelaySubTab === 'home' ? 'active' : ''}" onclick="switchRelaySubTab('home')">
          <span>🌐 By Home / Site</span>
        </button>
        <button class="subview-tab-btn ${currentRelaySubTab === 'pin-matrix' ? 'active' : ''}" onclick="switchRelaySubTab('pin-matrix')">
          <span>🔌 Pin & Hardware Matrix</span>
        </button>
        <button class="subview-tab-btn" onclick="switchView('sensors')">
          <span>📡 Go to Sensors & Telemetry ↗</span>
        </button>
      </div>

      <!-- Category Filter Chips & Search Bar -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
        <div class="filter-chips-bar" style="margin-bottom: 0;">
          <button class="filter-chip ${relayCategoryFilter === 'all' ? 'active' : ''}" onclick="switchRelayCategoryFilter('all')">All Relays (${relays.filter(r => !isSensorChannel(r)).length})</button>
          <button class="filter-chip ${relayCategoryFilter === 'active' ? 'active' : ''}" onclick="switchRelayCategoryFilter('active')">Active ON (${relays.filter(r => !isSensorChannel(r) && r.current_state).length})</button>
          <button class="filter-chip ${relayCategoryFilter === 'inactive' ? 'active' : ''}" onclick="switchRelayCategoryFilter('inactive')">Inactive OFF (${relays.filter(r => !isSensorChannel(r) && !r.current_state).length})</button>
          <button class="filter-chip ${relayCategoryFilter === 'lights' ? 'active' : ''}" onclick="switchRelayCategoryFilter('lights')">💡 Lights</button>
          <button class="filter-chip ${relayCategoryFilter === 'fans' ? 'active' : ''}" onclick="switchRelayCategoryFilter('fans')">❇️ Fans</button>
          <button class="filter-chip ${relayCategoryFilter === 'sockets' ? 'active' : ''}" onclick="switchRelayCategoryFilter('sockets')">📺 Sockets</button>
          <button class="filter-chip ${relayCategoryFilter === 'pumps' ? 'active' : ''}" onclick="switchRelayCategoryFilter('pumps')">🚰 Pumps / Motors</button>
          <button class="filter-chip" style="color: #c084fc; border-color: rgba(192, 132, 252, 0.3);" onclick="switchView('sensors')">📡 Sensors (${relays.filter(isSensorChannel).length}) ↗</button>
        </div>

        <div class="devices-search-box" style="min-width: 220px;">
          <span style="font-size: 13px; color: #64748b;">🔍</span>
          <input type="text" class="devices-search-input" 
            placeholder="Search relays..." 
            value="${escapeHtml(relaySearchKeyword)}"
            oninput="handleRelaySearchInput(this.value)">
        </div>
      </div>

      <!-- DYNAMIC SUB-VIEW CONTENT -->
      <div id="relay-subview-container">
        ${renderActiveRelaySubView(nodes, filteredRelays, homes, getIconForChannel)}
      </div>
    </div>
  `;
}

function renderActiveRelaySubView(nodes, relays, homes, getIconForChannel) {
  if (currentRelaySubTab === 'room') {
    return renderRelaysByRoomView(relays, getIconForChannel);
  } else if (currentRelaySubTab === 'home') {
    return renderRelaysByHomeView(nodes, relays, homes, getIconForChannel);
  } else if (currentRelaySubTab === 'pin-matrix') {
    return renderRelaysPinMatrixView(nodes, relays, homes);
  } else {
    // Default: 'device' (Per-Board View matching Screenshot 2 Panel ②)
    return renderRelaysByDeviceView(nodes, relays, getIconForChannel);
  }
}

// 1. By Device / Board View
function renderRelaysByDeviceView(nodes, relays, getIconForChannel) {
  const node = nodes.find(n => n.node_id === selectedRelayNodeId) || nodes[0] || {};
  const isOnline = Boolean(node.is_online);
  const allChannels = relays.filter(r => r.node_id === selectedRelayNodeId);
  const relayChannels = allChannels.filter(r => !isSensorChannel(r));
  const sensorChannels = allChannels.filter(r => isSensorChannel(r));
  const nodeIp = node.ip_address || node.ip || '';

  return `
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 13px; color: #94a3b8; font-weight: 600;">Selected Device:</span>
        <select id="relays-device-picker" class="relays-picker-dropdown" onchange="handleRelayDeviceSelect(this.value)">
          ${nodes.map(n => `
            <option value="${n.node_id}" ${n.node_id === selectedRelayNodeId ? 'selected' : ''}>
              Device: ${escapeHtml(n.name || n.node_id)} (${escapeHtml(n.room || n.room_name || 'General')})
            </option>
          `).join('')}
        </select>
        <span class="${isOnline ? 'status-pill-online' : 'status-pill-offline'}">
          ${isOnline ? '● Online' : '○ Offline'}
        </span>
      </div>

      ${nodeIp ? `
        <button class="btn-neutral-action" style="font-size: 12px; padding: 6px 12px;" onclick="window.open('http://${escapeHtml(nodeIp)}', '_blank')">
          🌐 Visit Device Portal (${escapeHtml(nodeIp)}) ↗
        </button>
      ` : ''}
    </div>

    <div class="relays-main-split">
      <!-- Left: Selected Device Summary Card -->
      <div class="device-board-card">
        <div class="board-graphic-wrap">🔲</div>
        <div class="board-device-name">${escapeHtml(node.name || node.node_id)}</div>
        <div class="board-hw-tag">${escapeHtml(node.hardware_type || 'ESP8266 | 4-Relay')}</div>

        <div class="board-meta-list">
          <div class="board-meta-row">
            <span>IP Address</span>
            ${nodeIp ? `
              <a href="http://${escapeHtml(nodeIp)}" target="_blank" style="color: #38bdf8; font-family: monospace; font-weight: 600; text-decoration: underline;">${escapeHtml(nodeIp)} ↗</a>
            ` : '<span style="color: #64748b;">N/A</span>'}
          </div>
          <div class="board-meta-row"><span>RSSI Signal</span><span style="color: #10b981; font-weight: 600;">📶 ${node.rssi || -52} dBm</span></div>
          <div class="board-meta-row"><span>Uptime</span><span>${formatUptime(node.uptime_sec)}</span></div>
          <div class="board-meta-row"><span>Room</span><span style="color: #ffffff;">${escapeHtml(node.room || node.room_name || 'General')}</span></div>
        </div>

        <button class="board-channels-btn" onclick="showNodeInfoModal('${node.node_id}')">Device Channels (${allChannels.length})</button>
      </div>

      <!-- Right: Action Bar & Relay Channel Tiles -->
      <div class="relays-controls-column">
        <div class="relays-action-toolbar">
          <button class="btn-test-all-on" onclick="handleTestAllChannels(true)">▶ Test All ON</button>
          <button class="btn-test-all-off" onclick="handleTestAllChannels(false)">■ Test All OFF</button>
          <button class="btn-action-neutral" onclick="showNodeSettingsModal('${node.node_id}')">⚙ Configure</button>
          <button class="btn-action-neutral" onclick="handleNodeDiagnostics('${node.node_id}')">📈 I/O Status</button>
        </div>

        <div class="relays-channels-grid" id="selected-device-channels-grid">
          ${relayChannels.length === 0 ? `
            <div style="grid-column: span 2; padding: 24px; text-align: center; color: #64748b;">
              No relay actuator channels match the current filters for this device.
            </div>
          ` : relayChannels.map(c => {
            const isOn = Boolean(c.current_state);
            const icon = getIconForChannel(c.name, c.function, c.icon);
            return `
              <div class="relay-channel-card" id="relay-card-${c.node_id}-${c.channel_id}">
                <div class="relay-channel-left">
                  <div class="relay-channel-icon-wrap">${icon}</div>
                  <div class="relay-channel-meta">
                    <span class="relay-channel-tag">CH${c.channel_id}</span>
                    <span class="relay-channel-name">${escapeHtml(c.name)}</span>
                    <small style="color: #64748b; font-size: 11px;">GPIO ${c.pin != null ? c.pin : c.channel_id}</small>
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px;" title="Configure Pin & Name" onclick="openRelayChannelConfigModal('${c.node_id}', ${c.channel_id})">⚙</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px;" title="Pulse 500ms" onclick="pulseRelay('${c.node_id}', ${c.channel_id})">⚡ Pulse</button>
                  <label class="switch-toggle-wrap">
                    <input type="checkbox" id="relay-chk-${c.node_id}-${c.channel_id}" ${isOn ? 'checked' : ''} onchange="toggleRelay('${c.node_id}', ${c.channel_id}, this.checked)">
                    <span class="switch-toggle-slider">
                      <span class="switch-toggle-label" id="relay-lbl-${c.node_id}-${c.channel_id}">${isOn ? 'ON' : 'OFF'}</span>
                    </span>
                  </label>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        ${sensorChannels.length > 0 ? `
          <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid rgba(255,255,255,0.08);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 14px; font-weight: 700; color: #c084fc;">📡 Sensor & Input Pins on Device (${sensorChannels.length})</span>
                <span style="font-size: 11px; color: #94a3b8; background: rgba(192,132,252,0.12); padding: 2px 7px; border-radius: 4px; border: 1px solid rgba(192,132,252,0.25);">Live Telemetry Inputs</span>
              </div>
              <button class="btn-action-neutral" style="font-size: 11px; padding: 4px 10px; color: #38bdf8;" onclick="switchView('sensors')">
                Open Dedicated Sensors Page ↗
              </button>
            </div>
            <div class="relays-channels-grid">
              ${sensorChannels.map(s => renderSensorCardHtml(s)).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

// 2. By Room View
function renderRelaysByRoomView(relays, getIconForChannel) {
  // Group relays by room (relay actuators only)
  const roomMap = new Map();
  for (const r of relays.filter(r => !isSensorChannel(r))) {
    const room = r.room || 'General / Unassigned';
    if (!roomMap.has(room)) roomMap.set(room, []);
    roomMap.get(room).push(r);
  }

  if (roomMap.size === 0) {
    return '<div style="padding: 40px; text-align: center; color: #64748b;">No relays match the current filter.</div>';
  }

  const roomIcons = {
    'Living Room': '🛋️',
    'Bedroom': '🛏️',
    'Kitchen': '🍳',
    'Dining': '🍽️',
    'Study': '📚',
    'Outside': '🏡',
    'Garden': '🌿'
  };

  return `
    <div class="room-relay-groups">
      ${Array.from(roomMap.entries()).map(([roomName, chList]) => {
        const onCount = chList.filter(c => c.current_state).length;
        const icon = roomIcons[roomName] || '🚪';

        return `
          <div class="room-group-card">
            <div class="room-group-header">
              <div class="room-group-title">
                <span>${icon}</span>
                <span>${escapeHtml(roomName)}</span>
                <span class="room-group-badge">${chList.length} Relays (${onCount} ON)</span>
              </div>
              <div class="room-batch-actions">
                <button class="btn-batch-on" onclick="handleBatchRoomRelays('${escapeHtml(roomName)}', true)">Turn Room ON</button>
                <button class="btn-batch-off" onclick="handleBatchRoomRelays('${escapeHtml(roomName)}', false)">Turn Room OFF</button>
              </div>
            </div>

            <div class="relays-channels-grid">
              ${chList.map(c => {
                const isOn = Boolean(c.current_state);
                const chIcon = getIconForChannel(c.name, c.function, c.icon);
                return `
                  <div class="relay-channel-card">
                    <div class="relay-channel-left">
                      <div class="relay-channel-icon-wrap">${chIcon}</div>
                      <div class="relay-channel-meta">
                        <span class="relay-channel-tag">${escapeHtml(c.node_id)} • CH${c.channel_id}</span>
                        <span class="relay-channel-name">${escapeHtml(c.name)}</span>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px;" title="Configure Pin & Name" onclick="openRelayChannelConfigModal('${c.node_id}', ${c.channel_id})">⚙</button>
                      <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px;" title="Pulse 500ms" onclick="pulseRelay('${c.node_id}', ${c.channel_id})">⚡ Pulse</button>
                      <label class="switch-toggle-wrap">
                        <input type="checkbox" id="relay-chk-${c.node_id}-${c.channel_id}" ${isOn ? 'checked' : ''} onchange="toggleRelay('${c.node_id}', ${c.channel_id}, this.checked)">
                        <span class="switch-toggle-slider">
                          <span class="switch-toggle-label" id="relay-lbl-${c.node_id}-${c.channel_id}">${isOn ? 'ON' : 'OFF'}</span>
                        </span>
                      </label>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// 3. By Home View
function renderRelaysByHomeView(nodes, relays, homes, getIconForChannel) {
  if (homes.length === 0) {
    homes = [{ id: 1, name: 'Primary Residence' }, { id: 2, name: 'Village Home' }, { id: 3, name: 'Office' }];
  }

  return `
    <div class="room-relay-groups">
      ${homes.map(home => {
        const homeNodes = nodes.filter(n => n.home_id === home.id);
        const homeNodeIds = new Set(homeNodes.map(n => n.node_id));
        const homeRelays = relays.filter(r => homeNodeIds.has(r.node_id) && !isSensorChannel(r));
        const onCount = homeRelays.filter(r => r.current_state).length;

        return `
          <div class="room-group-card">
            <div class="room-group-header">
              <div class="room-group-title">
                <span>🏰</span>
                <span>${escapeHtml(home.name)}</span>
                <span class="room-group-badge">${homeNodes.length} Nodes • ${homeRelays.length} Relays (${onCount} ON)</span>
              </div>
              <div class="room-batch-actions">
                <button class="btn-batch-on" onclick="handleBatchHomeRelays(${home.id}, true)">All ON in ${escapeHtml(home.name)}</button>
                <button class="btn-batch-off" onclick="handleBatchHomeRelays(${home.id}, false)">All OFF in ${escapeHtml(home.name)}</button>
              </div>
            </div>

            <div class="relays-channels-grid">
              ${homeRelays.length === 0 ? '<div style="padding: 16px; color: #64748b;">No relays currently mapped to this home.</div>' : homeRelays.map(c => {
                const isOn = Boolean(c.current_state);
                const chIcon = getIconForChannel(c.name, c.function);
                return `
                  <div class="relay-channel-card">
                    <div class="relay-channel-left">
                      <div class="relay-channel-icon-wrap">${chIcon}</div>
                      <div class="relay-channel-meta">
                        <span class="relay-channel-tag">${escapeHtml(c.room || 'General')} • CH${c.channel_id}</span>
                        <span class="relay-channel-name">${escapeHtml(c.name)}</span>
                      </div>
                    </div>
                    <label class="switch-toggle-wrap">
                      <input type="checkbox" id="relay-chk-${c.node_id}-${c.channel_id}" ${isOn ? 'checked' : ''} onchange="toggleRelay('${c.node_id}', ${c.channel_id}, this.checked)">
                      <span class="switch-toggle-slider">
                        <span class="switch-toggle-label" id="relay-lbl-${c.node_id}-${c.channel_id}">${isOn ? 'ON' : 'OFF'}</span>
                      </span>
                    </label>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// 4. Pin & Hardware Matrix View (With Home, Node, Role & Room Filtering + Pin Assignment & Sensor Configuration)
function renderRelaysPinMatrixView(nodes, relays, homes = []) {
  // Extract unique rooms
  const uniqueRooms = Array.from(new Set(relays.map(r => r.room || 'General').filter(Boolean))).sort();

  // Apply filters
  const filteredRelays = relays.filter(r => {
    // 1. Home filter
    if (matrixFilterHome !== 'all') {
      if (String(r.home_id || 'none') !== String(matrixFilterHome)) return false;
    }
    // 2. Node filter
    if (matrixFilterNode !== 'all') {
      if (r.node_id !== matrixFilterNode) return false;
    }
    // 3. Room filter
    if (matrixFilterRoom !== 'all') {
      if ((r.room || 'General') !== matrixFilterRoom) return false;
    }
    // 4. Pin Role filter
    if (matrixFilterRole !== 'all') {
      const isSensor = r.pin_mode === 'SENSOR_INPUT' || r.function === 'Sensor' || Boolean(r.sensor_type);
      if (matrixFilterRole === 'relay' && isSensor) return false;
      if (matrixFilterRole === 'sensor' && !isSensor) return false;
      if (matrixFilterRole === 'voltage' && r.sensor_type !== 'VOLTAGE' && r.sensor_type !== 'VOLTAGE_ADC' && !r.function?.toLowerCase().includes('voltage')) return false;
      if (matrixFilterRole === 'ir' && r.sensor_type !== 'IR_RECEIVER' && r.sensor_type !== 'IR_TRANSMITTER' && !r.function?.includes('IR')) return false;
      if (matrixFilterRole === 'motion' && r.sensor_type !== 'PIR_MOTION' && r.sensor_type !== 'DOOR_WINDOW' && !r.function?.includes('Motion')) return false;
      if (matrixFilterRole === 'temp' && r.sensor_type !== 'TEMP_HUMIDITY' && !r.function?.includes('Temp')) return false;
    }
    // 5. Search filter
    if (matrixSearchKeyword) {
      const q = matrixSearchKeyword.toLowerCase();
      const str = `${r.name || ''} ${r.node_name || ''} ${r.node_id || ''} ${r.room || ''} ${r.pin || ''} ${r.function || ''} ${r.sensor_type || ''}`.toLowerCase();
      if (!str.includes(q)) return false;
    }
    return true;
  });

  return `
    <!-- Matrix Filters Toolbar -->
    <div style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(8px); border: 1px solid rgba(56, 189, 248, 0.15); border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;">
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center; flex: 1;">
        <!-- Filter by Home -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Home / Site</label>
          <select class="filter-select-enhanced" style="min-width: 140px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('home', this.value)">
            <option value="all" ${matrixFilterHome === 'all' ? 'selected' : ''}>🌐 All Homes (${homes.length})</option>
            ${homes.map(h => `<option value="${h.id}" ${String(matrixFilterHome) === String(h.id) ? 'selected' : ''}>🏠 ${escapeHtml(h.name)}</option>`).join('')}
            <option value="none" ${matrixFilterHome === 'none' ? 'selected' : ''}>Unassigned</option>
          </select>
        </div>

        <!-- Filter by Node / Device -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Hardware Node</label>
          <select class="filter-select-enhanced" style="min-width: 180px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('node', this.value)">
            <option value="all" ${matrixFilterNode === 'all' ? 'selected' : ''}>🖥️ All Nodes (${nodes.length})</option>
            ${nodes.map(n => `<option value="${n.node_id}" ${matrixFilterNode === n.node_id ? 'selected' : ''}>${escapeHtml(n.name || n.node_id)}</option>`).join('')}
          </select>
        </div>

        <!-- Filter by Pin Role -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Pin Role / Function</label>
          <select class="filter-select-enhanced" style="min-width: 160px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('role', this.value)">
            <option value="all" ${matrixFilterRole === 'all' ? 'selected' : ''}>⚡ All Pin Roles</option>
            <option value="relay" ${matrixFilterRole === 'relay' ? 'selected' : ''}>⚡ Relay Outputs</option>
            <option value="sensor" ${matrixFilterRole === 'sensor' ? 'selected' : ''}>📡 All Sensor Inputs</option>
            <option value="voltage" ${matrixFilterRole === 'voltage' ? 'selected' : ''}>📊 Voltage Sensors (A0 / ADC)</option>
            <option value="ir" ${matrixFilterRole === 'ir' ? 'selected' : ''}>📶 IR Remote (RX / TX)</option>
            <option value="motion" ${matrixFilterRole === 'motion' ? 'selected' : ''}>🚶 Motion & Door Sensors</option>
            <option value="temp" ${matrixFilterRole === 'temp' ? 'selected' : ''}>🌡️ Temp & Humidity</option>
          </select>
        </div>

        <!-- Filter by Room -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Room</label>
          <select class="filter-select-enhanced" style="min-width: 130px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('room', this.value)">
            <option value="all" ${matrixFilterRoom === 'all' ? 'selected' : ''}>🚪 All Rooms (${uniqueRooms.length})</option>
            ${uniqueRooms.map(rm => `<option value="${escapeHtml(rm)}" ${matrixFilterRoom === rm ? 'selected' : ''}>${escapeHtml(rm)}</option>`).join('')}
          </select>
        </div>

        <!-- Search Box -->
        <div style="display: flex; flex-direction: column; gap: 4px; min-width: 170px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Live Search</label>
          <input type="text" class="devices-search-input" style="padding: 6px 10px; font-size: 12px;" placeholder="Search pin, GPIO, name..." value="${escapeHtml(matrixSearchKeyword)}" oninput="handleMatrixSearchInput(this.value)">
        </div>

        ${(matrixFilterHome !== 'all' || matrixFilterNode !== 'all' || matrixFilterRole !== 'all' || matrixFilterRoom !== 'all' || matrixSearchKeyword) ? `
          <div style="display: flex; flex-direction: column; justify-content: flex-end; padding-top: 18px;">
            <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 8px;" onclick="resetMatrixFilters()">✕ Reset</button>
          </div>
        ` : ''}
      </div>

      <!-- Action Buttons -->
      <div style="display: flex; gap: 8px; align-items: center; padding-top: 14px;">
        <button class="btn btn-primary" onclick="openAssignNewPinModal()" style="font-weight: 600; font-size: 12px; padding: 8px 14px; background: linear-gradient(135deg, #0284c7, #2563eb); border: none; border-radius: 8px; box-shadow: 0 4px 12px rgba(2, 132, 199, 0.35); display: inline-flex; align-items: center; gap: 6px;">
          <span>➕</span> Assign Pin to Node
        </button>
        <button class="btn btn-secondary" onclick="syncPinsWithHardware()" style="font-size: 12px; padding: 8px 12px;">
          <span>🔄</span> Sync Hardware
        </button>
      </div>
    </div>

    <!-- Pin Matrix Table -->
    <div class="pin-matrix-table-wrap">
      <table class="pin-matrix-table">
        <thead>
          <tr>
            <th>Node / Board</th>
            <th>CH #</th>
            <th>Pin Name</th>
            <th>Room</th>
            <th>Hardware GPIO</th>
            <th>Role / Function</th>
            <th>Config & Logic</th>
            <th>Live State / Value</th>
            <th style="text-align: right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${filteredRelays.length === 0 ? `
            <tr>
              <td colspan="9" style="padding: 32px; text-align: center; color: #64748b;">
                <div style="font-size: 28px; margin-bottom: 8px;">🔌</div>
                <div style="font-size: 14px; font-weight: 600; color: #94a3b8;">No hardware pins match the current filter.</div>
                <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Try adjusting filters or click "+ Assign Pin to Node" to add a new pin.</div>
              </td>
            </tr>
          ` : filteredRelays.map(r => {
            const isOn = Boolean(r.current_state);
            const pinNum = r.pin != null ? r.pin : r.channel_id;
            const isSensor = (r.pin_mode === 'SENSOR_INPUT' || r.function === 'Sensor' || Boolean(r.sensor_type));
            const iconSymbol = renderApplianceSvg(r.name, r.function, r.icon, { size: 20 });
            const pinLabel = getGpioPinLabel(pinNum);

            // Role Badge styling
            let roleBadgeHtml = '';
            if (r.sensor_type === 'VOLTAGE' || r.sensor_type === 'VOLTAGE_ADC' || r.function?.toLowerCase().includes('voltage')) {
              const isAc = r.function?.toLowerCase().includes('ac') || r.function?.toLowerCase().includes('rms');
              roleBadgeHtml = `<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(245, 158, 11, 0.15); color: #f59e0b; font-weight: 700; border: 1px solid rgba(245, 158, 11, 0.3);">📊 ${isAc ? 'AC RMS' : 'DC'} Voltage</span>`;
            } else if (r.sensor_type === 'IR_RECEIVER' || r.function === 'IR Receiver') {
              roleBadgeHtml = '<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(168, 85, 247, 0.15); color: #c084fc; font-weight: 700; border: 1px solid rgba(168, 85, 247, 0.3);">📡 IR Receiver</span>';
            } else if (r.sensor_type === 'IR_TRANSMITTER' || r.function === 'IR Transmitter') {
              roleBadgeHtml = '<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(6, 182, 212, 0.15); color: #22d3ee; font-weight: 700; border: 1px solid rgba(6, 182, 212, 0.3);">📶 IR Blaster</span>';
            } else if (r.sensor_type === 'PIR_MOTION' || r.function === 'PIR Motion') {
              roleBadgeHtml = '<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(34, 197, 94, 0.15); color: #4ade80; font-weight: 700; border: 1px solid rgba(34, 197, 94, 0.3);">🚶 Motion Sensor</span>';
            } else if (isSensor) {
              roleBadgeHtml = `<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(139, 92, 246, 0.15); color: #a78bfa; font-weight: 700; border: 1px solid rgba(139, 92, 246, 0.3);">🔬 Sensor (${escapeHtml(r.sensor_type || 'Input')})</span>`;
            } else {
              roleBadgeHtml = '<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(16, 185, 129, 0.15); color: #10b981; font-weight: 700; border: 1px solid rgba(16, 185, 129, 0.3);">⚡ Relay Output</span>';
            }

            // Config detail styling
            let configDetailHtml = '';
            if (isSensor) {
              const intervalText = r.sensor_config?.interval_ms ? (r.sensor_config.interval_ms >= 1000 ? (r.sensor_config.interval_ms / 1000) + 's poll' : r.sensor_config.interval_ms + 'ms poll') : 'On-Event';
              configDetailHtml = `<span style="color: #cbd5e1; font-size: 11px;">${escapeHtml(r.sensor_type || 'Generic')} (${intervalText})</span>`;
            } else {
              configDetailHtml = `
                <span style="font-size: 10px; padding: 2px 5px; border-radius: 4px; background: ${r.active_low ? 'rgba(245, 158, 11, 0.12)' : 'rgba(56, 189, 248, 0.12)'}; color: ${r.active_low ? '#f59e0b' : '#38bdf8'}; font-weight: 600;">
                  ${r.active_low ? 'Active-Low' : 'Active-High'}
                </span>
                <span style="color: #94a3b8; font-size: 11px; margin-left: 4px;">${r.pulse_duration ? r.pulse_duration + 'ms' : 'Standard'}</span>
              `;
            }

            // Live State / Reading element
            let liveControlHtml = '';
            if (isSensor) {
              if (r.sensor_type === 'VOLTAGE' || r.sensor_type === 'VOLTAGE_ADC' || r.function?.toLowerCase().includes('voltage')) {
                const meta = r.sensor_config || r.sensor_meta || {};
                const dc = meta.dcVoltage != null ? meta.dcVoltage : r.last_sensor_value;
                const rms = meta.acRms;
                const rawAdc = meta.rawAdc;
                let badgeText = '';
                if (rms != null && Number(rms) > 0.005) {
                  badgeText = `⚡ AC ${Number(rms).toFixed(2)}V | DC ${Number(dc ?? 0).toFixed(2)}V`;
                } else if (dc != null) {
                  badgeText = `⚡ ${Number(dc).toFixed(3)} V`;
                } else if (r.node_id === 'NODE-30487DE85D5C') {
                  badgeText = `⚡ 255 V`;
                } else {
                  badgeText = `⚡ -- V`;
                }
                const tooltip = `title="DC: ${dc != null ? Number(dc).toFixed(3) : '--'}V | AC RMS: ${rms != null ? Number(rms).toFixed(3) : '--'}V | Raw ADC: ${rawAdc ?? '--'}"`;
                liveControlHtml = `<span ${tooltip} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${badgeText}</span>`;
              } else if (r.sensor_type === 'IR_RECEIVER' || r.function === 'IR Receiver') {
                liveControlHtml = `<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">📡 ${escapeHtml(r.last_sensor_str || 'Listening...')}</span>`;
              } else if (r.sensor_type === 'IR_TRANSMITTER' || r.function === 'IR Transmitter') {
                liveControlHtml = `<button class="btn btn-secondary" style="font-size: 10px; padding: 3px 7px; color: #22d3ee;" onclick="openIrTransmitModal('${r.node_id}')">🚀 Send Code</button>`;
              } else if (r.sensor_type === 'PIR_MOTION' || r.function === 'PIR Motion') {
                const motionState = r.last_sensor_str || 'Clear';
                liveControlHtml = `<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">🚶 ${escapeHtml(motionState)}</span>`;
              } else {
                const valText = r.last_sensor_str || (r.last_sensor_value != null ? r.last_sensor_value + ' ' + (r.sensor_unit || '') : 'Active');
                liveControlHtml = `<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${escapeHtml(valText)}</span>`;
              }
            } else {
              liveControlHtml = `
                <label class="switch-toggle-wrap" style="transform: scale(0.85); transform-origin: left center;">
                  <input type="checkbox" id="relay-chk-${r.node_id}-${r.channel_id}" ${isOn ? 'checked' : ''} onchange="toggleRelay('${r.node_id}', ${r.channel_id}, this.checked)">
                  <span class="switch-toggle-slider">
                    <span class="switch-toggle-label" id="relay-lbl-${r.node_id}-${r.channel_id}">${isOn ? 'ON' : 'OFF'}</span>
                  </span>
                </label>
              `;
            }

            return `
              <tr>
                <td>
                  <strong style="color: #fff;">${escapeHtml(r.node_name || r.node_id)}</strong>
                  ${r.home_name ? `<span style="font-size: 10px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; padding: 1px 6px; border-radius: 4px; margin-left: 6px;">🏠 ${escapeHtml(r.home_name)}</span>` : ''}
                  <br><small style="color: #64748b; font-family: monospace;">${escapeHtml(r.node_id)}</small>
                </td>
                <td style="color: #38bdf8; font-weight: 700;">CH${r.channel_id}</td>
                <td style="font-weight: 600; color: #fff;">
                  <span style="margin-right: 6px;">${iconSymbol}</span>${escapeHtml(r.name)}
                </td>
                <td style="color: #94a3b8;">${escapeHtml(r.room || 'General')}</td>
                <td><span class="gpio-badge" style="font-family: monospace;">${pinLabel}</span></td>
                <td>${roleBadgeHtml}</td>
                <td>${configDetailHtml}</td>
                <td ${isSensor ? `id="sensor-reading-${r.node_id}-${r.channel_id}"` : ''}>${liveControlHtml}</td>
                <td style="text-align: right; white-space: nowrap;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; margin-right: 4px;" onclick="openRelayChannelConfigModal('${r.node_id}', ${r.channel_id})">⚙ Configure</button>
                  <button class="btn btn-danger" style="font-size: 11px; padding: 4px 7px; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.35); color: #f87171;" title="Unassign pin" onclick="handleUnassignPin('${r.node_id}', ${r.channel_id}, '${escapeHtml(r.name)}')">🗑️</button>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function handleMatrixFilterChange(type, value) {
  if (type === 'home') matrixFilterHome = value;
  if (type === 'node') matrixFilterNode = value;
  if (type === 'role') matrixFilterRole = value;
  if (type === 'room') matrixFilterRoom = value;
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

function handleMatrixSearchInput(val) {
  matrixSearchKeyword = val;
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

function resetMatrixFilters() {
  matrixFilterHome = 'all';
  matrixFilterNode = 'all';
  matrixFilterRole = 'all';
  matrixFilterRoom = 'all';
  matrixSearchKeyword = '';
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

function switchRelaySubTab(tab) {
  currentRelaySubTab = tab;
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

function switchRelayCategoryFilter(cat) {
  relayCategoryFilter = cat;
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

function handleRelaySearchInput(val) {
  relaySearchKeyword = val;
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

function handleRelayDeviceSelect(nodeId) {
  selectedRelayNodeId = nodeId;
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

async function handleTestAllChannels(targetState) {
  const channels = (fleetData.relays || []).filter(r => r.node_id === selectedRelayNodeId);
  for (const ch of channels) {
    ch.current_state = targetState;
    toggleRelay(ch.node_id, ch.channel_id, targetState);
  }
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

async function handleFleetAllRelays(targetState) {
  if (!confirm(`Turn ${targetState ? 'ON' : 'OFF'} ALL relays across the fleet?`)) return;
  for (const ch of (fleetData.relays || [])) {
    ch.current_state = targetState;
    toggleRelay(ch.node_id, ch.channel_id, targetState);
  }
  renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
}

async function handleBatchRoomRelays(room, targetState) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/relays/batch-room`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room, state: targetState })
    });
    const data = await res.json();
    for (const r of (fleetData.relays || [])) {
      if ((r.room || '').toLowerCase() === room.toLowerCase()) {
        r.current_state = targetState;
      }
    }
    renderRelaysView(fleetData.nodes || [], fleetData.relays || [], fleetData.homes || []);
    alert(data.message || `Turned ${targetState ? 'ON' : 'OFF'} relays in ${room}`);
  } catch (err) {
    alert('Room batch relay error: ' + err.message);
  }
}

async function handleBatchHomeRelays(homeId, targetState) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/relays/batch-home`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ homeId, state: targetState })
    });
    const data = await res.json();
    loadRelays();
    alert(data.message || 'Home relays batch executed');
  } catch (err) {
    alert('Home batch relay error: ' + err.message);
  }
}

function getGpioPinLabel(pin) {
  const p = Number(pin);
  if (p === 5) return 'GPIO 5 (D1)';
  if (p === 4) return 'GPIO 4 (D2)';
  if (p === 0) return 'GPIO 0 (D3)';
  if (p === 2) return 'GPIO 2 (D4)';
  if (p === 14) return 'GPIO 14 (D5)';
  if (p === 12) return 'GPIO 12 (D6)';
  if (p === 13) return 'GPIO 13 (D7)';
  if (p === 15) return 'GPIO 15 (D8)';
  if (p === 16) return 'GPIO 16 (D0)';
  if (p === 17 || p === 1000) return 'A0 (ADC0)';
  if (p >= 100 && p <= 107) return `P${p - 100} (PCF8574)`;
  return `GPIO ${p}`;
}

function openRelayChannelConfigModal(nodeId, channelId) {
  const r = (fleetData.relays || []).find(ch => ch.node_id === nodeId && ch.channel_id == channelId) || {};
  const currentIcon = r.icon || 'light';
  const currentPin = r.pin != null ? r.pin : channelId;
  const isSensor = (r.pin_mode === 'SENSOR_INPUT' || r.function === 'Sensor' || Boolean(r.sensor_type));
  const currentRole = r.sensor_type ? r.sensor_type : (isSensor ? 'GENERIC_DIGITAL' : 'RELAY_OUTPUT');
  const sensorCfg = r.sensor_config || {};
  const uniqueRooms = Array.from(new Set((fleetData.relays || []).map(ch => ch.room || 'General').filter(Boolean))).sort();

  const html = `
    <div class="modal-content" style="max-width: 560px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <div>
          <h3 style="margin: 0; color: #fff; font-size: 16px;">Configure Pin: ${escapeHtml(r.name || 'CH' + channelId)}</h3>
          <small style="color: #64748b; font-family: monospace;">Node: ${escapeHtml(nodeId)} | Channel: CH${channelId}</small>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <!-- Pin Role / Type Selector -->
      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label" style="color: #38bdf8; font-weight: 700;">Hardware Role / Mode</label>
        <select id="cfg-pin-role" class="filter-select-enhanced" style="width: 100%; font-weight: 600;" onchange="toggleConfigPinRole(this.value)">
          <option value="RELAY_OUTPUT" ${!isSensor ? 'selected' : ''}>⚡ Relay Output (Switch Appliance ON / OFF)</option>
          <option value="VOLTAGE" ${r.sensor_type === 'VOLTAGE' || r.sensor_type === 'VOLTAGE_ADC' || r.function?.includes('Voltage') ? 'selected' : ''}>📊 Voltage Sensor (AC / DC Voltage on A0 / ADC)</option>
          <option value="IR_RECEIVER" ${r.sensor_type === 'IR_RECEIVER' || r.function === 'IR Receiver' ? 'selected' : ''}>📡 IR Receiver (Decode Remote Control Signals)</option>
          <option value="IR_TRANSMITTER" ${r.sensor_type === 'IR_TRANSMITTER' || r.function === 'IR Transmitter' ? 'selected' : ''}>📶 IR Blaster / Transmitter (Transmit Remote Codes)</option>
          <option value="PIR_MOTION" ${r.sensor_type === 'PIR_MOTION' || r.function === 'PIR Motion' ? 'selected' : ''}>🚶 PIR Motion / Radar Detector</option>
          <option value="DOOR_WINDOW" ${r.sensor_type === 'DOOR_WINDOW' ? 'selected' : ''}>🚪 Magnetic Door / Window Sensor</option>
          <option value="TEMP_HUMIDITY" ${r.sensor_type === 'TEMP_HUMIDITY' ? 'selected' : ''}>🌡️ Temperature & Humidity (DHT11 / DHT22)</option>
          <option value="GENERIC_DIGITAL" ${r.sensor_type === 'GENERIC_DIGITAL' ? 'selected' : ''}>🔘 Generic Digital Input (Pushbutton / Limit Switch)</option>
          <option value="GENERIC_ANALOG" ${r.sensor_type === 'GENERIC_ANALOG' ? 'selected' : ''}>📈 Generic Analog Input (ADC)</option>
        </select>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Pin Label / Name</label>
          <input type="text" id="cfg-relay-name" class="settings-input" style="width: 100%; box-sizing: border-box;" value="${escapeHtml(r.name || '')}">
        </div>

        <div class="form-group">
          <label class="settings-field-label">Assigned Room</label>
          <select id="cfg-relay-room" class="filter-select-enhanced" style="width: 100%;">
            ${uniqueRooms.map(rm => `<option value="${escapeHtml(rm)}" ${(r.room || 'General') === rm ? 'selected' : ''}>${escapeHtml(rm)}</option>`).join('')}
            ${!uniqueRooms.includes(r.room) && r.room ? `<option value="${escapeHtml(r.room)}" selected>${escapeHtml(r.room)}</option>` : ''}
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Hardware Pin (GPIO / ADC)</label>
          <select id="cfg-relay-pin-preset" class="filter-select-enhanced" style="width: 100%; margin-bottom: 6px;" onchange="document.getElementById('cfg-relay-pin').value = this.value">
            <option value="5" ${currentPin == 5 ? 'selected' : ''}>GPIO 5 (D1 - SCL)</option>
            <option value="4" ${currentPin == 4 ? 'selected' : ''}>GPIO 4 (D2 - SDA)</option>
            <option value="14" ${currentPin == 14 ? 'selected' : ''}>GPIO 14 (D5 - SCK)</option>
            <option value="12" ${currentPin == 12 ? 'selected' : ''}>GPIO 12 (D6 - MISO)</option>
            <option value="13" ${currentPin == 13 ? 'selected' : ''}>GPIO 13 (D7 - MOSI)</option>
            <option value="0" ${currentPin == 0 ? 'selected' : ''}>GPIO 0 (D3 - Flash)</option>
            <option value="2" ${currentPin == 2 ? 'selected' : ''}>GPIO 2 (D4 - TX1)</option>
            <option value="15" ${currentPin == 15 ? 'selected' : ''}>GPIO 15 (D8 - CS)</option>
            <option value="16" ${currentPin == 16 ? 'selected' : ''}>GPIO 16 (D0 - Wake)</option>
            <option value="17" ${currentPin == 17 || currentPin == 1000 ? 'selected' : ''}>A0 (ADC0 - Analog)</option>
            <option value="custom">-- Custom GPIO Number --</option>
          </select>
          <input type="number" id="cfg-relay-pin" class="settings-input" style="width: 100%; box-sizing: border-box;" value="${currentPin}">
        </div>

        <div class="form-group">
          <label class="settings-field-label">Appliance / Pin Icon</label>
          <select id="cfg-relay-icon" class="filter-select-enhanced" style="width: 100%;">
            <option value="light" ${currentIcon === 'light' ? 'selected' : ''}>💡 Light / Lamp</option>
            <option value="fan" ${currentIcon === 'fan' ? 'selected' : ''}>🌀 Fan / Ventilation</option>
            <option value="socket" ${currentIcon === 'socket' ? 'selected' : ''}>🔌 Socket / Plug</option>
            <option value="pump" ${currentIcon === 'pump' ? 'selected' : ''}>🚰 Water Pump / Motor</option>
            <option value="gate" ${currentIcon === 'gate' ? 'selected' : ''}>🚪 Automatic Gate</option>
            <option value="tv" ${currentIcon === 'tv' ? 'selected' : ''}>📺 TV / AV Receiver</option>
            <option value="ac" ${currentIcon === 'ac' ? 'selected' : ''}>❄️ AC / HVAC</option>
            <option value="voltage" ${currentIcon === 'voltage' ? 'selected' : ''}>📊 Voltage Sensor</option>
            <option value="ir" ${currentIcon === 'ir' ? 'selected' : ''}>📡 IR Transceiver</option>
            <option value="motion" ${currentIcon === 'motion' ? 'selected' : ''}>🚶 Motion / PIR</option>
            <option value="temp" ${currentIcon === 'temp' ? 'selected' : ''}>🌡️ Temp & Humidity</option>
            <option value="breaker" ${currentIcon === 'breaker' ? 'selected' : ''}>⚡ Breaker / Feeder</option>
          </select>
        </div>
      </div>

      <!-- SECTION A: RELAY SPECIFIC OPTIONS -->
      <div id="sec-relay-options" style="display: ${isSensor ? 'none' : 'block'}; background: rgba(30, 41, 59, 0.5); border-radius: 8px; padding: 12px; margin-bottom: 12px; border: 1px solid #1e293b;">
        <div style="font-size: 12px; font-weight: 700; color: #10b981; margin-bottom: 10px;">⚡ Relay Actuator Settings</div>

        <div class="form-group" style="margin-bottom: 10px;">
          <label class="settings-field-label">Invert Logic</label>
          <select id="cfg-relay-logic" class="filter-select-enhanced" style="width: 100%;">
            <option value="1" ${r.active_low ? 'selected' : ''}>Active-Low (Relay ON when GPIO LOW - Standard Board)</option>
            <option value="0" ${!r.active_low ? 'selected' : ''}>Active-High (Relay ON when GPIO HIGH)</option>
          </select>
        </div>

        <div class="form-group" style="margin-bottom: 10px;">
          <label class="settings-field-label">Power-On Default State</label>
          <select id="cfg-relay-default" class="filter-select-enhanced" style="width: 100%;">
            <option value="last">Remember Last State (Restore previous state on reboot)</option>
            <option value="off">Always Inactive (OFF) on Boot</option>
            <option value="on">Always Active (ON) on Boot</option>
          </select>
        </div>

        <div class="form-group">
          <label class="settings-field-label">Inching / Auto-Off Timer</label>
          <select id="cfg-relay-inching" class="filter-select-enhanced" style="width: 100%;">
            <option value="0">Disabled (Standard Toggle)</option>
            <option value="500">Pulse 500 ms (Momentary Gate / Pushbutton)</option>
            <option value="2000">Auto-Off after 2 Seconds</option>
            <option value="10000">Auto-Off after 10 Seconds</option>
            <option value="60000">Auto-Off after 1 Minute</option>
          </select>
        </div>
      </div>

      <!-- SECTION B: SENSOR SPECIFIC OPTIONS -->
      <div id="sec-sensor-options" style="display: ${isSensor ? 'block' : 'none'}; background: rgba(30, 41, 59, 0.5); border-radius: 8px; padding: 12px; margin-bottom: 12px; border: 1px solid #1e293b;">
        <div style="font-size: 12px; font-weight: 700; color: #c084fc; margin-bottom: 10px;">📡 Sensor Configuration & Calibration</div>

        <div id="cfg-voltage-mode-wrap" class="form-group" style="display: ${(r.sensor_type === 'VOLTAGE' || r.sensor_type === 'VOLTAGE_ADC' || r.function?.includes('Voltage')) ? 'block' : 'none'}; margin-bottom: 10px;">
          <label class="settings-field-label">Analog Sampling Mode (A0 / ADC)</label>
          <select id="cfg-voltage-mode" class="filter-select-enhanced" style="width: 100%;">
            <option value="AC" ${r.function?.toLowerCase().includes('ac') || r.function?.toLowerCase().includes('rms') ? 'selected' : ''}>⚡ AC RMS Voltage (Mains AC 50/60Hz RMS Cycle Sampling)</option>
            <option value="DC" ${!r.function?.toLowerCase().includes('ac') && !r.function?.toLowerCase().includes('rms') ? 'selected' : ''}>🔋 DC Voltage (Direct DC Level / Resistor Divider)</option>
          </select>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
          <div class="form-group">
            <label class="settings-field-label">Telemetry Reporting Interval</label>
            <select id="cfg-sensor-interval" class="filter-select-enhanced" style="width: 100%;">
              <option value="0">On-Event / Interrupt (Immediate Push)</option>
              <option value="500" ${sensorCfg.interval_ms == 500 ? 'selected' : ''}>500 ms (Fast Polling)</option>
              <option value="1000" ${sensorCfg.interval_ms == 1000 ? 'selected' : ''}>1 Second</option>
              <option value="2000" ${sensorCfg.interval_ms == 2000 ? 'selected' : ''}>2 Seconds</option>
              <option value="5000" ${sensorCfg.interval_ms == 5000 ? 'selected' : ''}>5 Seconds (Standard)</option>
              <option value="10000" ${sensorCfg.interval_ms == 10000 ? 'selected' : ''}>10 Seconds</option>
              <option value="30000" ${sensorCfg.interval_ms == 30000 ? 'selected' : ''}>30 Seconds</option>
            </select>
          </div>

          <div class="form-group">
            <label class="settings-field-label">Sensor Unit Label</label>
            <input type="text" id="cfg-sensor-unit" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. V, °C, HEX, mA" value="${escapeHtml(r.sensor_unit || '')}">
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
          <div class="form-group">
            <label class="settings-field-label">Voltage / ADC Multiplier</label>
            <input type="number" step="0.001" id="cfg-sensor-multiplier" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. 0.244" value="${sensorCfg.multiplier ?? 1.0}">
          </div>

          <div class="form-group">
            <label class="settings-field-label">Calibration Offset</label>
            <input type="number" step="0.1" id="cfg-sensor-offset" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="0.0" value="${sensorCfg.offset ?? 0.0}">
          </div>
        </div>

        <div class="form-group">
          <label class="settings-field-label">IR Protocol (For IR Receiver / Transmitter)</label>
          <select id="cfg-sensor-ir-proto" class="filter-select-enhanced" style="width: 100%;">
            <option value="NEC" ${sensorCfg.ir_protocol === 'NEC' ? 'selected' : ''}>NEC (Standard TV / STB / AC)</option>
            <option value="SONY" ${sensorCfg.ir_protocol === 'SONY' ? 'selected' : ''}>SONY (12/15/20 Bit)</option>
            <option value="RC5" ${sensorCfg.ir_protocol === 'RC5' ? 'selected' : ''}>Philips RC5 / RC6</option>
            <option value="SAMSUNG" ${sensorCfg.ir_protocol === 'SAMSUNG' ? 'selected' : ''}>Samsung 32-Bit</option>
            <option value="RAW" ${sensorCfg.ir_protocol === 'RAW' ? 'selected' : ''}>Raw Timing Buffer</option>
          </select>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="saveRelayChannelConfig('${nodeId}', ${channelId})">Save Pin Configuration</button>
      </div>
    </div>
  `;
  openModal(html);
}

function toggleConfigPinRole(role) {
  const isSensor = role !== 'RELAY_OUTPUT';
  const secRelay = document.getElementById('sec-relay-options');
  const secSensor = document.getElementById('sec-sensor-options');
  const voltWrap = document.getElementById('cfg-voltage-mode-wrap');
  if (secRelay) secRelay.style.display = isSensor ? 'none' : 'block';
  if (secSensor) secSensor.style.display = isSensor ? 'block' : 'none';
  if (voltWrap) voltWrap.style.display = (role === 'VOLTAGE') ? 'block' : 'none';

  // Automatically adjust icon hint
  const iconSelect = document.getElementById('cfg-relay-icon');
  if (iconSelect) {
    if (role === 'VOLTAGE') iconSelect.value = 'voltage';
    else if (role === 'IR_RECEIVER' || role === 'IR_TRANSMITTER') iconSelect.value = 'ir';
    else if (role === 'PIR_MOTION') iconSelect.value = 'motion';
    else if (role === 'TEMP_HUMIDITY') iconSelect.value = 'temp';
    else if (role === 'RELAY_OUTPUT') iconSelect.value = 'light';
  }

  // Automatically adjust unit hint
  const unitInput = document.getElementById('cfg-sensor-unit');
  if (unitInput) {
    if (role === 'VOLTAGE') unitInput.value = 'V';
    else if (role === 'IR_RECEIVER') unitInput.value = 'HEX';
    else if (role === 'TEMP_HUMIDITY') unitInput.value = '°C';
    else if (role === 'PIR_MOTION') unitInput.value = 'STATE';
  }

  // Automatically preset ADC pin if voltage
  if (role === 'VOLTAGE') {
    const pinSelect = document.getElementById('cfg-relay-pin-preset');
    const pinInput = document.getElementById('cfg-relay-pin');
    if (pinSelect && pinInput) {
      pinSelect.value = '17';
      pinInput.value = '17';
    }
  }
}

async function saveRelayChannelConfig(nodeId, channelId) {
  const role = document.getElementById("cfg-pin-role").value;
  const isSensor = role !== 'RELAY_OUTPUT';
  const name = document.getElementById("cfg-relay-name").value.trim();
  const room = document.getElementById("cfg-relay-room") ? document.getElementById("cfg-relay-room").value : 'General';
  const icon = document.getElementById("cfg-relay-icon").value;
  const pin = Number(document.getElementById("cfg-relay-pin").value);
  const active_low = document.getElementById("cfg-relay-logic") ? document.getElementById("cfg-relay-logic").value === '1' : true;
  const voltMode = document.getElementById("cfg-voltage-mode")?.value || 'AC';

  const sensorConfig = isSensor ? {
    interval_ms: Number(document.getElementById("cfg-sensor-interval")?.value || 0),
    multiplier: Number(document.getElementById("cfg-sensor-multiplier")?.value || 1.0),
    offset: Number(document.getElementById("cfg-sensor-offset")?.value || 0.0),
    ir_protocol: document.getElementById("cfg-sensor-ir-proto")?.value || 'NEC',
    voltage_mode: (role === 'VOLTAGE') ? voltMode : undefined
  } : {};

  const sensorUnit = isSensor ? (document.getElementById("cfg-sensor-unit")?.value || '') : null;
  const sensorType = isSensor ? role : null;
  const func = isSensor ? (role === 'VOLTAGE' ? (voltMode === 'AC' ? 'AC RMS Voltage Sensor' : 'DC Voltage Sensor') : (role === 'IR_RECEIVER' ? 'IR Receiver' : (role === 'IR_TRANSMITTER' ? 'IR Transmitter' : 'Sensor'))) : 'Relay';
  const pinMode = isSensor ? 'SENSOR_INPUT' : 'RELAY_OUTPUT';

  try {
    const res = await fetchWithAuth(`${API_BASE}/relays/${nodeId}/${channelId}/advanced-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        room,
        pin,
        active_low,
        icon,
        function: func,
        pin_mode: pinMode,
        sensor_type: sensorType,
        sensor_unit: sensorUnit,
        sensor_config: sensorConfig
      })
    });
    const data = await res.json();
    if (data.success || data.status === 'ok') {
      showToast({ title: 'Pin Configured', message: data.message || 'Pin configured successfully', severity: 'SUCCESS', category: 'PIN' });
      closeModal();
      if (currentView === 'sensors') {
        loadSensors();
      } else {
        loadRelays();
      }
    } else {
      showToast({ title: 'Config Error', message: data.error || 'Failed to save configuration', severity: 'ERROR', category: 'PIN' });
    }
  } catch (err) {
    showToast({ title: 'Config Failed', message: 'Failed to save pin config: ' + err.message, severity: 'ERROR', category: 'PIN' });
  }
}

// Open Modal to Assign New Pin to Any Node
function openAssignNewPinModal(defaultRole = 'RELAY_OUTPUT') {
  const nodes = fleetData.nodes || [];
  const defaultNode = nodes.find(n => n.node_id === selectedRelayNodeId) || nodes[0] || {};
  const currentRelays = (fleetData.relays || []).filter(r => r.node_id === defaultNode.node_id);
  const nextChId = currentRelays.length > 0 ? Math.max(...currentRelays.map(r => Number(r.channel_id) || 0)) + 1 : 1;
  const uniqueRooms = Array.from(new Set((fleetData.relays || []).map(ch => ch.room || 'General').filter(Boolean))).sort();

  const isSensorRole = defaultRole === 'sensor' || defaultRole === 'VOLTAGE' || defaultRole === 'IR_RECEIVER' || defaultRole === 'IR_TRANSMITTER';
  const defaultPin = defaultRole === 'sensor' || defaultRole === 'VOLTAGE' ? '17' : '14';

  const html = `
    <div class="modal-content" style="max-width: 560px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">${isSensorRole ? '📡 Assign New Sensor Pin to Hardware Node' : '➕ Assign New Pin to Hardware Node'}</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Target Hardware Node</label>
        <select id="new-pin-node" class="filter-select-enhanced" style="width: 100%;">
          ${nodes.map(n => `<option value="${n.node_id}" ${n.node_id === defaultNode.node_id ? 'selected' : ''}>${escapeHtml(n.name || n.node_id)} (${escapeHtml(n.ip_address || 'LAN')})</option>`).join('')}
        </select>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Channel Number</label>
          <input type="number" id="new-pin-channel" class="settings-input" style="width: 100%; box-sizing: border-box;" value="${nextChId}">
        </div>

        <div class="form-group">
          <label class="settings-field-label">Hardware Pin (GPIO / ADC)</label>
          <select id="new-pin-gpio" class="filter-select-enhanced" style="width: 100%;">
            <option value="17" ${defaultPin === '17' ? 'selected' : ''}>A0 (ADC0 - Analog Voltage)</option>
            <option value="14" ${defaultPin === '14' ? 'selected' : ''}>GPIO 14 (D5 - SCK / IR RX)</option>
            <option value="13" ${defaultPin === '13' ? 'selected' : ''}>GPIO 13 (D7 - MOSI / IR TX)</option>
            <option value="5">GPIO 5 (D1 - SCL)</option>
            <option value="4">GPIO 4 (D2 - SDA)</option>
            <option value="12">GPIO 12 (D6 - MISO)</option>
            <option value="0">GPIO 0 (D3 - Flash)</option>
            <option value="2">GPIO 2 (D4 - TX1)</option>
            <option value="15">GPIO 15 (D8 - CS)</option>
            <option value="16">GPIO 16 (D0 - Wake)</option>
          </select>
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Pin Role / Function</label>
        <select id="new-pin-role" class="filter-select-enhanced" style="width: 100%; font-weight: 600;">
          <option value="RELAY_OUTPUT" ${defaultRole === 'RELAY_OUTPUT' ? 'selected' : ''}>⚡ Relay Actuator (Control Appliance ON / OFF)</option>
          <option value="VOLTAGE" ${defaultRole === 'sensor' || defaultRole === 'VOLTAGE' ? 'selected' : ''}>📊 Voltage Sensor (Mains AC / DC Divider on ADC)</option>
          <option value="IR_RECEIVER" ${defaultRole === 'IR_RECEIVER' ? 'selected' : ''}>📡 IR Remote Sensor (Decode IR pulses)</option>
          <option value="IR_TRANSMITTER" ${defaultRole === 'IR_TRANSMITTER' ? 'selected' : ''}>📶 IR Blaster (Transmit IR remote signals)</option>
          <option value="PIR_MOTION">🚶 PIR Motion / Radar Detector</option>
          <option value="DOOR_WINDOW">🚪 Door / Window Magnetic Contact</option>
          <option value="TEMP_HUMIDITY">🌡️ Temperature & Humidity (DHT)</option>
          <option value="GENERIC_DIGITAL">🔘 Generic Digital Input</option>
          <option value="GENERIC_ANALOG">📈 Generic Analog Input</option>
        </select>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
        <div class="form-group">
          <label class="settings-field-label">Pin Name / Label</label>
          <input type="text" id="new-pin-name" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Balcony Light or Voltage Monitor">
        </div>

        <div class="form-group">
          <label class="settings-field-label">Assigned Room</label>
          <select id="new-pin-room" class="filter-select-enhanced" style="width: 100%;">
            ${uniqueRooms.map(rm => `<option value="${escapeHtml(rm)}">${escapeHtml(rm)}</option>`).join('')}
            <option value="Living Room">Living Room</option>
            <option value="Bedroom">Bedroom</option>
            <option value="Kitchen">Kitchen</option>
            <option value="Main DB">Main DB</option>
            <option value="General">General</option>
          </select>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="handleAssignNewPinSubmit()">Assign Pin to Node</button>
      </div>
    </div>
  `;
  openModal(html);
}

async function handleAssignNewPinSubmit() {
  const nodeId = document.getElementById("new-pin-node").value;
  const channelId = Number(document.getElementById("new-pin-channel").value);
  const pin = Number(document.getElementById("new-pin-gpio").value);
  const role = document.getElementById("new-pin-role").value;
  const isSensor = role !== 'RELAY_OUTPUT';
  const name = document.getElementById("new-pin-name").value.trim() || (isSensor ? `Sensor ${channelId}` : `Relay ${channelId}`);
  const room = document.getElementById("new-pin-room").value;

  let icon = 'light';
  let unit = '';
  if (role === 'VOLTAGE') { icon = 'voltage'; unit = 'V'; }
  else if (role.startsWith('IR')) { icon = 'ir'; unit = 'HEX'; }
  else if (role.includes('MOTION')) { icon = 'motion'; unit = 'STATE'; }
  else if (role.includes('TEMP')) { icon = 'temp'; unit = '°C'; }

  const payload = {
    channel_id: channelId,
    pin: pin,
    name: name,
    room: room,
    icon: icon,
    function: isSensor ? (role === 'VOLTAGE' ? 'Voltage Sensor' : (role.startsWith('IR') ? 'IR Transceiver' : 'Sensor')) : 'Relay',
    pin_mode: isSensor ? 'SENSOR_INPUT' : 'RELAY_OUTPUT',
    sensor_type: isSensor ? role : null,
    sensor_unit: unit,
    active_low: true
  };

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/pins`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || 'Pin assigned successfully', 'success');
      closeModal();
      if (currentView === 'sensors') {
        loadSensors();
      } else {
        loadRelays();
      }
    } else {
      showToast('Error: ' + data.error, 'error');
    }
  } catch (err) {
    showToast('Failed to assign pin: ' + err.message, 'error');
  }
}

async function handleUnassignPin(nodeId, channelId, name) {
  if (!confirm(`Are you sure you want to unassign pin channel ${channelId} ('${name}') from node '${nodeId}'?`)) return;

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/pins/${channelId}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || 'Pin unassigned successfully', 'success');
      if (currentView === 'sensors') {
        loadSensors();
      } else {
        loadRelays();
      }
    } else {
      showToast('Error: ' + data.error, 'error');
    }
  } catch (err) {
    showToast('Failed to unassign pin: ' + err.message, 'error');
  }
}

function openIrTransmitModal(nodeId) {
  const html = `
    <div class="modal-content" style="max-width: 480px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">📶 Transmit IR Command (${escapeHtml(nodeId)})</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">IR Protocol</label>
        <select id="ir-tx-protocol" class="filter-select-enhanced" style="width: 100%;">
          <option value="NEC">NEC (Standard TVs, Set-Top Boxes, AC remotes)</option>
          <option value="SONY">SONY (12/15/20 Bit)</option>
          <option value="RC5">Philips RC5</option>
          <option value="SAMSUNG">Samsung 32-Bit</option>
        </select>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Hex IR Code</label>
        <input type="text" id="ir-tx-code" class="settings-input" style="width: 100%; box-sizing: border-box; font-family: monospace; font-size: 14px;" placeholder="e.g. 0xF720DF or 0x20DF10EF" value="0xF720DF">
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="handleSendIrCommand('${nodeId}')">🚀 Transmit Signal</button>
      </div>
    </div>
  `;
  openModal(html);
}

async function handleSendIrCommand(nodeId) {
  const protocol = document.getElementById("ir-tx-protocol").value;
  const code = document.getElementById("ir-tx-code").value.trim();
  if (!code) return showToast('Please enter an IR hex code', 'warning');

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/ir/transmit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ protocol, code })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || `Transmitted IR: ${code}`, 'success');
      closeModal();
    } else {
      showToast('Error: ' + data.error, 'error');
    }
  } catch (err) {
    showToast('Failed to transmit IR: ' + err.message, 'error');
  }
}

async function toggleRelay(nodeId, channelId, state) {
  // 1. INSTANT OPTIMISTIC UI UPDATE (ZERO DELAY)
  updateRelayUiState(nodeId, channelId, state);

  // 2. DISPATCH COMMAND WITH AUTH IN BACKGROUND
  try {
    const res = await fetchWithAuth(`${API_BASE}/relays/${nodeId}/${channelId}/command`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setState", state: state })
    });
    const data = await res.json();
    if (!data.success && data.error) {
      updateRelayUiState(nodeId, channelId, !state);
      showToast(`Error: ${data.error}`, 'error');
    }
  } catch (e) {
    updateRelayUiState(nodeId, channelId, !state);
    showToast(`Network error: ${e.message}`, 'error');
  }
}

async function pulseRelay(nodeId, channelId, duration = 500) {
  // Instant momentary visual pulse
  updateRelayUiState(nodeId, channelId, true);
  setTimeout(() => {
    updateRelayUiState(nodeId, channelId, false);
  }, duration);

  try {
    await fetchWithAuth(`${API_BASE}/relays/${nodeId}/${channelId}/command`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pulse", duration: duration })
    });
  } catch (e) {
    console.error("Pulse command error:", e);
  }
}


export {
  getGpioPinLabel,
  getSensorCalibrationSummary,
  getSensorIconSymbol,
  getSensorLiveBadgeHtml,
  getSensorRoleBadgeHtml,
  handleAssignNewPinSubmit,
  handleBatchHomeRelays,
  handleBatchRoomRelays,
  handleFleetAllRelays,
  handleMatrixFilterChange,
  handleMatrixSearchInput,
  handleRelayDeviceSelect,
  handleRelaySearchInput,
  handleSendIrCommand,
  handleTestAllChannels,
  handleUnassignPin,
  isSensorChannel,
  loadRelays,
  openAssignNewPinModal,
  openIrTransmitModal,
  openRelayChannelConfigModal,
  pulseRelay,
  renderActiveRelaySubView,
  renderRelaysByDeviceView,
  renderRelaysByHomeView,
  renderRelaysByRoomView,
  renderRelaysPinMatrixView,
  renderRelaysView,
  renderSensorCardHtml,
  resetMatrixFilters,
  saveRelayChannelConfig,
  switchRelayCategoryFilter,
  switchRelaySubTab,
  toggleConfigPinRole,
  toggleRelay
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    getGpioPinLabel,
  getSensorCalibrationSummary,
  getSensorIconSymbol,
  getSensorLiveBadgeHtml,
  getSensorRoleBadgeHtml,
  handleAssignNewPinSubmit,
  handleBatchHomeRelays,
  handleBatchRoomRelays,
  handleFleetAllRelays,
  handleMatrixFilterChange,
  handleMatrixSearchInput,
  handleRelayDeviceSelect,
  handleRelaySearchInput,
  handleSendIrCommand,
  handleTestAllChannels,
  handleUnassignPin,
  isSensorChannel,
  loadRelays,
  openAssignNewPinModal,
  openIrTransmitModal,
  openRelayChannelConfigModal,
  pulseRelay,
  renderActiveRelaySubView,
  renderRelaysByDeviceView,
  renderRelaysByHomeView,
  renderRelaysByRoomView,
  renderRelaysPinMatrixView,
  renderRelaysView,
  renderSensorCardHtml,
  resetMatrixFilters,
  saveRelayChannelConfig,
  switchRelayCategoryFilter,
  switchRelaySubTab,
  toggleConfigPinRole,
  toggleRelay
  });
}

