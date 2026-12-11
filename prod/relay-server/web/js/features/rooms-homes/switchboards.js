/**
 * Feature: SWITCHBOARD GANG-PANEL CONTROLLER
 * Groups room relays by physical ESP switchboard and adds category filters + batch controls.
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal } from '../../shared/modal.js';
import { escapeHtml } from '../../shared/formatters.js';
import {
  classifyRelayCategory,
  getCategoryLabel,
  groupRelaysByBoard,
  computeRoomStats,
  isSensorChannel,
  parseRoomLayout
} from './room-classifier.js';
import { renderApplianceSvg, renderUiSvg } from '../../utils/icons.js';

let selectedCategory = 'all';
let selectedBoardFilter = 'all';

export function resetSwitchboardFilters() {
  selectedCategory = 'all';
  selectedBoardFilter = 'all';
}

export function setSwitchboardCategory(cat, rerenderFn) {
  selectedCategory = cat || 'all';
  if (typeof rerenderFn === 'function') rerenderFn();
}

export function setSwitchboardBoardFilter(nodeId, rerenderFn) {
  selectedBoardFilter = nodeId || 'all';
  if (typeof rerenderFn === 'function') rerenderFn();
}

function getRelayGlowClass(cat, isOn) {
  if (!isOn) return '';
  if (cat === 'fan') return 'sb-tile-on-fan';
  if (cat === 'light') return 'sb-tile-on-light';
  return 'sb-tile-on-power';
}

function getBatchButtonSpec(stats, activeCategory) {
  if (activeCategory === 'fan' && stats.fansTotal > 0) {
    const anyOn = stats.fansOn > 0;
    return { cat: 'fan', icon: 'fan', nextState: !anyOn, label: anyOn ? 'Turn OFF All Fans' : 'Turn ON All Fans' };
  }
  if (activeCategory === 'socket' && stats.socketsTotal > 0) {
    const anyOn = stats.socketsOn > 0;
    return { cat: 'socket', icon: 'socket', nextState: !anyOn, label: anyOn ? 'Turn OFF Sockets' : 'Turn ON Sockets' };
  }
  if (stats.lightsTotal > 0) {
    const anyOn = stats.lightsOn > 0;
    return { cat: 'light', icon: 'bulb', nextState: !anyOn, label: anyOn ? 'Turn OFF All Lights' : 'Turn ON All Lights' };
  }
  if (stats.actuators > 0) {
    const anyOn = stats.active > 0;
    return { cat: 'all', icon: 'power', nextState: !anyOn, label: anyOn ? 'Turn OFF Room' : 'Turn ON Room' };
  }
  return null;
}

export function renderSwitchboardsPanel({
  room,
  roomRelays = [],
  nodes = [],
  scenesHtml = '',
  getIconFn,
  allowAdminEdit = false
}) {
  const layout = parseRoomLayout(room);
  const stats = computeRoomStats(roomRelays, nodes, layout);
  const boards = groupRelaysByBoard(roomRelays, nodes, layout);
  const batchSpec = getBatchButtonSpec(stats, selectedCategory);

  const visibleBoards = selectedBoardFilter === 'all'
    ? boards
    : boards.filter(b => b.nodeId === selectedBoardFilter);

  const cats = [
    { key: 'all', icon: null, label: `All (${stats.total})` },
    { key: 'fan', icon: 'fan', label: `Fans (${stats.fansTotal})` },
    { key: 'light', icon: 'bulb', label: `Lights (${stats.lightsTotal})` },
    { key: 'socket', icon: 'socket', label: `Sockets (${stats.socketsTotal})` },
    { key: 'media', icon: 'tv', label: `Media (${stats.mediaTotal})` },
    { key: 'sensor', icon: 'sensor', label: `Sensors (${stats.sensorsTotal})` }
  ];

  return `
    <div class="sb-workspace">
      <!-- Category Pills & Quick Category Action -->
      <div class="sb-filter-bar">
        <div class="sb-filter-pills">
          ${cats.map(c => `
            <button class="sb-cat-pill ${selectedCategory === c.key ? 'active' : ''}"
                    onclick="window.handleSwitchboardCategoryClick('${c.key}')">
              ${c.icon ? renderUiSvg(c.icon, 14) : ''}
              <span>${c.label}</span>
            </button>
          `).join('')}
        </div>
        ${batchSpec ? `
          <button class="sb-batch-pill ${batchSpec.nextState ? 'turn-on' : 'turn-off'}"
                  onclick="window.handleToggleRoomCategory(${room.id}, '${batchSpec.cat}', ${batchSpec.nextState})">
            ${renderUiSvg(batchSpec.icon, 14)}
            <span>${batchSpec.label}</span>
          </button>
        ` : ''}
      </div>

      ${scenesHtml}

      <!-- Multi-Board Quick Jump Chips -->
      ${boards.length > 1 ? `
        <div class="sb-board-jump-bar">
          <span class="sb-jump-label">Switchboards (${boards.length}):</span>
          <button class="sb-jump-chip ${selectedBoardFilter === 'all' ? 'active' : ''}"
                  onclick="window.handleSwitchboardFilterClick('all')">All Boards</button>
          ${boards.map((b, i) => `
            <button class="sb-jump-chip ${selectedBoardFilter === b.nodeId ? 'active' : ''}"
                    onclick="window.handleSwitchboardFilterClick('${escapeHtml(b.nodeId)}')">
              ${renderUiSvg('board', 13)} Board ${i + 1}: ${escapeHtml(b.boardName)} (${b.activeCount}/${b.actuatorCount})
            </button>
          `).join('')}
        </div>
      ` : ''}

      <!-- Switchboard Gang Cards -->
      ${visibleBoards.length === 0 ? `
        <div class="sb-empty-state">
          <div style="margin-bottom: 10px; color: #38bdf8;">${renderUiSvg('board', 34)}</div>
          <div style="font-size: 14px; font-weight: 700; color: #e2e8f0;">No appliances assigned to ${escapeHtml(room.name)} yet</div>
          <p style="font-size: 12px; color: #94a3b8; margin: 6px 0 14px 0;">Assign a 4CH or 8CH ESP switchboard (or pick individual channels) to control fans, bulbs, TV, and sockets here.</p>
          <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
            <button class="btn-add-primary" onclick="openAssignHardwareToRoomModal(${room.id})">🔗 Assign Switchboard / Pins</button>
            <button class="btn btn-secondary" onclick="openAddRoomApplianceModal(${room.id})">➕ Add Appliance</button>
          </div>
        </div>
      ` : visibleBoards.map((board, idx) => {
        const filteredRelays = selectedCategory === 'all'
          ? board.relays
          : board.relays.filter(r => classifyRelayCategory(r) === selectedCategory);
        if (filteredRelays.length === 0) return '';

        const chLabel = `${board.relays.length}CH`;
        const boardNum = boards.indexOf(board) + 1;
        return `
          <div class="sb-board-card" id="sb-board-${escapeHtml(board.nodeId)}">
            <div class="sb-board-header">
              <div class="sb-board-title-group">
                <div class="sb-board-badge-icon">${renderUiSvg('board', 22)}</div>
                <div>
                  <div class="sb-board-title-row">
                    <span class="sb-board-name">Board ${boardNum} — ${escapeHtml(board.boardName)} (${chLabel})</span>
                    <span class="sb-board-status ${board.isOnline ? 'online' : 'offline'}">
                      ● ${board.isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                  <div class="sb-board-meta">
                    ${board.rssi ? `<span>${renderUiSvg('rssi', 12)} RSSI ${board.rssi} dBm</span> • ` : ''}
                    <span id="sb-board-count-${escapeHtml(board.nodeId)}">${board.activeCount} / ${board.actuatorCount} ON</span>
                    ${board.ip ? ` • <span style="font-family: monospace;">${escapeHtml(board.ip)}</span>` : ''}
                  </div>
                </div>
              </div>

              <div class="sb-board-actions">
                ${allowAdminEdit ? `
                  <button class="sb-board-btn" title="Rename Switchboard"
                          onclick="window.openRenameBoardModal('${escapeHtml(board.nodeId)}', ${room.id}, '${escapeHtml(board.boardName)}')">
                    ✏️ Rename
                  </button>
                ` : ''}
                <button class="sb-board-btn sb-board-on"
                        onclick="window.handleToggleBoardRelays('${escapeHtml(board.nodeId)}', ${room.id}, true)">
                  ⏻ Board ON
                </button>
                <button class="sb-board-btn sb-board-off"
                        onclick="window.handleToggleBoardRelays('${escapeHtml(board.nodeId)}', ${room.id}, false)">
                  ⏻ Board OFF
                </button>
              </div>
            </div>

            <div class="sb-gang-grid">
              ${filteredRelays.map(r => renderSwitchTile(r, room.id, getIconFn, allowAdminEdit)).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderSwitchTile(r, roomId, getIconFn, allowAdminEdit = false) {
  const isSensor = isSensorChannel(r);
  const isOn = Boolean(r.current_state);
  const cat = classifyRelayCategory(r);
  const glowCls = isSensor ? '' : getRelayGlowClass(cat, isOn);
  const iconHtml = renderApplianceSvg(r.name, r.function, r.icon, { size: 28 });
  const fanSpin = (cat === 'fan' && isOn) ? 'room-fan-spin' : '';
  const nid = escapeHtml(r.node_id);
  const chId = Number(r.channel_id);
  const pinTxt = r.pin != null ? `GPIO${r.pin}` : `CH${chId}`;
  const subTxt = isSensor ? `Sensor • ${pinTxt}` : `${r.function || 'Relay'} • ${pinTxt}`;

  if (isSensor) {
    return `
      <div class="sb-switch-tile sb-tile-sensor" id="sb-tile-${nid}-${chId}">
        ${allowAdminEdit ? `<button class="sb-tile-menu-btn" title="Edit Pin" onclick="event.stopPropagation(); openEditRoomApplianceModal('${nid}', ${chId}, ${roomId})">⋮</button>` : ''}
        <div class="sb-tile-icon">${iconHtml}</div>
        <div class="sb-tile-name">${escapeHtml(r.name || 'Sensor ' + chId)}</div>
        <div class="sb-tile-sub">${escapeHtml(subTxt)}</div>
        <div class="sb-sensor-pill">Live Input</div>
      </div>
    `;
  }

  return `
    <div class="sb-switch-tile ${glowCls}" id="sb-tile-${nid}-${chId}"
         data-cat="${cat}"
         onclick="window.handleSwitchTileTap(event, '${nid}', ${chId})">
      ${allowAdminEdit ? `
        <button class="sb-tile-menu-btn" title="Rename / Edit Icon"
                onclick="event.stopPropagation(); openEditRoomApplianceModal('${nid}', ${chId}, ${roomId})">⋮</button>
      ` : ''}
      <div class="sb-tile-icon ${fanSpin}" id="sb-tile-icon-${nid}-${chId}" data-is-fan="${cat === 'fan'}">${iconHtml}</div>
      <div class="sb-tile-name">${escapeHtml(r.name || 'Switch ' + chId)}</div>
      <div class="sb-tile-sub">${escapeHtml(subTxt)}</div>
      <div class="sb-toggle-pill ${isOn ? 'on' : 'off'}" id="sb-tile-pill-${nid}-${chId}">
        <span class="sb-toggle-dot"></span>
        <span>${isOn ? 'ON' : 'OFF'}</span>
      </div>
    </div>
  `;
}

export async function handleToggleBoardRelays(nodeId, roomId, targetState, onDone) {
  const relays = state.cachedRelaysList || state.fleetData?.relays || [];
  const rooms = state.cachedRoomsList || [];
  const room = rooms.find(r => Number(r.id) === Number(roomId));
  const roomName = (room?.name || '').trim().toLowerCase();

  const targets = relays.filter(r =>
    r.node_id === nodeId &&
    !isSensorChannel(r) &&
    (!roomName || String(r.room || '').trim().toLowerCase() === roomName || String(r.room || '').trim().toLowerCase() === 'general')
  );

  for (const r of targets) {
    if (typeof window.setRelayDirectState === 'function') {
      await window.setRelayDirectState(r.node_id, r.channel_id, targetState);
    } else if (Boolean(r.current_state) !== Boolean(targetState) && typeof window.toggleRealQuickRelay === 'function') {
      await window.toggleRealQuickRelay(r.node_id, r.channel_id, Boolean(r.current_state));
    }
  }
  showToast(`Board switches turned ${targetState ? 'ON' : 'OFF'}`, 'success');
  if (typeof onDone === 'function') onDone();
}

export async function handleToggleRoomCategory(roomId, category, targetState, onDone) {
  const relays = state.cachedRelaysList || state.fleetData?.relays || [];
  const rooms = state.cachedRoomsList || [];
  const room = rooms.find(r => Number(r.id) === Number(roomId));
  if (!room) return;
  const roomName = String(room.name || '').trim().toLowerCase();

  const targets = relays.filter(r => {
    if (isSensorChannel(r)) return false;
    if (String(r.room || '').trim().toLowerCase() !== roomName) return false;
    return category === 'all' || classifyRelayCategory(r) === category;
  });

  for (const r of targets) {
    if (typeof window.setRelayDirectState === 'function') {
      await window.setRelayDirectState(r.node_id, r.channel_id, targetState);
    } else if (Boolean(r.current_state) !== Boolean(targetState) && typeof window.toggleRealQuickRelay === 'function') {
      await window.toggleRealQuickRelay(r.node_id, r.channel_id, Boolean(r.current_state));
    }
  }
  const meta = getCategoryLabel(category);
  showToast(`${meta.label} in ${room.name} turned ${targetState ? 'ON' : 'OFF'}`, 'success');
  if (typeof onDone === 'function') onDone();
}

export function openRenameBoardModal(nodeId, roomId, currentName = '') {
  const html = `
    <div class="modal-content" style="max-width: 440px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 22px;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">🎛️ Rename Switchboard</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>
      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Switchboard Name</label>
        <input type="text" id="sb-rename-input" class="settings-input" style="width: 100%; box-sizing: border-box;" value="${escapeHtml(currentName)}" placeholder="e.g. Main Door Board, Bedside Board">
        <span class="settings-field-hint">Node ID: ${escapeHtml(nodeId)}</span>
      </div>
      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="window.submitRenameBoard('${escapeHtml(nodeId)}', ${roomId})">Save Name</button>
      </div>
    </div>
  `;
  openModal(html);
}

export async function submitRenameBoard(nodeId, roomId, onRefresh) {
  const newName = document.getElementById('sb-rename-input')?.value.trim();
  if (!newName) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to rename board');

    // Also store alias in room layout_json so room UI reflects it cleanly across restarts
    await fetchWithAuth(`${API_BASE}/rooms/${roomId}/layout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        boardMeta: { [nodeId]: { name: newName } }
      })
    });

    closeModal();
    showToast(`Switchboard renamed to "${newName}"`, 'success');
    if (typeof onRefresh === 'function') await onRefresh();
  } catch (err) {
    showToast('Rename failed: ' + err.message, 'error');
  }
}
