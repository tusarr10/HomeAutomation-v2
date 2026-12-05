/**
 * Feature: SENSORS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// --- 4. SENSORS & TELEMETRY MODULE ---
let selectedSensorNodeId = '';
let currentSensorSubTab = 'device'; // 'device', 'room', 'type', 'matrix'
let sensorCategoryFilter = 'all'; // 'all', 'voltage', 'ir', 'motion', 'inputs'
let sensorSearchKeyword = '';

function switchSensorSubTab(subTab) {
  currentSensorSubTab = subTab;
  if (fleetData.nodes && fleetData.relays) {
    const sensors = (fleetData.relays || []).filter(isSensorChannel);
    renderSensorsView(fleetData.nodes, sensors, fleetData.homes || []);
  } else {
    loadSensors();
  }
}

function switchSensorCategoryFilter(cat) {
  sensorCategoryFilter = cat;
  if (fleetData.nodes && fleetData.relays) {
    const sensors = (fleetData.relays || []).filter(isSensorChannel);
    renderSensorsView(fleetData.nodes, sensors, fleetData.homes || []);
  }
}

function handleSensorDeviceSelect(nodeId) {
  selectedSensorNodeId = nodeId;
  if (fleetData.nodes && fleetData.relays) {
    const sensors = (fleetData.relays || []).filter(isSensorChannel);
    renderSensorsView(fleetData.nodes, sensors, fleetData.homes || []);
  }
}

function handleSensorSearchInput(keyword) {
  sensorSearchKeyword = (keyword || '').trim();
  if (fleetData.nodes && fleetData.relays) {
    const sensors = (fleetData.relays || []).filter(isSensorChannel);
    renderSensorsView(fleetData.nodes, sensors, fleetData.homes || []);
  }
}

async function handleReadSensorLive(nodeId, channelId) {
  try {
    showToast({ title: 'Reading Sensor', message: `Querying CH${channelId} on ${nodeId}...`, severity: 'INFO', category: 'PIN' });
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/read-sensor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: channelId })
    });
    const data = await res.json();
    if (data.success && data.result) {
      const s = data.result.result?.sensor || (data.result.result?.sensors || [])[0];
      if (s) {
        showToast({ title: 'Sensor Updated', message: `CH${channelId}: ${s.strValue || (s.value != null ? s.value + ' ' + (s.unit || '') : 'Live reading OK')}`, severity: 'SUCCESS', category: 'PIN' });
        updateRelaysViewTelemetrySilently({ nodeId, sensors: [s] });
      } else {
        showToast({ title: 'Sensor Read', message: data.result.message || 'Sensor read completed', severity: 'SUCCESS', category: 'PIN' });
      }
    } else {
      showToast({ title: 'Read Failed', message: data.error || 'Failed to read sensor', severity: 'ERROR', category: 'PIN' });
    }
  } catch (err) {
    showToast({ title: 'Read Error', message: err.message, severity: 'ERROR', category: 'PIN' });
  }
}

async function handlePollAllSensors(nodeId) {
  if (!nodeId) nodeId = selectedSensorNodeId;
  if (!nodeId) return;
  try {
    showToast({ title: 'Polling All Sensors', message: `Reading all active telemetry inputs on ${nodeId}...`, severity: 'INFO', category: 'PIN' });
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/read-sensor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 0 })
    });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Sensors Polled', message: 'All telemetry inputs queried successfully', severity: 'SUCCESS', category: 'PIN' });
      const sensorsList = data.result?.result?.sensors || (data.result?.result?.sensor ? [data.result.result.sensor] : []);
      if (sensorsList.length > 0) {
        updateRelaysViewTelemetrySilently({ nodeId, sensors: sensorsList });
      }
    } else {
      showToast({ title: 'Poll Warning', message: data.error || 'Failed to poll sensors', severity: 'WARNING', category: 'PIN' });
    }
  } catch (err) {
    showToast({ title: 'Poll Error', message: err.message, severity: 'ERROR', category: 'PIN' });
  }
}

async function loadSensors() {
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

    const sensors = relays.filter(isSensorChannel);

    if (!selectedSensorNodeId || !nodes.some(n => n.node_id === selectedSensorNodeId)) {
      selectedSensorNodeId = nodes.length > 0 ? nodes[0].node_id : '';
    }

    renderSensorsView(nodes, sensors, homes);
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading sensors: ${err.message}</div>`;
  }
}

function renderSensorsView(nodes, sensors, homes = []) {
  const container = document.getElementById("content-area");

  if (!selectedSensorNodeId || !nodes.some(n => n.node_id === selectedSensorNodeId)) {
    selectedSensorNodeId = nodes.length > 0 ? nodes[0].node_id : '';
  }

  // Filter sensors by search and category
  let filteredSensors = sensors.slice();
  if (sensorSearchKeyword) {
    const q = sensorSearchKeyword.toLowerCase();
    filteredSensors = filteredSensors.filter(s =>
      (s.name && s.name.toLowerCase().includes(q)) ||
      (s.room && s.room.toLowerCase().includes(q)) ||
      (s.node_id && s.node_id.toLowerCase().includes(q)) ||
      (s.function && s.function.toLowerCase().includes(q)) ||
      (s.sensor_type && s.sensor_type.toLowerCase().includes(q)) ||
      (s.pin != null && String(s.pin).includes(q))
    );
  }

  if (sensorCategoryFilter === 'voltage') {
    filteredSensors = filteredSensors.filter(s => s.sensor_type === 'VOLTAGE' || s.sensor_type === 'VOLTAGE_ADC' || s.function?.toLowerCase().includes('voltage'));
  } else if (sensorCategoryFilter === 'ir') {
    filteredSensors = filteredSensors.filter(s => s.sensor_type?.includes('IR') || s.function?.includes('IR'));
  } else if (sensorCategoryFilter === 'motion') {
    filteredSensors = filteredSensors.filter(s => s.sensor_type?.includes('MOTION') || s.sensor_type?.includes('DOOR') || s.function?.includes('Motion'));
  } else if (sensorCategoryFilter === 'inputs') {
    filteredSensors = filteredSensors.filter(s => s.pin_mode === 'SENSOR_INPUT');
  }

  const voltageCount = sensors.filter(s => s.sensor_type === 'VOLTAGE' || s.sensor_type === 'VOLTAGE_ADC' || s.function?.toLowerCase().includes('voltage')).length;
  const irCount = sensors.filter(s => s.sensor_type?.includes('IR') || s.function?.includes('IR')).length;
  const motionCount = sensors.filter(s => s.sensor_type?.includes('MOTION') || s.sensor_type?.includes('DOOR') || s.function?.includes('Motion')).length;

  container.innerHTML = `
    <div class="relays-view-wrap">
      <!-- Topbar with header & fleet actions -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0; display: flex; align-items: center; gap: 8px;">
            <span>📡</span> Sensors & Telemetry
          </h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Live analog telemetry, AC RMS / DC voltage, IR transceivers, motion detection & calibration</p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn-batch-on" style="background: linear-gradient(135deg, #0284c7, #2563eb);" onclick="handlePollAllSensors('${escapeHtml(selectedSensorNodeId)}')">▶ Poll Board Sensors</button>
          <button class="btn-action-neutral" onclick="openAssignNewPinModal('sensor')">➕ Assign Sensor Pin</button>
          <button class="btn-action-neutral" onclick="syncPinsWithHardware()">🔄 Sync Hardware</button>
        </div>
      </div>

      <!-- Sub-View Navigation Tabs -->
      <div class="subview-nav-tabs">
        <button class="subview-tab-btn ${currentSensorSubTab === 'device' ? 'active' : ''}" onclick="switchSensorSubTab('device')">
          <span>🖥️ By Device / Board</span>
        </button>
        <button class="subview-tab-btn ${currentSensorSubTab === 'room' ? 'active' : ''}" onclick="switchSensorSubTab('room')">
          <span>🏠 By Room</span>
        </button>
        <button class="subview-tab-btn ${currentSensorSubTab === 'type' ? 'active' : ''}" onclick="switchSensorSubTab('type')">
          <span>📊 By Sensor Type</span>
        </button>
        <button class="subview-tab-btn ${currentSensorSubTab === 'matrix' ? 'active' : ''}" onclick="switchSensorSubTab('matrix')">
          <span>🔌 Sensor Pins Matrix</span>
        </button>
        <button class="subview-tab-btn" onclick="switchView('relays')">
          <span>⚡ Go to Relays & Actuators ↗</span>
        </button>
      </div>

      <!-- Category Filter Chips & Search Bar -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
        <div class="filter-chips-bar" style="margin-bottom: 0;">
          <button class="filter-chip ${sensorCategoryFilter === 'all' ? 'active' : ''}" onclick="switchSensorCategoryFilter('all')">All Sensors (${sensors.length})</button>
          <button class="filter-chip ${sensorCategoryFilter === 'voltage' ? 'active' : ''}" onclick="switchSensorCategoryFilter('voltage')">📊 Voltage / ADC (${voltageCount})</button>
          <button class="filter-chip ${sensorCategoryFilter === 'ir' ? 'active' : ''}" onclick="switchSensorCategoryFilter('ir')">📡 IR Transceivers (${irCount})</button>
          <button class="filter-chip ${sensorCategoryFilter === 'motion' ? 'active' : ''}" onclick="switchSensorCategoryFilter('motion')">🚶 Motion & Doors (${motionCount})</button>
          <button class="filter-chip ${sensorCategoryFilter === 'inputs' ? 'active' : ''}" onclick="switchSensorCategoryFilter('inputs')">🔘 Digital Inputs</button>
        </div>

        <div class="devices-search-box" style="min-width: 220px;">
          <span style="font-size: 13px; color: #64748b;">🔍</span>
          <input type="text" class="devices-search-input" 
            placeholder="Search sensors, GPIO, type..." 
            value="${escapeHtml(sensorSearchKeyword)}"
            oninput="handleSensorSearchInput(this.value)">
        </div>
      </div>

      <!-- DYNAMIC SUB-VIEW CONTENT -->
      <div id="sensor-subview-container">
        ${renderActiveSensorSubView(nodes, filteredSensors, homes)}
      </div>
    </div>
  `;
}

function renderActiveSensorSubView(nodes, sensors, homes) {
  if (currentSensorSubTab === 'room') {
    return renderSensorsByRoomView(sensors);
  } else if (currentSensorSubTab === 'type') {
    return renderSensorsByTypeView(sensors);
  } else if (currentSensorSubTab === 'matrix') {
    return renderSensorsMatrixView(nodes, sensors, homes);
  } else {
    return renderSensorsByDeviceView(nodes, sensors);
  }
}

function renderSensorsByDeviceView(nodes, sensors) {
  const node = nodes.find(n => n.node_id === selectedSensorNodeId) || nodes[0] || {};
  const isOnline = Boolean(node.is_online);
  const deviceSensors = sensors.filter(s => s.node_id === selectedSensorNodeId);
  const nodeIp = node.ip_address || node.ip || '';

  return `
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 13px; color: #94a3b8; font-weight: 600;">Selected Device:</span>
        <select id="sensors-device-picker" class="relays-picker-dropdown" onchange="handleSensorDeviceSelect(this.value)">
          ${nodes.map(n => `
            <option value="${n.node_id}" ${n.node_id === selectedSensorNodeId ? 'selected' : ''}>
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
        <div class="board-graphic-wrap" style="background: rgba(192, 132, 252, 0.15); color: #c084fc;">📡</div>
        <div class="board-device-name">${escapeHtml(node.name || node.node_id)}</div>
        <div class="board-hw-tag" style="background: rgba(192, 132, 252, 0.12); color: #c084fc;">${escapeHtml(node.hardware_type || 'ESP8266 Telemetry Node')}</div>

        <div class="board-meta-list">
          <div class="board-meta-row">
            <span>IP Address</span>
            ${nodeIp ? `
              <a href="http://${escapeHtml(nodeIp)}" target="_blank" style="color: #38bdf8; font-family: monospace; font-weight: 600; text-decoration: underline;">${escapeHtml(nodeIp)} ↗</a>
            ` : '<span style="color: #64748b;">N/A</span>'}
          </div>
          <div class="board-meta-row"><span>RSSI Signal</span><span style="color: #10b981; font-weight: 600;">📶 ${node.rssi || -52} dBm</span></div>
          <div class="board-meta-row"><span>Uptime</span><span>${formatUptime(node.uptime_sec)}</span></div>
          <div class="board-meta-row"><span>Sensors Active</span><span style="color: #c084fc; font-weight: 700;">${deviceSensors.length} Channels</span></div>
          <div class="board-meta-row"><span>Room</span><span style="color: #ffffff;">${escapeHtml(node.room || node.room_name || 'General')}</span></div>
        </div>

        <button class="board-channels-btn" onclick="showNodeInfoModal('${node.node_id}')">All Board Channels (${(fleetData.relays || []).filter(r => r.node_id === node.node_id).length})</button>
      </div>

      <!-- Right: Action Bar & Sensor Channel Cards -->
      <div class="relays-controls-column">
        <div class="relays-action-toolbar">
          <button class="btn-test-all-on" style="background: linear-gradient(135deg, #0284c7, #2563eb);" onclick="handlePollAllSensors('${node.node_id}')">▶ Poll Board Sensors</button>
          <button class="btn-action-neutral" onclick="openAssignNewPinModal('sensor')">➕ Add Sensor Pin</button>
          <button class="btn-action-neutral" onclick="showNodeSettingsModal('${node.node_id}')">⚙ Configure Node</button>
          <button class="btn-action-neutral" onclick="handleNodeDiagnostics('${node.node_id}')">📈 I/O Status</button>
        </div>

        <div class="relays-channels-grid" id="selected-device-sensors-grid">
          ${deviceSensors.length === 0 ? `
            <div style="grid-column: span 2; padding: 32px; text-align: center; color: #64748b; background: #0b1120; border-radius: 12px; border: 1px dashed rgba(255,255,255,0.1);">
              <div style="font-size: 28px; margin-bottom: 8px;">📡</div>
              <div style="font-size: 14px; font-weight: 600; color: #94a3b8;">No sensor channels registered for this device.</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Click "+ Add Sensor Pin" above or configure an existing pin to Voltage, IR, or Motion sensor.</div>
            </div>
          ` : deviceSensors.map(s => renderSensorCardHtml(s)).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderSensorsByRoomView(sensors) {
  const roomMap = new Map();
  for (const s of sensors) {
    const room = s.room || 'General / Unassigned';
    if (!roomMap.has(room)) roomMap.set(room, []);
    roomMap.get(room).push(s);
  }

  if (roomMap.size === 0) {
    return '<div style="padding: 40px; text-align: center; color: #64748b;">No sensors match the current filter.</div>';
  }

  const roomIcons = {
    'Living Room': '🛋️',
    'Bedroom': '🛏️',
    'Kitchen': '🍳',
    'Dining': '🍽️',
    'Mains': '⚡',
    'Study': '📚',
    'Outside': '🏡',
    'Balcony': '🌿'
  };

  return `
    <div class="room-relay-groups">
      ${Array.from(roomMap.entries()).map(([roomName, sList]) => {
        const icon = roomIcons[roomName] || '🚪';
        return `
          <div class="room-group-card" style="border-left: 3px solid #c084fc;">
            <div class="room-group-header">
              <div class="room-group-title">
                <span>${icon}</span>
                <span>${escapeHtml(roomName)}</span>
                <span class="room-group-badge" style="background: rgba(192, 132, 252, 0.15); color: #c084fc;">${sList.length} Sensors</span>
              </div>
            </div>

            <div class="relays-channels-grid">
              ${sList.map(s => renderSensorCardHtml(s)).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderSensorsByTypeView(sensors) {
  const typeGroups = [
    { key: 'voltage', title: '📊 Voltage & ADC Sensors', filter: s => s.sensor_type === 'VOLTAGE' || s.sensor_type === 'VOLTAGE_ADC' || s.function?.toLowerCase().includes('voltage'), icon: '⚡' },
    { key: 'ir', title: '📡 IR Remote Transceivers (RX / TX)', filter: s => s.sensor_type?.includes('IR') || s.function?.includes('IR'), icon: '📡' },
    { key: 'motion', title: '🚶 Motion, Radar & Door Sensors', filter: s => s.sensor_type?.includes('MOTION') || s.sensor_type?.includes('DOOR') || s.function?.includes('Motion'), icon: '🚶' },
    { key: 'other', title: '🔬 Other Sensor & Analog Inputs', filter: s => !s.sensor_type?.includes('VOLTAGE') && !s.function?.toLowerCase().includes('voltage') && !s.sensor_type?.includes('IR') && !s.function?.includes('IR') && !s.sensor_type?.includes('MOTION') && !s.sensor_type?.includes('DOOR') && !s.function?.includes('Motion'), icon: '🔬' }
  ];

  const activeGroups = typeGroups.map(g => ({ ...g, items: sensors.filter(g.filter) })).filter(g => g.items.length > 0);

  if (activeGroups.length === 0) {
    return '<div style="padding: 40px; text-align: center; color: #64748b;">No sensors registered.</div>';
  }

  return `
    <div class="room-relay-groups">
      ${activeGroups.map(g => `
        <div class="room-group-card" style="border-left: 3px solid #38bdf8;">
          <div class="room-group-header">
            <div class="room-group-title">
              <span>${g.icon}</span>
              <span>${g.title}</span>
              <span class="room-group-badge" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8;">${g.items.length} Channels</span>
            </div>
          </div>
          <div class="relays-channels-grid">
            ${g.items.map(s => renderSensorCardHtml(s)).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderSensorsMatrixView(nodes, sensors, homes) {
  return `
    <div class="pin-matrix-table-wrap">
      <table class="pin-matrix-table">
        <thead>
          <tr>
            <th>Hardware Board</th>
            <th>CH #</th>
            <th>Sensor Name</th>
            <th>Room</th>
            <th>Hardware GPIO</th>
            <th>Sensor Role</th>
            <th>Calibration Details</th>
            <th>Live Reading</th>
            <th style="text-align: right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${sensors.length === 0 ? `
            <tr>
              <td colspan="9" style="padding: 32px; text-align: center; color: #64748b;">No sensor pins found.</td>
            </tr>
          ` : sensors.map(s => {
            const pinLabel = getGpioPinLabel(s.pin);
            const roleBadgeHtml = getSensorRoleBadgeHtml(s);
            const liveControlHtml = getSensorLiveBadgeHtml(s);
            const calib = getSensorCalibrationSummary(s);

            return `
              <tr>
                <td>
                  <strong style="color: #fff;">${escapeHtml(s.node_name || s.node_id)}</strong>
                  <br><small style="color: #64748b; font-family: monospace;">${escapeHtml(s.node_id)}</small>
                </td>
                <td style="color: #c084fc; font-weight: 700;">CH${s.channel_id}</td>
                <td style="font-weight: 600; color: #fff;">
                  <span style="margin-right: 6px;">${getSensorIconSymbol(s)}</span>${escapeHtml(s.name)}
                </td>
                <td style="color: #94a3b8;">${escapeHtml(s.room || 'General')}</td>
                <td><span class="gpio-badge" style="font-family: monospace;">${pinLabel}</span></td>
                <td>${roleBadgeHtml}</td>
                <td><span style="color: #94a3b8; font-size: 11px; font-family: monospace;">${calib}</span></td>
                <td id="sensor-reading-${s.node_id}-${s.channel_id}">${liveControlHtml}</td>
                <td style="text-align: right; white-space: nowrap;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; margin-right: 4px;" onclick="openRelayChannelConfigModal('${s.node_id}', ${s.channel_id})">⚙ Configure</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; color: #38bdf8;" onclick="handleReadSensorLive('${s.node_id}', ${s.channel_id})">🚀 Read</button>
                  ${(s.sensor_type === 'IR_TRANSMITTER' || s.function === 'IR Transmitter') ? `
                    <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 7px; color: #22d3ee;" onclick="openIrTransmitModal('${s.node_id}')">🚀 Blast</button>
                  ` : ''}
                  ${(s.sensor_type === 'IR_RECEIVER' || s.function === 'IR Receiver') ? `
                    <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 7px; color: #c084fc;" onclick="showNodeIrModal('${s.node_id}')">📡 Learn</button>
                  ` : ''}
                  <button class="btn btn-danger" style="font-size: 11px; padding: 4px 7px; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.35); color: #f87171; margin-left: 4px;" title="Unassign pin" onclick="handleUnassignPin('${s.node_id}', ${s.channel_id}, '${escapeHtml(s.name)}')">🗑️</button>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}


export {
  handlePollAllSensors,
  handleReadSensorLive,
  handleSensorDeviceSelect,
  handleSensorSearchInput,
  loadSensors,
  renderActiveSensorSubView,
  renderSensorsByDeviceView,
  renderSensorsByRoomView,
  renderSensorsByTypeView,
  renderSensorsMatrixView,
  renderSensorsView,
  switchSensorCategoryFilter,
  switchSensorSubTab
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    handlePollAllSensors,
  handleReadSensorLive,
  handleSensorDeviceSelect,
  handleSensorSearchInput,
  loadSensors,
  renderActiveSensorSubView,
  renderSensorsByDeviceView,
  renderSensorsByRoomView,
  renderSensorsByTypeView,
  renderSensorsMatrixView,
  renderSensorsView,
  switchSensorCategoryFilter,
  switchSensorSubTab
  });
}

