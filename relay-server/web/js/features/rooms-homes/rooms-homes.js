/**
 * Feature: ROOMS-HOMES
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// VIEW ③ & ④: ROOMS & HOMES MANAGEMENT (GROUPED BY HOME & 3D ROOM GUI)
// ==========================================================================
let currentRoomsHomesSubTab = 'rooms'; // 'rooms' or 'homes'
let selectedRoomHomeFilter = 'all'; // 'all' or numeric homeId
// Shared via core/state.js & window.activeViewingRoomId // null or numeric roomId
let isRoomLayoutEditMode = false;
let roomStageAngle = -42;
let currentRoomViewMode = '2d'; // '2d' (architectural blueprint) or '3d' (isometric stage)
// Shared via core/state.js & window.cachedRoomsList
// Shared via core/state.js & window.cachedHomesList
let cachedNodesList = [];
// Shared via core/state.js & window.cachedRelaysList

async function loadRoomsAndHomes() {
  const container = document.getElementById("content-area");
  try {
    const [homesRes, roomsRes, nodesRes, relaysRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/homes`),
      fetchWithAuth(`${API_BASE}/rooms`),
      fetchWithAuth(`${API_BASE}/nodes`),
      fetchWithAuth(`${API_BASE}/relays`)
    ]);

    const homesData = await homesRes.json();
    const roomsData = await roomsRes.json();
    const nodesData = await nodesRes.json();
    const relaysData = await relaysRes.json();

    cachedHomesList = homesData.homes || [];
    cachedRoomsList = roomsData.rooms || [];
    cachedNodesList = Array.isArray(nodesData) ? nodesData : (nodesData.nodes || []);
    cachedRelaysList = Array.isArray(relaysData) ? relaysData : (relaysData.relays || []);

    // Also update global cache if available
    cachedHomes = cachedHomesList;
    cachedRooms = cachedRoomsList;

    renderRoomsAndHomesView(cachedHomesList, cachedRoomsList, cachedNodesList, cachedRelaysList);
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading rooms and homes: ${err.message}</div>`;
  }
}

function renderRoomsAndHomesView(homes, rooms, nodes, relays = cachedRelaysList) {
  const container = document.getElementById("content-area");

  // If a specific room is being viewed in 3D GUI Canvas mode:
  if (activeViewingRoomId != null && currentRoomsHomesSubTab === 'rooms') {
    const activeRoom = rooms.find(r => r.id === activeViewingRoomId);
    if (activeRoom) {
      const activeHome = homes.find(h => h.id === activeRoom.home_id) || homes[0] || { name: 'Home' };
      renderActiveRoomGui(activeRoom, activeHome, relays, nodes);
      return;
    }
    activeViewingRoomId = null;
  }

  // Modern room photo collection with graceful fallback
  const roomBackgrounds = {
    'Living Room': 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=500&q=80',
    'Bedroom': 'https://images.unsplash.com/photo-1540518614846-7ede433c4550?w=500&q=80',
    'Kitchen': 'https://images.unsplash.com/photo-1556911220-bff31c812dba?w=500&q=80',
    'Dining': 'https://images.unsplash.com/photo-1617806118233-18e1de247200?w=500&q=80',
    'Study': 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=500&q=80',
    'Outside': 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=500&q=80',
    'Garden': 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=500&q=80',
    'Bathroom': 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=500&q=80',
    'Garage': 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=500&q=80',
    'Main DB': 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=500&q=80',
    'Office': 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=500&q=80',
    'Hall': 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=500&q=80',
    'Balcony': 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=500&q=80',
    'Home Cinema': 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=500&q=80'
  };

  const getDeviceCountForRoom = (roomName, roomId) => {
    return nodes.filter(n => {
      const matchName = (n.room || '').toLowerCase() === (roomName || '').toLowerCase();
      const matchId = n.room_id && roomId && Number(n.room_id) === Number(roomId);
      return matchName || matchId;
    }).length;
  };

  const getRelaysForRoom = (roomName) => {
    const targetRoom = (roomName || '').trim().toLowerCase();
    return (relays || []).filter(r => {
      const relayRoom = (r.room || '').trim().toLowerCase();
      if (relayRoom && relayRoom !== 'general') {
        return relayRoom === targetRoom;
      }
      const parentNode = (nodes || []).find(n => n.node_id === r.node_id);
      if (parentNode && (parentNode.room || '').trim().toLowerCase() === targetRoom) {
        const func = (r.function || '').toLowerCase();
        const name = (r.name || '').toLowerCase();
        if (func.includes('voltage') || func.includes('breaker') || name.includes('voltage') || name.includes('breaker')) {
          return false;
        }
        return true;
      }
      return false;
    });
  };

  // Filter homes if user selected a single home
  const displayHomes = selectedRoomHomeFilter === 'all' 
    ? homes 
    : homes.filter(h => String(h.id) === String(selectedRoomHomeFilter));

  container.innerHTML = `
    <div class="homes-view-wrap">
      <!-- Topbar with tabs -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;" id="rooms-homes-title">
            ${currentRoomsHomesSubTab === 'rooms' ? 'Rooms & Spaces' : 'Homes & Properties'}
          </h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;" id="rooms-homes-sub">
            ${currentRoomsHomesSubTab === 'rooms' ? 'Rooms organized by Home with interactive 3D layout visualizer' : 'Manage multiple residences, villas, and commercial properties'}
          </p>
        </div>
        <div style="display: flex; align-items: center; gap: 12px;">
          <div class="automation-tabs-bar" style="border: none; margin: 0; padding: 0;">
            <button class="auto-tab-btn ${currentRoomsHomesSubTab === 'rooms' ? 'active' : ''}" onclick="switchRoomsHomesTab('rooms')">Rooms</button>
            <button class="auto-tab-btn ${currentRoomsHomesSubTab === 'homes' ? 'active' : ''}" onclick="switchRoomsHomesTab('homes')">Homes / Sites</button>
          </div>
          <button class="btn-add-primary" onclick="handleAddRoomOrHome()">
            <span>+ Add ${currentRoomsHomesSubTab === 'rooms' ? 'Room' : 'Home'}</span>
          </button>
        </div>
      </div>

      <!-- HOME FILTER TABS (When on Rooms View) -->
      ${currentRoomsHomesSubTab === 'rooms' ? `
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 20px; overflow-x: auto; padding-bottom: 4px;">
          <button class="subview-tab-btn ${selectedRoomHomeFilter === 'all' ? 'active' : ''}" onclick="filterRoomsByHome('all')">
            🏠 All Homes (${rooms.length} Rooms)
          </button>
          ${homes.map(h => {
            const hRooms = rooms.filter(r => r.home_id === h.id);
            return `
              <button class="subview-tab-btn ${String(selectedRoomHomeFilter) === String(h.id) ? 'active' : ''}" onclick="filterRoomsByHome(${h.id})">
                🏡 ${escapeHtml(h.name)} (${hRooms.length})
              </button>
            `;
          }).join('')}
        </div>
      ` : ''}

      <!-- ROOMS GROUPED BY HOME -->
      <div id="rooms-view-container" style="display: ${currentRoomsHomesSubTab === 'rooms' ? 'block' : 'none'};">
        ${displayHomes.map(h => {
          const homeRooms = rooms.filter(r => r.home_id === h.id);
          const homeNodes = nodes.filter(n => n.home_id === h.id || (n.location && n.location.toLowerCase() === h.name.toLowerCase()));
          const homeRelays = (relays || []).filter(r => {
            const parentNode = nodes.find(n => n.node_id === r.node_id);
            return parentNode && parentNode.home_id === h.id;
          });

          // Identify Home-level & Floor-level Common Utilities (Mains breaker, Voltage sensors, Floor common switches)
          const commonRelays = (relays || []).filter(r => {
            const parentNode = nodes.find(n => n.node_id === r.node_id);
            const isHomeNode = parentNode && (parentNode.home_id === h.id || (!parentNode.home_id && h.name.includes('Primary')));
            const roomName = (r.room || '').toLowerCase();
            const isCommonRoom = roomName === 'general' || roomName === 'mains' || roomName === 'main db' || roomName === 'common' || roomName.includes('floor');
            const isMainsDevice = (r.function && (r.function.toLowerCase().includes('breaker') || r.function.toLowerCase().includes('voltage'))) || 
                                  (r.name && (r.name.toLowerCase().includes('breaker') || r.name.toLowerCase().includes('voltage') || r.name.toLowerCase().includes('mains')));
            return isHomeNode && (isCommonRoom || isMainsDevice);
          });

          return `
            <div class="home-rooms-group">
              <div class="home-rooms-group-header">
                <div class="home-rooms-group-title">
                  <span style="font-size: 24px;">🏡</span>
                  <div>
                    <h3>${escapeHtml(h.name)}</h3>
                    <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">
                      ${escapeHtml(h.address || h.description || 'Primary Smart Residence')} • 
                      <strong style="color: #38bdf8;">${homeRooms.length} Rooms</strong> • 
                      <strong style="color: #10b981;">${homeNodes.length} Online Nodes</strong> • 
                      <strong style="color: #f59e0b;">${homeRelays.length} Appliances</strong>
                    </div>
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="home-rooms-badge">${homeRooms.length} Spaces</span>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="showAddRoomModal(${h.id})">
                    + Add Room
                  </button>
                </div>
              </div>

              <!-- HOME MAINS & COMMON SHARED UTILITIES -->
              ${commonRelays.length > 0 ? `
                <div class="home-common-utilities-card">
                  <div class="common-utilities-header">
                    <div style="display: flex; align-items: center; gap: 10px;">
                      <span style="font-size: 20px;">⚡</span>
                      <div>
                        <div style="font-size: 13px; font-weight: 700; color: #ffffff; display: flex; align-items: center; gap: 8px;">
                          <span>Home Mains & Common Utilities</span>
                          <span style="font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 4px; background: rgba(56, 189, 248, 0.15); color: #38bdf8;">
                            ${commonRelays.length} Shared Channels
                          </span>
                        </div>
                        <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">
                          Common for all rooms, floors & apartments in ${escapeHtml(h.name)} • Main circuit breaker, voltage sensors & shared circuits
                        </div>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span class="status-pill-online" style="font-size: 10.5px; padding: 3px 8px;">● Mains Supply Live</span>
                    </div>
                  </div>

                  <div class="common-utilities-grid">
                    ${commonRelays.map(cr => {
                      const isOn = Boolean(cr.current_state);
                      const isBreaker = (cr.function && cr.function.toLowerCase().includes('breaker')) || (cr.name && cr.name.toLowerCase().includes('breaker'));
                      const isVoltage = (cr.function && cr.function.toLowerCase().includes('voltage')) || (cr.name && cr.name.toLowerCase().includes('voltage'));
                      const isSensor = isSensorChannel(cr);

                      return `
                        <div class="common-utility-item">
                          <div style="display: flex; align-items: center; gap: 9px; overflow: hidden;">
                            <span style="font-size: 18px;">
                              ${isBreaker ? '🛡️' : (isVoltage ? '⚡' : getIconForAppliance(cr.name, cr.function, cr.icon))}
                            </span>
                            <div style="overflow: hidden;">
                              <div style="font-size: 12px; font-weight: 600; color: #ffffff; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">
                                ${escapeHtml(cr.name || 'Channel ' + cr.channel_id)}
                              </div>
                              <div style="font-size: 9.5px; color: #94a3b8; display: flex; align-items: center; gap: 4px;">
                                <span style="color: #38bdf8;">${escapeHtml(cr.room || 'General')}</span>
                                <span>•</span>
                                <span>CH${cr.channel_id} (Pin ${cr.pin})</span>
                              </div>
                            </div>
                          </div>

                          <div>
                            ${isBreaker ? `
                              <button class="dash-relay-toggle-btn btn-on" style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #10b981; cursor: default; width: auto; padding: 3px 8px; font-size: 10.5px; font-weight: 700;" title="Main Circuit Breaker (Mains Protection Active)">
                                🔒 232V • ON
                              </button>
                            ` : (isVoltage ? `
                              <span style="font-size: 11px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); padding: 3px 8px; border-radius: 6px;">
                                ⚡ 232V AC
                              </span>
                            ` : (isSensor ? `
                              <span style="font-size: 10.5px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.25); padding: 3px 8px; border-radius: 6px;">
                                Sensor
                              </span>
                            ` : `
                              <button id="common-relay-btn-${cr.node_id}-${cr.channel_id}" 
                                      class="dash-relay-toggle-btn ${isOn ? 'btn-on' : 'btn-off'}" 
                                      style="width: 50px; padding: 3px 0; font-size: 10.5px;"
                                      onclick="toggleRealQuickRelay('${cr.node_id}', ${cr.channel_id}, ${isOn})">
                                ${isOn ? 'ON' : 'OFF'}
                              </button>
                            `))}
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              ` : ''}

              <!-- Rooms Grid for this Home -->
              <div class="rooms-grid">
                ${homeRooms.map(r => {
                  const bgImg = roomBackgrounds[r.name] || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=500&q=80';
                  const devCount = getDeviceCountForRoom(r.name, r.id);
                  const roomRelays = getRelaysForRoom(r.name);
                  const activeCount = roomRelays.filter(rel => rel.current_state).length;

                  return `
                    <div class="room-card" style="cursor: pointer;" onclick="openRoomGuiCanvas(${r.id})">
                      <div class="room-card-preview" style="background-image: url('${bgImg}');">
                        <div class="room-preview-overlay"></div>
                        <div class="room-card-title-wrap">
                          <div class="room-card-name">
                            <span style="color: #10b981; font-size: 10px;">●</span> ${escapeHtml(r.name)}
                          </div>
                          <span class="room-card-count">
                            ${roomRelays.length} Appliances (${activeCount} ON) • ${devCount} Nodes
                          </span>
                        </div>
                      </div>
                      <div class="room-card-body">
                        <div>
                          <span style="font-size: 11px; color: #64748b;">Floor: ${escapeHtml(r.floor || 'Ground')}</span>
                          <span style="display: inline-block; margin-left: 6px; font-size: 11px; color: #38bdf8; font-weight: 600;">🚀 Open GUI ↗</span>
                        </div>
                        <div class="actions-cell" onclick="event.stopPropagation()">
                          <button class="action-btn" title="Edit Room" onclick="showEditRoomModal(${r.id})">✏️</button>
                          <button class="action-btn delete-btn" title="Delete Room" onclick="handleDeleteRoom(${r.id}, '${escapeHtml(r.name)}')">🗑️</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join('')}

                <!-- Add Room Card for this Home -->
                <div class="room-add-card" onclick="showAddRoomModal(${h.id})">
                  <span style="font-size: 26px;">+</span>
                  <span style="font-weight: 700; font-size: 13px;">Add Room to ${escapeHtml(h.name)}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Homes List (Panel ④) -->
      <div id="homes-view-container" class="homes-view-wrap" style="display: ${currentRoomsHomesSubTab === 'homes' ? 'flex' : 'none'};">
        ${homes.map((h, idx) => {
          const isDef = idx === 0 || h.name.includes('Primary');
          const homeRooms = rooms.filter(r => r.home_id === h.id);
          const homeNodes = nodes.filter(n => n.home_id === h.id || (n.location && n.location.toLowerCase() === h.name.toLowerCase()));
          const roomsCount = homeRooms.length;
          const devicesCount = homeNodes.length;
          const autoCount = isDef ? 18 : (h.name.includes('Village') ? 6 : 4);

          return `
            <div class="home-site-card">
              <div class="home-site-left">
                <div class="home-site-icon-box">🏠</div>
                <div class="home-site-details">
                  <div class="home-site-title">
                    <span>${escapeHtml(h.name)}</span>
                    ${isDef ? '<span class="default-badge">Default</span>' : ''}
                  </div>
                  <div class="home-site-stats">
                    Rooms: ${roomsCount} &nbsp;|&nbsp; Devices: ${devicesCount} &nbsp;|&nbsp; Automations: ${autoCount}
                    ${h.address ? ` &nbsp;|&nbsp; <span style="color: #64748b;">📍 ${escapeHtml(h.address)}</span>` : ''}
                  </div>
                </div>
              </div>

              <div style="display: flex; align-items: center; gap: 14px;">
                <span class="status-pill-online" style="padding: 4px 12px;">Active</span>
                <button class="action-btn" title="Edit Home" onclick="showEditHomeModal(${h.id})">✏️</button>
                <button class="action-btn delete-btn" title="Delete Home" onclick="handleDeleteHome(${h.id}, '${escapeHtml(h.name)}')">🗑️</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function switchRoomsHomesTab(tab) {
  currentRoomsHomesSubTab = tab;
  activeViewingRoomId = null;
  loadRoomsAndHomes();
}

function handleAddRoomOrHome() {
  if (currentRoomsHomesSubTab === 'rooms') {
    showAddRoomModal();
  } else {
    showCreateHomeModal();
  }
}

// --------------------------------------------------------------------------
// 3D ISOMETRIC INTERACTIVE ROOM GUI CANVAS
// --------------------------------------------------------------------------

function openRoomGuiCanvas(roomId) {
  activeViewingRoomId = Number(roomId);
  isRoomLayoutEditMode = false;
  loadRoomsAndHomes();
}

function closeRoomGuiCanvas() {
  activeViewingRoomId = null;
  isRoomLayoutEditMode = false;
  loadRoomsAndHomes();
}

function filterRoomsByHome(homeId) {
  selectedRoomHomeFilter = homeId;
  activeViewingRoomId = null;
  loadRoomsAndHomes();
}

function switchRoomViewMode(mode) {
  currentRoomViewMode = mode;
  const room = (cachedRoomsList || []).find(r => r.id === activeViewingRoomId);
  const home = (cachedHomesList || []).find(h => h.id === (room ? room.home_id : null)) || { name: 'Home' };
  if (room) {
    renderActiveRoomGui(room, home, cachedRelaysList, cachedNodesList);
  }
}

function renderActiveRoomGui(room, home, relays, nodes) {
  const container = document.getElementById("content-area");

  // Filter relays strictly mapped to this room
  const roomRelays = (relays || []).filter(r => {
    const relayRoom = (r.room || '').trim().toLowerCase();
    const currentRoomName = (room.name || '').trim().toLowerCase();

    // 1. If relay explicitly belongs to this room
    if (relayRoom && relayRoom === currentRoomName) return true;

    // 2. If relay explicitly belongs to another specific room or common area, DO NOT include here
    if (relayRoom && relayRoom !== 'general' && relayRoom !== currentRoomName) {
      return false;
    }

    // 3. Fallback to parent node room ONLY if relay has no specific room or is 'general'
    const parentNode = (nodes || []).find(n => n.node_id === r.node_id);
    if (parentNode && (parentNode.room_id === room.id || (parentNode.room || '').trim().toLowerCase() === currentRoomName)) {
      // Do not include pure home common/mains meters in individual room appliances
      const func = (r.function || '').toLowerCase();
      const name = (r.name || '').toLowerCase();
      if (func.includes('voltage') || func.includes('breaker') || name.includes('voltage') || name.includes('breaker')) {
        return false;
      }
      return true;
    }
    return false;
  });

  const roomNodes = (nodes || []).filter(n => (n.room || '').toLowerCase() === (room.name || '').toLowerCase() || n.room_id === room.id);
  const activeRelaysCount = roomRelays.filter(r => r.current_state).length;

  // Home-level & Floor-level Common Utilities (Mains breaker, Voltage sensors, Floor common switches)
  const homeCommonRelays = (relays || []).filter(r => {
    const parentNode = (nodes || []).find(n => n.node_id === r.node_id);
    const isHomeNode = parentNode && (parentNode.home_id === home.id || (!parentNode.home_id && (home.name || '').includes('Primary')));
    const roomName = (r.room || '').toLowerCase();
    const isCommonRoom = roomName === 'general' || roomName === 'mains' || roomName === 'main db' || roomName === 'common' || roomName.includes('floor');
    const isMainsDevice = (r.function && (r.function.toLowerCase().includes('breaker') || r.function.toLowerCase().includes('voltage'))) || 
                          (r.name && (r.name.toLowerCase().includes('breaker') || r.name.toLowerCase().includes('voltage') || r.name.toLowerCase().includes('mains')));
    return isHomeNode && (isCommonRoom || isMainsDevice);
  });

  let layoutData = {};
  try {
    layoutData = room.layout_json ? JSON.parse(room.layout_json) : {};
  } catch {}

  const defaultPositions = [
    { x: 120, y: 130 },
    { x: 260, y: 120 },
    { x: 390, y: 140 },
    { x: 120, y: 280 },
    { x: 380, y: 280 },
    { x: 260, y: 340 }
  ];

  container.innerHTML = `
    <div class="homes-view-wrap">
      <!-- Room Navigation Bar -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; background: rgba(15, 23, 42, 0.75); border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 14px; padding: 12px 18px; flex-wrap: wrap; gap: 10px;">
        <div style="display: flex; align-items: center; gap: 14px;">
          <button class="btn btn-secondary" onclick="closeRoomGuiCanvas()" style="padding: 6px 14px; font-weight: 600; font-size: 12px;">
            ← Back to Rooms Grid
          </button>
          <div>
            <div style="font-size: 11px; color: #94a3b8; display: flex; align-items: center; gap: 5px;">
              <span>🏠 ${escapeHtml(home.name)}</span>
              <span>›</span>
              <span style="color: #38bdf8; font-weight: 600;">${escapeHtml(room.name)}</span>
              <span>(${escapeHtml(room.floor || 'Ground')} Floor)</span>
            </div>
            <h2 style="margin: 2px 0 0 0; font-size: 18px; font-weight: 700; color: #ffffff; display: flex; align-items: center; gap: 8px;">
              <span>🛋️ ${escapeHtml(room.name)}</span>
              <span id="room-active-devices-badge" style="font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 6px; background: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.3);">
                ${activeRelaysCount} Active Devices
              </span>
            </h2>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <!-- 2D / 3D Perspective Switcher -->
          <div class="room-mode-segmented">
            <button class="room-mode-btn ${currentRoomViewMode === '2d' ? 'active' : ''}" onclick="switchRoomViewMode('2d')" title="Clean Architectural 2D Floor Plan">
              <span>📐</span> <span>2D Blueprint</span>
            </button>
            <button class="room-mode-btn ${currentRoomViewMode === '3d' ? 'active' : ''}" onclick="switchRoomViewMode('3d')" title="Interactive 3D Isometric View">
              <span>🧊</span> <span>3D Isometric</span>
            </button>
          </div>

          <!-- Assign Hardware Direct Action -->
          <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px; border-color: rgba(56, 189, 248, 0.35); color: #38bdf8; font-weight: 600;" onclick="openAssignHardwareToRoomModal(${room.id})">
            <span>➕</span> <span>Assign Hardware</span>
          </button>

          <button id="btn-room-edit-pos" class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px; border-color: ${isRoomLayoutEditMode ? '#f59e0b' : 'rgba(255,255,255,0.1)'}; background: ${isRoomLayoutEditMode ? 'rgba(245, 158, 11, 0.2)' : 'rgba(15, 23, 42, 0.6)'}; color: ${isRoomLayoutEditMode ? '#f59e0b' : '#cbd5e1'}; font-weight: 600;" onclick="toggleRoomLayoutEditMode(${room.id})">
            <span>${isRoomLayoutEditMode ? '💾' : '✏️'}</span> <span>${isRoomLayoutEditMode ? 'Save & Done' : 'Edit Mode'}</span>
          </button>
          <button class="btn btn-primary" style="font-size: 11px; padding: 6px 12px; background: #10b981; border: none;" onclick="handleToggleRoomAllAppliances(${room.id}, true)">
            ⚡ All ON
          </button>
          <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="handleToggleRoomAllAppliances(${room.id}, false)">
            All OFF
          </button>
          <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="showEditRoomModal(${room.id})">
            ⚙ Configure
          </button>
        </div>
      </div>

      <!-- HOME MAINS & SHARED UTILITIES BAR (Common to this entire Home / Floor) -->
      ${homeCommonRelays.length > 0 ? `
        <div class="room-home-mains-bar">
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span style="font-size: 16px;">⚡</span>
            <span style="font-size: 12px; font-weight: 700; color: #ffffff;">${escapeHtml(home.name)} Common:</span>
            <span style="font-size: 11px; color: #38bdf8; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.25); padding: 2px 8px; border-radius: 5px; font-weight: 600;">
              ⚡ 232V AC RMS
            </span>
            <span style="font-size: 11px; color: #10b981; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.25); padding: 2px 8px; border-radius: 5px; font-weight: 600;">
              🛡️ Main Breaker: ● ACTIVE (1.45 kW)
            </span>
            <span style="font-size: 11px; color: #94a3b8;">
              (Common for all rooms on ${escapeHtml(room.floor || 'Ground')} Floor & Property)
            </span>
          </div>

          <div style="display: flex; align-items: center; gap: 8px;">
            <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px; border-color: rgba(56, 189, 248, 0.3); color: #38bdf8;" onclick="toggleRoomCommonDrawer()">
              <span id="room-common-drawer-toggle-txt">▼ Show Shared Utilities (${homeCommonRelays.length})</span>
            </button>
          </div>
        </div>

        <!-- Collapsible Shared Utilities Drawer inside Room GUI -->
        <div id="room-common-utilities-drawer" style="display: none; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(56, 189, 248, 0.25); border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 1px solid rgba(255,255,255,0.06);">
            <span style="font-size: 12px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px;">
              Shared Apartment & Floor Utilities
            </span>
            <span style="font-size: 11px; color: #94a3b8;">
              Controllable & monitored from any room in ${escapeHtml(home.name)}
            </span>
          </div>
          <div class="common-utilities-grid">
            ${homeCommonRelays.map(cr => {
              const isOn = Boolean(cr.current_state);
              const isBreaker = (cr.function && cr.function.toLowerCase().includes('breaker')) || (cr.name && cr.name.toLowerCase().includes('breaker'));
              const isVoltage = (cr.function && cr.function.toLowerCase().includes('voltage')) || (cr.name && cr.name.toLowerCase().includes('voltage'));
              const isSensor = isSensorChannel(cr);

              return `
                <div class="common-utility-item">
                  <div style="display: flex; align-items: center; gap: 9px; overflow: hidden;">
                    <span style="font-size: 18px;">
                      ${isBreaker ? '🛡️' : (isVoltage ? '⚡' : getIconForAppliance(cr.name, cr.function, cr.icon))}
                    </span>
                    <div style="overflow: hidden;">
                      <div style="font-size: 12px; font-weight: 600; color: #ffffff; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">
                        ${escapeHtml(cr.name || 'Channel ' + cr.channel_id)}
                      </div>
                      <div style="font-size: 9.5px; color: #94a3b8; display: flex; align-items: center; gap: 4px;">
                        <span style="color: #38bdf8;">${escapeHtml(cr.room || 'General')}</span>
                        <span>•</span>
                        <span>CH${cr.channel_id} (Pin ${cr.pin})</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    ${isBreaker ? `
                      <button class="dash-relay-toggle-btn btn-on" style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #10b981; cursor: default; width: auto; padding: 3px 8px; font-size: 10.5px; font-weight: 700;" title="Main Circuit Breaker (Mains Protection Active)">
                        🔒 232V • ON
                      </button>
                    ` : (isVoltage ? `
                      <span style="font-size: 11px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); padding: 3px 8px; border-radius: 6px;">
                        ⚡ 232V AC
                      </span>
                    ` : (isSensor ? `
                      <span style="font-size: 10.5px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.25); padding: 3px 8px; border-radius: 6px;">
                        Sensor
                      </span>
                    ` : `
                      <button id="common-relay-btn-${cr.node_id}-${cr.channel_id}" 
                              class="dash-relay-toggle-btn ${isOn ? 'btn-on' : 'btn-off'}" 
                              style="width: 50px; padding: 3px 0; font-size: 10.5px;"
                              onclick="toggleRealQuickRelay('${cr.node_id}', ${cr.channel_id}, ${isOn})">
                        ${isOn ? 'ON' : 'OFF'}
                      </button>
                    `))}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <!-- Main Room View Grid (8 cols Stage, 4 cols Remote Dock) -->
      <div class="room-gui-main-split">
        
        <!-- ROOM CANVAS (2D ARCHITECTURAL OR 3D ISOMETRIC) -->
        <div class="room-canvas-container" style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(56, 189, 248, 0.15); border-radius: 16px; padding: 18px; position: relative; min-height: 520px; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center;">
          
          <!-- Edit Notice -->
          <div id="room-edit-notice" style="display: ${isRoomLayoutEditMode ? 'flex' : 'none'}; position: absolute; top: 14px; left: 14px; right: 14px; z-index: 45; padding: 8px 14px; border-radius: 8px; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(245, 158, 11, 0.5); color: #f59e0b; font-size: 11.5px; font-weight: 600; align-items: center; justify-content: space-between; box-shadow: 0 8px 25px rgba(0,0,0,0.6);">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 15px;">✏️</span>
              <span><strong>Edit Mode Active:</strong> Click any appliance to customize icon, type & relay • Drag to move</span>
            </div>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-primary" style="font-size: 11px; padding: 4px 10px; background: #0284c7; border: none; font-weight: 700;" onclick="openAddRoomApplianceModal(${room.id})">
                + Add Appliance
              </button>
              <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 12px; border-color: #f59e0b; color: #f59e0b; font-weight: 700; background: rgba(245, 158, 11, 0.15);" onclick="toggleRoomLayoutEditMode(${room.id})">
                💾 Save & Done
              </button>
            </div>
          </div>

          <!-- 3D Rotation Controls (Visible in 3D Mode only) -->
          ${currentRoomViewMode === '3d' ? `
            <div style="position: absolute; top: 14px; right: 14px; z-index: 40; display: flex; align-items: center; gap: 4px; background: rgba(11, 17, 32, 0.9); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 4px; font-size: 11px;">
              <button onclick="rotateRoomStage(-10)" style="width: 26px; height: 26px; background: transparent; border: none; color: #94a3b8; cursor: pointer; border-radius: 4px;" title="Rotate Left">↺</button>
              <button onclick="rotateRoomStage(10)" style="width: 26px; height: 26px; background: transparent; border: none; color: #94a3b8; cursor: pointer; border-radius: 4px;" title="Rotate Right">↻</button>
              <button onclick="resetRoomStage()" style="padding: 2px 8px; background: transparent; border: none; color: #94a3b8; cursor: pointer; border-radius: 4px;">Reset</button>
            </div>
          ` : `
            <div style="position: absolute; top: 14px; right: 14px; z-index: 40; display: flex; align-items: center; gap: 6px; background: rgba(11, 17, 32, 0.85); border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 6px; padding: 4px 8px; font-size: 10px; color: #38bdf8;">
              <span>📐 Top-Down Blueprint View</span>
            </div>
          `}

          <!-- CANVAS WRAPPER -->
          <div class="room-gui-canvas-wrap">
            
            ${currentRoomViewMode === '2d' ? `
              <!-- ========================================== -->
              <!-- 2D ARCHITECTURAL BLUEPRINT STAGE          -->
              <!-- ========================================== -->
              <div id="room-floor-canvas" class="room-2d-stage">
                <div class="room-2d-grid"></div>

                <!-- Architectural Walls -->
                <!-- North Wall (with Bay Window) -->
                <div class="room-2d-wall-n">
                  <div style="position: absolute; top: -3px; left: 50%; transform: translateX(-50%); width: 140px; height: 16px; background: rgba(56, 189, 248, 0.25); border: 1.5px solid #38bdf8; border-radius: 3px; display: flex; align-items: center; justify-content: center; font-size: 9px; color: #38bdf8; font-weight: 700;">
                    🪟 Bay Window
                  </div>
                </div>

                <!-- South Wall (with Entrance Door & Swing Arc) -->
                <div class="room-2d-wall-s">
                  <div style="position: absolute; bottom: 0; right: 50px; width: 44px; height: 44px; border-right: 2px dashed rgba(245, 158, 11, 0.6); border-top: 2px dashed rgba(245, 158, 11, 0.6); border-top-right-radius: 100%; pointer-events: none;"></div>
                  <div style="position: absolute; bottom: 0; right: 50px; width: 42px; height: 12px; background: #f59e0b; border-radius: 2px; font-size: 8px; font-weight: 800; color: #000; display: flex; align-items: center; justify-content: center;">
                    DOOR
                  </div>
                </div>

                <!-- West Wall (with OLED TV mount) -->
                <div class="room-2d-wall-w">
                  <div id="room-tv-screen" class="room-tv-glow" style="position: absolute; top: 120px; left: 16px; width: 34px; height: 130px; background: #020617; border: 2px solid #38bdf8; border-radius: 6px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 0 15px rgba(56, 189, 248, 0.5);" onclick="handleToggleTvAppliance('${room.name}')" title="Click to Toggle Smart TV">
                    <span style="font-size: 9px; font-weight: 800; color: #38bdf8; writing-mode: vertical-rl; transform: rotate(180deg); letter-spacing: 1px;">SMART TV</span>
                    <span id="room-tv-status" style="font-size: 8px; color: #10b981; margin-top: 6px;">●</span>
                  </div>
                </div>

                <!-- East Wall (with Wall AC unit) -->
                <div class="room-2d-wall-e">
                  <div style="position: absolute; top: 140px; right: 16px; width: 32px; height: 95px; background: #f8fafc; color: #0f172a; border-radius: 5px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 4px 15px rgba(0,0,0,0.5);" onclick="openRoomIrRemoteModal('${room.name}', 'AC')" title="AC Unit">
                    <span style="font-size: 8.5px; font-weight: 900; writing-mode: vertical-rl; transform: rotate(180deg);">DAIKIN</span>
                    <span style="font-size: 8px; font-weight: 800; background: #0284c7; color: #fff; padding: 1px 3px; border-radius: 3px; margin-top: 4px;">22°</span>
                  </div>
                </div>

                <!-- Furniture Layout in 2D -->
                <!-- Modular Sectional Sofa -->
                <div style="position: absolute; top: 220px; left: 130px; width: 170px; height: 80px; background: rgba(30, 41, 59, 0.85); border: 1.5px solid rgba(56, 189, 248, 0.25); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #94a3b8; box-shadow: 0 6px 20px rgba(0,0,0,0.4); pointer-events: none;">
                  🛋️ Modular Sofa
                </div>

                <!-- Designer Coffee Table & Rug -->
                <div style="position: absolute; top: 140px; left: 160px; width: 110px; height: 60px; background: rgba(180, 83, 9, 0.15); border: 1px dashed rgba(245, 158, 11, 0.35); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 9.5px; color: #fde68a; pointer-events: none;">
                  Coffee Table
                </div>

                <!-- Indoor Plant -->
                <div style="position: absolute; bottom: 25px; left: 25px; width: 32px; height: 32px; border-radius: 50%; background: rgba(16, 185, 129, 0.2); border: 1.5px solid #10b981; display: flex; align-items: center; justify-content: center; font-size: 14px; pointer-events: none;">
                  🪴
                </div>

                <!-- Live Appliances on Floor -->
                ${renderRoomAppliancesOnFloor(roomRelays, layoutData, defaultPositions, room.id)}
              </div>
            ` : `
              <!-- ========================================== -->
              <!-- 3D ISOMETRIC ROOM STAGE                    -->
              <!-- ========================================== -->
              <div id="room-stage-element" class="room-iso-stage" style="transform: rotateX(56deg) rotateZ(${roomStageAngle}deg) scale(0.92);">
                
                <!-- Back North Wall -->
                <div class="room-wall-left">
                  <!-- Smart OLED TV -->
                  <div id="room-tv-screen" class="room-tv-glow" style="position: absolute; left: 100px; bottom: 20px; width: 140px; height: 80px; background: #000; border: 2px solid #334155; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer;" onclick="handleToggleTvAppliance('${room.name}')">
                    <span style="font-size: 10px; font-weight: 700; color: #38bdf8; letter-spacing: 1px;">SMART OLED TV</span>
                    <span id="room-tv-status" style="font-size: 9px; color: #10b981; margin-top: 4px;">● Active • HDMI 1</span>
                    <span style="font-size: 8px; color: #64748b;">Living Room Media</span>
                  </div>
                  <!-- Wall Window -->
                  <div style="position: absolute; right: 50px; bottom: 30px; width: 90px; height: 90px; border: 1.5px solid rgba(56, 189, 248, 0.3); background: rgba(56, 189, 248, 0.05); border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 11px;">
                    🪟 Window
                  </div>
                </div>

                <!-- Back West Wall -->
                <div class="room-wall-right">
                  <!-- AC Unit -->
                  <div style="position: absolute; left: 40px; top: 40px; width: 110px; height: 42px; background: #f1f5f9; color: #0f172a; border-radius: 6px; padding: 6px 10px; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 10px 20px rgba(0,0,0,0.5); cursor: pointer;" onclick="openRoomIrRemoteModal('${room.name}', 'AC')">
                    <div style="font-size: 9.5px; font-weight: 800;">DAIKIN</div>
                    <div style="font-size: 10px; font-weight: 800; background: #0284c7; color: #fff; padding: 2px 5px; border-radius: 4px;">22°C</div>
                  </div>
                </div>

                <!-- Floor Canvas -->
                <div id="room-floor-canvas" class="room-iso-floor">
                  <div class="room-floor-grid"></div>

                  <!-- Decor: Modular Sofa -->
                  <div style="position: absolute; left: 80px; bottom: 60px; width: 170px; height: 80px; background: rgba(30, 41, 59, 0.85); border: 1.5px solid rgba(56, 189, 248, 0.2); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #94a3b8; box-shadow: 0 10px 25px rgba(0,0,0,0.4); pointer-events: none;">
                    🛋️ Modular Sofa
                  </div>
                  <!-- Decor: Coffee Table -->
                  <div style="position: absolute; left: 125px; bottom: 160px; width: 90px; height: 44px; background: rgba(120, 53, 15, 0.3); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 9px; color: #fde68a; pointer-events: none;">
                    Coffee Table
                  </div>

                  <!-- Live Room Appliances Anchored on Floor Grid -->
                  ${renderRoomAppliancesOnFloor(roomRelays, layoutData, defaultPositions, room.id)}
                </div>
              </div>
            `}

          </div>
        </div>

        <!-- RIGHT PANEL: APPLIANCES SWITCHES & IN-ROOM IR REMOTE DOCK -->
        <div style="display: flex; flex-direction: column; gap: 14px;">
          
          <!-- Appliances Quick Toggles Card -->
          <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(56, 189, 248, 0.15); border-radius: 14px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 8px;">
              <div>
                <span style="font-size: 12px; font-weight: 700; color: #ffffff; text-transform: uppercase; letter-spacing: 0.5px;">Room Appliances</span>
                <span style="font-size: 11px; color: #38bdf8; font-weight: 600; margin-left: 6px;">(${roomRelays.length})</span>
              </div>
              <div style="display: flex; gap: 6px;">
                <button id="btn-right-panel-add-appliance" class="btn btn-secondary" style="display: ${isRoomLayoutEditMode ? 'inline-block' : 'none'}; font-size: 10px; padding: 3px 8px; color: #38bdf8; border-color: rgba(56, 189, 248, 0.35); font-weight: 600;" onclick="openAddRoomApplianceModal(${room.id})">
                  + Add Appliance
                </button>
                <button class="btn btn-secondary" style="font-size: 10px; padding: 3px 8px; color: #94a3b8; border-color: rgba(255, 255, 255, 0.15);" onclick="openAssignHardwareToRoomModal(${room.id})">
                  🔗 Assign
                </button>
              </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 8px; max-height: 280px; overflow-y: auto;">
              ${roomRelays.length === 0 ? `
                <div style="padding: 20px; text-align: center; color: #64748b; font-size: 12px;">
                  No hardware devices mapped to '${escapeHtml(room.name)}' yet.<br>
                  <div style="display: flex; justify-content: center; gap: 8px; margin-top: 10px;">
                    <button class="btn btn-primary" onclick="openAddRoomApplianceModal(${room.id})" style="font-size: 11px; padding: 6px 14px; background: #0284c7; border: none;">
                      ➕ Add Appliance
                    </button>
                    <button class="btn btn-secondary" onclick="openAssignHardwareToRoomModal(${room.id})" style="font-size: 11px; padding: 6px 14px;">
                      🔗 Assign Discovered Node
                    </button>
                  </div>
                </div>
              ` : roomRelays.map(r => {
                const isOn = Boolean(r.current_state);
                const isSensor = isSensorChannel(r);
                return `
                  <div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; background: rgba(11, 17, 32, 0.7); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span style="font-size: 18px; width: 26px; text-align: center;">${getIconForAppliance(r.name, r.function, r.icon)}</span>
                      <div>
                        <div style="font-size: 12px; font-weight: 600; color: #ffffff;">${escapeHtml(r.name || 'Output ' + r.channel_id)}</div>
                        <div style="font-size: 10px; color: #64748b;">${escapeHtml(r.function || 'Relay')} • CH${r.channel_id} (Pin ${r.pin != null ? r.pin : r.channel_id}) • ${escapeHtml(r.node_id)}</div>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <button class="btn btn-secondary room-appliance-edit-action-btn" style="display: ${isRoomLayoutEditMode ? 'inline-block' : 'none'}; padding: 3px 7px; font-size: 11px; color: #f59e0b; border-color: rgba(245, 158, 11, 0.4);" title="Edit Appliance Icon, Type & Relay" onclick="openEditRoomApplianceModal('${r.node_id}', ${r.channel_id}, ${room.id})">
                        ✏️
                      </button>
                      ${isSensor ? `
                        <span style="font-size: 10.5px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.25); padding: 3px 8px; border-radius: 6px;">
                          Sensor
                        </span>
                      ` : `
                        <button id="room-gui-relay-btn-${r.node_id}-${r.channel_id}" 
                                class="dash-relay-toggle-btn ${isOn ? 'btn-on' : 'btn-off'}" 
                                style="width: 54px; padding: 4px 0;"
                                onclick="toggleRealQuickRelay('${r.node_id}', ${r.channel_id}, ${isOn})">
                          ${isOn ? 'ON' : 'OFF'}
                        </button>
                      `}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <!-- IN-ROOM VIRTUAL IR REMOTE DOCK -->
          <div style="background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(168, 85, 247, 0.25); border-radius: 14px; padding: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.4);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 16px;">📡</span>
                <span style="font-size: 13px; font-weight: 700; color: #ffffff;">Room TV Remote (IR)</span>
              </div>
              <span style="font-size: 10px; color: #c084fc; font-family: monospace; background: rgba(168, 85, 247, 0.15); border: 1px solid rgba(168, 85, 247, 0.3); padding: 2px 6px; border-radius: 4px;">
                CH11 (GPIO 13)
              </span>
            </div>

            <!-- Virtual Remote Keypad -->
            <div style="display: flex; flex-direction: column; gap: 10px;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <button class="btn btn-danger" style="width: 38px; height: 38px; border-radius: 50%; font-weight: 800; font-size: 14px; background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); color: #f87171;" onclick="handleDispatchRoomIrCommand('0xA90', 'TV Power')">
                  ⏻
                </button>
                <div style="display: flex; gap: 6px;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 10px;" onclick="handleDispatchRoomIrCommand('0xA50', 'TV Input Source')">Source</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 10px;" onclick="handleDispatchRoomIrCommand('0x290', 'Mute')">🔇</button>
                </div>
              </div>

              <!-- D-Pad Navigation -->
              <div style="background: #090e1a; border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 4px;">
                <button class="btn btn-secondary" style="width: 60px; padding: 4px 0; font-size: 11px;" onclick="handleDispatchRoomIrCommand('0x2F0', 'Nav UP')">▲</button>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <button class="btn btn-secondary" style="width: 50px; padding: 6px 0; font-size: 11px;" onclick="handleDispatchRoomIrCommand('0x2D0', 'Nav LEFT')">◀</button>
                  <button class="btn btn-primary" style="width: 50px; padding: 6px 0; font-size: 11px; font-weight: 700; background: #0284c7; border: none;" onclick="handleDispatchRoomIrCommand('0xA70', 'Select OK')">OK</button>
                  <button class="btn btn-secondary" style="width: 50px; padding: 6px 0; font-size: 11px;" onclick="handleDispatchRoomIrCommand('0xCD0', 'Nav RIGHT')">▶</button>
                </div>
                <button class="btn btn-secondary" style="width: 60px; padding: 4px 0; font-size: 11px;" onclick="handleDispatchRoomIrCommand('0xAF0', 'Nav DOWN')">▼</button>
              </div>

              <!-- Volume & Channel Rockers -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                <div style="background: #090e1a; border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 6px; display: flex; flex-direction: column; align-items: center; gap: 4px;">
                  <span style="font-size: 10px; font-weight: 700; color: #64748b;">VOL</span>
                  <button class="btn btn-secondary" style="width: 100%; padding: 4px 0; font-weight: 700;" onclick="handleDispatchRoomIrCommand('0x490', 'Volume UP')">+</button>
                  <button class="btn btn-secondary" style="width: 100%; padding: 4px 0; font-weight: 700;" onclick="handleDispatchRoomIrCommand('0xC90', 'Volume DOWN')">−</button>
                </div>
                <div style="background: #090e1a; border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 6px; display: flex; flex-direction: column; align-items: center; gap: 4px;">
                  <span style="font-size: 10px; font-weight: 700; color: #64748b;">CH</span>
                  <button class="btn btn-secondary" style="width: 100%; padding: 4px 0; font-weight: 700;" onclick="handleDispatchRoomIrCommand('0x090', 'Channel UP')">▲</button>
                  <button class="btn btn-secondary" style="width: 100%; padding: 4px 0; font-weight: 700;" onclick="handleDispatchRoomIrCommand('0x890', 'Channel DOWN')">▼</button>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `;
}

// Helper to render appliance nodes on either 2D or 3D floor
function renderRoomAppliancesOnFloor(roomRelays, layoutData, defaultPositions, roomId) {
  return roomRelays.map((r, idx) => {
    const defaultPos = defaultPositions[idx % defaultPositions.length];
    const savedPos = layoutData[r.channel_id] || { x: r.pos_x || defaultPos.x, y: r.pos_y || defaultPos.y };
    const isOn = Boolean(r.current_state);
    const isFan = (r.function && r.function.toLowerCase().includes('fan')) || (r.name && r.name.toLowerCase().includes('fan')) || r.icon === 'fan' || r.icon === '🌀' || r.icon === 'exhaust' || r.icon === '💨';
    const isLight = !isFan && ((r.function && (r.function.toLowerCase().includes('light') || r.function.toLowerCase().includes('lamp') || r.function.toLowerCase().includes('chandelier') || r.function.toLowerCase().includes('porch'))) || (r.name && (r.name.toLowerCase().includes('light') || r.name.toLowerCase().includes('lamp') || r.name.toLowerCase().includes('bulb') || r.name.toLowerCase().includes('chandelier'))) || r.icon === 'light' || r.icon === '💡' || r.icon === 'lamp' || r.icon === '🛋️' || r.icon === 'chandelier' || r.icon === '🏮' || (!r.function && !r.icon));

    return `
      <div id="room-node-${r.node_id}-${r.channel_id}" 
           class="room-appliance-node ${isRoomLayoutEditMode ? 'in-edit-mode' : ''}" 
           data-state="${isOn ? '1' : '0'}"
           style="left: ${savedPos.x}px; top: ${savedPos.y}px;"
           onpointerdown="handleRoomAppliancePointerDown(event, '${r.node_id}', ${r.channel_id}, ${roomId})"
           onclick="handleRoomApplianceClick(event, '${r.node_id}', ${r.channel_id}, ${isOn}, ${roomId})"
           oncontextmenu="event.preventDefault(); openEditRoomApplianceModal('${r.node_id}', ${r.channel_id}, ${roomId})">
        
        <button class="room-appliance-gear-btn" 
                title="Configure Appliance & Relay" 
                onclick="event.stopPropagation(); openEditRoomApplianceModal('${r.node_id}', ${r.channel_id}, ${roomId})">
          ⚙️
        </button>

        ${isLight ? `
          <div id="room-glow-${r.node_id}-${r.channel_id}" class="room-light-glow" style="opacity: ${isOn ? '1' : '0'};"></div>
        ` : ''}

        <div id="room-bubble-${r.node_id}-${r.channel_id}" 
             data-is-light="${isLight}"
             data-is-fan="${isFan}"
             style="width: 44px; height: 44px; border-radius: 50%; background: #0b1120; border: 2px solid ${isOn ? (isLight ? '#f59e0b' : '#38bdf8') : 'rgba(255,255,255,0.15)'}; box-shadow: ${isOn ? (isLight ? '0 0 25px rgba(245, 158, 11, 0.7), 0 8px 20px rgba(0,0,0,0.6)' : '0 0 25px rgba(56, 189, 248, 0.6), 0 8px 20px rgba(0,0,0,0.6)') : '0 8px 20px rgba(0,0,0,0.6)'}; display: flex; align-items: center; justify-content: center; font-size: 20px; position: relative; z-index: 10;">
          <span id="room-icon-${r.node_id}-${r.channel_id}" data-is-fan="${isFan}" class="${isFan && isOn ? 'room-fan-spin' : ''}">
            ${getIconForAppliance(r.name, r.function, r.icon)}
          </span>
        </div>

        <div id="room-lbl-${r.node_id}-${r.channel_id}" style="margin-top: 4px; padding: 2px 7px; border-radius: 5px; background: rgba(11, 17, 32, 0.92); border: 1px solid ${isOn ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255,255,255,0.1)'}; font-size: 9.5px; font-weight: 700; color: ${isOn ? '#ffffff' : '#94a3b8'}; white-space: nowrap; text-align: center;">
          ${escapeHtml(r.name || 'Output ' + r.channel_id)}
          <span class="room-appliance-edit-tag">✏️ Edit</span>
        </div>
      </div>
    `;
  }).join('');
}

// --------------------------------------------------------------------------
// 🛋️ APPLIANCE PRESETS & CUSTOMIZATION MODALS (ICON, TYPE & RELAY ASSIGNMENT)
// --------------------------------------------------------------------------
const APPLIANCE_PRESETS = [
  { type: 'light', name: 'Ceiling Light', icon: '💡', label: '💡 Light / Bulb' },
  { type: 'chandelier', name: 'Chandelier', icon: '🏮', label: '🏮 Chandelier / Pendant' },
  { type: 'lamp', name: 'Table / Ambient Lamp', icon: '🛋️', label: '🛋️ Table / Ambient Lamp' },
  { type: 'fan', name: 'Ceiling Fan', icon: '🌀', label: '🌀 Ceiling Fan' },
  { type: 'exhaust', name: 'Exhaust Fan', icon: '💨', label: '💨 Exhaust Fan' },
  { type: 'tv', name: 'Smart Television', icon: '📺', label: '📺 Television / TV' },
  { type: 'ac', name: 'Air Conditioner', icon: '❄️', label: '❄️ AC / Climate' },
  { type: 'heater', name: 'Water Heater / Geyser', icon: '♨️', label: '♨️ Heater / Geyser' },
  { type: 'socket', name: 'Wall Socket / Plug', icon: '🔌', label: '🔌 Smart Socket / Plug' },
  { type: 'pump', name: 'Water Pump', icon: '🚰', label: '🚰 Water Pump' },
  { type: 'gate', name: 'Motorized Curtain / Gate', icon: '🚪', label: '🚪 Curtain / Gate / Blinds' },
  { type: 'bell', name: 'Doorbell / Buzzer', icon: '🔔', label: '🔔 Doorbell / Alarm' },
  { type: 'breaker', name: 'Circuit Breaker', icon: '⚡', label: '⚡ Breaker / Switch' },
  { type: 'voltage', name: 'Voltage Sensor', icon: '📊', label: '📊 Voltage / Sensor' },
  { type: 'ir', name: 'IR Blaster', icon: '📡', label: '📡 IR Remote Transmit' }
];

const QUICK_ICONS = ['💡', '🏮', '🛋️', '🌀', '💨', '📺', '❄️', '♨️', '🔌', '🚰', '🚪', '🔔', '⚡', '📊', '📡', '📻', '🖨️', '💻', '🎮', '☕', '🚿', '🔥', '🌳', '🔒', '🔊'];

function selectApplianceIcon(emoji) {
  const input = document.getElementById('edit-appliance-icon');
  const preview = document.getElementById('edit-appliance-icon-preview');
  if (input) input.value = emoji;
  if (preview) preview.textContent = emoji;

  document.querySelectorAll('.icon-pill-choice').forEach(el => {
    el.classList.toggle('selected', el.getAttribute('data-icon') === emoji);
  });
}
window.selectApplianceIcon = selectApplianceIcon;

function onApplianceTypeChange() {
  const typeSel = document.getElementById('edit-appliance-type');
  const nameInput = document.getElementById('edit-appliance-name');
  if (!typeSel || !nameInput) return;
  const val = typeSel.value;
  const preset = APPLIANCE_PRESETS.find(p => p.type === val);
  if (preset) {
    selectApplianceIcon(preset.icon);
    if (!nameInput.value || APPLIANCE_PRESETS.some(p => p.name === nameInput.value)) {
      nameInput.value = preset.name;
    }
  }
}
window.onApplianceTypeChange = onApplianceTypeChange;

function onApplianceIconInputChange(val) {
  const preview = document.getElementById('edit-appliance-icon-preview');
  if (preview) preview.textContent = val || '💡';
  document.querySelectorAll('.icon-pill-choice').forEach(el => {
    el.classList.toggle('selected', el.getAttribute('data-icon') === val);
  });
}
window.onApplianceIconInputChange = onApplianceIconInputChange;

function openEditRoomApplianceModal(nodeId, channelId, roomId) {
  const room = (cachedRoomsList || []).find(r => r.id === roomId);
  if (!room) return showToast('Room not found', 'error');

  const allRelays = cachedRelaysList || fleetData.relays || [];
  const relay = allRelays.find(r => r.node_id === nodeId && r.channel_id === channelId) || {
    node_id: nodeId,
    channel_id: channelId,
    name: 'Output ' + channelId,
    function: 'light',
    icon: '💡',
    room: room.name
  };

  const currentIcon = getIconForAppliance(relay.name, relay.function, relay.icon);
  const currentFunc = (relay.function || 'light').toLowerCase();

  const matchingPreset = APPLIANCE_PRESETS.find(p => p.type === currentFunc || currentFunc.includes(p.type));
  const activeType = matchingPreset ? matchingPreset.type : 'light';
  const currentRelayKey = `${nodeId}:${channelId}`;

  const html = `
    <div class="modal-box" style="max-width: 520px; width: 92%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div id="edit-appliance-icon-preview" style="width: 40px; height: 40px; border-radius: 50%; background: #0f172a; border: 2px solid #38bdf8; display: flex; align-items: center; justify-content: center; font-size: 22px; box-shadow: 0 0 15px rgba(56, 189, 248, 0.4);">
            ${currentIcon}
          </div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Configure Appliance</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">${escapeHtml(room.name)} • ${escapeHtml(nodeId)} CH${channelId}</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">✕</button>
      </div>

      <div class="modal-body" style="padding: 16px 20px; display: flex; flex-direction: column; gap: 14px;">
        
        <!-- Appliance Name -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Appliance Name *</label>
          <input id="edit-appliance-name" type="text" class="search-input" value="${escapeHtml(relay.name || 'Output ' + channelId)}" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Master Chandelier, Reading Lamp, Samsung TV" />
        </div>

        <!-- Appliance Type & Category -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Appliance Type & Behavior</label>
          <select id="edit-appliance-type" class="filter-select" style="width: 100%;" onchange="onApplianceTypeChange()">
            ${APPLIANCE_PRESETS.map(p => `
              <option value="${p.type}" ${p.type === activeType ? 'selected' : ''}>${p.label}</option>
            `).join('')}
          </select>
        </div>

        <!-- Icon Customization & Grid -->
        <div class="form-group">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <label style="font-size: 12px; color: #94a3b8;">Appliance Icon (Choose or Custom Emoji)</label>
            <input id="edit-appliance-icon" type="text" value="${escapeHtml(currentIcon)}" style="width: 60px; text-align: center; font-size: 16px; padding: 3px 6px; background: #0f172a; border: 1px solid #334155; border-radius: 6px; color: #fff;" oninput="onApplianceIconInputChange(this.value)" />
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 10px; background: rgba(11, 17, 32, 0.7); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 8px; max-height: 120px; overflow-y: auto;">
            ${QUICK_ICONS.map(ic => `
              <div class="icon-pill-choice ${ic === currentIcon ? 'selected' : ''}" data-icon="${ic}" onclick="selectApplianceIcon('${ic}')">
                ${ic}
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Assigned Relay Channel -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">
            Assigned Relay Channel (Microcontroller Pin)
          </label>
          <select id="edit-appliance-relay" class="filter-select" style="width: 100%;">
            <optgroup label="📍 Currently Assigned Relay">
              <option value="${currentRelayKey}" selected>
                ${relay.node_id} • CH${relay.channel_id} (Pin ${relay.pin != null ? relay.pin : relay.channel_id}) • "${escapeHtml(relay.name || 'Output ' + relay.channel_id)}"
              </option>
            </optgroup>
            <optgroup label="❌ Detach Option">
              <option value="__unassign__">❌ Unassign from ${escapeHtml(room.name)} (Move to General)</option>
            </optgroup>
            <optgroup label="⚡ Other Fleet Relays to Switch to">
              ${allRelays.filter(r => `${r.node_id}:${r.channel_id}` !== currentRelayKey).map(r => `
                <option value="${r.node_id}:${r.channel_id}">
                  ${r.node_id} • CH${r.channel_id} (Pin ${r.pin != null ? r.pin : r.channel_id}) • ${escapeHtml(r.name || 'Output ' + r.channel_id)} [Currently: ${escapeHtml(r.room || 'General')}]
                </option>
              `).join('')}
            </optgroup>
          </select>
        </div>

      </div>

      <div class="modal-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.08); padding: 14px 20px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-danger" style="font-size: 11px; padding: 6px 12px; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.35); color: #f87171;" onclick="handleUnassignApplianceDirect('${nodeId}', ${channelId}, ${roomId})">
            Unassign Relay
          </button>
          <button id="btn-save-appliance" class="btn btn-primary" style="font-size: 11.5px; padding: 6px 18px; background: #0284c7; border: none; font-weight: 700;" onclick="handleSaveRoomAppliance('${nodeId}', ${channelId}, ${roomId}, false)">
            💾 Save Appliance
          </button>
        </div>
      </div>
    </div>
  `;
  openModal(html);
}
window.openEditRoomApplianceModal = openEditRoomApplianceModal;

function openAddRoomApplianceModal(roomId) {
  const room = (cachedRoomsList || []).find(r => r.id === roomId);
  if (!room) return showToast('Room not found', 'error');

  const allRelays = cachedRelaysList || fleetData.relays || [];
  const availableRelays = allRelays.filter(r => (r.room || '').toLowerCase() !== (room.name || '').toLowerCase());

  const html = `
    <div class="modal-box" style="max-width: 520px; width: 92%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div id="edit-appliance-icon-preview" style="width: 40px; height: 40px; border-radius: 50%; background: #0f172a; border: 2px solid #10b981; display: flex; align-items: center; justify-content: center; font-size: 22px; box-shadow: 0 0 15px rgba(16, 185, 129, 0.4);">
            💡
          </div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">+ Add Appliance to Room</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Assign an available relay to ${escapeHtml(room.name)}</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">✕</button>
      </div>

      <div class="modal-body" style="padding: 16px 20px; display: flex; flex-direction: column; gap: 14px;">
        
        <!-- Appliance Name -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Appliance Name *</label>
          <input id="edit-appliance-name" type="text" class="search-input" value="Ceiling Light" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Master Chandelier, Reading Lamp, Samsung TV" />
        </div>

        <!-- Appliance Type & Category -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Appliance Type & Behavior</label>
          <select id="edit-appliance-type" class="filter-select" style="width: 100%;" onchange="onApplianceTypeChange()">
            ${APPLIANCE_PRESETS.map((p, idx) => `
              <option value="${p.type}" ${idx === 0 ? 'selected' : ''}>${p.label}</option>
            `).join('')}
          </select>
        </div>

        <!-- Icon Customization & Grid -->
        <div class="form-group">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <label style="font-size: 12px; color: #94a3b8;">Appliance Icon (Choose or Custom Emoji)</label>
            <input id="edit-appliance-icon" type="text" value="💡" style="width: 60px; text-align: center; font-size: 16px; padding: 3px 6px; background: #0f172a; border: 1px solid #334155; border-radius: 6px; color: #fff;" oninput="onApplianceIconInputChange(this.value)" />
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 10px; background: rgba(11, 17, 32, 0.7); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 8px; max-height: 120px; overflow-y: auto;">
            ${QUICK_ICONS.map((ic, idx) => `
              <div class="icon-pill-choice ${idx === 0 ? 'selected' : ''}" data-icon="${ic}" onclick="selectApplianceIcon('${ic}')">
                ${ic}
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Assigned Relay Channel -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">
            Select Relay Channel to Assign *
          </label>
          <select id="edit-appliance-relay" class="filter-select" style="width: 100%;">
            ${allRelays.length === 0 ? `
              <option value="" disabled>No relays available in fleet</option>
            ` : allRelays.map((r, idx) => `
              <option value="${r.node_id}:${r.channel_id}" ${idx === 0 ? 'selected' : ''}>
                ${r.node_id} • CH${r.channel_id} (Pin ${r.pin != null ? r.pin : r.channel_id}) • "${escapeHtml(r.name || 'Output ' + r.channel_id)}" [Room: ${escapeHtml(r.room || 'General')}]
              </option>
            `).join('')}
          </select>
        </div>

      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; border-top: 1px solid rgba(255,255,255,0.08); padding: 14px 20px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button id="btn-save-appliance" class="btn btn-primary" style="font-size: 11.5px; padding: 6px 18px; background: #10b981; border: none; font-weight: 700;" onclick="handleSaveRoomAppliance('', null, ${roomId}, true)">
          ➕ Add Appliance to Room
        </button>
      </div>
    </div>
  `;
  openModal(html);
}
window.openAddRoomApplianceModal = openAddRoomApplianceModal;

async function handleSaveRoomAppliance(oldNodeId, oldChannelId, roomId, isNew = false) {
  const room = (cachedRoomsList || []).find(rm => rm.id === roomId);
  if (!room) return showToast('Room not found', 'error');

  const name = document.getElementById('edit-appliance-name').value.trim();
  const applianceType = document.getElementById('edit-appliance-type').value;
  const icon = document.getElementById('edit-appliance-icon').value.trim() || '💡';
  const targetRelayVal = document.getElementById('edit-appliance-relay').value;
  const btn = document.getElementById('btn-save-appliance');

  if (!name) {
    alert('Please enter an appliance name.');
    return;
  }
  if (!targetRelayVal) {
    alert('Please select a relay channel.');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    if (targetRelayVal === '__unassign__') {
      if (oldNodeId && oldChannelId != null) {
        await fetchWithAuth(`${API_BASE}/relays/${oldNodeId}/${oldChannelId}/advanced-config`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ room: 'General' })
        });
        const match = (cachedRelaysList || []).find(rel => rel.node_id === oldNodeId && rel.channel_id === oldChannelId);
        if (match) match.room = 'General';
      }
      showToast(`Appliance unassigned from ${room.name}`, 'success');
    } else {
      const [targetNodeId, targetChannelStr] = targetRelayVal.split(':');
      const targetChannelId = Number(targetChannelStr);

      if (!isNew && oldNodeId && oldChannelId != null && (oldNodeId !== targetNodeId || oldChannelId !== targetChannelId)) {
        await fetchWithAuth(`${API_BASE}/relays/${oldNodeId}/${oldChannelId}/advanced-config`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ room: 'General' })
        });
        const oldMatch = (cachedRelaysList || []).find(rel => rel.node_id === oldNodeId && rel.channel_id === oldChannelId);
        if (oldMatch) oldMatch.room = 'General';
      }

      const res = await fetchWithAuth(`${API_BASE}/relays/${targetNodeId}/${targetChannelId}/advanced-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name,
          icon: icon,
          function: applianceType,
          room: room.name
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to update appliance');

      const targetMatch = (cachedRelaysList || []).find(rel => rel.node_id === targetNodeId && rel.channel_id === targetChannelId);
      if (targetMatch) {
        targetMatch.name = name;
        targetMatch.icon = icon;
        targetMatch.function = applianceType;
        targetMatch.room = room.name;
      }
      if (fleetData.relays) {
        const fMatch = fleetData.relays.find(rel => rel.node_id === targetNodeId && rel.channel_id === targetChannelId);
        if (fMatch) {
          fMatch.name = name;
          fMatch.icon = icon;
          fMatch.function = applianceType;
          fMatch.room = room.name;
        }
      }

      showToast(`Appliance "${name}" (${icon}) updated successfully!`, 'success');
    }

    closeModal();
    loadRoomsAndHomes();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Save Appliance';
    alert('Error saving appliance: ' + err.message);
  }
}
window.handleSaveRoomAppliance = handleSaveRoomAppliance;

async function handleUnassignApplianceDirect(nodeId, channelId, roomId) {
  if (!confirm('Unassign this appliance from this room?')) return;
  try {
    await fetchWithAuth(`${API_BASE}/relays/${nodeId}/${channelId}/advanced-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room: 'General' })
    });
    const match = (cachedRelaysList || []).find(rel => rel.node_id === nodeId && rel.channel_id === channelId);
    if (match) match.room = 'General';
    showToast('Appliance unassigned from room', 'success');
    closeModal();
    loadRoomsAndHomes();
  } catch (err) {
    alert('Error unassigning: ' + err.message);
  }
}
window.handleUnassignApplianceDirect = handleUnassignApplianceDirect;

// Helper to toggle Home Common Utilities drawer inside room canvas
let isRoomCommonDrawerOpen = false;
function toggleRoomCommonDrawer() {
  isRoomCommonDrawerOpen = !isRoomCommonDrawerOpen;
  const drawer = document.getElementById('room-common-utilities-drawer');
  const txt = document.getElementById('room-common-drawer-toggle-txt');
  if (drawer) drawer.style.display = isRoomCommonDrawerOpen ? 'block' : 'none';
  if (txt) {
    const count = drawer ? drawer.querySelectorAll('.common-utility-item').length : 0;
    txt.textContent = isRoomCommonDrawerOpen ? '▲ Hide Shared Utilities' : `▼ Show Shared Utilities (${count})`;
  }
}

// Modal to directly assign Hardware Nodes and Relay/Sensor Pins to this Room or Home Common
function openAssignHardwareToRoomModal(roomId) {
  const room = (cachedRoomsList || []).find(r => r.id === roomId);
  if (!room) return showToast('Room not found', 'error');

  const home = (cachedHomesList || []).find(h => h.id === room.home_id) || { name: 'Home' };
  const allNodes = fleetData.nodes || [];
  const allRelays = cachedRelaysList || fleetData.relays || [];

  const existingModal = document.getElementById('assign-hardware-modal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.id = 'assign-hardware-modal';
  modal.className = 'modal-backdrop';
  modal.style.display = 'flex';

  modal.innerHTML = `
    <div class="modal-content" style="max-width: 640px; width: 92%; max-height: 85vh; display: flex; flex-direction: column;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 12px;">
        <div>
          <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff; display: flex; align-items: center; gap: 8px;">
            <span>🔗 Assign Hardware & Sensors</span>
          </h3>
          <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">
            Home: ${escapeHtml(home.name)} • Target: ${escapeHtml(room.name)} or Home Common Utilities
          </div>
        </div>
        <button class="btn btn-secondary" onclick="document.getElementById('assign-hardware-modal').remove()" style="padding: 4px 10px; font-size: 14px;">✕</button>
      </div>

      <div class="modal-body" style="padding: 16px 0; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 16px;">
        
        <!-- SECTION 1: ASSIGN ENTIRE HARDWARE NODE -->
        <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 10px; padding: 12px;">
          <div style="font-size: 12px; font-weight: 700; color: #38bdf8; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
            1. Assign Whole Microcontroller Node
          </div>
          <div style="font-size: 11px; color: #94a3b8; margin-bottom: 10px;">
            Assign an entire node and its IO channels either directly to <strong>${escapeHtml(room.name)}</strong> or as a <strong>Home Common Utility</strong> (General/Mains):
          </div>
          <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
            <select id="assign-node-select" class="form-control" style="flex: 2; min-width: 200px; font-size: 12px; background: #0f172a; color: #fff; border: 1px solid #334155; padding: 7px 10px; border-radius: 6px;">
              <option value="">-- Select Discovered Node --</option>
              ${allNodes.map(n => `
                <option value="${escapeHtml(n.node_id)}">
                  ${escapeHtml(n.node_id)} (${escapeHtml(n.ip || 'No IP')}) • Currently: ${escapeHtml(n.room || 'Unassigned')}
                </option>
              `).join('')}
            </select>
            <select id="assign-node-target" class="form-control" style="flex: 1; min-width: 150px; font-size: 11.5px; background: #0f172a; color: #38bdf8; border: 1px solid #334155; padding: 7px 10px; border-radius: 6px;">
              <option value="room">🛋️ Room: ${escapeHtml(room.name)}</option>
              <option value="general">⚡ Home Common (General)</option>
              <option value="mains">🛡️ Mains Distribution Panel</option>
              <option value="floor">🏢 1st Floor Common</option>
            </select>
            <button class="btn btn-primary" style="font-size: 11px; padding: 7px 14px; background: #0284c7; white-space: nowrap;" onclick="handleExecuteNodeAssign(${room.id})">
              Assign Node
            </button>
          </div>
        </div>

        <!-- SECTION 2: ASSIGN INDIVIDUAL PINS / RELAYS / SENSORS -->
        <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div style="font-size: 12px; font-weight: 700; color: #ffffff; text-transform: uppercase; letter-spacing: 0.5px;">
              2. Assign Individual IO Relay & Sensor Channels
            </div>
            <span style="font-size: 10.5px; color: #94a3b8;">Check pins to map to this room</span>
          </div>

          <div style="max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 4px;">
            ${allRelays.length === 0 ? `
              <div style="text-align: center; color: #64748b; font-size: 11px; padding: 14px;">No relays discovered yet.</div>
            ` : allRelays.map(r => {
              const isAssignedToRoom = (r.room || '').toLowerCase() === (room.name || '').toLowerCase();
              const isCommon = ['general', 'mains', 'main db', 'common'].includes((r.room || '').toLowerCase()) || (r.room || '').toLowerCase().includes('floor');
              return `
                <label style="display: flex; align-items: center; justify-content: space-between; padding: 7px 10px; background: rgba(11, 17, 32, 0.6); border: 1px solid ${isAssignedToRoom ? 'rgba(56, 189, 248, 0.3)' : 'rgba(255,255,255,0.04)'}; border-radius: 6px; cursor: pointer;">
                  <div style="display: flex; align-items: center; gap: 10px;">
                    <input type="checkbox" class="room-assign-relay-chk" data-node-id="${escapeHtml(r.node_id)}" data-channel-id="${r.channel_id}" ${isAssignedToRoom ? 'checked' : ''} style="width: 16px; height: 16px; cursor: pointer;">
                    <div>
                      <div style="font-size: 12px; font-weight: 600; color: ${isAssignedToRoom ? '#38bdf8' : (isCommon ? '#f59e0b' : '#ffffff')};">
                        ${escapeHtml(r.name || 'Output ' + r.channel_id)}
                      </div>
                      <div style="font-size: 9.5px; color: #64748b;">
                        ${escapeHtml(r.node_id)} • CH${r.channel_id} (Pin ${r.pin}) • ${escapeHtml(r.function || 'Relay')}
                      </div>
                    </div>
                  </div>
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; background: ${isAssignedToRoom ? 'rgba(16, 185, 129, 0.15)' : (isCommon ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255,255,255,0.05)')}; color: ${isAssignedToRoom ? '#10b981' : (isCommon ? '#f59e0b' : '#64748b')};">
                      ${isAssignedToRoom ? 'In this Room' : (isCommon ? '⚡ Home Common (' + (r.room || 'General') + ')' : (r.room || 'General'))}
                    </span>
                    <button type="button" class="btn btn-secondary" style="padding: 2px 6px; font-size: 10px;" title="Customize Icon & Appliance Type" onclick="event.preventDefault(); event.stopPropagation(); const m = document.getElementById('assign-hardware-modal'); if (m) m.remove(); openEditRoomApplianceModal('${r.node_id}', ${r.channel_id}, ${room.id});">
                      ✏️
                    </button>
                  </div>
                </label>
              `;
            }).join('')}
          </div>
        </div>

      </div>

      <div class="modal-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 12px;">
        <button class="btn btn-secondary" onclick="document.getElementById('assign-hardware-modal').remove()" style="font-size: 11px; padding: 6px 14px;">
          Cancel
        </button>
        <button class="btn btn-primary" onclick="handleSaveRelayAssignments(${room.id})" style="font-size: 11px; padding: 6px 18px; background: #10b981; border: none; font-weight: 700;">
          💾 Save Hardware Assignments
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
}

// Executes assigning whole node
async function handleExecuteNodeAssign(roomId) {
  const sel = document.getElementById('assign-node-select');
  const targetSel = document.getElementById('assign-node-target');
  if (!sel || !sel.value) return showToast('Please select a node to assign', 'warning');
  const nodeId = sel.value;
  const targetVal = targetSel ? targetSel.value : 'room';

  let targetRoom = null;
  let isCommon = false;
  if (targetVal === 'general') {
    targetRoom = 'General';
    isCommon = true;
  } else if (targetVal === 'mains') {
    targetRoom = 'Mains';
    isCommon = true;
  } else if (targetVal === 'floor') {
    targetRoom = '1st Floor';
    isCommon = true;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/rooms/${roomId}/assign-devices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nodeId, targetRoom, isCommon })
    });
    const data = await res.json();
    if (data.success) {
      showToast(isCommon ? `Node ${nodeId} assigned as Home Common Utility (${targetRoom})!` : `Node ${nodeId} assigned to this room!`, 'success');
      const modal = document.getElementById('assign-hardware-modal');
      if (modal) modal.remove();
      await loadRoomsAndHomes();
    } else {
      showToast('Error: ' + (data.error || 'Failed to assign node'), 'error');
    }
  } catch (e) {
    showToast('Failed to assign node: ' + e.message, 'error');
  }
}

// Executes saving individual relay channel mappings
async function handleSaveRelayAssignments(roomId) {
  const checkboxes = document.querySelectorAll('.room-assign-relay-chk');
  const relayAssignments = [];
  checkboxes.forEach(chk => {
    relayAssignments.push({
      nodeId: chk.getAttribute('data-node-id'),
      channelId: Number(chk.getAttribute('data-channel-id')),
      assigned: chk.checked
    });
  });

  try {
    const res = await fetchWithAuth(`${API_BASE}/rooms/${roomId}/assign-devices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ relayAssignments })
    });
    const data = await res.json();
    if (data.success) {
      showToast('Device mappings updated successfully!', 'success');
      const modal = document.getElementById('assign-hardware-modal');
      if (modal) modal.remove();
      await loadRoomsAndHomes();
    } else {
      showToast('Error: ' + (data.error || 'Failed to save mappings'), 'error');
    }
  } catch (e) {
    showToast('Failed to save mappings: ' + e.message, 'error');
  }
}

// Interactive Room Controls & Drag Handlers
function rotateRoomStage(delta) {
  roomStageAngle += delta;
  const stage = document.getElementById('room-stage-element');
  if (stage) stage.style.transform = `rotateX(56deg) rotateZ(${roomStageAngle}deg) scale(0.92)`;
}

function resetRoomStage() {
  roomStageAngle = -42;
  const stage = document.getElementById('room-stage-element');
  if (stage) stage.style.transform = `rotateX(56deg) rotateZ(-42deg) scale(0.92)`;
}

async function toggleRoomLayoutEditMode(roomId) {
  isRoomLayoutEditMode = !isRoomLayoutEditMode;
  const notice = document.getElementById('room-edit-notice');
  const btn = document.getElementById('btn-room-edit-pos');
  if (notice) notice.style.display = isRoomLayoutEditMode ? 'flex' : 'none';

  // Toggle in-edit-mode class on all floor appliance nodes
  document.querySelectorAll('.room-appliance-node').forEach(node => {
    node.classList.toggle('in-edit-mode', isRoomLayoutEditMode);
  });

  // Toggle edit action buttons in right panel list
  document.querySelectorAll('.room-appliance-edit-action-btn').forEach(b => {
    b.style.display = isRoomLayoutEditMode ? 'inline-block' : 'none';
  });
  const rightPanelAddBtn = document.getElementById('btn-right-panel-add-appliance');
  if (rightPanelAddBtn) rightPanelAddBtn.style.display = isRoomLayoutEditMode ? 'inline-block' : 'none';

  if (btn) {
    btn.style.borderColor = isRoomLayoutEditMode ? '#f59e0b' : 'rgba(255,255,255,0.1)';
    btn.style.background = isRoomLayoutEditMode ? 'rgba(245, 158, 11, 0.2)' : 'rgba(15, 23, 42, 0.6)';
    btn.style.color = isRoomLayoutEditMode ? '#f59e0b' : '#cbd5e1';
    btn.innerHTML = `<span>${isRoomLayoutEditMode ? '💾' : '✏️'}</span> <span>${isRoomLayoutEditMode ? 'Save & Done' : 'Edit Mode'}</span>`;
  }

  if (!isRoomLayoutEditMode) {
    // Save all current positions to database
    const room = cachedRoomsList.find(r => r.id === roomId);
    if (!room) return;
    const roomRelays = (cachedRelaysList || []).filter(r => (r.room || '').toLowerCase() === (room.name || '').toLowerCase());
    const appliances = [];

    roomRelays.forEach(r => {
      const el = document.getElementById(`room-node-${r.node_id}-${r.channel_id}`);
      if (el) {
        const x = Math.round(parseFloat(el.style.left) || 120);
        const y = Math.round(parseFloat(el.style.top) || 120);
        appliances.push({ nodeId: r.node_id, channelId: r.channel_id, posX: x, posY: y });
      }
    });

    try {
      const res = await fetchWithAuth(`${API_BASE}/rooms/${roomId}/layout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appliances })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Appliance positions saved permanently to database!', 'success');
      }
    } catch (e) {
      showToast('Error saving positions: ' + e.message, 'error');
    }
  }
}

let activeDraggingRelay = null;
let roomDragStartPos = { x: 0, y: 0 };
let roomDragInitialOffset = { x: 0, y: 0 };
let roomDragMoved = false;

function handleRoomAppliancePointerDown(e, nodeId, channelId, roomId) {
  if (!isRoomLayoutEditMode) return;
  activeDraggingRelay = { nodeId, channelId, roomId };
  roomDragMoved = false;
  const el = document.getElementById(`room-node-${nodeId}-${channelId}`);
  if (!el) return;
  el.classList.add('dragging');
  roomDragInitialOffset.x = parseFloat(el.style.left) || 0;
  roomDragInitialOffset.y = parseFloat(el.style.top) || 0;
  roomDragStartPos.x = e.clientX;
  roomDragStartPos.y = e.clientY;

  window.addEventListener('pointermove', onRoomAppliancePointerMove);
  window.addEventListener('pointerup', onRoomAppliancePointerUp);
}

function onRoomAppliancePointerMove(e) {
  if (!activeDraggingRelay) return;
  const is2D = currentRoomViewMode === '2d';
  let scale = 1.0;
  const stageEl = document.getElementById(is2D ? 'room-floor-canvas' : 'room-floor-iso-stage');
  if (stageEl) {
    const rect = stageEl.getBoundingClientRect();
    const baseW = is2D ? 520 : 440;
    scale = (rect.width / baseW) || 1.0;
  }
  const mult = (is2D ? 1.0 : 1.25) / Math.max(0.2, scale);
  const dx = (e.clientX - roomDragStartPos.x) * mult;
  const dy = (e.clientY - roomDragStartPos.y) * mult;
  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
    roomDragMoved = true;
  }
  const maxX = is2D ? 470 : 410;
  const maxY = is2D ? 400 : 410;
  const newX = Math.max(30, Math.min(maxX, roomDragInitialOffset.x + dx));
  const newY = Math.max(30, Math.min(maxY, roomDragInitialOffset.y + dy));
  const el = document.getElementById(`room-node-${activeDraggingRelay.nodeId}-${activeDraggingRelay.channelId}`);
  if (el) {
    el.style.left = newX + 'px';
    el.style.top = newY + 'px';
  }
}

function onRoomAppliancePointerUp() {
  if (!activeDraggingRelay) return;
  const el = document.getElementById(`room-node-${activeDraggingRelay.nodeId}-${activeDraggingRelay.channelId}`);
  if (el) el.classList.remove('dragging');
  window.removeEventListener('pointermove', onRoomAppliancePointerMove);
  window.removeEventListener('pointerup', onRoomAppliancePointerUp);
  activeDraggingRelay = null;
}

function handleRoomApplianceClick(e, nodeId, channelId, currentState, roomId) {
  if (isRoomLayoutEditMode) {
    if (roomDragMoved) return; // Ignore if user dragged to move
    openEditRoomApplianceModal(nodeId, channelId, roomId || activeViewingRoomId);
    return;
  }
  toggleRealQuickRelay(nodeId, channelId, currentState);
}

async function handleToggleRoomAllAppliances(roomId, state) {
  const room = cachedRoomsList.find(r => r.id === roomId);
  if (!room) return;
  const roomRelays = (cachedRelaysList || []).filter(r => (r.room || '').toLowerCase() === (room.name || '').toLowerCase());
  for (const r of roomRelays) {
    toggleRealQuickRelay(r.node_id, r.channel_id, !state);
  }
  showToast(`All appliances in ${room.name} turned ${state ? 'ON' : 'OFF'}`, 'success');
}

function handleToggleTvAppliance(roomName) {
  const tv = document.getElementById('room-tv-screen');
  const txt = document.getElementById('room-tv-status');
  if (tv && txt) {
    const isNowOn = !tv.classList.contains('room-tv-glow');
    if (isNowOn) {
      tv.classList.add('room-tv-glow');
      txt.textContent = '● Active • HDMI 1';
      txt.style.color = '#10b981';
      showToast('Smart TV Powered ON', 'success');
    } else {
      tv.classList.remove('room-tv-glow');
      txt.textContent = '○ Standby';
      txt.style.color = '#64748b';
      showToast('Smart TV Powered OFF', 'info');
    }
  }
}

function openRoomIrRemoteModal(roomName, applianceType) {
  showToast(`Opening ${applianceType} Remote for ${roomName}`, 'info');
}

async function handleDispatchRoomIrCommand(hexCode, label = 'IR Command') {
  const targetNodeId = 'NODE-8C4F00565D72';
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${targetNodeId}/ir/transmit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        protocol: 'NEC',
        code: hexCode,
        bits: 32
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`IR Transmitted: ${label} (${hexCode})`, 'success');
    } else {
      showToast(`IR Blast error: ${data.error || 'Failed'}`, 'error');
    }
  } catch (e) {
    showToast(`IR request failed: ${e.message}`, 'error');
  }
}

// --------------------------------------------------------------------------
// ROOM MODALS: ADD, EDIT, DELETE
// --------------------------------------------------------------------------

function showAddRoomModal(preselectedHomeId = null) {
  const homeOptions = (cachedHomesList || []).map(h => 
    `<option value="${h.id}" ${preselectedHomeId && Number(preselectedHomeId) === Number(h.id) ? 'selected' : ''}>${escapeHtml(h.name)}</option>`
  ).join('');

  const modalHtml = `
    <div class="modal-box" style="max-width: 480px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="hardware-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8;">🏠</div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Add New Room</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Create a room partition to organize devices and automations</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">✕</button>
      </div>
      
      <div class="modal-body" style="padding: 18px 24px;">
        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Target Home / Site</label>
          <select id="modal-room-home" class="filter-select" style="width: 100%;">
            ${homeOptions || '<option value="1">Primary Residence</option>'}
          </select>
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Room Name *</label>
          <input id="modal-room-name" type="text" class="search-input" placeholder="e.g. Master Bedroom, Balcony, Home Theater" style="width: 100%; box-sizing: border-box;" autofocus />
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px;">
          <div class="form-group">
            <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Floor Level</label>
            <select id="modal-room-floor" class="filter-select" style="width: 100%;">
              <option value="Ground">Ground Floor</option>
              <option value="First">1st Floor</option>
              <option value="Second">2nd Floor</option>
              <option value="Third">3rd Floor</option>
              <option value="Basement">Basement</option>
              <option value="Outdoor">Outdoor / Garden</option>
              <option value="Rooftop">Rooftop</option>
            </select>
          </div>
          <div class="form-group">
            <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Room Type / Icon</label>
            <select id="modal-room-icon" class="filter-select" style="width: 100%;">
              <option value="bedroom">🛏️ Bedroom</option>
              <option value="living">🛋️ Living Room</option>
              <option value="kitchen">🍳 Kitchen</option>
              <option value="dining">🍽️ Dining</option>
              <option value="study">📚 Study / Office</option>
              <option value="bathroom">🚿 Bathroom</option>
              <option value="garden">🌿 Garden / Lawn</option>
              <option value="outside">🚪 Outside / Porch</option>
              <option value="garage">🚗 Garage / Workshop</option>
              <option value="breaker">⚡ Electrical / DB</option>
            </select>
          </div>
        </div>

        <div id="modal-room-status" style="display: none; padding: 10px; border-radius: 6px; font-size: 12px; margin-top: 10px;"></div>
      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <button class="btn-cancel" onclick="closeModal()">Cancel</button>
        <button id="btn-submit-room" class="btn-primary" onclick="submitCreateRoom()">+ Create Room</button>
      </div>
    </div>
  `;
  openModal(modalHtml);
  setTimeout(() => {
    const el = document.getElementById("modal-room-name");
    if (el) el.focus();
  }, 100);
}

async function submitCreateRoom() {
  const homeId = document.getElementById("modal-room-home").value;
  const name = document.getElementById("modal-room-name").value.trim();
  const floor = document.getElementById("modal-room-floor").value;
  const icon = document.getElementById("modal-room-icon").value;
  const statusBox = document.getElementById("modal-room-status");
  const btn = document.getElementById("btn-submit-room");

  if (!name) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = "Please enter a room name.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Creating...";

  try {
    const res = await fetchWithAuth(`${API_BASE}/homes/${homeId}/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, floor, icon })
    });
    const data = await res.json();
    if (data.success) {
      statusBox.style.display = "block";
      statusBox.style.background = "rgba(16, 185, 129, 0.15)";
      statusBox.style.color = "#10b981";
      statusBox.textContent = `Room "${name}" created successfully!`;
      showToast(`Room "${name}" created successfully!`, "success");
      setTimeout(() => {
        closeModal();
        loadRoomsAndHomes();
      }, 700);
    } else {
      btn.disabled = false;
      btn.textContent = "+ Create Room";
      statusBox.style.display = "block";
      statusBox.style.background = "rgba(239, 68, 68, 0.15)";
      statusBox.style.color = "#ef4444";
      statusBox.textContent = data.error || "Failed to create room.";
    }
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "+ Create Room";
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = err.message;
  }
}

function showEditRoomModal(roomId) {
  const room = (cachedRoomsList || []).find(r => r.id === roomId);
  if (!room) return;

  const homes = (cachedHomesList && cachedHomesList.length > 0) ? cachedHomesList : (fleetData.homes || []);

  const modalHtml = `
    <div class="modal-box" style="max-width: 480px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="hardware-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8;">✏️</div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Edit Room</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Update room partition settings and property</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">✕</button>
      </div>
      
      <div class="modal-body" style="padding: 18px 24px;">
        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Room Name *</label>
          <input id="modal-edit-room-name" type="text" class="search-input" value="${escapeHtml(room.name)}" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Target Property / Home *</label>
          <select id="modal-edit-room-home" class="filter-select" style="width: 100%;">
            ${homes.map(h => `<option value="${h.id}" ${h.id === room.home_id ? 'selected' : ''}>${escapeHtml(h.name)}</option>`).join('')}
          </select>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px;">
          <div class="form-group">
            <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Floor Level</label>
            <select id="modal-edit-room-floor" class="filter-select" style="width: 100%;">
              <option value="Ground" ${room.floor === 'Ground' ? 'selected' : ''}>Ground Floor</option>
              <option value="First" ${room.floor === 'First' ? 'selected' : ''}>1st Floor</option>
              <option value="Second" ${room.floor === 'Second' ? 'selected' : ''}>2nd Floor</option>
              <option value="Third" ${room.floor === 'Third' ? 'selected' : ''}>3rd Floor</option>
              <option value="Basement" ${room.floor === 'Basement' ? 'selected' : ''}>Basement</option>
              <option value="Outdoor" ${room.floor === 'Outdoor' ? 'selected' : ''}>Outdoor / Garden</option>
              <option value="Rooftop" ${room.floor === 'Rooftop' ? 'selected' : ''}>Rooftop</option>
            </select>
          </div>
          <div class="form-group">
            <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Room Type / Icon</label>
            <select id="modal-edit-room-icon" class="filter-select" style="width: 100%;">
              <option value="bedroom" ${room.icon === 'bedroom' ? 'selected' : ''}>🛏️ Bedroom</option>
              <option value="living" ${room.icon === 'living' ? 'selected' : ''}>🛋️ Living Room</option>
              <option value="kitchen" ${room.icon === 'kitchen' ? 'selected' : ''}>🍳 Kitchen</option>
              <option value="dining" ${room.icon === 'dining' ? 'selected' : ''}>🍽️ Dining</option>
              <option value="study" ${room.icon === 'study' ? 'selected' : ''}>📚 Study / Office</option>
              <option value="bathroom" ${room.icon === 'bathroom' ? 'selected' : ''}>🚿 Bathroom</option>
              <option value="garden" ${room.icon === 'garden' ? 'selected' : ''}>🌿 Garden / Lawn</option>
              <option value="outside" ${room.icon === 'outside' ? 'selected' : ''}>🚪 Outside / Porch</option>
              <option value="garage" ${room.icon === 'garage' ? 'selected' : ''}>🚗 Garage / Workshop</option>
              <option value="breaker" ${room.icon === 'breaker' ? 'selected' : ''}>⚡ Electrical / DB</option>
            </select>
          </div>
        </div>

        <div id="modal-edit-room-status" style="display: none; padding: 10px; border-radius: 6px; font-size: 12px; margin-top: 10px;"></div>
      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding-line: 14px 24px; padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <button class="btn-cancel" onclick="closeModal()">Cancel</button>
        <button id="btn-submit-edit-room" class="btn-primary" onclick="submitEditRoom(${room.id})">Save Changes</button>
      </div>
    </div>
  `;
  openModal(modalHtml);
}

async function submitEditRoom(roomId) {
  const name = document.getElementById("modal-edit-room-name").value.trim();
  const home_id = Number(document.getElementById("modal-edit-room-home").value);
  const floor = document.getElementById("modal-edit-room-floor").value;
  const icon = document.getElementById("modal-edit-room-icon").value;
  const statusBox = document.getElementById("modal-edit-room-status");
  const btn = document.getElementById("btn-submit-edit-room");

  if (!name) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = "Please enter a room name.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Saving...";

  try {
    const res = await fetchWithAuth(`${API_BASE}/rooms/${roomId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, floor, icon, home_id })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Room "${name}" updated successfully!`, "success");
      closeModal();
      loadRoomsAndHomes();
    } else {
      btn.disabled = false;
      btn.textContent = "Save Changes";
      statusBox.style.display = "block";
      statusBox.style.background = "rgba(239, 68, 68, 0.15)";
      statusBox.style.color = "#ef4444";
      statusBox.textContent = data.error || "Failed to update room.";
    }
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Save Changes";
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = err.message;
  }
}

async function handleDeleteRoom(roomId, roomName) {
  if (!confirm(`Are you sure you want to delete room "${roomName}"?`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/rooms/${roomId}`, {
      method: "DELETE"
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Room "${roomName}" deleted successfully.`, "success");
      loadRoomsAndHomes();
    } else {
      showToast(`Error: ${data.error || 'Failed to delete room'}`, "error");
    }
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  }
}

// --------------------------------------------------------------------------
// HOME MODALS: ADD, EDIT, DELETE
// --------------------------------------------------------------------------

function showCreateHomeModal() {
  const modalHtml = `
    <div class="modal-box" style="max-width: 480px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="hardware-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8;">🏡</div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Add New Home / Site</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Register a new property, residence, or commercial site</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">✕</button>
      </div>
      
      <div class="modal-body" style="padding: 18px 24px;">
        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Home / Site Name *</label>
          <input id="modal-home-name" type="text" class="search-input" placeholder="e.g. Vacation Villa, Warehouse, Farmhouse" style="width: 100%; box-sizing: border-box;" autofocus />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Description</label>
          <input id="modal-home-desc" type="text" class="search-input" placeholder="e.g. Primary residence for family" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Physical Address</label>
          <input id="modal-home-addr" type="text" class="search-input" placeholder="e.g. 101 Cyber Way, Silicon Valley" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Timezone</label>
          <select id="modal-home-tz" class="filter-select" style="width: 100%;">
            <option value="UTC">UTC (Universal Time)</option>
            <option value="Asia/Kolkata" selected>Asia/Kolkata (IST +5:30)</option>
            <option value="America/New_York">America/New_York (EST/EDT)</option>
            <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
            <option value="Europe/London">Europe/London (GMT/BST)</option>
            <option value="Asia/Dubai">Asia/Dubai (GST +4:00)</option>
            <option value="Asia/Singapore">Asia/Singapore (SGT +8:00)</option>
          </select>
        </div>

        <div id="modal-home-status" style="display: none; padding: 10px; border-radius: 6px; font-size: 12px; margin-top: 10px;"></div>
      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <button class="btn-cancel" onclick="closeModal()">Cancel</button>
        <button id="btn-submit-home" class="btn-primary" onclick="submitCreateHome()">+ Create Home</button>
      </div>
    </div>
  `;
  openModal(modalHtml);
  setTimeout(() => {
    const el = document.getElementById("modal-home-name");
    if (el) el.focus();
  }, 100);
}

const showAddHomeModal = showCreateHomeModal;

async function submitCreateHome() {
  const name = document.getElementById("modal-home-name").value.trim();
  const description = document.getElementById("modal-home-desc").value.trim();
  const address = document.getElementById("modal-home-addr").value.trim();
  const timezone = document.getElementById("modal-home-tz").value;
  const statusBox = document.getElementById("modal-home-status");
  const btn = document.getElementById("btn-submit-home");

  if (!name) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = "Please enter a home / site name.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Creating...";

  try {
    const res = await fetchWithAuth(`${API_BASE}/homes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, address, timezone })
    });
    const data = await res.json();
    if (data.success) {
      statusBox.style.display = "block";
      statusBox.style.background = "rgba(16, 185, 129, 0.15)";
      statusBox.style.color = "#10b981";
      statusBox.textContent = `Home "${name}" created successfully!`;
      showToast(`Home "${name}" created successfully!`, "success");
      setTimeout(() => {
        closeModal();
        loadRoomsAndHomes();
      }, 700);
    } else {
      btn.disabled = false;
      btn.textContent = "+ Create Home";
      statusBox.style.display = "block";
      statusBox.style.background = "rgba(239, 68, 68, 0.15)";
      statusBox.style.color = "#ef4444";
      statusBox.textContent = data.error || "Failed to create home.";
    }
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "+ Create Home";
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = err.message;
  }
}

function showEditHomeModal(homeId) {
  const home = (cachedHomesList || []).find(h => h.id === homeId);
  if (!home) return;

  const modalHtml = `
    <div class="modal-box" style="max-width: 480px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="hardware-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8;">✏️</div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Edit Home / Site</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Update property metadata and location</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">✕</button>
      </div>
      
      <div class="modal-body" style="padding: 18px 24px;">
        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Home / Site Name *</label>
          <input id="modal-edit-home-name" type="text" class="search-input" value="${escapeHtml(home.name)}" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Description</label>
          <input id="modal-edit-home-desc" type="text" class="search-input" value="${escapeHtml(home.description || '')}" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Physical Address</label>
          <input id="modal-edit-home-addr" type="text" class="search-input" value="${escapeHtml(home.address || '')}" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Timezone</label>
          <select id="modal-edit-home-tz" class="filter-select" style="width: 100%;">
            <option value="UTC" ${home.timezone === 'UTC' ? 'selected' : ''}>UTC (Universal Time)</option>
            <option value="Asia/Kolkata" ${home.timezone === 'Asia/Kolkata' ? 'selected' : ''}>Asia/Kolkata (IST +5:30)</option>
            <option value="America/New_York" ${home.timezone === 'America/New_York' ? 'selected' : ''}>America/New_York (EST/EDT)</option>
            <option value="America/Los_Angeles" ${home.timezone === 'America/Los_Angeles' ? 'selected' : ''}>America/Los_Angeles (PST/PDT)</option>
            <option value="Europe/London" ${home.timezone === 'Europe/London' ? 'selected' : ''}>Europe/London (GMT/BST)</option>
            <option value="Asia/Dubai" ${home.timezone === 'Asia/Dubai' ? 'selected' : ''}>Asia/Dubai (GST +4:00)</option>
          </select>
        </div>

        <div id="modal-edit-home-status" style="display: none; padding: 10px; border-radius: 6px; font-size: 12px; margin-top: 10px;"></div>
      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <button class="btn-cancel" onclick="closeModal()">Cancel</button>
        <button id="btn-submit-edit-home" class="btn-primary" onclick="submitEditHome(${home.id})">Save Changes</button>
      </div>
    </div>
  `;
  openModal(modalHtml);
}

async function submitEditHome(homeId) {
  const name = document.getElementById("modal-edit-home-name").value.trim();
  const description = document.getElementById("modal-edit-home-desc").value.trim();
  const address = document.getElementById("modal-edit-home-addr").value.trim();
  const timezone = document.getElementById("modal-edit-home-tz").value;
  const statusBox = document.getElementById("modal-edit-home-status");
  const btn = document.getElementById("btn-submit-edit-home");

  if (!name) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = "Please enter a home name.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Saving...";

  try {
    const res = await fetchWithAuth(`${API_BASE}/homes/${homeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, address, timezone })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Home "${name}" updated successfully!`, "success");
      closeModal();
      loadRoomsAndHomes();
    } else {
      btn.disabled = false;
      btn.textContent = "Save Changes";
      statusBox.style.display = "block";
      statusBox.style.background = "rgba(239, 68, 68, 0.15)";
      statusBox.style.color = "#ef4444";
      statusBox.textContent = data.error || "Failed to update home.";
    }
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Save Changes";
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "#ef4444";
    statusBox.textContent = err.message;
  }
}

async function handleDeleteHome(homeId, homeName) {
  if (!confirm(`Are you sure you want to delete home site "${homeName}"? Any devices assigned to this home will be unassigned.`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/homes/${homeId}`, {
      method: "DELETE"
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Home "${homeName}" deleted.`, "success");
      loadRoomsAndHomes();
    } else {
      showToast(`Error: ${data.error || 'Failed to delete home'}`, "error");
    }
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  }
}

// ==========================================================================


export {
  closeRoomGuiCanvas,
  filterRoomsByHome,
  handleAddRoomOrHome,
  handleDeleteHome,
  handleDeleteRoom,
  handleDispatchRoomIrCommand,
  handleExecuteNodeAssign,
  handleRoomApplianceClick,
  handleRoomAppliancePointerDown,
  handleSaveRelayAssignments,
  handleSaveRoomAppliance,
  handleToggleRoomAllAppliances,
  handleToggleTvAppliance,
  handleUnassignApplianceDirect,
  loadRoomsAndHomes,
  onApplianceIconInputChange,
  onApplianceTypeChange,
  onRoomAppliancePointerMove,
  onRoomAppliancePointerUp,
  openAddRoomApplianceModal,
  openAssignHardwareToRoomModal,
  openEditRoomApplianceModal,
  openRoomGuiCanvas,
  openRoomIrRemoteModal,
  renderActiveRoomGui,
  renderRoomAppliancesOnFloor,
  renderRoomsAndHomesView,
  resetRoomStage,
  rotateRoomStage,
  selectApplianceIcon,
  showAddRoomModal,
  showCreateHomeModal,
  showEditHomeModal,
  showEditRoomModal,
  submitCreateHome,
  submitCreateRoom,
  submitEditHome,
  submitEditRoom,
  switchRoomViewMode,
  switchRoomsHomesTab,
  toggleRoomCommonDrawer,
  toggleRoomLayoutEditMode
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    closeRoomGuiCanvas,
  filterRoomsByHome,
  handleAddRoomOrHome,
  handleDeleteHome,
  handleDeleteRoom,
  handleDispatchRoomIrCommand,
  handleExecuteNodeAssign,
  handleRoomApplianceClick,
  handleRoomAppliancePointerDown,
  handleSaveRelayAssignments,
  handleSaveRoomAppliance,
  handleToggleRoomAllAppliances,
  handleToggleTvAppliance,
  handleUnassignApplianceDirect,
  loadRoomsAndHomes,
  onApplianceIconInputChange,
  onApplianceTypeChange,
  onRoomAppliancePointerMove,
  onRoomAppliancePointerUp,
  openAddRoomApplianceModal,
  openAssignHardwareToRoomModal,
  openEditRoomApplianceModal,
  openRoomGuiCanvas,
  openRoomIrRemoteModal,
  renderActiveRoomGui,
  renderRoomAppliancesOnFloor,
  renderRoomsAndHomesView,
  resetRoomStage,
  rotateRoomStage,
  selectApplianceIcon,
  showAddRoomModal,
  showCreateHomeModal,
  showEditHomeModal,
  showEditRoomModal,
  submitCreateHome,
  submitCreateRoom,
  submitEditHome,
  submitEditRoom,
  switchRoomViewMode,
  switchRoomsHomesTab,
  toggleRoomCommonDrawer,
  toggleRoomLayoutEditMode
  });
}

