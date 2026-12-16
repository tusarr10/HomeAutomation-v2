/**
 * Feature: EVERYDAY HOME & ROOM SPLIT-VIEW CONTROLLER
 * Consumer-friendly 2-column layout: Left "My Home" Room Cards + Right Switchboard Control Center.
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { escapeHtml } from '../../shared/formatters.js';
import {
  getRoomRelays,
  computeRoomStats,
  isSensorChannel,
  parseRoomLayout,
  groupRelaysByBoard
} from './room-classifier.js';
import {
  renderSwitchboardsPanel,
  setSwitchboardCategory,
  setSwitchboardBoardFilter,
  handleToggleBoardRelays,
  handleToggleRoomCategory,
  openRenameBoardModal,
  submitRenameBoard
} from './switchboards.js';
import {
  renderRoomScenesStrip,
  executeRoomScene,
  openSaveRoomSceneModal,
  submitSaveRoomScene
} from './room-scenes.js';
import { renderApplianceSvg, renderRoomSvg, renderUiSvg } from '../../utils/icons.js';
import { renderRoomVisualStage } from './room-visual-stage.js';

let selectedHomeControlId = null;
let selectedRoomControlId = null;
let homeRoomViewMode = 'boards'; // 'boards' | '2d' | '3d' (inline inside Everyday Control)
let homeStageAngle = -42;
let homeBreakerStatus = null;
let cachedHomeNodes = [];

export async function loadHomeControl() {
  const container = document.getElementById('content-area');
  if (!container) return;

  try {
    const [homesRes, roomsRes, nodesRes, relaysRes, breakerRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/homes`),
      fetchWithAuth(`${API_BASE}/rooms`),
      fetchWithAuth(`${API_BASE}/nodes`),
      fetchWithAuth(`${API_BASE}/relays`),
      fetchWithAuth(`${API_BASE}/breaker/status`).catch(() => null)
    ]);

    const homesData = await homesRes.json();
    const roomsData = await roomsRes.json();
    const nodesData = await nodesRes.json();
    const relaysData = await relaysRes.json();
    const brkData = breakerRes ? await breakerRes.json().catch(() => null) : null;

    state.cachedHomesList = homesData.homes || [];
    state.cachedRoomsList = roomsData.rooms || [];
    cachedHomeNodes = Array.isArray(nodesData) ? nodesData : (nodesData.nodes || []);
    state.cachedRelaysList = Array.isArray(relaysData) ? relaysData : (relaysData.relays || []);
    state.cachedHomes = state.cachedHomesList;
    state.cachedRooms = state.cachedRoomsList;
    homeBreakerStatus = brkData;

    renderHomeControlView();
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading Home Control: ${escapeHtml(err.message)}</div>`;
  }
}

export function renderHomeControlView() {
  const container = document.getElementById('content-area');
  if (!container) return;

  const homes = state.cachedHomesList || [];
  const rooms = state.cachedRoomsList || [];
  const relays = state.cachedRelaysList || [];
  const nodes = cachedHomeNodes || [];

  if (homes.length === 0 || rooms.length === 0) {
    container.innerHTML = `
      <div class="sb-empty-state" style="margin: 24px auto; max-width: 560px;">
        <div style="font-size: 36px; margin-bottom: 10px;">🏠</div>
        <h3 style="margin: 0 0 8px 0; color: #fff;">Welcome to SmartHome</h3>
        <p style="font-size: 13px; color: #94a3b8; margin-bottom: 16px;">Create your first Home and Room to organize switchboards, fans, lights, and scenes.</p>
        <button class="btn-add-primary" onclick="switchView('rooms-homes')">Manage Homes & Rooms</button>
      </div>
    `;
    return;
  }

  const activeHome = homes.find(h => Number(h.id) === Number(selectedHomeControlId)) || homes[0];
  selectedHomeControlId = activeHome.id;

  const userScopes = Array.isArray(state.currentUser?.scopes) ? state.currentUser.scopes : [];
  const hasGlobalScope = userScopes.length === 0 || userScopes.some(s => String(s.scope_identifier || '').toLowerCase() === 'global');
  const allowedRoomIdents = new Set(userScopes.filter(s => String(s.scope_type || '').toUpperCase() === 'ROOM').map(s => String(s.scope_identifier || '').toLowerCase()));

  let homeRooms = rooms.filter(r => Number(r.home_id) === Number(activeHome.id));
  if (!hasGlobalScope && allowedRoomIdents.size > 0) {
    const scoped = homeRooms.filter(r => allowedRoomIdents.has(String(r.id)) || allowedRoomIdents.has(String(r.name || '').trim().toLowerCase()));
    if (scoped.length > 0) homeRooms = scoped;
  }
  const activeRoom = homeRooms.find(r => Number(r.id) === Number(selectedRoomControlId)) || homeRooms[0] || rooms[0];
  selectedRoomControlId = activeRoom ? activeRoom.id : null;
  state.activeViewingRoomId = selectedRoomControlId;

  // Compute totals for left summary bar
  let totalBoards = 0;
  let totalDevices = 0;
  const boardSet = new Set();
  for (const r of homeRooms) {
    const rr = getRoomRelays(r, relays, nodes);
    totalDevices += rr.length;
    rr.forEach(item => { if (item.node_id) boardSet.add(item.node_id); });
  }
  totalBoards = boardSet.size || nodes.filter(n => !String(n.node_id || '').includes('30487D')).length;

  const activeRoomRelays = activeRoom ? getRoomRelays(activeRoom, relays, nodes) : [];
  const activeLayout = activeRoom ? parseRoomLayout(activeRoom) : {};
  const activeBoards = groupRelaysByBoard(activeRoomRelays, nodes, activeLayout);

  // Live Mains Telemetry Pill Data
  const decoded = homeBreakerStatus?.reading?.decoded || {};
  const isBrkOnline = Boolean(homeBreakerStatus?.reading?.online);
  const brkOn = Boolean(decoded.switch_state);
  const hasAlarm = Boolean(decoded.has_alarm);
  const voltageV = Number(decoded.voltage_v || 0);
  const powerKw = Number(decoded.power_kw || (Number(decoded.power_w || 0) / 1000) || 0);

  const canEdit = typeof window.canUserEditOrManage === 'function' ? window.canUserEditOrManage() : true;
  const canMonitor = typeof window.canUserMonitor === 'function' ? window.canUserMonitor() : true;
  const getIconFn = typeof window.getIconForAppliance === 'function' ? window.getIconForAppliance : null;
  const scenesHtml = activeRoom ? renderRoomScenesStrip(activeRoom, activeRoomRelays, { allowEdit: canEdit }) : '';
  const hasIrNode = activeRoomRelays.some(r => {
    const t = `${r.function || ''} ${r.sensor_type || ''} ${r.name || ''}`.toLowerCase();
    return t.includes('ir') || t.includes('remote');
  });

  let mainStageHtml = '';
  if (activeRoom) {
    if (homeRoomViewMode === 'boards') {
      mainStageHtml = renderSwitchboardsPanel({
        room: activeRoom,
        roomRelays: activeRoomRelays,
        nodes,
        scenesHtml,
        getIconFn,
        allowAdminEdit: false
      });
    } else {
      mainStageHtml = renderRoomVisualStage({
        room: activeRoom,
        roomRelays: activeRoomRelays,
        nodes,
        viewMode: homeRoomViewMode,
        isEditMode: false,
        allowAdminEdit: false,
        stageAngle: homeStageAngle,
        hasIrNode,
        scenesHtml,
        getIconFn
      });
    }
  }

  container.innerHTML = `
    <div class="hc-shell">
      <!-- LEFT RAIL: MY HOME & ROOM CARDS -->
      <aside class="hc-left-rail">
        <div class="hc-home-summary">
          <div class="hc-home-title-row">
            <span class="hc-home-icon">${renderUiSvg('home', 20)}</span>
            ${homes.length > 1 ? `
              <select class="hc-home-select" onchange="window.selectHomeInControl(this.value)">
                ${homes.map(h => `<option value="${h.id}" ${h.id === activeHome.id ? 'selected' : ''}>${escapeHtml(h.name)}</option>`).join('')}
              </select>
            ` : `<span class="hc-home-name">${escapeHtml(activeHome.name)}</span>`}
          </div>
          <div class="hc-home-counts">
            ${homeRooms.length} Rooms • ${totalBoards} Switchboards • ${totalDevices} Devices
          </div>
        </div>

        <div class="hc-room-cards-list">
          ${homeRooms.map(r => renderSidebarRoomCard(r, r.id === selectedRoomControlId, relays, nodes, getIconFn)).join('')}
        </div>
      </aside>

      <!-- RIGHT PANEL: ACTIVE ROOM CONTROL CENTER -->
      <section class="hc-main-panel">
        ${activeRoom ? `
          <div class="hc-room-hero">
            <div class="hc-hero-left">
              <div class="hc-room-badge-icon">${renderRoomSvg(activeRoom.name, 26)}</div>
              <div>
                <h2 class="hc-room-title">${escapeHtml(activeRoom.name)}</h2>
                <div class="hc-room-sub">
                  ${activeBoards.length} Switchboard${activeBoards.length === 1 ? '' : 's'} • ${activeRoomRelays.length} Appliances
                </div>
              </div>
            </div>

            <div class="hc-mains-pills">
              <div class="hc-mains-chip chip-volt" ${canMonitor ? 'onclick="switchView(\'breaker\')"' : 'style="cursor:default;"'} title="${canMonitor ? 'View Mains Electrical Telemetry' : 'Live Mains Voltage'}">
                <span class="hc-mains-icon">${renderUiSvg('bolt', 18)}</span>
                <div>
                  <div class="hc-mains-val" id="hc-mains-voltage">${isBrkOnline ? `${voltageV.toFixed(1)} V` : 'Offline'}</div>
                  <div class="hc-mains-lbl">AC RMS</div>
                </div>
              </div>
              <div class="hc-mains-chip chip-load" ${canMonitor ? 'onclick="switchView(\'breaker\')"' : 'style="cursor:default;"'} title="${canMonitor ? 'Active Load' : 'Live Active Load'}">
                <span class="hc-mains-icon">${renderUiSvg('gauge', 18)}</span>
                <div>
                  <div class="hc-mains-val" id="hc-mains-power">${isBrkOnline ? `${powerKw.toFixed(2)} kW` : '-- kW'}</div>
                  <div class="hc-mains-lbl">Live Load</div>
                </div>
              </div>
              <div class="hc-mains-chip ${hasAlarm ? 'chip-fault' : (brkOn && isBrkOnline ? 'chip-ok' : 'chip-off')}" ${canMonitor ? 'onclick="switchView(\'breaker\')"' : 'style="cursor:default;"'} title="Main Circuit Breaker">
                <span class="hc-mains-icon">${renderUiSvg('shield', 18)}</span>
                <div>
                  <div class="hc-mains-val">Main Breaker</div>
                  <div class="hc-mains-lbl" id="hc-mains-state">${!isBrkOnline ? '○ Offline' : (hasAlarm ? '⚠ FAULT' : (brkOn ? '● ACTIVE' : '○ TRIPPED'))}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- VIEW SWITCHER: SWITCHBOARDS | 2D BLUEPRINT | 3D ISOMETRIC (INLINE IN HOME) -->
          <div class="hc-mode-tabs">
            <button class="hc-mode-btn ${homeRoomViewMode === 'boards' ? 'active' : ''}" onclick="window.switchHomeRoomViewMode('boards')">
              ${renderUiSvg('board', 16)} <span>Switchboards</span>
            </button>
            <button class="hc-mode-btn ${homeRoomViewMode === '2d' ? 'active' : ''}" onclick="window.switchHomeRoomViewMode('2d')">
              ${renderUiSvg('blueprint', 16)} <span>2D Blueprint</span>
            </button>
            <button class="hc-mode-btn ${homeRoomViewMode === '3d' ? 'active' : ''}" onclick="window.switchHomeRoomViewMode('3d')">
              ${renderUiSvg('iso3d', 16)} <span>3D Isometric</span>
            </button>
          </div>

          ${mainStageHtml}
        ` : ''}
      </section>
    </div>
  `;
}

function renderSidebarRoomCard(room, isActive, relays, nodes, getIconFn) {
  const roomRelays = getRoomRelays(room, relays, nodes);
  const stats = computeRoomStats(roomRelays, nodes, parseRoomLayout(room));
  const quickRelays = roomRelays.filter(r => !isSensorChannel(r)).slice(0, 4);

  return `
    <div class="hc-room-card ${isActive ? 'active' : ''}" onclick="window.selectRoomInControl(${room.id})">
      <div class="hc-room-card-top">
        <div class="hc-room-card-icon">${renderRoomSvg(room.name, 20)}</div>
        <div class="hc-room-card-info">
          <div class="hc-room-card-name">${escapeHtml(room.name)}</div>
          <div class="hc-room-card-stats">
            <span class="hc-stat-mini" title="Lights">${renderUiSvg('bulb', 12)} ${stats.lightsOn}/${stats.lightsTotal}</span>
            <span class="hc-stat-mini" title="Fans">${renderUiSvg('fan', 12)} ${stats.fansOn}/${stats.fansTotal}</span>
            <span class="hc-stat-mini" title="Sockets/Media">${renderUiSvg('socket', 12)} ${stats.socketsTotal + stats.mediaTotal}</span>
          </div>
          <div class="hc-room-card-boards">${stats.boardsCount} Switchboard${stats.boardsCount === 1 ? '' : 's'}</div>
        </div>
        <span class="hc-room-chevron">›</span>
      </div>

      ${isActive ? `
        <div class="hc-room-quick-row" onclick="event.stopPropagation()">
          ${quickRelays.map(qr => {
            const qOn = Boolean(qr.current_state);
            const icon = renderApplianceSvg(qr.name, qr.function, qr.icon, { size: 17 });
            return `
              <button class="hc-quick-icon-btn ${qOn ? 'on' : ''}"
                      id="hc-quick-${escapeHtml(qr.node_id)}-${qr.channel_id}"
                      title="${escapeHtml(qr.name || 'Switch')} (${qOn ? 'ON' : 'OFF'})"
                      onclick="window.handleSwitchTileTap(event, '${escapeHtml(qr.node_id)}', ${qr.channel_id})">
                ${icon}
              </button>
            `;
          }).join('')}
        </div>
        <button class="hc-room-all-off-btn" onclick="event.stopPropagation(); window.handleToggleRoomCategory(${room.id}, 'all', false)">
          ${renderUiSvg('power', 14)} <span>All OFF</span>
        </button>
      ` : ''}
    </div>
  `;
}

export function selectHomeInControl(homeId) {
  selectedHomeControlId = Number(homeId);
  selectedRoomControlId = null;
  renderHomeControlView();
}

export function selectRoomInControl(roomId) {
  selectedRoomControlId = Number(roomId);
  state.activeViewingRoomId = selectedRoomControlId;
  setSwitchboardBoardFilter('all');
  renderHomeControlView();
}

export function switchHomeRoomViewMode(mode) {
  homeRoomViewMode = mode || 'boards';
  renderHomeControlView();
}

export function rotateHomeStage(delta) {
  homeStageAngle += delta;
  const stage = document.getElementById('room-stage-element');
  if (stage) stage.style.transform = `rotateX(56deg) rotateZ(${homeStageAngle}deg) scale(0.92)`;
}

export function resetHomeStage() {
  homeStageAngle = -42;
  const stage = document.getElementById('room-stage-element');
  if (stage) stage.style.transform = `rotateX(56deg) rotateZ(-42deg) scale(0.92)`;
}

export async function setRelayDirectState(nodeId, channelId, targetState) {
  if (typeof window.updateRelayUiState === 'function') {
    window.updateRelayUiState(nodeId, channelId, targetState);
  }
  try {
    await fetchWithAuth(`${API_BASE}/relays/${nodeId}/${channelId}/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'setState', state: Boolean(targetState) })
    });
  } catch (err) {
    console.warn('Relay command warning:', err.message);
  }
}

export function handleSwitchTileTap(e, nodeId, channelId) {
  if (e) e.stopPropagation();
  const relays = state.cachedRelaysList || state.fleetData?.relays || [];
  const match = relays.find(r => r.node_id === nodeId && Number(r.channel_id) === Number(channelId));
  const curState = match ? Boolean(match.current_state) : false;
  if (typeof window.toggleRealQuickRelay === 'function') {
    window.toggleRealQuickRelay(nodeId, channelId, curState);
  } else {
    setRelayDirectState(nodeId, channelId, !curState);
  }
}

export function bindHomeControlGlobals() {
  if (typeof window === 'undefined') return;
  Object.assign(window, {
    loadHomeControl,
    selectHomeInControl,
    selectRoomInControl,
    switchHomeRoomViewMode,
    rotateHomeStage,
    resetHomeStage,
    setRelayDirectState,
    handleSwitchTileTap,
    handleSwitchboardCategoryClick: (cat) => setSwitchboardCategory(cat, () => {
      if (state.currentView === 'home-control') renderHomeControlView();
      else if (typeof window.rerenderActiveRoomGui === 'function') window.rerenderActiveRoomGui();
    }),
    handleSwitchboardFilterClick: (nid) => setSwitchboardBoardFilter(nid, () => {
      if (state.currentView === 'home-control') renderHomeControlView();
      else if (typeof window.rerenderActiveRoomGui === 'function') window.rerenderActiveRoomGui();
    }),
    handleToggleBoardRelays: (nid, roomId, st) => handleToggleBoardRelays(nid, roomId, st, () => {
      if (state.currentView === 'home-control') renderHomeControlView();
    }),
    handleToggleRoomCategory: (roomId, cat, st) => handleToggleRoomCategory(roomId, cat, st, () => {
      if (state.currentView === 'home-control') renderHomeControlView();
    }),
    openRenameBoardModal,
    submitRenameBoard: (nid, roomId) => submitRenameBoard(nid, roomId, async () => {
      if (state.currentView === 'home-control') await loadHomeControl();
      else if (typeof window.loadRoomsAndHomes === 'function') await window.loadRoomsAndHomes();
    }),
    handleExecuteRoomScene: async (roomId, sceneId) => {
      const rooms = state.cachedRoomsList || [];
      const relays = state.cachedRelaysList || state.fleetData?.relays || [];
      const room = rooms.find(r => Number(r.id) === Number(roomId));
      if (!room) return;
      const roomRelays = getRoomRelays(room, relays, cachedHomeNodes);
      await executeRoomScene(room, roomRelays, sceneId);
    },
    openSaveRoomSceneModal: (roomId) => {
      const rooms = state.cachedRoomsList || [];
      const relays = state.cachedRelaysList || state.fleetData?.relays || [];
      const room = rooms.find(r => Number(r.id) === Number(roomId));
      if (!room) return;
      const roomRelays = getRoomRelays(room, relays, cachedHomeNodes);
      openSaveRoomSceneModal(room, roomRelays);
    },
    submitSaveRoomScene: async (roomId) => {
      const rooms = state.cachedRoomsList || [];
      const relays = state.cachedRelaysList || state.fleetData?.relays || [];
      const room = rooms.find(r => Number(r.id) === Number(roomId));
      if (!room) return;
      const roomRelays = getRoomRelays(room, relays, cachedHomeNodes);
      await submitSaveRoomScene(room, roomRelays, () => {
        if (state.currentView === 'home-control') renderHomeControlView();
        else if (typeof window.rerenderActiveRoomGui === 'function') window.rerenderActiveRoomGui();
      });
    }
  });
}
