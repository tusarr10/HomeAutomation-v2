/**
 * WebSocket Realtime Engine & Live Event Dispatcher
 */
import { state } from '../core/state.js';
import { API_BASE } from '../core/config.js';
import { showToast, updateNotificationBadges } from '../shared/toast.js';

// --- WEBSOCKET REALTIME ENGINE ---
function initWebSocket() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${protocol}//${window.location.host}${API_BASE}/ws`;
  
  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    updateWsStatus(true);
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      handleLiveEvent(msg.type, msg.data);
    } catch (e) {
      console.error("WS Parse Error:", e);
    }
  };

  ws.onclose = () => {
    updateWsStatus(false);
    if (currentUser) {
      setTimeout(initWebSocket, 4000);
    }
  };

  ws.onerror = () => {
    updateWsStatus(false);
  };
}

function updateWsStatus(connected) {
  const badge = document.getElementById("ws-badge");
  if (!badge) return;
  if (connected) {
    badge.className = "status-badge badge-online";
    badge.innerHTML = `<span class="pulse-dot"></span> Live Sync`;
  } else {
    badge.className = "status-badge badge-offline";
    badge.innerHTML = `<span class="pulse-dot"></span> Reconnecting...`;
  }
}

function updateRelayUiState(nodeId, channelId, state) {
  const boolState = Boolean(state);
  const numState = boolState ? 1 : 0;

  // Update in-memory lists
  const r1 = (fleetData.relays || []).find(r => r.node_id === nodeId && r.channel_id == channelId);
  if (r1) r1.current_state = numState;
  const r2 = (dashFleetRelays || []).find(r => r.node_id === nodeId && r.channel_id == channelId);
  if (r2) r2.current_state = numState;
  if (typeof cachedRelaysList !== 'undefined' && Array.isArray(cachedRelaysList)) {
    const r3 = cachedRelaysList.find(r => r.node_id === nodeId && r.channel_id == channelId);
    if (r3) r3.current_state = numState;
  }

  // 1. Relays view elements
  const chk = document.getElementById(`relay-chk-${nodeId}-${channelId}`);
  if (chk) chk.checked = boolState;
  const lbl = document.getElementById(`relay-lbl-${nodeId}-${channelId}`);
  if (lbl) lbl.textContent = boolState ? 'ON' : 'OFF';

  // 2. Quick relay button in Dashboard
  const qbtn = document.getElementById(`quick-relay-btn-${nodeId}-${channelId}`);
  if (qbtn) {
    qbtn.className = `dash-relay-toggle-btn ${boolState ? 'btn-on' : 'btn-off'}`;
    qbtn.textContent = boolState ? 'ON' : 'OFF';
    qbtn.setAttribute('onclick', `toggleRealQuickRelay('${nodeId}', ${channelId}, ${boolState})`);
  }

  // 3. Room subview elements
  const rmChk = document.getElementById(`relay-room-chk-${nodeId}-${channelId}`);
  if (rmChk) rmChk.checked = boolState;
  const rmLbl = document.getElementById(`relay-room-lbl-${nodeId}-${channelId}`);
  if (rmLbl) rmLbl.textContent = boolState ? 'ON' : 'OFF';

  // 4. Matrix view pill
  const mPill = document.getElementById(`matrix-live-pill-${nodeId}-${channelId}`);
  if (mPill) {
    mPill.className = boolState ? 'status-pill-online' : 'status-pill-offline';
    mPill.textContent = boolState ? 'ON' : 'OFF';
  }

  // 4b. Common Home / Floor shared utility button
  const comBtn = document.getElementById(`common-relay-btn-${nodeId}-${channelId}`);
  if (comBtn) {
    comBtn.className = `dash-relay-toggle-btn ${boolState ? 'btn-on' : 'btn-off'}`;
    comBtn.textContent = boolState ? 'ON' : 'OFF';
    comBtn.setAttribute('onclick', `toggleRealQuickRelay('${nodeId}', ${channelId}, ${boolState})`);
  }

  // 5. Room 2D / 3D GUI Elements:
  // 5a. Right panel appliance toggle button
  const rmGuiBtn = document.getElementById(`room-gui-relay-btn-${nodeId}-${channelId}`);
  if (rmGuiBtn) {
    rmGuiBtn.className = `dash-relay-toggle-btn ${boolState ? 'btn-on' : 'btn-off'}`;
    rmGuiBtn.textContent = boolState ? 'ON' : 'OFF';
    rmGuiBtn.setAttribute('onclick', `toggleRealQuickRelay('${nodeId}', ${channelId}, ${boolState})`);
  }

  // 5b. Floor appliance node
  const rmNode = document.getElementById(`room-node-${nodeId}-${channelId}`);
  if (rmNode) {
    rmNode.setAttribute('data-state', numState);
    rmNode.setAttribute('onclick', `handleRoomApplianceClick(event, '${nodeId}', ${channelId}, ${boolState})`);

    // Ambient light glow cone
    const glow = document.getElementById(`room-glow-${nodeId}-${channelId}`);
    if (glow) {
      glow.style.opacity = boolState ? '1' : '0';
    }

    // Fan spinning animation
    const iconSpan = document.getElementById(`room-icon-${nodeId}-${channelId}`);
    if (iconSpan) {
      const isFan = iconSpan.getAttribute('data-is-fan') === 'true';
      if (isFan) {
        if (boolState) {
          iconSpan.classList.add('room-fan-spin');
        } else {
          iconSpan.classList.remove('room-fan-spin');
        }
      }
    }

    // Bubble border & box-shadow glow
    const bubble = document.getElementById(`room-bubble-${nodeId}-${channelId}`);
    if (bubble) {
      const isLight = bubble.getAttribute('data-is-light') === 'true';
      bubble.classList.remove('on-light', 'on-power');
      if (boolState) {
        bubble.classList.add(isLight ? 'on-light' : 'on-power');
      }
    }

    // Name label & 3D state badge
    const lblBadge = document.getElementById(`room-lbl-${nodeId}-${channelId}`);
    if (lblBadge) {
      lblBadge.classList.toggle('on', boolState);
      const stateTag = lblBadge.querySelector('.room-stage-state-tag');
      if (stateTag) {
        stateTag.className = `room-stage-state-tag ${boolState ? 'on' : 'off'}`;
        stateTag.textContent = boolState ? 'ON' : 'OFF';
      }
    }
  }

  // 5d. Switchboard Gang Tile (Home Control & Room Switchboards View)
  const sbTile = document.getElementById(`sb-tile-${nodeId}-${channelId}`);
  if (sbTile) {
    const cat = sbTile.getAttribute('data-cat') || 'socket';
    sbTile.classList.remove('sb-tile-on-fan', 'sb-tile-on-light', 'sb-tile-on-power');
    if (boolState) {
      sbTile.classList.add(cat === 'fan' ? 'sb-tile-on-fan' : (cat === 'light' ? 'sb-tile-on-light' : 'sb-tile-on-power'));
    }
  }
  const sbIcon = document.getElementById(`sb-tile-icon-${nodeId}-${channelId}`);
  if (sbIcon && sbIcon.getAttribute('data-is-fan') === 'true') {
    sbIcon.classList.toggle('room-fan-spin', boolState);
  }
  const sbPill = document.getElementById(`sb-tile-pill-${nodeId}-${channelId}`);
  if (sbPill) {
    sbPill.className = `sb-toggle-pill ${boolState ? 'on' : 'off'}`;
    const txtSpan = sbPill.querySelector('span:last-child');
    if (txtSpan) txtSpan.textContent = boolState ? 'ON' : 'OFF';
  }
  const hcQuick = document.getElementById(`hc-quick-${nodeId}-${channelId}`);
  if (hcQuick) {
    hcQuick.classList.toggle('on', boolState);
  }

  // 5c. Active room devices badge
  const activeCountBadge = document.getElementById('room-active-devices-badge');
  if (activeCountBadge && typeof activeViewingRoomId !== 'undefined' && activeViewingRoomId && typeof cachedRoomsList !== 'undefined') {
    const curRoom = cachedRoomsList.find(r => r.id === activeViewingRoomId);
    if (curRoom && typeof cachedRelaysList !== 'undefined') {
      const count = cachedRelaysList.filter(r => (r.room || '').toLowerCase() === (curRoom.name || '').toLowerCase() && r.current_state).length;
      activeCountBadge.textContent = `${count} Active Devices`;
    }
  }
}

function updateNodeUiStatus(nodeId, isOnline, rssi) {
  if (!nodeId) return;
  const n = (fleetData.nodes || []).find(node => node.node_id === nodeId || node.nodeId === nodeId || node.id === nodeId);
  if (n) {
    if (isOnline !== undefined) {
      n.is_online = Boolean(isOnline);
      n.status = isOnline ? 'Online' : 'Offline';
    }
    if (rssi !== undefined) n.rssi = rssi;
  }
  const dashPill = document.getElementById(`dash-node-status-${nodeId}`);
  if (dashPill) {
    dashPill.className = isOnline ? 'status-pill-online' : 'status-pill-offline';
    dashPill.textContent = isOnline ? 'Online' : 'Offline';
  }
  const rssiEl = document.getElementById(`dash-node-rssi-${nodeId}`);
  if (rssiEl && rssi !== undefined) {
    rssiEl.textContent = `${rssi} dBm`;
  }
  const seenEl = document.getElementById(`dash-node-lastseen-${nodeId}`);
  if (seenEl) {
    seenEl.textContent = isOnline ? 'Live' : 'Offline';
  }
}

function handleLiveEvent(type, data) {
  if (type === "notification") {
    showToast(data);
    updateNotificationBadges(1);
    if (currentView === "notifications") loadNotifications();
    if (currentView === "logs") loadLogs();
  } else if (type === "relay_state_confirmed" || type === "pin_update") {
    // Zero-flicker targeted DOM update
    const nid = data.node_id || data.nodeId;
    const cid = data.channel_id !== undefined ? data.channel_id : data.channelId;
    const st = data.new_state !== undefined ? Boolean(data.new_state) : Boolean(data.state);
    if (nid && cid !== undefined) {
      updateRelayUiState(nid, cid, st);
    }
  } else if (type === "relay_sync") {
    if (currentView === "relays") updateRelaysViewTelemetrySilently(data);
    else if (currentView === "overview") updateOverviewTelemetrySilently();
  } else if (type === "node_status") {
    // Zero-flicker targeted node status update (supports both snake_case and camelCase)
    const nid = data.node_id || data.nodeId || data.id;
    const isOnline = data.is_online !== undefined ? Boolean(data.is_online) : (data.isOnline !== undefined ? Boolean(data.isOnline) : false);
    updateNodeUiStatus(nid, isOnline, data.rssi);
  } else if (type === "telemetry_update" || type === "poll_cycle_completed" || type === "sensor_event" || type === "sensor_telemetry") {
    if (currentView === "telemetry") appendTelemetryLog(data);
    // Silent in-place metrics refresh without wiping DOM
    if (currentView === "overview") updateOverviewTelemetrySilently();
    if (currentView === "relays") updateRelaysViewTelemetrySilently(data);
    // Real-time IR / Sensor Event dispatch
    const sEvt = data.sensorEvent || (type === "sensor_event" ? data : null);
    if (sEvt && (sEvt.sensor_type === "IR_RECEIVER" || sEvt.ir_code)) {
      handleRealtimeIrEvent(data.nodeId || data.node_id, sEvt);
    }
  } else if (type === "node_added" || type === "node_deleted") {
    if (currentView === "nodes") loadNodes();
    else if (currentView === "overview") loadOverview();
  } else if (type === "poll_settings_changed") {
    if (typeof updateTopbarSyncIndicator === 'function') updateTopbarSyncIndicator(data);
  } else if (type === "command_executed" || type === "command_acknowledged") {
    if (currentView === "commands") loadCommands();
  } else if (type === "config_updated" || type === "config_synced") {
    if (currentView === "config-sync") loadConfigSync();
  } else if (type === "littlefs_synced") {
    if (currentView === "littlefs") refreshLittlefsList();
  } else if (type === "breaker_telemetry" || type === "breaker_update") {
    if (currentView === "breaker") {
      updateBreakerDom(data);
    }
    updateBreakerTilesSilently(data);
    const dec = data?.reading?.decoded || {};
    const onl = Boolean(data?.reading?.online);
    const vEl = document.getElementById("hc-mains-voltage");
    if (vEl && dec.voltage_v != null) vEl.textContent = onl ? `${Number(dec.voltage_v).toFixed(1)} V` : "Offline";
    const pEl = document.getElementById("hc-mains-power");
    if (pEl && dec.power_w != null) pEl.textContent = onl ? `${(Number(dec.power_w) / 1000).toFixed(2)} kW` : "-- kW";
    const sEl = document.getElementById("hc-mains-state");
    if (sEl) sEl.textContent = !onl ? "○ Offline" : (dec.has_alarm ? "⚠ FAULT" : (dec.switch_state ? "● ACTIVE" : "○ TRIPPED"));
  } else if (type === "fleet_update" || type === "room_updated" || type === "home_updated" || type === "node_updated") {
    if (currentView === "home-control" && typeof window.loadHomeControl === "function") window.loadHomeControl();
    else if (currentView === "rooms-homes" && typeof window.loadRoomsAndHomes === "function") window.loadRoomsAndHomes();
    else if (currentView === "scenes" && typeof window.loadScenes === "function") window.loadScenes();
  } else if (type === "breaker_serial_log") {
    if (currentView === "breaker") {
      handleIncomingSerialLog(data);
    }
  } else if (type === "task_update") {
    if (typeof window.refreshPendingTasksBadge === "function") window.refreshPendingTasksBadge();
    if (currentView === "tasks" && typeof window.loadTasks === "function") window.loadTasks();
  } else if (type === "solar_update") {
    if (currentView === "solar" && typeof window.updateSolarDom === "function") {
      window.updateSolarDom(data);
    }
  }
}


export {
  handleLiveEvent,
  initWebSocket,
  updateNodeUiStatus,
  updateRelayUiState,
  updateWsStatus
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    handleLiveEvent,
  initWebSocket,
  updateNodeUiStatus,
  updateRelayUiState,
  updateWsStatus
  });
}

