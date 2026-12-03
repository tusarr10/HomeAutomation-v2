/**
 * Feature: DEVICES
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// --- 2. HOME-CENTRIC NODE MANAGEMENT & DISCOVERY SCANNER ---
let activeHomeId = null;
let activeRoomTab = 'all'; // 'all', numeric roomId, or 'unassigned'
// Shared via core/state.js & window.cachedHomes
// Shared via core/state.js & window.cachedRooms


// ==========================================================================
// VIEW ①: DEVICES MANAGEMENT (MATCHING PANEL ①)
// ==========================================================================

// ==========================================================================
// VIEW ①: DEVICES / NODE FLEET MANAGEMENT (WITH ADD, ASSIGN & VISIT URL)
// ==========================================================================
let allFleetNodes = [];
let nodeFilterKeyword = '';
let nodeFilterStatus = 'all';
let nodeFilterHw = 'all';
let nodeFilterHome = 'all';
let nodeFilterRoom = 'all';
let nodeFilterSignal = 'all';
let nodeSortBy = 'name';

async function loadNodes() {
  const container = document.getElementById("content-area");

  // Instant render from cache if available (0ms zero-lag tab switch)
  if (allFleetNodes && allFleetNodes.length > 0) {
    renderDevicesView(container, allFleetNodes, fleetData.homes || [], fleetData.rooms || [], fleetData.deletedNodes || []);
  }

  try {
    const [nodesRes, homesRes, roomsRes, deletedRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/nodes`),
      fetchWithAuth(`${API_BASE}/homes`).catch(() => ({ json: () => ({ homes: [] }) })),
      fetchWithAuth(`${API_BASE}/rooms`).catch(() => ({ json: () => ({ rooms: [] }) })),
      fetchWithAuth(`${API_BASE}/nodes/deleted`).catch(() => ({ json: () => ({ deletedNodes: [] }) }))
    ]);
    const data = await nodesRes.json();
    allFleetNodes = Array.isArray(data) ? data : (data.nodes || []);
    fleetData.nodes = allFleetNodes;

    const homesData = await homesRes.json();
    const roomsData = await roomsRes.json();
    const deletedData = await deletedRes.json().catch(() => ({ deletedNodes: [] }));
    const homesList = homesData.homes || [];
    const roomsList = roomsData.rooms || [];
    const deletedNodesList = deletedData.deletedNodes || [];
    fleetData.homes = homesList;
    fleetData.rooms = roomsList;
    fleetData.deletedNodes = deletedNodesList;

    renderDevicesView(container, allFleetNodes, homesList, roomsList, deletedNodesList);
  } catch (err) {
    if (!allFleetNodes || allFleetNodes.length === 0) {
      container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading devices: ${err.message}</div>`;
    }
  }
}

function renderDevicesView(container, nodesList, homesList, roomsList, deletedNodesList) {
  const onlineCount = nodesList.filter(n => n.is_online).length;
  const offlineCount = nodesList.length - onlineCount;

  container.innerHTML = `
    <div class="devices-view-wrap">
      <!-- Topbar actions -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">Devices</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Manage all ESP devices (ESP01 / ESP8266 / ESP32 / Tuya)</p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn-action-neutral" onclick="handleBatchPingFleet()">📶 Ping Fleet</button>
          <button class="btn-action-neutral" onclick="handleBatchSyncFleetPins()">🔄 Sync Pins</button>
          <button class="btn-action-neutral" onclick="showDeletedNodesModal()" title="View and restore removed devices">
            🗑️ Deleted Devices ${deletedNodesList && deletedNodesList.length > 0 ? `<span style="background: #ef4444; color: #fff; font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 10px; margin-left: 4px;">${deletedNodesList.length}</span>` : ''}
          </button>
          <button class="btn-add-primary" onclick="showAddNodeModal()">
            <span>+ Add Device</span>
          </button>
        </div>
      </div>

      <!-- Enhanced Multi-Filter Bar -->
      <div class="nodes-multifilter-container">
        <div class="nodes-filter-row">
          <div class="devices-search-box" style="flex: 1; min-width: 240px;">
            <span style="font-size: 13px; color: #64748b;">🔍</span>
            <input type="text" id="device-search-input" class="devices-search-input" 
              placeholder="Search device (name, IP, MAC, room, hardware)..." 
              value="${escapeHtml(nodeFilterKeyword)}"
              oninput="handleEnhancedNodeSearch(this.value)">
          </div>

          <select class="filter-select-enhanced" onchange="handleNodeStatusFilter(this.value)">
            <option value="all" ${nodeFilterStatus === 'all' ? 'selected' : ''}>Status: All (${nodesList.length})</option>
            <option value="online" ${nodeFilterStatus === 'online' ? 'selected' : ''}>● Online (${onlineCount})</option>
            <option value="offline" ${nodeFilterStatus === 'offline' ? 'selected' : ''}>○ Offline (${offlineCount})</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeHwFilter(this.value)">
            <option value="all" ${nodeFilterHw === 'all' ? 'selected' : ''}>Hardware: All</option>
            <option value="esp8266" ${nodeFilterHw === 'esp8266' ? 'selected' : ''}>ESP8266</option>
            <option value="esp-01" ${nodeFilterHw === 'esp-01' ? 'selected' : ''}>ESP-01</option>
            <option value="esp32" ${nodeFilterHw === 'esp32' ? 'selected' : ''}>ESP32</option>
            <option value="tuya" ${nodeFilterHw === 'tuya' ? 'selected' : ''}>Smart Breaker</option>
            <option value="sensor" ${nodeFilterHw === 'sensor' ? 'selected' : ''}>Sensors</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeHomeFilter(this.value)">
            <option value="all" ${nodeFilterHome === 'all' ? 'selected' : ''}>Home: All Homes</option>
            ${(homesList || []).map(h => `<option value="${h.id}" ${nodeFilterHome == h.id ? 'selected' : ''}>${escapeHtml(h.name)}</option>`).join('')}
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeRoomFilter(this.value)">
            <option value="all" ${nodeFilterRoom === 'all' ? 'selected' : ''}>Room: All Rooms</option>
            ${(roomsList || []).map(r => `<option value="${escapeHtml(r.name)}" ${nodeFilterRoom === r.name ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('')}
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeSignalFilter(this.value)">
            <option value="all" ${nodeFilterSignal === 'all' ? 'selected' : ''}>Signal: All</option>
            <option value="strong" ${nodeFilterSignal === 'strong' ? 'selected' : ''}>📶 Strong (&ge; -60 dBm)</option>
            <option value="medium" ${nodeFilterSignal === 'medium' ? 'selected' : ''}>📶 Medium (-61 to -75 dBm)</option>
            <option value="weak" ${nodeFilterSignal === 'weak' ? 'selected' : ''}>📶 Weak (&lt; -75 dBm)</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeSort(this.value)">
            <option value="name" ${nodeSortBy === 'name' ? 'selected' : ''}>Sort: Name</option>
            <option value="ip" ${nodeSortBy === 'ip' ? 'selected' : ''}>Sort: IP Address</option>
            <option value="signal" ${nodeSortBy === 'signal' ? 'selected' : ''}>Sort: Signal Strength</option>
            <option value="status" ${nodeSortBy === 'status' ? 'selected' : ''}>Sort: Status</option>
          </select>
        </div>
      </div>

      <!-- Table View -->
      <div class="devices-table-wrap">
        <table class="devices-table">
          <thead>
            <tr>
              <th style="width: 40px;">#</th>
              <th>Device Name</th>
              <th>Type</th>
              <th>IP Address (Click to Visit)</th>
              <th>Room / Home</th>
              <th>Signal</th>
              <th>Status</th>
              <th style="text-align: right; width: 170px;">Actions</th>
            </tr>
          </thead>
          <tbody id="devices-table-body">
            ${renderDevicesRows(getFilteredNodesList())}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function getFilteredNodesList() {
  let list = allFleetNodes.slice();

  // Search filter
  if (nodeFilterKeyword) {
    const q = nodeFilterKeyword.toLowerCase();
    list = list.filter(n => 
      (n.name && n.name.toLowerCase().includes(q)) ||
      (n.node_id && n.node_id.toLowerCase().includes(q)) ||
      (n.ip_address && n.ip_address.toLowerCase().includes(q)) ||
      (n.mac_address && n.mac_address.toLowerCase().includes(q)) ||
      (n.room && n.room.toLowerCase().includes(q)) ||
      (n.hardware_type && n.hardware_type.toLowerCase().includes(q))
    );
  }

  // Status filter
  if (nodeFilterStatus === 'online') list = list.filter(n => n.is_online);
  else if (nodeFilterStatus === 'offline') list = list.filter(n => !n.is_online);

  // Hardware filter
  if (nodeFilterHw !== 'all') {
    const h = nodeFilterHw.toLowerCase();
    list = list.filter(n => {
      const type = (n.hardware_type || n.name || '').toLowerCase();
      if (h === 'tuya') return type.includes('breaker') || n.node_id.includes('30487D');
      if (h === 'sensor') return type.includes('sensor');
      return type.includes(h);
    });
  }

  // Home filter
  if (nodeFilterHome !== 'all') {
    list = list.filter(n => n.home_id == nodeFilterHome);
  }

  // Room filter
  if (nodeFilterRoom !== 'all') {
    list = list.filter(n => (n.room || '').toLowerCase() === nodeFilterRoom.toLowerCase());
  }

  // Signal filter
  if (nodeFilterSignal === 'strong') {
    list = list.filter(n => (n.rssi || -55) >= -60);
  } else if (nodeFilterSignal === 'medium') {
    list = list.filter(n => (n.rssi || -55) < -60 && (n.rssi || -55) >= -75);
  } else if (nodeFilterSignal === 'weak') {
    list = list.filter(n => (n.rssi || -55) < -75);
  }

  // Sort
  list.sort((a, b) => {
    if (nodeSortBy === 'ip') return (a.ip_address || '').localeCompare(b.ip_address || '');
    if (nodeSortBy === 'signal') return (b.rssi || -99) - (a.rssi || -99);
    if (nodeSortBy === 'status') return (b.is_online ? 1 : 0) - (a.is_online ? 1 : 0);
    return (a.name || a.node_id || '').localeCompare(b.name || b.node_id || '');
  });

  return list;
}

function handleEnhancedNodeSearch(val) {
  nodeFilterKeyword = val;
  updateNodesTable();
}

function handleNodeStatusFilter(val) {
  nodeFilterStatus = val;
  updateNodesTable();
}

function handleNodeHwFilter(val) {
  nodeFilterHw = val;
  updateNodesTable();
}

function handleNodeHomeFilter(val) {
  nodeFilterHome = val;
  updateNodesTable();
}

function handleNodeRoomFilter(val) {
  nodeFilterRoom = val;
  updateNodesTable();
}

function handleNodeSignalFilter(val) {
  nodeFilterSignal = val;
  updateNodesTable();
}

function handleNodeSort(val) {
  nodeSortBy = val;
  updateNodesTable();
}

function updateNodesTable() {
  const tbody = document.getElementById("devices-table-body");
  if (tbody) tbody.innerHTML = renderDevicesRows(getFilteredNodesList());
}

function renderDevicesRows(nodes) {
  if (nodes.length === 0) {
    return '<tr><td colspan="8" style="text-align: center; color: #64748b; padding: 30px;">No matching devices found in fleet.</td></tr>';
  }

  return nodes.map((n, idx) => {
    let typeClass = 'type-badge-esp8266';
    let typeLabel = 'ESP8266';
    const hw = (n.hardware_type || n.name || '').toLowerCase();
    if (hw.includes('esp-01') || hw.includes('esp01')) {
      typeClass = 'type-badge-esp01';
      typeLabel = 'ESP-01';
    } else if (hw.includes('esp32')) {
      typeClass = 'type-badge-esp32';
      typeLabel = 'ESP32';
    } else if (hw.includes('breaker') || n.node_id.includes('30487D')) {
      typeClass = 'type-badge-esp8266';
      typeLabel = 'Tuya Breaker';
    } else if (hw.includes('sensor')) {
      typeClass = 'type-badge-esp32';
      typeLabel = 'Sensor Node';
    }

    const isBreaker = (n.node_id || '').includes('30487D') || hw.includes('breaker');
    const isOnline = Boolean(n.is_online ?? n.isOnline ?? (n.status && n.status.toLowerCase() === 'online'));
    const rssi = n.rssi != null ? n.rssi : -52;
    const signalColor = rssi >= -60 ? '#10b981' : (rssi >= -75 ? '#f59e0b' : '#ef4444');
    const nodeIp = n.ip_address || n.ip || '';

    return `
      <tr>
        <td style="color: #64748b; font-weight: 500;">${idx + 1}</td>
        <td>
          <span style="font-weight: 600; color: #ffffff; cursor: pointer;" onclick="showNodeInfoModal('${n.node_id}')">${escapeHtml(n.name || n.node_id)}</span>
          <br><small style="color: #64748b; font-family: monospace;">${escapeHtml(n.node_id)}</small>
        </td>
        <td><span class="device-type-badge ${typeClass}">${typeLabel}</span></td>
        <td>
          ${nodeIp ? `
            <a href="http://${escapeHtml(nodeIp)}" target="_blank" style="color: #38bdf8; text-decoration: underline; font-family: monospace; font-size: 13px;" title="Visit Device Web Portal">
              http://${escapeHtml(nodeIp)} ↗
            </a>
          ` : '<span style="color: #64748b;">N/A</span>'}
        </td>
        <td style="color: #94a3b8;">${escapeHtml(n.room || n.room_name || 'General')}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="color: ${signalColor};">📶</span>
            <span style="color: ${signalColor}; font-weight: 600; font-size: 12px;">${rssi} dBm</span>
          </div>
        </td>
        <td>
          <span class="${isOnline ? 'status-pill-online' : 'status-pill-offline'}">
            ${isOnline ? '● Online' : '○ Offline'}
          </span>
        </td>
        <td style="text-align: right;">
          <div style="display: flex; gap: 6px; justify-content: flex-end;">
            ${nodeIp ? `<button class="btn-action-icon" title="Visit Device Web Portal" onclick="window.open('http://${escapeHtml(nodeIp)}', '_blank')">🌐</button>` : ''}
            <button class="btn-action-icon" title="Assign to Room" onclick="showAssignNodeModal('${n.node_id}')">🚪</button>
            <button class="btn-action-icon" title="Edit Device Settings" onclick="showNodeSettingsModal('${n.node_id}')">✏️</button>
            <button class="btn-action-icon" title="Device Details & Diagnostics" onclick="showNodeInfoModal('${n.node_id}')">ℹ️</button>
            <button class="btn-action-icon" title="Browse LittleFS Files" onclick="selectedFsNodeId = '${n.node_id}'; switchView('littlefs');">📁</button>
            ${!isBreaker ? `
              <button class="btn-action-icon" title="Hardware Serial Logs" onclick="showNodeLogsModal('${n.node_id}')">📜</button>
              <button class="btn-action-icon" title="IR Remote & Code Learner" onclick="showNodeIrModal('${n.node_id}')">📡</button>
            ` : ''}
            <button class="btn-action-icon" title="Ping Device" onclick="pingNode('${n.node_id}')">⚡</button>
            <button class="btn-action-icon" style="color: #ef4444; border-color: rgba(239, 68, 68, 0.4); background: rgba(239, 68, 68, 0.1);" title="Delete Device from Fleet" onclick="confirmDeleteNode('${n.node_id}', '${escapeHtml(n.name || n.node_id)}')">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// --------------------------------------------------------------------------
// 🏠 & 🚪 CASCADING HOME & ROOM DROPDOWN HELPERS
// --------------------------------------------------------------------------
function getRoomOptionsForHomeHtml(homeId, selectedValue = null, rooms = null) {
  const allRooms = rooms || fleetData.rooms || cachedRoomsList || [];
  const targetHomeId = Number(homeId);
  const homeRooms = allRooms.filter(r => Number(r.home_id) === targetHomeId);

  const isSel = (val) => selectedValue != null && String(val).toLowerCase() === String(selectedValue).toLowerCase();

  let html = `
    <optgroup label="⚡ Home Shared / Common Utilities">
      <option value="common_general" ${isSel('common_general') || isSel('General') || isSel('Whole Property') ? 'selected' : ''}>⚡ General (Whole Property)</option>
      <option value="common_mains" ${isSel('common_mains') || isSel('Mains') || isSel('Mains Distribution Panel') ? 'selected' : ''}>🔌 Mains Distribution Panel (DB)</option>
      <option value="common_first_floor" ${isSel('common_first_floor') || isSel('1st Floor Common') ? 'selected' : ''}>🏢 1st Floor Common Corridor</option>
      <option value="common_outdoor" ${isSel('common_outdoor') || isSel('Outdoor Common') ? 'selected' : ''}>🌳 Outdoor / Gate Common</option>
    </optgroup>
  `;

  if (homeRooms.length > 0) {
    html += `
      <optgroup label="🛋️ Private Rooms in this Home">
        ${homeRooms.map(r => `
          <option value="${r.id}" ${isSel(r.id) || isSel(r.name) ? 'selected' : ''}>
            ${escapeHtml(r.name)} (${escapeHtml(r.floor || 'Ground')} Floor)
          </option>
        `).join('')}
      </optgroup>
    `;
  } else {
    html += `
      <optgroup label="🛋️ Private Rooms">
        <option value="" disabled>No private rooms yet in this home</option>
      </optgroup>
    `;
  }

  return html;
}
window.getRoomOptionsForHomeHtml = getRoomOptionsForHomeHtml;

function onAssignNodeHomeChange() {
  const homeSelect = document.getElementById("assign-target-home");
  const roomSelect = document.getElementById("assign-target-room");
  if (!homeSelect || !roomSelect) return;
  const homeId = Number(homeSelect.value);
  roomSelect.innerHTML = getRoomOptionsForHomeHtml(homeId, null, fleetData.rooms || cachedRoomsList);
}
window.onAssignNodeHomeChange = onAssignNodeHomeChange;

function onNodeConfigHomeChange() {
  const homeSelect = document.getElementById("config-node-home");
  const roomSelect = document.getElementById("config-node-room-select");
  if (!homeSelect || !roomSelect) return;
  const homeId = Number(homeSelect.value);
  roomSelect.innerHTML = getRoomOptionsForHomeHtml(homeId, null, fleetData.rooms || cachedRoomsList);
}
window.onNodeConfigHomeChange = onNodeConfigHomeChange;

function onAddNodeHomeChange() {
  const homeSelect = document.getElementById("add-node-home");
  const roomSelect = document.getElementById("add-node-room");
  if (!homeSelect || !roomSelect) return;
  const homeId = Number(homeSelect.value);
  roomSelect.innerHTML = getRoomOptionsForHomeHtml(homeId, null, fleetData.rooms || cachedRoomsList);
}
window.onAddNodeHomeChange = onAddNodeHomeChange;

// --------------------------------------------------------------------------
// + ADD DEVICE / PROBE & REGISTER MODAL
// --------------------------------------------------------------------------
function showAddNodeModal(prefillIp = '', prefillName = '', prefillUser = 'admin', prefillPass = 'admin') {
  const homes = (fleetData.homes && fleetData.homes.length > 0) ? fleetData.homes : (cachedHomesList || []);
  const rooms = (fleetData.rooms && fleetData.rooms.length > 0) ? fleetData.rooms : (cachedRoomsList || []);
  const defaultHomeId = homes.length > 0 ? homes[0].id : 1;

  const html = `
    <div class="modal-content" style="max-width: 540px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 17px;">+ Register Fleet Node</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <p style="font-size: 12.5px; color: #94a3b8; margin: 0 0 16px 0; line-height: 1.5;">
        Enter the LAN IP and optional authentication credentials of your ESP8266 or ESP32 node. The server will probe its status, read configured channels, and register it in the central fleet.
      </p>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Node IP Address *</label>
        <input type="text" id="add-node-ip" class="settings-input" style="width: 100%;" placeholder="e.g. 192.168.1.103" value="${escapeHtml(prefillIp || '192.168.1.103')}">
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Friendly Device Name (Optional)</label>
        <input type="text" id="add-node-name" class="settings-input" style="width: 100%;" placeholder="e.g. Balcony Light Controller" value="${escapeHtml(prefillName)}">
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Target Property / Home</label>
          <select id="add-node-home" class="filter-select-enhanced" style="width: 100%;" onchange="onAddNodeHomeChange()">
            ${homes.map(h => `<option value="${h.id}">${escapeHtml(h.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="settings-field-label">Target Room / Utility</label>
          <select id="add-node-room" class="filter-select-enhanced" style="width: 100%;">
            ${getRoomOptionsForHomeHtml(defaultHomeId, 'common_general', rooms)}
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
        <div class="form-group">
          <label class="settings-field-label">Node Login User</label>
          <input type="text" id="add-node-user" class="settings-input" style="width: 100%;" value="${escapeHtml(prefillUser)}">
        </div>
        <div class="form-group">
          <label class="settings-field-label">Node Password</label>
          <input type="password" id="add-node-pass" class="settings-input" style="width: 100%;" value="${escapeHtml(prefillPass)}">
        </div>
      </div>

      <div id="add-node-status-box" style="display: none; font-size: 12.5px; padding: 10px; border-radius: 6px; margin-bottom: 14px;"></div>

      <div style="margin-bottom: 14px; padding: 10px 12px; background: rgba(56, 189, 248, 0.08); border: 1px dashed rgba(56, 189, 248, 0.3); border-radius: 8px; font-size: 12px; color: #94a3b8; display: flex; justify-content: space-between; align-items: center;">
        <span>💡 Need to restore a previously removed device?</span>
        <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px; background: #1e293b; color: #38bdf8;" onclick="closeModal(); showDeletedNodesModal();">View Deleted Devices</button>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" id="btn-submit-add-node" onclick="submitAddNode()">Probe & Register Node</button>
      </div>
    </div>
  `;
  openModal(html);
}
window.showAddNodeModal = showAddNodeModal;

async function submitAddNode() {
  const ip = document.getElementById("add-node-ip").value.trim();
  const name = document.getElementById("add-node-name").value.trim();
  const homeId = Number(document.getElementById("add-node-home").value);
  const roomVal = document.getElementById("add-node-room").value;
  const auth_username = document.getElementById("add-node-user").value.trim() || 'admin';
  const auth_password = document.getElementById("add-node-pass").value.trim() || 'admin';
  const statusBox = document.getElementById("add-node-status-box");
  const btn = document.getElementById("btn-submit-add-node");

  let roomName = 'General';
  let roomId = null;
  if (roomVal === 'common_general') roomName = 'General';
  else if (roomVal === 'common_mains') roomName = 'Mains';
  else if (roomVal === 'common_first_floor') roomName = '1st Floor Common';
  else if (roomVal === 'common_outdoor') roomName = 'Outdoor Common';
  else {
    roomId = Number(roomVal);
    const roomObj = (fleetData.rooms || cachedRoomsList || []).find(r => r.id === roomId);
    if (roomObj) roomName = roomObj.name;
  }

  if (!ip) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = "Please enter a valid IP address.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Probing Node...";
  statusBox.style.display = "block";
  statusBox.style.background = "rgba(56, 189, 248, 0.15)";
  statusBox.style.color = "#38bdf8";
  statusBox.textContent = `Connecting to http://${ip}/api/status...`;

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip, name, room: roomName, homeId, roomId, auth_username, auth_password })
    });
    const result = await res.json();

    if (result.success) {
      statusBox.style.background = "rgba(16, 185, 129, 0.15)";
      statusBox.style.color = "#10b981";
      statusBox.textContent = `Success: ${result.message || 'Node successfully registered in fleet!'}`;
      setTimeout(() => {
        closeModal();
        loadNodes();
      }, 1000);
    } else {
      btn.disabled = false;
      btn.textContent = "Probe & Register Node";
      statusBox.style.background = "rgba(239, 68, 68, 0.15)";
      statusBox.style.color = "#ef4444";
      statusBox.textContent = `Error: ${result.error || 'Failed to register node'}`;
    }
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Probe & Register Node";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = `Request error: ${err.message}`;
  }
}
window.submitAddNode = submitAddNode;

// --------------------------------------------------------------------------
// 🗑️ DELETE DEVICE / NODE
// --------------------------------------------------------------------------
async function confirmDeleteNode(nodeId, nodeName) {
  const displayName = nodeName || nodeId;
  const ok = confirm(`Are you sure you want to delete device "${displayName}" (${nodeId}) from the fleet?\n\n• This will remove the device, its associated relay channels, and telemetry from the Relay Server.\n• If required in the future, you can easily re-add it using "+ Add Device".\n\nProceed with deletion?`);
  if (!ok) return;

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}`, {
      method: "DELETE"
    });
    const result = await res.json();
    if (result.success !== false) {
      if (typeof showToast === 'function') {
        showToast(`Device "${displayName}" successfully removed from fleet`, 'success', 'DEVICES', 'Device Deleted');
      } else {
        alert(`Device "${displayName}" successfully removed from fleet.`);
      }

      // Optimistically remove from in-memory fleet caches
      if (typeof fleetData !== 'undefined' && fleetData.nodes) {
        fleetData.nodes = fleetData.nodes.filter(n => n.node_id !== nodeId);
      }
      if (typeof allFleetNodes !== 'undefined') {
        allFleetNodes = allFleetNodes.filter(n => n.node_id !== nodeId);
      }
      if (typeof dashFleetNodes !== 'undefined') {
        dashFleetNodes = dashFleetNodes.filter(n => n.node_id !== nodeId);
      }
      if (typeof fleetData !== 'undefined' && fleetData.relays) {
        fleetData.relays = fleetData.relays.filter(r => r.node_id !== nodeId);
      }
      if (typeof dashFleetRelays !== 'undefined') {
        dashFleetRelays = dashFleetRelays.filter(r => r.node_id !== nodeId);
      }

      closeModal();
      loadNodes();
      if (typeof loadRelays === 'function') loadRelays();
      if (typeof loadOverview === 'function') loadOverview();
    } else {
      alert('Failed to delete device: ' + (result.error || result.message || 'Unknown error'));
    }
  } catch (err) {
    alert('Error deleting device: ' + err.message);
  }
}
window.confirmDeleteNode = confirmDeleteNode;

// --------------------------------------------------------------------------
// 🗑️ DELETED & ARCHIVED FLEET DEVICES MODAL
// --------------------------------------------------------------------------
async function showDeletedNodesModal() {
  let deletedList = [];
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/deleted`);
    const data = await res.json();
    deletedList = data.deletedNodes || [];
  } catch (err) {
    console.error("Failed to load deleted nodes:", err);
  }

  const nowEpoch = Date.now() / 1000;

  const html = `
    <div class="modal-content" style="max-width: 680px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <h3 style="margin: 0; color: #fff; font-size: 17px;">🗑️ Deleted & Inactive Devices</h3>
          <span style="background: rgba(239, 68, 68, 0.2); color: #ef4444; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 10px;">${deletedList.length} Archived</span>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <p style="font-size: 12.5px; color: #94a3b8; margin: 0 0 16px 0; line-height: 1.5;">
        These devices were previously removed from the fleet. Their telemetry is ignored so they do not auto-reconnect. 
        You can re-add or restore any device below at any time to bring it back into the active fleet.
      </p>

      ${deletedList.length === 0 ? `
        <div style="text-align: center; padding: 40px 20px; color: #64748b; background: rgba(30, 41, 59, 0.4); border-radius: 10px; border: 1px dashed #334155;">
          <div style="font-size: 32px; margin-bottom: 10px;">✨</div>
          <div style="font-weight: 600; color: #94a3b8; margin-bottom: 4px;">No Deleted Devices</div>
          <div style="font-size: 12px;">All discovered fleet nodes are currently active.</div>
        </div>
      ` : `
        <div style="max-height: 380px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding-right: 4px;">
          ${deletedList.map(item => {
            const isAliveOnLan = item.last_seen_epoch && (nowEpoch - item.last_seen_epoch < 90);
            const deletedDateStr = item.deleted_at ? new Date(item.deleted_at * 1000).toLocaleString() : 'Recently';
            return `
              <div style="background: rgba(30, 41, 59, 0.6); border: 1px solid #1e293b; border-radius: 10px; padding: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px;">
                <div style="flex: 1;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-weight: 600; color: #ffffff; font-size: 14px;">${escapeHtml(item.name || item.node_id)}</span>
                    <span style="font-size: 10px; font-weight: 600; background: #334155; color: #cbd5e1; padding: 2px 6px; border-radius: 4px;">${escapeHtml(item.hardware_type || 'ESP8266')}</span>
                  </div>
                  <div style="font-size: 11.5px; color: #64748b; font-family: monospace; margin-top: 3px;">
                    ${escapeHtml(item.node_id)} ${item.ip_address ? `• IP: ${escapeHtml(item.ip_address)}` : ''}
                  </div>
                  <div style="display: flex; align-items: center; gap: 12px; margin-top: 6px; font-size: 11.5px;">
                    <span style="color: #94a3b8;">Removed: ${deletedDateStr}</span>
                    ${isAliveOnLan ? `
                      <span style="color: #10b981; font-weight: 600;">● Active on LAN (Heard recently)</span>
                    ` : `
                      <span style="color: #64748b;">○ Offline</span>
                    `}
                  </div>
                </div>
                <div>
                  <button class="btn btn-primary" style="background: #10b981; color: #ffffff; border: none; font-size: 12px; font-weight: 600; padding: 7px 14px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 6px;" onclick="restoreDeletedNode('${item.node_id}', '${escapeHtml(item.name || item.node_id)}')">
                    <span>➕ Re-Add Device</span>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}

      <div style="display: flex; justify-content: flex-end; padding-top: 16px; margin-top: 16px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;
  openModal(html);
}
window.showDeletedNodesModal = showDeletedNodesModal;

async function restoreDeletedNode(nodeId, nodeName) {
  const displayName = nodeName || nodeId;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/restore`, {
      method: "POST"
    });
    const result = await res.json();
    if (result.success) {
      alert(result.message || `Device '${displayName}' restored to active fleet!`);
      closeModal();
      loadNodes();
      if (typeof loadRelays === 'function') loadRelays();
    } else {
      alert("Error restoring device: " + (result.error || "Unknown error"));
    }
  } catch (err) {
    alert("Request failed: " + err.message);
  }
}
window.restoreDeletedNode = restoreDeletedNode;


// --------------------------------------------------------------------------
// 🚪 ASSIGN NODE TO ROOM MODAL
// --------------------------------------------------------------------------
async function showAssignNodeModal(nodeId) {
  try {
    const [homesRes, roomsRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/homes`),
      fetchWithAuth(`${API_BASE}/rooms`)
    ]);
    const homesData = await homesRes.json();
    const roomsData = await roomsRes.json();
    const homes = homesData.homes || [];
    const rooms = roomsData.rooms || [];

    // Sync in-memory caches
    cachedHomesList = homes;
    cachedRoomsList = rooms;
    fleetData.homes = homes;
    fleetData.rooms = rooms;

    const node = (fleetData.nodes || []).find(n => n.node_id === nodeId) || { node_id: nodeId };
    const selectedHomeId = node.home_id || (homes.length > 0 ? homes[0].id : 1);

    let selectedRoomVal = node.room_id || null;
    if (!selectedRoomVal) {
      if (node.room === 'Mains' || node.room === 'Mains Distribution Panel') selectedRoomVal = 'common_mains';
      else if (node.room === '1st Floor Common') selectedRoomVal = 'common_first_floor';
      else if (node.room === 'Outdoor Common') selectedRoomVal = 'common_outdoor';
      else if (node.room === 'General') selectedRoomVal = 'common_general';
      else selectedRoomVal = node.room || 'common_general';
    }

    const html = `
      <div class="modal-content" style="max-width: 500px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
          <h3 style="margin: 0; color: #fff; font-size: 16px;">🚪 Assign Node to Property & Room</h3>
          <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
        </div>

        <p style="font-size: 13px; color: #94a3b8; margin: 0 0 16px 0; line-height: 1.5;">
          Assign controller <strong style="color: #fff;">${escapeHtml(node.name || node.node_id)}</strong> (<code style="color: #38bdf8;">${nodeId}</code>) to a Property and Room partition or shared utility.
        </p>

        <div class="form-group" style="margin-bottom: 12px;">
          <label class="settings-field-label">Target Property / Home *</label>
          <select id="assign-target-home" class="filter-select-enhanced" style="width: 100%;" onchange="onAssignNodeHomeChange()">
            ${homes.map(h => `<option value="${h.id}" ${h.id === selectedHomeId ? 'selected' : ''}>${escapeHtml(h.name)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group" style="margin-bottom: 16px;">
          <label class="settings-field-label">Target Room / Shared Utility *</label>
          <select id="assign-target-room" class="filter-select-enhanced" style="width: 100%;">
            ${getRoomOptionsForHomeHtml(selectedHomeId, selectedRoomVal, rooms)}
          </select>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
          <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button class="btn-save-settings" onclick="submitAssignNode('${nodeId}')">Assign Node</button>
        </div>
      </div>
    `;
    openModal(html);
  } catch (err) {
    alert("Error loading assignment options: " + err.message);
  }
}
window.showAssignNodeModal = showAssignNodeModal;

async function submitAssignNode(nodeId) {
  const homeId = Number(document.getElementById("assign-target-home").value);
  const roomVal = document.getElementById("assign-target-room").value;

  if (!homeId || !roomVal) {
    alert("Please select both a target Home and Room");
    return;
  }

  let roomId = null;
  let targetRoom = 'General';
  let isCommon = false;

  if (roomVal === 'common_general') {
    isCommon = true;
    targetRoom = 'General';
  } else if (roomVal === 'common_mains') {
    isCommon = true;
    targetRoom = 'Mains';
  } else if (roomVal === 'common_first_floor') {
    isCommon = true;
    targetRoom = '1st Floor Common';
  } else if (roomVal === 'common_outdoor') {
    isCommon = true;
    targetRoom = 'Outdoor Common';
  } else {
    roomId = Number(roomVal);
    const roomObj = (cachedRoomsList || fleetData.rooms || []).find(r => r.id === roomId);
    targetRoom = roomObj ? roomObj.name : 'Room';
    isCommon = false;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homeId, roomId, isCommon, targetRoom })
    });
    const data = await res.json();
    if (data.success) {
      alert(`Node successfully assigned to ${data.node?.room_name || targetRoom || 'Room'}!`);
      closeModal();
      loadNodes();
    } else {
      alert("Assignment failed: " + (data.error || "Unknown error"));
    }
  } catch (err) {
    alert("Assign request error: " + err.message);
  }
}
window.submitAssignNode = submitAssignNode;

// --------------------------------------------------------------------------
// ✏️ EDIT NODE SETTINGS MODAL
// --------------------------------------------------------------------------
async function showNodeSettingsModal(nodeId) {
  try {
    if (!fleetData.homes || fleetData.homes.length === 0 || !fleetData.rooms || fleetData.rooms.length === 0) {
      const [homesRes, roomsRes] = await Promise.all([
        fetchWithAuth(`${API_BASE}/homes`),
        fetchWithAuth(`${API_BASE}/rooms`)
      ]);
      const homesData = await homesRes.json();
      const roomsData = await roomsRes.json();
      fleetData.homes = homesData.homes || [];
      fleetData.rooms = roomsData.rooms || [];
      cachedHomesList = fleetData.homes;
      cachedRoomsList = fleetData.rooms;
    }
  } catch (_) {}

  const homes = (fleetData.homes && fleetData.homes.length > 0) ? fleetData.homes : (cachedHomesList || []);
  const rooms = (fleetData.rooms && fleetData.rooms.length > 0) ? fleetData.rooms : (cachedRoomsList || []);

  const node = (fleetData.nodes || []).find(n => n.node_id === nodeId) || { node_id: nodeId };
  const selectedHomeId = node.home_id || (homes.length > 0 ? homes[0].id : 1);

  let selectedRoomVal = node.room_id || null;
  if (!selectedRoomVal) {
    if (node.room === 'Mains' || node.room === 'Mains Distribution Panel') selectedRoomVal = 'common_mains';
    else if (node.room === '1st Floor Common') selectedRoomVal = 'common_first_floor';
    else if (node.room === 'Outdoor Common') selectedRoomVal = 'common_outdoor';
    else if (node.room === 'General') selectedRoomVal = 'common_general';
    else selectedRoomVal = node.room || 'common_general';
  }

  const html = `
    <div class="modal-content" style="max-width: 520px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">Configure Device: ${escapeHtml(node.name || node.node_id)}</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Device Name</label>
        <input type="text" id="config-node-name" class="settings-input" style="width: 100%;" value="${escapeHtml(node.name || node.node_id)}">
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Device IP Address</label>
        <input type="text" id="config-node-ip" class="settings-input" style="width: 100%; font-family: monospace;" value="${escapeHtml(node.ip_address || node.ip || '')}">
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Target Property / Home</label>
          <select id="config-node-home" class="filter-select-enhanced" style="width: 100%;" onchange="onNodeConfigHomeChange()">
            ${homes.map(h => `<option value="${h.id}" ${h.id === selectedHomeId ? 'selected' : ''}>${escapeHtml(h.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="settings-field-label">Assigned Room / Utility</label>
          <select id="config-node-room-select" class="filter-select-enhanced" style="width: 100%;">
            ${getRoomOptionsForHomeHtml(selectedHomeId, selectedRoomVal, rooms)}
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
        <div class="form-group">
          <label class="settings-field-label">Auth Username</label>
          <input type="text" id="config-node-user" class="settings-input" style="width: 100%;" value="${escapeHtml(node.auth_username || 'admin')}">
        </div>
        <div class="form-group">
          <label class="settings-field-label">Auth Password</label>
          <input type="password" id="config-node-pass" class="settings-input" style="width: 100%;" value="${escapeHtml(node.auth_password || 'admin')}">
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button type="button" class="btn btn-danger" style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.4); color: #ef4444; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer;" onclick="confirmDeleteNode('${nodeId}', '${escapeHtml(node.name || nodeId)}')">🗑️ Delete Device</button>
        <div style="display: flex; gap: 10px;">
          <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button class="btn-save-settings" onclick="saveNodeSettings('${nodeId}')">Save Changes</button>
        </div>
      </div>
    </div>
  `;
  openModal(html);
}
window.showNodeSettingsModal = showNodeSettingsModal;

async function saveNodeSettings(nodeId) {
  const name = document.getElementById("config-node-name").value.trim();
  const ip = document.getElementById("config-node-ip").value.trim();
  const home_id = Number(document.getElementById("config-node-home").value);
  const roomVal = document.getElementById("config-node-room-select").value;
  const auth_username = document.getElementById("config-node-user").value.trim();
  const auth_password = document.getElementById("config-node-pass").value.trim();

  let room = 'General';
  let room_id = null;
  if (roomVal === 'common_general') room = 'General';
  else if (roomVal === 'common_mains') room = 'Mains';
  else if (roomVal === 'common_first_floor') room = '1st Floor Common';
  else if (roomVal === 'common_outdoor') room = 'Outdoor Common';
  else {
    room_id = Number(roomVal);
    const roomObj = (fleetData.rooms || cachedRoomsList || []).find(r => r.id === room_id);
    if (roomObj) room = roomObj.name;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, ip, room, home_id, room_id, auth_username, auth_password })
    });
    const data = await res.json();
    alert(data.message || 'Device settings updated successfully');
    closeModal();
    loadNodes();
    if (typeof loadRelays === 'function') loadRelays();
  } catch (err) {
    alert("Failed to save device settings: " + err.message);
  }
}
window.saveNodeSettings = saveNodeSettings;

// --------------------------------------------------------------------------
// ℹ️ DEVICE DETAILS & DIAGNOSTICS MODAL
// --------------------------------------------------------------------------
async function showNodeInfoModal(nodeId) {
  let node = (fleetData.nodes || []).find(n => n.node_id === nodeId) || { node_id: nodeId };
  let channels = (fleetData.relays || []).filter(r => r.node_id === nodeId);
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}`);
    if (res.ok) {
      const data = await res.json();
      if (data.node) node = { ...node, ...data.node };
      else node = { ...node, ...data };
      if (Array.isArray(data.relays) && data.relays.length > 0) {
        channels = data.relays;
      } else if (Array.isArray(data.channels) && data.channels.length > 0) {
        channels = data.channels;
      }
    }
  } catch (e) {}

  if (channels.length === 0 && Array.isArray(node.channels) && node.channels.length > 0) {
    channels = node.channels;
  }
  const isOnline = Boolean(node.is_online);
  const nodeIp = node.ip_address || node.ip || '';
  const isBreaker = nodeId.includes('30487D') || (node.hardware_type || '').includes('Breaker');

  const html = `
    <div class="modal-content" style="max-width: 720px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 14px; margin-bottom: 18px;">
        <div>
          <h3 style="margin: 0; color: #fff; font-size: 17px; display: flex; align-items: center; gap: 8px;">
            <span>${escapeHtml(node.name || node.node_id)}</span>
            <span class="${isOnline ? 'status-pill-online' : 'status-pill-offline'}" style="font-size: 11px;">
              ${isOnline ? 'Online' : 'Offline'}
            </span>
          </h3>
          <span style="color: #64748b; font-size: 12px; font-family: monospace;">ID: ${node.node_id}</span>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <!-- Specs Grid -->
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; background: #090e1a; padding: 14px 16px; border-radius: 10px; border: 1px solid rgba(56, 189, 248, 0.1); margin-bottom: 14px;">
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Hardware:</strong> <span style="color: #fff;">${escapeHtml(node.hardware_type || 'ESP8266')}</span></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>IP Address:</strong> <a href="http://${escapeHtml(nodeIp)}" target="_blank" style="color: #38bdf8; font-family: monospace; text-decoration: underline;">${nodeIp || 'N/A'} ↗</a></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>MAC Address:</strong> <span style="color: #cbd5e1; font-family: monospace;">${node.mac_address || node.mac || 'N/A'}</span></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Signal (RSSI):</strong> <span style="color: #10b981; font-weight: 600;">📶 ${node.rssi || -52} dBm</span></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Assigned Room:</strong> <span style="color: #fff;">${escapeHtml(node.room || node.room_name || 'General')}</span></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Uptime:</strong> <span style="color: #fff;">${formatUptime(node.uptime_sec)}</span></div>
      </div>

      <!-- Security & Hardware Integration Bar -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #090e1a; padding: 12px 16px; border-radius: 10px; border: 1px solid #1e293b; margin-bottom: 16px;">
        <div style="display: flex; flex-direction: column; gap: 6px;">
          <div style="font-size: 11.5px; color: #94a3b8; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">🔐 Dual-Auth Fleet Pairing</div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
            <div>
              ${node.is_paired ? `
                <span class="status-pill-online" style="font-size: 11px;">🔒 Paired & Key Active</span>
              ` : `
                <span class="status-pill-offline" style="font-size: 11px;">🔓 Unpaired (Open Auth)</span>
              `}
            </div>
            ${!isBreaker ? `
              <div>
                ${node.is_paired ? `
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px; color: #f87171;" onclick="handleUnpairNode('${node.node_id}')">Unpair</button>
                ` : `
                  <button class="btn btn-primary" style="font-size: 11px; padding: 2px 8px;" onclick="handlePairNode('${node.node_id}')">🔑 Pair Node</button>
                `}
              </div>
            ` : '<span style="font-size: 11px; color: #64748b;">Not required</span>'}
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 6px;">
          <div style="font-size: 11.5px; color: #94a3b8; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">🔌 I2C & PCF8574 Expansion</div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
            <div>
              ${node.pcf8574_detected ? `
                <span style="color: #10b981; font-size: 11.5px; font-weight: 600;">PCF8574 (${escapeHtml(node.i2c_address || '0x20')})</span>
              ` : (node.i2c_enabled ? `
                <span style="color: #38bdf8; font-size: 11.5px;">I2C Active</span>
              ` : `
                <span style="color: #64748b; font-size: 11.5px;">I2C Inactive</span>
              `)}
            </div>
            ${!isBreaker ? `
              <div style="display: flex; gap: 4px;">
                <button class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="handleScanI2c('${node.node_id}')">🔍 Scan</button>
                ${node.pcf8574_detected ? `
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px; color: #38bdf8; border-color: rgba(56,189,248,0.4);" title="Auto-map 8 Relay expansion channels" onclick="handleAutoProvisionPcf('${node.node_id}')">⚡ 8-CH</button>
                ` : ''}
              </div>
            ` : '<span style="font-size: 11px; color: #64748b;">Not required</span>'}
          </div>
        </div>
      </div>

      <!-- Channel Pinout List -->
      <h4 style="margin: 0 0 10px 0; color: #cbd5e1; font-size: 13.5px;">Configured Relay Channels (${channels.length})</h4>
      <div style="max-height: 160px; overflow-y: auto; background: #090e1a; border-radius: 8px; border: 1px solid #1e293b;">
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: left;">
          <thead>
            <tr style="border-bottom: 1px solid #1e293b; color: #64748b;">
              <th style="padding: 8px 12px;">CH #</th>
              <th style="padding: 8px 12px;">Name</th>
              <th style="padding: 8px 12px;">GPIO Pin</th>
              <th style="padding: 8px 12px;">State</th>
              <th style="padding: 8px 12px; text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${channels.length === 0 ? '<tr><td colspan="5" style="padding: 12px; text-align: center; color: #64748b;">No channels configured.</td></tr>' : channels.map(c => {
              const chNum = c.channel_id != null ? c.channel_id : c.id;
              const isChOn = c.current_state === 1 || c.state === true || c.state === 1;
              return `
              <tr style="border-bottom: 1px solid rgba(255,255,255,0.03);">
                <td style="padding: 8px 12px; color: #38bdf8; font-weight: 600;">CH${chNum}</td>
                <td style="padding: 8px 12px; color: #fff;">${escapeHtml(c.name)}</td>
                <td style="padding: 8px 12px;"><span class="gpio-badge">GPIO ${c.pin != null ? c.pin : chNum}</span></td>
                <td style="padding: 8px 12px;">
                  <span style="color: ${isChOn ? '#10b981' : '#ef4444'}; font-weight: 600;">
                    ${isChOn ? 'ON' : 'OFF'}
                  </span>
                </td>
                <td style="padding: 8px 12px; text-align: right;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="toggleRelay('${c.node_id || nodeId}', ${chNum}, ${!isChOn}); setTimeout(() => showNodeInfoModal('${nodeId}'), 300);">
                    Toggle
                  </button>
                </td>
              </tr>
            `;}).join('')}
          </tbody>
        </table>
      </div>

      <!-- Action Buttons -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 18px; padding-top: 14px; border-top: 1px solid #1e293b; flex-wrap: wrap; gap: 8px;">
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          ${nodeIp ? `<button class="btn-neutral-action" onclick="window.open('http://${escapeHtml(nodeIp)}', '_blank')">🌐 Visit Device</button>` : ''}
          <button class="btn-neutral-action" onclick="closeModal(); showAssignNodeModal('${node.node_id}')">🚪 Assign Room</button>
          <button class="btn-neutral-action" onclick="pingNode('${node.node_id}')">⚡ Ping</button>
          <button class="btn-neutral-action" onclick="syncPinsWithHardware('${node.node_id}')">🔄 Sync Pins</button>
          <button class="btn-neutral-action" onclick="closeModal(); selectedFsNodeId = '${node.node_id}'; switchView('littlefs');">📁 LittleFS Files</button>
          ${!isBreaker ? `
            <button class="btn-neutral-action" style="color: #38bdf8; border-color: rgba(56,189,248,0.3);" onclick="showNodeLogsModal('${node.node_id}')">📜 Hardware Logs</button>
            <button class="btn-neutral-action" style="color: #a78bfa; border-color: rgba(167,139,250,0.3);" onclick="showNodeIrModal('${node.node_id}')">📡 IR Remote</button>
          ` : ''}
          <button class="btn-neutral-action" style="color: #ef4444; border-color: rgba(239,68,68,0.4); background: rgba(239,68,68,0.1);" onclick="closeModal(); confirmDeleteNode('${node.node_id}', '${escapeHtml(node.name || node.node_id)}')">🗑️ Delete</button>
        </div>
        <button class="btn btn-primary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;
  openModal(html);
}

// --------------------------------------------------------------------------
// PAIRING & I2C HANDLERS
// --------------------------------------------------------------------------
async function handlePairNode(nodeId) {
  if (!confirm(`Pair node '${nodeId}' with a permanent server key? This will authenticate all future control requests.`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/pair`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to pair node');
    alert(`Node paired successfully!\nServer Key: ${data.serverKey}`);
    await loadNodes();
    showNodeInfoModal(nodeId);
  } catch (err) {
    alert('Pairing error: ' + err.message);
  }
}

async function handleUnpairNode(nodeId) {
  if (!confirm(`Unpair node '${nodeId}'? This removes the server key from the node and central server.`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/unpair`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to unpair node');
    alert('Node unpaired successfully.');
    await loadNodes();
    showNodeInfoModal(nodeId);
  } catch (err) {
    alert('Unpair error: ' + err.message);
  }
}

async function handleScanI2c(nodeId) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/i2c/scan`);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'I2C scan failed');
    if (data.count === 0) {
      alert(`I2C Bus Scan Complete on ${nodeId}:\nNo I2C devices detected on SDA/SCL pins.`);
    } else {
      const devList = (data.devices || []).map(d => `• Address: ${d.hex} (${d.address}) - Type: ${d.type || 'Unknown'}`).join('\n');
      alert(`I2C Bus Scan Complete on ${nodeId}:\nFound ${data.count} device(s):\n${devList}\n\nPCF8574 Expander Detected: ${data.pcfDetected ? 'YES (' + data.pcfAddress + ')' : 'NO'}`);
    }
    await loadNodes();
    showNodeInfoModal(nodeId);
  } catch (err) {
    alert('I2C scan error: ' + err.message);
  }
}

async function handleAutoProvisionPcf(nodeId) {
  if (!confirm(`Auto-generate 8 Relay expansion channels for PCF8574 on node '${nodeId}'? This will automatically map GPIO pins 100-107 into the fleet and pin matrix.`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/i2c/auto-channels`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Auto-provision failed');
    alert('Successfully generated 8 PCF8574 expansion channels and synchronized pin matrix!');
    await loadNodes();
    showNodeInfoModal(nodeId);
  } catch (err) {
    alert('Auto-provision error: ' + err.message);
  }
}

// --------------------------------------------------------------------------
// HARDWARE SERIAL LOGS VIEWER
// --------------------------------------------------------------------------
async function showNodeLogsModal(nodeId) {
  const node = (fleetData.nodes || []).find(n => n.node_id === nodeId) || { node_id: nodeId };
  const html = `
    <div class="modal-content" style="max-width: 780px; width: 90%; background: #0b1120; border: 1px solid #1e293b; border-radius: 14px; padding: 22px; box-shadow: 0 10px 30px rgba(0,0,0,0.6);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 14px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px; display: flex; align-items: center; gap: 8px;">
          <span>📜 Hardware Serial Logs: ${escapeHtml(node.name || nodeId)}</span>
        </h3>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="refreshNodeLogs('${nodeId}')">🔄 Refresh</button>
          <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
        </div>
      </div>
      <div id="node-logs-container" style="background: #020617; border: 1px solid #1e293b; border-radius: 8px; padding: 14px; height: 350px; overflow-y: auto; font-family: monospace; font-size: 12px; line-height: 1.6; color: #cbd5e1;">
        <div style="color: #64748b;">Loading hardware logs from node...</div>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; padding-top: 10px; border-top: 1px solid #1e293b;">
        <span style="font-size: 11px; color: #64748b;">Source: Microcontroller RAM circular log buffer (/api/logs)</span>
        <button class="btn btn-primary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;
  openModal(html);
  await refreshNodeLogs(nodeId);
}

async function refreshNodeLogs(nodeId) {
  const container = document.getElementById("node-logs-container");
  if (!container) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/hardware-logs`);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to fetch hardware logs');
    const logs = data.logs || [];
    if (logs.length === 0) {
      container.innerHTML = '<div style="color: #64748b; text-align: center; padding: 40px 0;">No log entries recorded yet in microcontroller memory.</div>';
      return;
    }
    container.innerHTML = logs.map(l => {
      const up = l.uptimeMs != null ? `[+${(l.uptimeMs / 1000).toFixed(2)}s]` : (l.time || '');
      const msg = escapeHtml(l.msg || l.message || JSON.stringify(l));
      let color = '#cbd5e1';
      if (msg.includes('ERR') || msg.includes('fail') || msg.includes('error')) color = '#f87171';
      else if (msg.includes('WARN')) color = '#fbbf24';
      else if (msg.includes('OK') || msg.includes('started') || msg.includes('paired')) color = '#34d399';
      return `<div style="display: flex; gap: 8px;"><span style="color: #64748b; user-select: none;">${escapeHtml(up)}</span><span style="color: ${color};">${msg}</span></div>`;
    }).join('');
    container.scrollTop = container.scrollHeight;
  } catch (err) {
    container.innerHTML = `<div style="color: #ef4444;">Error reading hardware logs: ${escapeHtml(err.message)}</div>`;
  }
}

// --------------------------------------------------------------------------
// INFRARED (IR) CONTROLLER & LEARNER
// --------------------------------------------------------------------------
let irTrainingTimer = null;
// Shared via core/state.js & window.capturedIrData

function stopIrTrainingTimer() {
  if (irTrainingTimer) {
    clearInterval(irTrainingTimer);
    irTrainingTimer = null;
  }
}

async function showNodeIrModal(nodeId) {
  const node = (fleetData.nodes || []).find(n => n.node_id === nodeId) || { node_id: nodeId };
  const html = `
    <div class="modal-content" style="max-width: 680px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 22px; box-shadow: 0 10px 30px rgba(0,0,0,0.6);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px; display: flex; align-items: center; gap: 8px;">
          <span>📡 Infrared (IR) Controller & Learner</span>
          <span style="font-size: 11px; color: #38bdf8; font-weight: normal;">${escapeHtml(node.name || nodeId)}</span>
        </h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="stopIrTrainingTimer(); closeModal();">&times;</button>
      </div>

      <!-- Section 1: Direct Signal Blaster -->
      <div style="background: #090e1a; padding: 14px; border-radius: 10px; border: 1px solid #1e293b; margin-bottom: 16px;">
        <h4 style="margin: 0 0 10px 0; color: #cbd5e1; font-size: 13px; display: flex; align-items: center; gap: 6px;">
          <span>⚡ Direct IR Signal Blaster</span>
        </h4>
        <div style="display: grid; grid-template-columns: 1fr 2fr 1fr auto; gap: 8px; align-items: end;">
          <div>
            <label style="font-size: 11px; color: #94a3b8; display: block; margin-bottom: 4px;">Protocol</label>
            <select id="ir-blast-protocol" class="filter-select-enhanced" style="width: 100%; font-size: 12px; padding: 6px;">
              <option value="NEC">NEC</option>
              <option value="SONY">SONY</option>
              <option value="RC5">RC5</option>
              <option value="RC6">RC6</option>
              <option value="PANASONIC">PANASONIC</option>
              <option value="SAMSUNG">SAMSUNG</option>
              <option value="LG">LG</option>
            </select>
          </div>
          <div>
            <label style="font-size: 11px; color: #94a3b8; display: block; margin-bottom: 4px;">Hex Code (e.g. 0xFFA25D)</label>
            <input type="text" id="ir-blast-code" class="settings-input" style="width: 100%; font-size: 12px; padding: 6px; font-family: monospace;" placeholder="0xFFA25D" value="0xFFA25D">
          </div>
          <div>
            <label style="font-size: 11px; color: #94a3b8; display: block; margin-bottom: 4px;">Bits</label>
            <input type="number" id="ir-blast-bits" class="settings-input" style="width: 100%; font-size: 12px; padding: 6px;" value="32">
          </div>
          <div>
            <button class="btn btn-primary" style="font-size: 12px; padding: 7px 14px;" onclick="handleBlastIr('${nodeId}')">🚀 Blast</button>
          </div>
        </div>
      </div>

      <!-- Section 2: Hardware IR Code Learner -->
      <div style="background: #090e1a; padding: 14px; border-radius: 10px; border: 1px solid #1e293b; margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <h4 style="margin: 0; color: #cbd5e1; font-size: 13px;">🎯 Remote Code Learner (Train from Physical Remote)</h4>
          <button id="btn-start-ir-train" class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="handleStartIrTraining('${nodeId}')">🎯 Start Learning</button>
        </div>
        <div id="ir-train-status-box" style="background: #020617; border: 1px dashed #334155; border-radius: 8px; padding: 12px; text-align: center; color: #64748b; font-size: 12px;">
          Click "Start Learning" and aim any physical IR remote at the node's IR receiver pin.
        </div>
        <div id="ir-save-container" style="display: none; margin-top: 12px; gap: 8px; align-items: center;">
          <input type="text" id="ir-save-btn-name" class="settings-input" style="flex: 1; font-size: 12px; padding: 6px;" placeholder="Button Name (e.g. TV Power, AC Off)">
          <button class="btn btn-primary" style="font-size: 12px; padding: 6px 14px;" onclick="handleSaveLearnedButton('${nodeId}')">💾 Save Button</button>
        </div>
      </div>

      <!-- Section 3: Saved Virtual Remote Buttons -->
      <div>
        <h4 style="margin: 0 0 10px 0; color: #cbd5e1; font-size: 13px;">📱 Saved Virtual Remote Buttons</h4>
        <div id="ir-saved-remotes-container" style="max-height: 160px; overflow-y: auto; background: #090e1a; border-radius: 8px; border: 1px solid #1e293b; padding: 8px;">
          <div style="color: #64748b; text-align: center; padding: 16px; font-size: 12px;">Loading stored remotes...</div>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; margin-top: 16px; padding-top: 12px; border-top: 1px solid #1e293b;">
        <button class="btn btn-primary" onclick="stopIrTrainingTimer(); closeModal();">Close</button>
      </div>
    </div>
  `;
  openModal(html);
  await loadSavedIrRemotes(nodeId);
}

async function handleBlastIr(nodeId) {
  const protocol = document.getElementById("ir-blast-protocol")?.value || 'NEC';
  const code = (document.getElementById("ir-blast-code")?.value || '').trim();
  const bits = Number(document.getElementById("ir-blast-bits")?.value) || 32;
  if (!code) { alert('Please enter a valid hex code (e.g. 0xFFA25D)'); return; }

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/ir/transmit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ protocol, code, bits })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Transmit failed');
    alert(`IR Signal Dispatched!\nProtocol: ${protocol}\nCode: ${code} (${bits} bits)`);
  } catch (err) {
    alert('IR Blast error: ' + err.message);
  }
}

async function handleStartIrTraining(nodeId) {
  stopIrTrainingTimer();
  capturedIrData = null;
  const statusBox = document.getElementById("ir-train-status-box");
  const saveContainer = document.getElementById("ir-save-container");
  const btnStart = document.getElementById("btn-start-ir-train");
  if (saveContainer) saveContainer.style.display = 'none';

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/ir/train/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeoutSec: 25 })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to start learning');

    let secondsLeft = 25;
    if (btnStart) btnStart.disabled = true;
    if (statusBox) {
      statusBox.innerHTML = `
        <div style="color: #38bdf8; font-weight: 600; font-size: 13px;">📡 Listening for IR Signal (${secondsLeft}s)...</div>
        <div style="color: #94a3b8; margin-top: 4px;">Point remote at receiver and press any button firmly.</div>
      `;
    }

    irTrainingTimer = setInterval(async () => {
      secondsLeft--;
      try {
        const pollRes = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/ir/train/result`);
        const pollData = await pollRes.json();
        if (pollData.captured || pollData.code) {
          stopIrTrainingTimer();
          if (btnStart) btnStart.disabled = false;
          capturedIrData = {
            protocol: pollData.protocol || 'NEC',
            code: pollData.code || pollData.hexCode,
            bits: pollData.bits || 32
          };
          if (statusBox) {
            statusBox.innerHTML = `
              <div style="color: #10b981; font-weight: 600; font-size: 13px;">✅ IR Code Captured!</div>
              <div style="font-family: monospace; color: #fff; font-size: 14px; margin-top: 4px;">${escapeHtml(capturedIrData.code)} <span style="font-size: 11px; color: #38bdf8;">(${capturedIrData.protocol}, ${capturedIrData.bits} bits)</span></div>
            `;
          }
          if (saveContainer) saveContainer.style.display = 'flex';
          return;
        }
      } catch (pollErr) {}

      if (secondsLeft <= 0) {
        stopIrTrainingTimer();
        if (btnStart) btnStart.disabled = false;
        if (statusBox) {
          statusBox.innerHTML = '<div style="color: #f87171;">⏱️ Learning session timed out. No valid signal detected.</div>';
        }
      } else {
        const timeHeader = statusBox?.querySelector('div');
        if (timeHeader) timeHeader.textContent = `📡 Listening for IR Signal (${secondsLeft}s)...`;
      }
    }, 1000);
  } catch (err) {
    if (btnStart) btnStart.disabled = false;
    alert('Start training error: ' + err.message);
  }
}

async function handleSaveLearnedButton(nodeId) {
  if (!capturedIrData) { alert('No captured IR code to save.'); return; }
  const btnName = (document.getElementById("ir-save-btn-name")?.value || '').trim();
  if (!btnName) { alert('Please enter a name for this button (e.g. TV Power)'); return; }

  try {
    const payload = {
      remoteName: 'Virtual Remote',
      buttonName: btnName,
      protocol: capturedIrData.protocol,
      code: capturedIrData.code,
      bits: capturedIrData.bits
    };
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/ir/remotes/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save button');
    alert(`Button '${btnName}' saved successfully to microcontroller!`);
    document.getElementById("ir-save-container").style.display = 'none';
    capturedIrData = null;
    await loadSavedIrRemotes(nodeId);
  } catch (err) {
    alert('Save button error: ' + err.message);
  }
}

async function loadSavedIrRemotes(nodeId) {
  const container = document.getElementById("ir-saved-remotes-container");
  if (!container) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/ir/remotes`);
    const data = await res.json();
    const remotes = (data.remotes && data.remotes.remotes) || (Array.isArray(data.remotes) ? data.remotes : []);
    
    let allButtons = [];
    remotes.forEach(r => {
      (r.buttons || []).forEach(b => {
        allButtons.push({ remote: r.name || 'Remote', ...b });
      });
    });

    if (allButtons.length === 0) {
      container.innerHTML = '<div style="color: #64748b; text-align: center; padding: 16px; font-size: 12px;">No virtual remote buttons saved yet.</div>';
      return;
    }

    container.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px;">
        ${allButtons.map(b => `
          <div style="background: #020617; border: 1px solid #1e293b; border-radius: 8px; padding: 8px 10px; display: flex; justify-content: space-between; align-items: center;">
            <div style="overflow: hidden;">
              <div style="color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">${escapeHtml(b.name || b.buttonName)}</div>
              <div style="font-family: monospace; font-size: 10px; color: #38bdf8;">${escapeHtml(b.code || b.hexCode || '')}</div>
            </div>
            <div style="display: flex; gap: 4px;">
              <button class="btn btn-primary" style="font-size: 11px; padding: 3px 8px;" title="Transmit" onclick="blastSavedIrButton('${nodeId}', '${b.protocol || 'NEC'}', '${b.code || b.hexCode}', ${b.bits || 32})">▶</button>
              <button class="btn btn-secondary" style="font-size: 11px; padding: 3px 6px; color: #ef4444;" title="Delete" onclick="handleDeleteIrButton('${nodeId}', '${escapeHtml(b.remote || 'Virtual Remote')}', '${escapeHtml(b.name || b.buttonName)}')">&times;</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div style="color: #f87171; text-align: center; padding: 12px; font-size: 11px;">Error loading remotes: ${escapeHtml(err.message)}</div>`;
  }
}

async function blastSavedIrButton(nodeId, protocol, code, bits) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/ir/transmit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ protocol, code, bits })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Blast failed');
  } catch (err) {
    alert('Transmit error: ' + err.message);
  }
}

async function handleDeleteIrButton(nodeId, remoteName, buttonName) {
  if (!confirm(`Delete button '${buttonName}'?`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/ir/remotes/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ remoteName, buttonName })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to delete');
    await loadSavedIrRemotes(nodeId);
  } catch (err) {
    alert('Delete error: ' + err.message);
  }
}

function handleNodeDiagnostics(nodeId) {
  showNodeInfoModal(nodeId);
}

async function pingNode(nodeId) {
  if (!nodeId) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/ping`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      if (typeof showToast === 'function') {
        showToast({ title: '⚡ Node Ping Response', message: data.message || `Node ${nodeId} responded to ping`, severity: 'SUCCESS' });
      } else {
        alert(data.message || `Node ${nodeId} responded to ping`);
      }
      if (currentView === 'nodes') loadNodes();
      else if (currentView === 'relays') loadRelays();
      else if (currentView === 'overview') updateOverviewTelemetrySilently();
    } else {
      const errMsg = data.message || data.error || 'Node unreachable';
      if (typeof showToast === 'function') {
        showToast({ title: '⚡ Node Unreachable', message: errMsg, severity: 'WARNING' });
      } else {
        alert(`Node unreachable: ${errMsg}`);
      }
    }
  } catch (err) {
    if (typeof showToast === 'function') {
      showToast({ title: '⚡ Ping Error', message: err.message, severity: 'ERROR' });
    } else {
      alert(`Ping error: ${err.message}`);
    }
  }
}

async function handleBatchPingFleet() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/batch-ping`, { method: 'POST' });
    const data = await res.json();
    alert(data.message || 'Fleet ping initiated across network');
  } catch (err) {
    alert('Ping fleet error: ' + err.message);
  }
}

async function handleBatchSyncFleetPins() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/batch-sync-pins`, { method: 'POST' });
    const data = await res.json();
    alert(data.message || 'Hardware GPIO pins synchronized across fleet');
    loadNodes();
  } catch (err) {
    alert('Sync fleet pins error: ' + err.message);
  }
}

// ==========================================================================


export {
  blastSavedIrButton,
  confirmDeleteNode,
  getFilteredNodesList,
  getRoomOptionsForHomeHtml,
  handleAutoProvisionPcf,
  handleBatchPingFleet,
  handleBatchSyncFleetPins,
  handleBlastIr,
  handleDeleteIrButton,
  handleEnhancedNodeSearch,
  handleNodeDiagnostics,
  handleNodeHomeFilter,
  handleNodeHwFilter,
  handleNodeRoomFilter,
  handleNodeSignalFilter,
  handleNodeSort,
  handleNodeStatusFilter,
  handlePairNode,
  handleSaveLearnedButton,
  handleScanI2c,
  handleStartIrTraining,
  handleUnpairNode,
  loadNodes,
  loadSavedIrRemotes,
  onAddNodeHomeChange,
  onAssignNodeHomeChange,
  onNodeConfigHomeChange,
  pingNode,
  refreshNodeLogs,
  renderDevicesRows,
  renderDevicesView,
  restoreDeletedNode,
  saveNodeSettings,
  showAddNodeModal,
  showAssignNodeModal,
  showDeletedNodesModal,
  showNodeInfoModal,
  showNodeIrModal,
  showNodeLogsModal,
  showNodeSettingsModal,
  stopIrTrainingTimer,
  submitAddNode,
  submitAssignNode,
  updateNodesTable
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    blastSavedIrButton,
  confirmDeleteNode,
  getFilteredNodesList,
  getRoomOptionsForHomeHtml,
  handleAutoProvisionPcf,
  handleBatchPingFleet,
  handleBatchSyncFleetPins,
  handleBlastIr,
  handleDeleteIrButton,
  handleEnhancedNodeSearch,
  handleNodeDiagnostics,
  handleNodeHomeFilter,
  handleNodeHwFilter,
  handleNodeRoomFilter,
  handleNodeSignalFilter,
  handleNodeSort,
  handleNodeStatusFilter,
  handlePairNode,
  handleSaveLearnedButton,
  handleScanI2c,
  handleStartIrTraining,
  handleUnpairNode,
  loadNodes,
  loadSavedIrRemotes,
  onAddNodeHomeChange,
  onAssignNodeHomeChange,
  onNodeConfigHomeChange,
  pingNode,
  refreshNodeLogs,
  renderDevicesRows,
  renderDevicesView,
  restoreDeletedNode,
  saveNodeSettings,
  showAddNodeModal,
  showAssignNodeModal,
  showDeletedNodesModal,
  showNodeInfoModal,
  showNodeIrModal,
  showNodeLogsModal,
  showNodeSettingsModal,
  stopIrTrainingTimer,
  submitAddNode,
  submitAssignNode,
  updateNodesTable
  });
}

