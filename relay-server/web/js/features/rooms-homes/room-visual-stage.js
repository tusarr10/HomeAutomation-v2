/**
 * Shared 2D Blueprint & 3D Isometric Room Stage Renderer
 * Canonical metric 3D schema stored in rooms.layout_json for Web & Android sync:
 *   { view: "2d"|"3d", dimensions: { width: 5.0, depth: 4.0, height: 2.8 },
 *     appliances: { "<nodeId>:<ch>": { nodeId, channelId, x, y, z } } }
 */
import { escapeHtml } from '../../shared/formatters.js';
import { classifyRelayCategory, groupRelaysByBoard, isSensorChannel, parseRoomLayout } from './room-classifier.js';
import { renderApplianceSvg, renderUiSvg } from '../../utils/icons.js';

export const DEFAULT_ROOM_DIMS = { width: 5.0, depth: 4.0, height: 2.8 };

export function getRoomDimensions(layoutData = {}) {
  const d = layoutData?.dimensions || {};
  return {
    width: Number(d.width) > 0 ? Number(d.width) : DEFAULT_ROOM_DIMS.width,
    depth: Number(d.depth) > 0 ? Number(d.depth) : DEFAULT_ROOM_DIMS.depth,
    height: Number(d.height) > 0 ? Number(d.height) : DEFAULT_ROOM_DIMS.height,
  };
}

export function getDefaultElevationY(relay = {}) {
  const cat = classifyRelayCategory(relay);
  if (cat === 'fan' || cat === 'light') return 2.4;
  if (cat === 'media') return 1.6;
  return 0.8;
}

export function getDefaultApplianceMetricPos(relay, idx, total, dims) {
  const cols = 4;
  const rows = Math.max(1, Math.ceil(Math.max(total, 4) / cols));
  const col = idx % cols;
  const row = Math.floor(idx / cols);
  const x = Number(((dims.width * (col + 0.7)) / (cols + 0.4)).toFixed(2));
  const z = Number(((dims.depth * (row + 0.7)) / (rows + 0.4)).toFixed(2));
  const y = getDefaultElevationY(relay);
  return { x, y, z };
}

export function resolveApplianceMetricPos(relay, idx, total, layoutData = {}) {
  const dims = getRoomDimensions(layoutData);
  const fallback = getDefaultApplianceMetricPos(relay, idx, total, dims);
  const aps = layoutData?.appliances;
  const nid = relay.node_id;
  const cid = Number(relay.channel_id);

  let found = null;
  if (aps && !Array.isArray(aps) && typeof aps === 'object') {
    found =
      aps[`${nid}:${cid}`] ||
      aps[`${nid}_relay_${cid}`] ||
      aps[`relay_${cid}`] ||
      null;
  } else if (Array.isArray(aps)) {
    const leg = aps.find(a => a.nodeId === nid && Number(a.channelId) === cid);
    if (leg) found = leg;
  }

  if (!found && layoutData && layoutData[cid]) {
    found = layoutData[cid];
  }

  if (found) {
    // Support metric { x, y, z } OR legacy pixel { posX, posY }
    if (found.x != null && found.z != null && Number(found.x) <= dims.width + 1 && Number(found.z) <= dims.depth + 1) {
      return {
        x: Math.max(0.2, Math.min(dims.width - 0.2, Number(found.x))),
        y: Number(found.y != null ? found.y : fallback.y),
        z: Math.max(0.2, Math.min(dims.depth - 0.2, Number(found.z))),
      };
    }
    const rawPxX = Number(found.posX ?? found.x ?? 120);
    const rawPxY = Number(found.posY ?? found.y ?? 120);
    return stagePixelsToMetric(rawPxX, rawPxY, '2d', dims, fallback.y);
  }

  if (relay.pos_x != null && relay.pos_y != null) {
    return stagePixelsToMetric(Number(relay.pos_x), Number(relay.pos_y), '2d', dims, fallback.y);
  }

  return fallback;
}

export function metricToStagePixels(pos, dims, viewMode = '2d') {
  const is2D = viewMode === '2d';
  const padX = 36;
  const padZ = 34;
  const spanX = is2D ? 448 : 368;
  const spanZ = is2D ? 348 : 312;
  const left = Math.round(padX + (Math.max(0, Math.min(dims.width, pos.x)) / dims.width) * spanX);
  const top = Math.round(padZ + (Math.max(0, Math.min(dims.depth, pos.z)) / dims.depth) * spanZ);
  const elevPx = is2D ? 0 : Math.round(Math.max(0, pos.y) * 20);
  return { left, top, elevPx };
}

export function stagePixelsToMetric(pxLeft, pxTop, viewMode = '2d', dims = DEFAULT_ROOM_DIMS, yMeters = 1.5) {
  const is2D = viewMode === '2d';
  const padX = 36;
  const padZ = 34;
  const spanX = is2D ? 448 : 368;
  const spanZ = is2D ? 348 : 312;
  const nx = Math.max(0.05, Math.min(0.95, (pxLeft - padX) / spanX));
  const nz = Math.max(0.05, Math.min(0.95, (pxTop - padZ) / spanZ));
  return {
    x: Number((nx * dims.width).toFixed(2)),
    y: Number(Number(yMeters).toFixed(2)),
    z: Number((nz * dims.depth).toFixed(2)),
  };
}

export function buildAutoPositions(count = 20) {
  return Array.from({ length: Math.max(count, 20) }, (_, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    return { x: 75 + col * 105, y: 75 + row * 72 };
  });
}

export function renderFloorApplianceNodes(roomRelays = [], layoutData = {}, roomId, {
  viewMode = '2d',
  isEditMode = false,
  allowAdminEdit = false,
  boardIndexMap = new Map(),
  getIconFn
} = {}) {
  const dims = getRoomDimensions(layoutData);

  return roomRelays.map((r, idx) => {
    const pos = resolveApplianceMetricPos(r, idx, roomRelays.length, layoutData);
    const { left, top, elevPx } = metricToStagePixels(pos, dims, viewMode);
    const isOn = Boolean(r.current_state);
    const cat = classifyRelayCategory(r);
    const isFan = cat === 'fan';
    const isLight = cat === 'light';
    const iconHtml = renderApplianceSvg(r.name, r.function, r.icon, { size: 22 });
    const bNum = boardIndexMap.get(r.node_id) || 1;

    const pointerAttrs = allowAdminEdit
      ? `onpointerdown="handleRoomAppliancePointerDown(event, '${escapeHtml(r.node_id)}', ${r.channel_id}, ${roomId})" oncontextmenu="event.preventDefault(); openEditRoomApplianceModal('${escapeHtml(r.node_id)}', ${r.channel_id}, ${roomId})"`
      : '';
    const clickHandler = allowAdminEdit
      ? `handleRoomApplianceClick(event, '${escapeHtml(r.node_id)}', ${r.channel_id}, ${isOn}, ${roomId})`
      : `window.handleSwitchTileTap(event, '${escapeHtml(r.node_id)}', ${r.channel_id})`;

    const transformCss = viewMode === '3d' && elevPx > 0 ? `transform: translate(-50%, -50%) translateZ(${elevPx}px);` : '';

    return `
      <div id="room-node-${escapeHtml(r.node_id)}-${r.channel_id}"
           class="room-appliance-node ${allowAdminEdit && isEditMode ? 'in-edit-mode' : ''}"
           data-state="${isOn ? '1' : '0'}"
           data-coord-x="${pos.x}"
           data-coord-y="${pos.y}"
           data-coord-z="${pos.z}"
           style="left: ${left}px; top: ${top}px; ${transformCss}"
           ${pointerAttrs}
           onclick="${clickHandler}">

        ${allowAdminEdit ? `
          <button class="room-appliance-gear-btn"
                  title="Configure Appliance & Elevation (${pos.y}m)"
                  onclick="event.stopPropagation(); openEditRoomApplianceModal('${escapeHtml(r.node_id)}', ${r.channel_id}, ${roomId})">
            ⚙️
          </button>
        ` : ''}

        ${isLight ? `<div id="room-glow-${escapeHtml(r.node_id)}-${r.channel_id}" class="room-light-glow" style="opacity: ${isOn ? '1' : '0'};"></div>` : ''}

        <div id="room-bubble-${escapeHtml(r.node_id)}-${r.channel_id}"
             data-is-light="${isLight}"
             data-is-fan="${isFan}"
             class="room-stage-bubble ${isOn ? (isLight ? 'on-light' : 'on-power') : ''}">
          <span class="room-node-board-tag">B${bNum}</span>
          <span id="room-icon-${escapeHtml(r.node_id)}-${r.channel_id}" data-is-fan="${isFan}" class="${isFan && isOn ? 'room-fan-spin' : ''}">
            ${iconHtml}
          </span>
        </div>

        <div id="room-lbl-${escapeHtml(r.node_id)}-${r.channel_id}" class="room-stage-lbl ${isOn ? 'on' : ''}">
          ${escapeHtml(r.name || 'CH' + r.channel_id)}
          ${viewMode === '3d' ? `<span class="room-stage-state-tag ${isOn ? 'on' : 'off'}">${isOn ? 'ON' : 'OFF'}</span>` : ''}
          ${allowAdminEdit ? '<span class="room-appliance-edit-tag">✏️</span>' : ''}
        </div>
      </div>
    `;
  }).join('');
}

export function renderRoomVisualStage({
  room,
  roomRelays = [],
  nodes = [],
  viewMode = '2d',
  isEditMode = false,
  allowAdminEdit = false,
  stageAngle = -42,
  hasIrNode = false,
  scenesHtml = '',
  getIconFn
}) {
  const layoutData = parseRoomLayout(room);
  const dims = getRoomDimensions(layoutData);
  const boards = groupRelaysByBoard(roomRelays, nodes, layoutData);
  const boardIndexMap = new Map();
  boards.forEach((b, i) => boardIndexMap.set(b.nodeId, i + 1));

  const floorNodesHtml = renderFloorApplianceNodes(roomRelays, layoutData, room.id, {
    viewMode,
    isEditMode,
    allowAdminEdit,
    boardIndexMap,
    getIconFn
  });
  const rotateLeftCall = allowAdminEdit ? 'rotateRoomStage(-10)' : 'window.rotateHomeStage(-10)';
  const rotateRightCall = allowAdminEdit ? 'rotateRoomStage(10)' : 'window.rotateHomeStage(10)';
  const resetCall = allowAdminEdit ? 'resetRoomStage()' : 'window.resetHomeStage()';

  return `
    <div class="room-gui-main-split">
      <!-- LEFT / CENTER: 2D ARCHITECTURAL OR 3D ISOMETRIC STAGE -->
      <div style="display: flex; flex-direction: column; gap: 12px;">
        <div class="room-canvas-container stage-visual-card">
          ${allowAdminEdit ? `
            <div id="room-edit-notice" style="display: ${isEditMode ? 'flex' : 'none'}; position: absolute; top: 14px; left: 14px; right: 14px; z-index: 45; padding: 8px 14px; border-radius: 8px; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(245, 158, 11, 0.5); color: #f59e0b; font-size: 11.5px; font-weight: 600; align-items: center; justify-content: space-between; box-shadow: 0 8px 25px rgba(0,0,0,0.6);">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 15px;">✏️</span>
                <span><strong>Edit Layout:</strong> Drag appliances on floor (saved as metric 3D x/y/z for Android sync)</span>
              </div>
              <div style="display: flex; gap: 8px;">
                <button class="btn btn-primary" style="font-size: 11px; padding: 4px 10px; background: #0284c7; border: none; font-weight: 700;" onclick="openAddRoomApplianceModal(${room.id})">
                  + Add Pin
                </button>
                <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 12px; border-color: #f59e0b; color: #f59e0b; font-weight: 700; background: rgba(245, 158, 11, 0.15);" onclick="toggleRoomLayoutEditMode(${room.id})">
                  💾 Save Layout
                </button>
              </div>
            </div>
          ` : ''}

          ${viewMode === '3d' ? `
            <div class="stage-top-controls">
              <span class="stage-mode-pill">${renderUiSvg('iso3d', 14)} 3D Metric Space (${dims.width.toFixed(1)}m × ${dims.depth.toFixed(1)}m × ${dims.height.toFixed(1)}m)</span>
              <div class="stage-rot-group">
                <button onclick="${rotateLeftCall}" title="Rotate Left">↺</button>
                <button onclick="${rotateRightCall}" title="Rotate Right">↻</button>
                <button onclick="${resetCall}">Reset</button>
              </div>
            </div>
          ` : `
            <div class="stage-top-controls">
              <span class="stage-mode-pill">${renderUiSvg('blueprint', 14)} Architectural Blueprint (${dims.width.toFixed(2)}m × ${dims.depth.toFixed(2)}m)</span>
            </div>
          `}

          <div class="room-gui-canvas-wrap">
            ${viewMode === '2d' ? `
              <div class="room-2d-measured-wrap">
                <div class="room-ruler-top"><span>← ${dims.width.toFixed(2)} m →</span></div>
                <div class="room-2d-with-side-ruler">
                  <div class="room-ruler-left"><span>${dims.depth.toFixed(2)} m</span></div>
                  <div id="room-floor-canvas" class="room-2d-stage">
                    <div class="room-2d-grid"></div>
                    <div class="room-2d-wall-n">
                      <div class="bp-window-badge">🪟 Window</div>
                    </div>
                    <div class="room-2d-wall-s">
                      <div class="bp-door-arc"></div>
                      <div class="bp-door-sill">DOOR</div>
                    </div>
                    <div class="room-2d-wall-w"></div>
                    <div class="room-2d-wall-e"></div>
                    <div class="bp-center-zone">${escapeHtml(room.name)} Floor Area</div>
                    ${floorNodesHtml}
                  </div>
                </div>
              </div>
            ` : `
              <div id="room-stage-element" class="room-iso-stage" style="transform: rotateX(56deg) rotateZ(${stageAngle}deg) scale(0.92);">
                <div class="room-wall-left">
                  <div class="iso-window-pane">🪟 Window</div>
                </div>
                <div class="room-wall-right"></div>
                <div id="room-floor-canvas" class="room-iso-floor">
                  <div class="room-floor-grid"></div>
                  ${floorNodesHtml}
                </div>
              </div>
            `}
          </div>

          <!-- CLEAN LEGEND & BOARD MAP BAR (2D & 3D) -->
          <div class="stage-legend-bar">
            <div class="stage-legend-group">
              <span class="legend-title">Status:</span>
              <span class="legend-item"><span class="legend-dot on"></span> ON</span>
              <span class="legend-item"><span class="legend-dot off"></span> OFF</span>
            </div>
            <div class="stage-legend-group">
              <span class="legend-title">Switchboards:</span>
              ${boards.length === 0 ? '<span class="legend-muted">None assigned</span>' : boards.map((b, i) => `
                <span class="legend-board-chip">B${i + 1} ${escapeHtml(b.boardName)}</span>
              `).join('')}
            </div>
            <div class="stage-legend-group legend-dims">
              <span>${dims.width.toFixed(2)}m × ${dims.depth.toFixed(2)}m • ${roomRelays.length} Devices</span>
            </div>
          </div>
        </div>

        ${scenesHtml}
      </div>

      <!-- RIGHT PANEL: BOARD MINI-CARDS & ROOM APPLIANCES TOGGLE LIST -->
      <div style="display: flex; flex-direction: column; gap: 12px;">
        ${boards.length > 0 ? `
          <div class="stage-boards-summary">
            ${boards.map((b, i) => `
              <div class="stage-board-mini">
                <div class="stage-board-mini-left">
                  <span class="stage-board-num">B${i + 1}</span>
                  <div>
                    <div class="stage-board-mini-name">${escapeHtml(b.boardName)}</div>
                    <div class="stage-board-mini-sub">
                      <span class="${b.isOnline ? 'online' : 'offline'}">● ${b.isOnline ? 'Online' : 'Offline'}</span>
                      • ${b.activeCount}/${b.actuatorCount} ON
                    </div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="stage-appliances-card">
          <div class="stage-appliances-head">
            <div>
              <span class="stage-appliances-title">Room Appliances</span>
              <span class="stage-appliances-count">(${roomRelays.length})</span>
            </div>
            ${allowAdminEdit ? `
              <div style="display: flex; gap: 6px;">
                <button id="btn-right-panel-add-appliance" class="btn btn-secondary" style="display: ${isEditMode ? 'inline-block' : 'none'}; font-size: 10px; padding: 3px 8px; color: #38bdf8;" onclick="openAddRoomApplianceModal(${room.id})">+ Add</button>
                <button class="btn btn-secondary" style="font-size: 10px; padding: 3px 8px;" onclick="openAssignHardwareToRoomModal(${room.id})">🔗 Assign</button>
              </div>
            ` : ''}
          </div>

          <div class="stage-appliances-list">
            ${roomRelays.length === 0 ? `
              <div style="padding: 18px; text-align: center; color: #64748b; font-size: 12px;">
                No appliances assigned yet.
              </div>
            ` : roomRelays.map(r => {
              const isOn = Boolean(r.current_state);
              const isSensor = isSensorChannel(r);
              const cat = classifyRelayCategory(r);
              const stateCls = isOn ? (cat === 'light' ? 'on-light' : (cat === 'fan' ? 'on-fan' : 'on-power')) : '';
              const iconHtml = renderApplianceSvg(r.name, r.function, r.icon, { size: 18 });
              const bNum = boardIndexMap.get(r.node_id) || 1;
              return `
                <div class="stage-app-row">
                  <div class="stage-app-row-left">
                    <span class="stage-app-icon ${stateCls}">${iconHtml}</span>
                    <div>
                      <div class="stage-app-name">${escapeHtml(r.name || 'CH' + r.channel_id)}</div>
                      <div class="stage-app-meta">Board ${bNum} • CH${r.channel_id} (GPIO${r.pin != null ? r.pin : r.channel_id})</div>
                    </div>
                  </div>
                  <div style="display: flex; align-items: center; gap: 6px;">
                    ${allowAdminEdit ? `
                      <button class="btn btn-secondary room-appliance-edit-action-btn" style="display: ${isEditMode ? 'inline-block' : 'none'}; padding: 3px 7px; font-size: 11px; color: #f59e0b;" title="Edit Appliance" onclick="openEditRoomApplianceModal('${escapeHtml(r.node_id)}', ${r.channel_id}, ${room.id})">✏️</button>
                    ` : ''}
                    ${isSensor ? `
                      <span class="sb-sensor-pill">Sensor</span>
                    ` : `
                      <button id="room-gui-relay-btn-${escapeHtml(r.node_id)}-${r.channel_id}"
                              class="dash-relay-toggle-btn ${isOn ? 'btn-on' : 'btn-off'}"
                              style="width: 54px; padding: 4px 0;"
                              onclick="toggleRealQuickRelay('${escapeHtml(r.node_id)}', ${r.channel_id}, ${isOn})">
                        ${isOn ? 'ON' : 'OFF'}
                      </button>
                    `}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        ${hasIrNode ? `
          <div style="background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(168, 85, 247, 0.25); border-radius: 14px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 16px;">📡</span>
                <span style="font-size: 13px; font-weight: 700; color: #ffffff;">Room IR Remote</span>
              </div>
              <span style="font-size: 10px; color: #c084fc; background: rgba(168, 85, 247, 0.15); border: 1px solid rgba(168, 85, 247, 0.3); padding: 2px 6px; border-radius: 4px;">
                IR Ready
              </span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <button class="btn btn-danger" style="width: 38px; height: 38px; border-radius: 50%; font-weight: 800; font-size: 14px; background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); color: #f87171;" onclick="handleDispatchRoomIrCommand('0xA90', 'Power')">⏻</button>
              <div style="display: flex; gap: 6px;">
                <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 10px;" onclick="handleDispatchRoomIrCommand('0xA50', 'Source')">Source</button>
                <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 10px;" onclick="handleDispatchRoomIrCommand('0x290', 'Mute')">🔇</button>
              </div>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              <button class="btn btn-secondary" style="padding: 6px;" onclick="handleDispatchRoomIrCommand('0x490', 'Vol +')">VOL +</button>
              <button class="btn btn-secondary" style="padding: 6px;" onclick="handleDispatchRoomIrCommand('0xC90', 'Vol −')">VOL −</button>
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}
