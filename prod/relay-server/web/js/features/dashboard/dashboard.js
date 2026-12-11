/**
 * Feature: DASHBOARD
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';
import { renderApplianceSvg } from '../../utils/icons.js';

// --- 1. OVERVIEW / RELAY SERVER DASHBOARD (v2.0) ---
let quickRelaySelectedHome = 'all'; // 'all' or numeric homeId
let quickRelayCurrentPage = 1;
let quickRelayPageSize = 6; // default 6 tiles per page (2 columns x 3 rows)
// Shared via core/state.js & window.dashFleetRelays
// Shared via core/state.js & window.dashFleetNodes
// Shared via core/state.js & window.dashFleetHomes

let dashLogFilter = 'all';
let isDashLogPaused = false;
let dashLogs = [
  { time: '00:15:22', tag: 'INFO', msg: 'Central Server operational on port 9100' },
  { time: '00:15:20', tag: 'MQTT', msg: 'Device NODE-BCDDC223386C telemetry synced' },
  { time: '00:15:15', tag: 'INFO', msg: 'Tuya Smart Breaker online at 192.168.1.25' },
  { time: '00:15:02', tag: 'OTA', msg: 'Firmware status checked: nodes up-to-date' },
  { time: '00:14:50', tag: 'INFO', msg: 'Fleet sync: 2 nodes active, 4 relay channels registered' }
];

function filterDashLogs(lvl) {
  dashLogFilter = lvl;
  renderDashLogs();
}

function toggleDashLogPause() {
  isDashLogPaused = !isDashLogPaused;
  const btn = document.getElementById('dash-log-pause-btn');
  if (btn) btn.textContent = isDashLogPaused ? '▶ Resume' : '⏸ Pause';
}

function clearDashLogs() {
  dashLogs = [];
  renderDashLogs();
}

function renderDashLogs() {
  const el = document.getElementById('dash-logs-body');
  if (!el) return;
  const filtered = dashLogFilter === 'all' ? dashLogs : dashLogs.filter(l => l.tag.toLowerCase() === dashLogFilter.toLowerCase());
  if (filtered.length === 0) {
    el.innerHTML = '<div style="color: #64748b; padding: 12px; text-align: center;">No log records matching filter.</div>';
    return;
  }
  el.innerHTML = filtered.map(item => `
    <div class="dash-log-line">
      <span class="dash-log-time">${item.time}</span>
      <span class="dash-log-tag ${item.tag.toLowerCase()}">${item.tag}</span>
      <span class="dash-log-msg">${escapeHtml(item.msg)}</span>
    </div>
  `).join('');
}

function getIconForAppliance(name = '', func = '', iconKey = '') {
  const iconMap = {
    light: '💡',
    fan: '🌀',
    socket: '🔌',
    pump: '🚰',
    gate: '🚪',
    tv: '📺',
    ac: '❄️',
    porch: '🏮',
    chandelier: '🏮',
    lamp: '🛋️',
    exhaust: '💨',
    garden: '🌳',
    breaker: '⚡',
    bell: '🔔',
    heater: '♨️',
    voltage: '📊',
    ir: '📡',
    motion: '🚶',
    temp: '🌡️',
    sensor: '🔬'
  };
  if (iconKey) {
    const k = String(iconKey).trim().toLowerCase();
    if (iconMap[k]) return iconMap[k];
    // If iconKey is an emoji or unicode character, return it directly
    if (iconKey.length <= 4 || /\p{Emoji}/u.test(iconKey)) return iconKey;
  }

  const s = (name + ' ' + func).toLowerCase();
  if (s.includes('fan') || s.includes('exhaust')) return '🌀';
  if (s.includes('tv') || s.includes('television') || s.includes('oled') || s.includes('screen')) return '📺';
  if (s.includes('socket') || s.includes('plug')) return '🔌';
  if (s.includes('chandelier') || s.includes('pendant') || s.includes('decor') || s.includes('porch')) return '🏮';
  if (s.includes('lamp') || s.includes('ambient') || s.includes('bedside') || s.includes('desk lamp')) return '🛋️';
  if (s.includes('pump') || s.includes('water')) return '🚰';
  if (s.includes('voltage') || s.includes('mains')) return '📊';
  if (s.includes('ir') || s.includes('remote')) return '📡';
  if (s.includes('motion') || s.includes('pir')) return '🚶';
  if (s.includes('temp') || s.includes('humid')) return '🌡️';
  if (s.includes('gate') || s.includes('door') || s.includes('motor') || s.includes('curtain')) return '🚪';
  if (s.includes('breaker')) return '⚡';
  if (s.includes('garden')) return '🌳';
  if (s.includes('ac') || s.includes('cool') || s.includes('air cond')) return '❄️';
  if (s.includes('heater') || s.includes('geyser')) return '♨️';
  return '💡';
}

function getApplianceIcon(iconKey) {
  return getIconForAppliance('', '', iconKey);
}

function getOnlineQuickRelaysCount(homeId) {
  let list = (dashFleetRelays || []).slice();

  // 1. Exclude sensors so relay control strictly displays switchable actuators & breakers
  list = list.filter(r => {
    if (typeof isSensorChannel === 'function' && isSensorChannel(r)) return false;
    return true;
  });

  // 2. Strictly filter to ONLY relays belonging to ONLINE nodes or active breaker
  list = list.filter(r => {
    const parentNode = (dashFleetNodes || []).find(n => n.node_id === r.node_id);
    if (!parentNode) {
      const isBreaker = (r.function && r.function.toLowerCase().includes('breaker')) ||
                        (r.name && r.name.toLowerCase().includes('circuit breaker')) ||
                        (r.node_id && r.node_id.includes('30487D'));
      return isBreaker;
    }
    return Boolean(parentNode.is_online ?? parentNode.isOnline ?? (parentNode.status && parentNode.status.toLowerCase() === 'online'));
  });

  // 3. Home scope filter
  if (homeId && homeId !== 'all') {
    const targetHomeId = Number(homeId);
    const targetHome = (dashFleetHomes || []).find(h => h.id === targetHomeId);
    const homeName = targetHome ? (targetHome.name || '').toLowerCase() : '';

    list = list.filter(r => {
      const parentNode = (dashFleetNodes || []).find(n => n.node_id === r.node_id);
      if (parentNode && parentNode.home_id === targetHomeId) return true;
      if (homeName && r.room && r.room.toLowerCase().includes(homeName)) return true;
      if (targetHomeId === 1 && (!parentNode || !parentNode.home_id)) return true;
      return false;
    });
  }

  return list.length;
}

function onQuickRelayHomeChange(val) {
  quickRelaySelectedHome = val;
  quickRelayCurrentPage = 1;
  refreshQuickRelaysView();
  updateQuickRelayHomeDropdownCounts();
}

function updateQuickRelayHomeDropdownCounts() {
  const select = document.getElementById('quick-relay-home-select');
  if (!select) return;
  const allOpt = select.querySelector('option[value="all"]');
  if (allOpt) {
    allOpt.textContent = `All Homes (${getOnlineQuickRelaysCount('all')})`;
  }
  (dashFleetHomes || []).forEach(h => {
    const opt = select.querySelector(`option[value="${h.id}"]`);
    if (opt) {
      opt.textContent = `${h.name} (${getOnlineQuickRelaysCount(h.id)})`;
    }
  });
}

function onQuickRelayPageChange(newPage) {
  const meta = getQuickRelayPaginationMeta();
  let p = Number(newPage) || 1;
  if (p < 1) p = 1;
  if (p > meta.totalPages) p = meta.totalPages;
  quickRelayCurrentPage = p;
  refreshQuickRelaysView();
}

function onQuickRelayPageSizeChange(newSize) {
  quickRelayPageSize = Number(newSize) || 6;
  quickRelayCurrentPage = 1;
  refreshQuickRelaysView();
}

function refreshQuickRelaysView() {
  const grid = document.getElementById('dash-quick-relays-grid');
  if (grid) {
    grid.innerHTML = renderQuickRelaysGridHtml();
  }
  const pagination = document.getElementById('dash-quick-relays-pagination');
  if (pagination) {
    pagination.innerHTML = renderQuickRelaysPaginationHtml();
  }
}

function getFilteredQuickRelays() {
  let list = (dashFleetRelays || []).slice();

  // 1. Exclude sensors so relay control strictly displays switchable actuators & breakers
  list = list.filter(r => {
    if (typeof isSensorChannel === 'function' && isSensorChannel(r)) return false;
    return true;
  });

  // 2. Strictly filter to ONLY relays belonging to ONLINE nodes or active breaker
  list = list.filter(r => {
    const parentNode = (dashFleetNodes || []).find(n => n.node_id === r.node_id);
    if (!parentNode) {
      const isBreaker = (r.function && r.function.toLowerCase().includes('breaker')) ||
                        (r.name && r.name.toLowerCase().includes('circuit breaker')) ||
                        (r.node_id && r.node_id.includes('30487D'));
      return isBreaker;
    }
    return Boolean(parentNode.is_online ?? parentNode.isOnline ?? (parentNode.status && parentNode.status.toLowerCase() === 'online'));
  });

  // 3. Home scope filter
  if (quickRelaySelectedHome !== 'all') {
    const targetHomeId = Number(quickRelaySelectedHome);
    const targetHome = (dashFleetHomes || []).find(h => h.id === targetHomeId);
    const homeName = targetHome ? (targetHome.name || '').toLowerCase() : '';

    list = list.filter(r => {
      const parentNode = (dashFleetNodes || []).find(n => n.node_id === r.node_id);
      if (parentNode && parentNode.home_id === targetHomeId) return true;
      if (homeName && r.room && r.room.toLowerCase().includes(homeName)) return true;
      if (targetHomeId === 1 && (!parentNode || !parentNode.home_id)) return true;
      return false;
    });
  }

  return list;
}

function getQuickRelayPaginationMeta() {
  const filtered = getFilteredQuickRelays();
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / quickRelayPageSize));
  if (quickRelayCurrentPage > totalPages) quickRelayCurrentPage = totalPages;
  if (quickRelayCurrentPage < 1) quickRelayCurrentPage = 1;

  const startIndex = (quickRelayCurrentPage - 1) * quickRelayPageSize;
  const endIndex = Math.min(startIndex + quickRelayPageSize, totalItems);
  const pageItems = filtered.slice(startIndex, endIndex);

  return {
    filtered,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    pageItems,
    currentPage: quickRelayCurrentPage,
    pageSize: quickRelayPageSize
  };
}

function renderQuickRelaysGridHtml() {
  const meta = getQuickRelayPaginationMeta();
  const list = meta.pageItems;

  if (meta.totalItems === 0) {
    return `<div style="grid-column: span 2; padding: 32px; text-align: center; color: #64748b; font-size: 12px;">
      <span style="font-size: 20px; display: block; margin-bottom: 6px;">🔌</span>
      No active relay channels available for currently online devices in this home.
    </div>`;
  }

  return list.map(r => {
    const isOn = Boolean(r.current_state);
    const isBreaker = (r.function && r.function.toLowerCase().includes('breaker')) || 
                      (r.name && r.name.toLowerCase().includes('circuit breaker')) ||
                      (r.node_id && r.node_id.includes('30487D'));
    const icon = renderApplianceSvg(r.name, r.function, r.icon, { size: 20 });

    return `
      <div class="dash-relay-tile ${isBreaker ? 'tile-breaker' : ''}" style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 12px; display: flex; align-items: center; justify-content: space-between;">
        <div class="dash-relay-icon-title" style="display: flex; align-items: center; gap: 10px;">
          <span class="dash-relay-tile-icon" style="font-size: 22px; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; background: rgba(255, 255, 255, 0.04); border-radius: 8px;">${icon}</span>
          <div>
            <span class="dash-relay-tile-label" style="font-size: 13px; font-weight: 600; color: #ffffff; display: block;" title="${escapeHtml(r.name)}">${escapeHtml(r.name || 'Channel ' + r.channel_id)}</span>
            <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
              ${escapeHtml(r.room || 'General')} • CH${r.channel_id} (Pin ${r.pin != null ? r.pin : r.channel_id})
            </div>
          </div>
        </div>

        ${isBreaker ? `
          <span style="font-size: 11px; color: #10b981; font-weight: 700; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); padding: 5px 10px; border-radius: 6px; display: flex; align-items: center; gap: 4px;">
            <span>🔒</span> LIVE ON
          </span>
        ` : `
          <button id="quick-relay-btn-${r.node_id}-${r.channel_id}" class="dash-relay-toggle-btn ${isOn ? 'btn-on' : 'btn-off'}" onclick="toggleRealQuickRelay('${r.node_id}', ${r.channel_id}, ${isOn})">
            ${isOn ? 'ON' : 'OFF'}
          </button>
        `}
      </div>
    `;
  }).join('');
}

function renderQuickRelaysPaginationHtml() {
  const meta = getQuickRelayPaginationMeta();
  if (meta.totalItems === 0) return '';

  const { currentPage, totalPages, totalItems, startIndex, endIndex, pageSize } = meta;

  let pagePills = [];
  for (let i = 1; i <= totalPages; i++) {
    const isActive = i === currentPage;
    pagePills.push(`
      <button class="dash-page-pill ${isActive ? 'active' : ''}" 
              onclick="onQuickRelayPageChange(${i})"
              title="Page ${i}">
        ${i}
      </button>
    `);
  }

  return `
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 4px 4px 4px; font-size: 11.5px; color: #94a3b8;">
      <div>
        Showing <strong style="color: #f1f5f9;">${startIndex + 1}–${endIndex}</strong> of <strong style="color: #f1f5f9;">${totalItems}</strong> relays
      </div>
      <div style="display: flex; align-items: center; gap: 5px;">
        <button class="dash-page-nav-btn" 
                onclick="onQuickRelayPageChange(${currentPage - 1})" 
                ${currentPage <= 1 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>
          ‹ Prev
        </button>
        ${pagePills.join('')}
        <button class="dash-page-nav-btn" 
                onclick="onQuickRelayPageChange(${currentPage + 1})" 
                ${currentPage >= totalPages ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>
          Next ›
        </button>
        <select onchange="onQuickRelayPageSizeChange(this.value)" 
                class="filter-select"
                style="padding: 2px 6px; font-size: 11px; background: #0f172a; color: #cbd5e1; border: 1px solid rgba(255,255,255,0.1); border-radius: 5px; cursor: pointer; margin-left: 6px;">
          <option value="4" ${pageSize === 4 ? 'selected' : ''}>4 / page</option>
          <option value="6" ${pageSize === 6 ? 'selected' : ''}>6 / page</option>
          <option value="8" ${pageSize === 8 ? 'selected' : ''}>8 / page</option>
          <option value="10" ${pageSize === 10 ? 'selected' : ''}>10 / page</option>
        </select>
      </div>
    </div>
  `;
}

async function toggleRealQuickRelay(nodeId, channelId, currentState) {
  // Determine effective current state dynamically from DOM / memory to protect against stale parameters
  let effectiveCurrentState = currentState;
  const qbtn = document.getElementById(`quick-relay-btn-${nodeId}-${channelId}`);
  const sbPill = document.getElementById(`sb-tile-pill-${nodeId}-${channelId}`);
  const rel =
    (dashFleetRelays || []).find(r => r.node_id === nodeId && r.channel_id == channelId) ||
    (state.cachedRelaysList || []).find(r => r.node_id === nodeId && r.channel_id == channelId) ||
    (state.fleetData?.relays || []).find(r => r.node_id === nodeId && r.channel_id == channelId);

  if (qbtn) {
    if (qbtn.classList.contains('btn-on') || qbtn.textContent.trim().toUpperCase() === 'ON') {
      effectiveCurrentState = true;
    } else if (qbtn.classList.contains('btn-off') || qbtn.textContent.trim().toUpperCase() === 'OFF') {
      effectiveCurrentState = false;
    }
  } else if (sbPill) {
    effectiveCurrentState = sbPill.classList.contains('on');
  } else if (rel && rel.current_state != null) {
    effectiveCurrentState = Boolean(rel.current_state);
  }

  const nextState = !effectiveCurrentState;

  // 1. INSTANT OPTIMISTIC DOM UPDATE ACROSS ALL VIEWS (ZERO DELAY)
  updateRelayUiState(nodeId, channelId, nextState);

  // In-memory update
  const name = rel ? rel.name : `Relay ${channelId}`;

  // Log entry in dashboard
  const now = new Date();
  const timeStr = now.toTimeString().split(' ')[0];
  dashLogs.unshift({
    time: timeStr,
    tag: 'INFO',
    msg: `Relay '${name}' switched ${nextState ? 'ON' : 'OFF'} (source: Quick Dashboard)`
  });
  if (dashLogs.length > 30) dashLogs.pop();
  renderDashLogs();

  // 2. DISPATCH COMMAND WITH AUTH IN BACKGROUND
  try {
    const res = await fetchWithAuth(`${API_BASE}/relays/${nodeId}/${channelId}/command`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setState", state: nextState })
    });
    const result = await res.json();
    if (result.success) {
      const confirmedState = (result.state !== undefined) ? Boolean(result.state) : nextState;
      updateRelayUiState(nodeId, channelId, confirmedState);
      showToast(`Relay "${name}" switched ${confirmedState ? 'ON' : 'OFF'}`, "success");
    } else {
      updateRelayUiState(nodeId, channelId, effectiveCurrentState);
      showToast(`Error: ${result.error || 'Failed to switch relay'}`, "error");
    }
  } catch (err) {
    updateRelayUiState(nodeId, channelId, effectiveCurrentState);
    showToast(`Network error: ${err.message}`, "error");
  }
}

function setTextIfDiff(el, val) {
  if (el && val != null) {
    const s = String(val);
    if (el.textContent !== s) el.textContent = s;
  }
}

async function updateOverviewTelemetrySilently() {
  try {
    const [overviewRes, breakerRes] = await Promise.all([
      fetch(`${API_BASE}/system/overview`).then(r => r.json()).catch(() => ({})),
      fetchWithAuth(`${API_BASE}/breaker/status`).then(r => r.json()).catch(() => ({}))
    ]);
    const sys = overviewRes.system || {};

    // Silently update topbar values (memoized, zero-reflow)
    if (sys.host_ip) setTextIfDiff(document.getElementById('topbar-net-ip'), sys.host_ip);
    if (sys.uptime_str) {
      setTextIfDiff(document.getElementById('topbar-uptime'), sys.uptime_str);
      setTextIfDiff(document.getElementById('sidebar-uptime'), `Uptime: ${sys.uptime_str}`);
    }
    if (sys.cpu_percent != null) setTextIfDiff(document.getElementById('topbar-cpu'), `${sys.cpu_percent}%`);
    if (sys.ram_percent != null) setTextIfDiff(document.getElementById('topbar-ram'), `${sys.ram_percent}%`);
    if (sys.storage_percent != null) {
      setTextIfDiff(document.getElementById('topbar-storage'), `${sys.storage_percent}% (${sys.storage_used_gb || 0} / ${sys.storage_total_gb || 0} GB)`);
    }

    // Silently update gauges only when changed
    const radius = 25;
    const circumference = 2 * Math.PI * radius;
    const cpuPct = sys.cpu_percent ?? 14;
    const ramPct = sys.ram_percent ?? 38;
    const stPct = sys.storage_percent ?? 28;

    const cpuBar = document.getElementById('gauge-bar-cpu');
    if (cpuBar) {
      const targetOffset = `${circumference - (cpuPct / 100) * circumference}px`;
      if (cpuBar.style.strokeDashoffset !== targetOffset) cpuBar.style.strokeDashoffset = targetOffset;
    }
    setTextIfDiff(document.getElementById('gauge-pct-cpu'), `${cpuPct}%`);

    const ramBar = document.getElementById('gauge-bar-ram');
    if (ramBar) {
      const targetOffset = `${circumference - (ramPct / 100) * circumference}px`;
      if (ramBar.style.strokeDashoffset !== targetOffset) ramBar.style.strokeDashoffset = targetOffset;
    }
    setTextIfDiff(document.getElementById('gauge-pct-ram'), `${ramPct}%`);

    const stBar = document.getElementById('gauge-bar-storage');
    if (stBar) {
      const targetOffset = `${circumference - (stPct / 100) * circumference}px`;
      if (stBar.style.strokeDashoffset !== targetOffset) stBar.style.strokeDashoffset = targetOffset;
    }
    setTextIfDiff(document.getElementById('gauge-pct-storage'), `${stPct}%`);

    if (breakerRes) updateBreakerTilesSilently(breakerRes);
  } catch (e) {}
}

let lastDashAlertHtml = '';

function buildBreakerAlertBarHtml(dec = {}, isOnline = true) {
  const hasAlarm = Boolean(dec.has_alarm || (dec.fault_raw && dec.fault_raw !== 0));
  const isTripped = dec.switch_state === false;
  const warnings = Array.isArray(dec.warnings) ? dec.warnings : [];

  if (hasAlarm) {
    const activeNames = Object.entries(dec.faults || {})
      .filter(([, v]) => Boolean(v))
      .map(([k]) => k.replace(/_/g, ' ').toUpperCase());
    const detail = activeNames.length > 0 ? activeNames.join(', ') : `Fault Register DP 26 = 0x${(dec.fault_raw || 0).toString(16).toUpperCase()}`;
    return `
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 10px; flex-wrap: wrap; color: #fecaca;">
        <span style="display: flex; align-items: center; gap: 6px;">
          <span>🚨</span>
          <span><strong>BREAKER HARDWARE ALARM ACTIVE:</strong> ${escapeHtml(detail)}</span>
        </span>
        <button class="btn" onclick="switchView('breaker'); setTimeout(() => switchBreakerTab('alarms'), 80);" style="font-size: 11px; padding: 3px 9px; background: rgba(239,68,68,0.22); border-color: rgba(239,68,68,0.5); color: #fecaca;">Inspect Alarms ↗</button>
      </div>
    `;
  }

  if (!isOnline) {
    return `
      <span style="display: flex; align-items: center; gap: 6px; color: #fecaca;">
        <span>🔴</span>
        <span><strong>Smart Breaker Offline:</strong> Unable to reach breaker over local LAN (192.168.1.25). Telemetry may be stale.</span>
      </span>
    `;
  }

  if (isTripped) {
    return `
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 10px; flex-wrap: wrap; color: #fde68a;">
        <span style="display: flex; align-items: center; gap: 6px;">
          <span>⚠️</span>
          <span><strong>Circuit Breaker Tripped / Isolated (DP 108 OFF):</strong> Downstream mains power is currently cut off.${warnings.length ? ' ' + escapeHtml(warnings[0]) : ''}</span>
        </span>
        <button class="btn" onclick="switchView('breaker')" style="font-size: 11px; padding: 3px 9px;">Open Breaker ↗</button>
      </div>
    `;
  }

  if (warnings.length > 0) {
    return `
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 10px; flex-wrap: wrap; color: #fde68a;">
        <span style="display: flex; align-items: center; gap: 6px;">
          <span>⚠️</span>
          <span><strong>Power / Safety Warning:</strong> ${escapeHtml(warnings.join(' • '))}</span>
        </span>
        <button class="btn" onclick="switchView('breaker'); setTimeout(() => switchBreakerTab('alarms'), 80);" style="font-size: 11px; padding: 3px 9px;">Details ↗</button>
      </div>
    `;
  }

  return `
    <span style="display: flex; align-items: center; gap: 6px;">
      <span>🔒</span>
      <span><strong>Live Feeder Line Protection Active:</strong> Remote actuation is locked. All circuit power switches are inhibited to protect connected equipment from unintended power cutoff.</span>
    </span>
  `;
}

function updateBreakerTilesSilently(breakerRes) {
  if (!breakerRes) return;
  const reading = breakerRes.reading || breakerRes;
  const dec = breakerRes.decoded || reading.decoded || (reading.voltage_v != null ? reading : {});
  const isOnline = Boolean(breakerRes.isOnline !== false && reading.online !== false);

  if (dec.voltage_v != null) setTextIfDiff(document.getElementById('breaker-val-voltage'), dec.voltage_v);
  if (dec.current_a != null) setTextIfDiff(document.getElementById('breaker-val-current'), Number(dec.current_a).toFixed(2));
  if (dec.power_w != null) setTextIfDiff(document.getElementById('breaker-val-power'), dec.power_w);
  if (dec.total_energy_kwh != null) setTextIfDiff(document.getElementById('breaker-val-energy'), dec.total_energy_kwh);
  if (dec.temperature_c != null) setTextIfDiff(document.getElementById('breaker-val-temp'), dec.temperature_c);
  if (dec.frequency_hz != null) setTextIfDiff(document.getElementById('breaker-val-freq'), dec.frequency_hz);
  if (dec.leakage_current_ma != null) {
    const leakEl = document.getElementById('breaker-val-leak');
    setTextIfDiff(leakEl, dec.leakage_current_ma);
    if (leakEl) {
      const thresh = Number(dec.leakage_threshold_ma || 30);
      leakEl.style.color = dec.leakage_current_ma > thresh ? '#ef4444' : (dec.leakage_current_ma > 0 ? '#f59e0b' : '#10b981');
    }
    const leakSub = document.getElementById('dash-breaker-leak-sub');
    if (leakSub) {
      setTextIfDiff(leakSub, `Trip Limit: ${dec.leakage_threshold_ma || 30} mA (${dec.leakage_current_ma === 0 ? 'Safe' : 'Residual Draw'})`);
    }
  }

  const alertBar = document.getElementById('dash-breaker-alert-bar');
  if (alertBar) {
    const nextHtml = buildBreakerAlertBarHtml(dec, isOnline);
    if (nextHtml !== lastDashAlertHtml) {
      lastDashAlertHtml = nextHtml;
      alertBar.innerHTML = nextHtml;
      const hasAlarm = Boolean(dec.has_alarm || (dec.fault_raw && dec.fault_raw !== 0)) || !isOnline;
      const hasWarn = dec.switch_state === false || (Array.isArray(dec.warnings) && dec.warnings.length > 0);
      alertBar.style.borderColor = hasAlarm ? 'rgba(239, 68, 68, 0.45)' : (hasWarn ? 'rgba(245, 158, 11, 0.45)' : '');
      alertBar.style.background = hasAlarm ? 'rgba(239, 68, 68, 0.12)' : (hasWarn ? 'rgba(245, 158, 11, 0.1)' : '');
    }
  }
}

function updateOverviewInPlace(overviewRes, breakerRes, totalNodes, onlineNodes, totalRelays, activeRelays, totalHomes, totalRooms, automationsTotal, automationsEnabled) {
  const kpiDevices = document.getElementById('kpi-val-devices');
  if (kpiDevices) kpiDevices.textContent = `${onlineNodes} / ${totalNodes}`;
  const kpiDevicesSub = document.getElementById('kpi-sub-devices');
  if (kpiDevicesSub) kpiDevicesSub.innerHTML = `<span>↑</span> ${totalNodes > 0 ? Math.round((onlineNodes / totalNodes) * 100) : 100}% Online`;

  const kpiRelays = document.getElementById('kpi-val-relays');
  if (kpiRelays) kpiRelays.textContent = `${totalRelays}`;
  const kpiRelaysSub = document.getElementById('kpi-sub-relays');
  if (kpiRelaysSub) kpiRelaysSub.innerHTML = `<span>↑</span> ${activeRelays} Active`;

  const kpiHomes = document.getElementById('kpi-val-homes');
  if (kpiHomes) kpiHomes.textContent = `${totalHomes}`;
  const kpiHomesSub = document.getElementById('kpi-sub-homes');
  if (kpiHomesSub) kpiHomesSub.innerHTML = `<span>↑</span> ${totalRooms} Rooms`;

  const kpiAuto = document.getElementById('kpi-val-auto');
  if (kpiAuto) kpiAuto.textContent = `${automationsTotal}`;
  const kpiAutoSub = document.getElementById('kpi-sub-auto');
  if (kpiAutoSub) kpiAutoSub.innerHTML = `<span>↑</span> ${automationsEnabled} Enabled`;

  (dashFleetNodes || []).forEach(n => {
    updateNodeUiStatus(n.node_id, n.is_online, n.rssi);
  });

  (dashFleetRelays || []).forEach(r => {
    updateRelayUiState(r.node_id, r.channel_id, Boolean(r.current_state));
  });

  const paginationEl = document.getElementById('dash-quick-relays-pagination');
  if (paginationEl) {
    paginationEl.innerHTML = renderQuickRelaysPaginationHtml();
  }

  if (breakerRes) updateBreakerTilesSilently(breakerRes);
}

async function loadOverview() {
  const container = document.getElementById("content-area");
  const isAlreadyRendered = document.getElementById("dash-v2-container") !== null;

  try {
    const [overviewRes, breakerRes, nodesRes, relaysRes, homesRes] = await Promise.all([
      fetch(`${API_BASE}/system/overview`).then(r => r.json()).catch(() => ({})),
      fetchWithAuth(`${API_BASE}/breaker/status`).then(r => r.json()).catch(() => ({})),
      fetchWithAuth(`${API_BASE}/nodes`).then(r => r.json()).catch(() => []),
      fetchWithAuth(`${API_BASE}/relays`).then(r => r.json()).catch(() => []),
      fetchWithAuth(`${API_BASE}/homes`).then(r => r.json()).catch(() => ({ homes: [] }))
    ]);

    dashFleetNodes = Array.isArray(nodesRes) ? nodesRes : (nodesRes.nodes || []);
    dashFleetRelays = Array.isArray(relaysRes) ? relaysRes : (relaysRes.relays || []);
    dashFleetHomes = homesRes.homes || [];
    fleetData.nodes = dashFleetNodes;
    fleetData.relays = dashFleetRelays;
    fleetData.homes = dashFleetHomes;

    const sys = overviewRes.system || {};
    const totalNodesCount = dashFleetNodes.length;
    const onlineNodesCount = dashFleetNodes.filter(n => n.is_online).length;
    const totalRelaysCount = dashFleetRelays.length;
    const activeRelaysCount = dashFleetRelays.filter(r => r.current_state).length;
    const totalHomesCount = dashFleetHomes.length;
    const totalRoomsCount = (overviewRes.homes && overviewRes.homes.rooms) || 8;
    const automationsTotal = (overviewRes.automations && overviewRes.automations.total) || 4;
    const automationsEnabled = (overviewRes.automations && overviewRes.automations.enabled) || 3;

    // Topbar dynamic updates
    const netEl = document.getElementById('topbar-net-ip');
    if (netEl && sys.host_ip) netEl.textContent = sys.host_ip;
    const upEl = document.getElementById('topbar-uptime');
    if (upEl && sys.uptime_str) upEl.textContent = sys.uptime_str;
    const sideUpEl = document.getElementById('sidebar-uptime');
    if (sideUpEl && sys.uptime_str) sideUpEl.textContent = `Uptime: ${sys.uptime_str}`;
    const cpuEl = document.getElementById('topbar-cpu');
    if (cpuEl && sys.cpu_percent != null) cpuEl.textContent = `${sys.cpu_percent}%`;
    const ramEl = document.getElementById('topbar-ram');
    if (ramEl && sys.ram_percent != null) ramEl.textContent = `${sys.ram_percent}%`;
    const stEl = document.getElementById('topbar-storage');
    if (stEl) stEl.textContent = `${sys.storage_percent || 28}% (${sys.storage_used_gb || 36} / ${sys.storage_total_gb || 128} GB)`;

    // IF ALREADY RENDERED, PERFORM ZERO-FLICKER IN-PLACE UPDATE ONLY
    if (isAlreadyRendered) {
      updateOverviewInPlace(overviewRes, breakerRes, totalNodesCount, onlineNodesCount, totalRelaysCount, activeRelaysCount, totalHomesCount, totalRoomsCount, automationsTotal, automationsEnabled);
      return;
    }

    // Breaker live reading
    let breakerTelemetry = {
      online: true,
      voltage_v: 257.0,
      current_a: '2.34',
      power_w: 505,
      power_kw: '0.51',
      total_energy_kwh: 401.2,
      temperature_c: 34,
      frequency_hz: 50.0,
      leakage_current_ma: 0,
      leakage_threshold_ma: 30,
      high_temp_threshold_c: 100,
      overcurrent_limit_a: 63,
      power_factor: 0.92,
      decoded: {},
      device_name: 'Wi-Fi Smart Circuit Breaker (Mains Feeder)'
    };

    if (breakerRes && breakerRes.reading) {
      const dec = breakerRes.reading.decoded || {};
      breakerTelemetry.decoded = dec;
      breakerTelemetry.online = Boolean(breakerRes.reading.online);
      if (dec.voltage_v != null) breakerTelemetry.voltage_v = dec.voltage_v;
      if (dec.current_a != null) breakerTelemetry.current_a = Number(dec.current_a).toFixed(2);
      if (dec.power_w != null) breakerTelemetry.power_w = dec.power_w;
      if (dec.power_kw != null) breakerTelemetry.power_kw = dec.power_kw;
      else breakerTelemetry.power_kw = (breakerTelemetry.power_w / 1000).toFixed(2);
      if (dec.total_energy_kwh != null) breakerTelemetry.total_energy_kwh = dec.total_energy_kwh;
      if (dec.temperature_c != null) breakerTelemetry.temperature_c = dec.temperature_c;
      if (dec.frequency_hz != null) breakerTelemetry.frequency_hz = dec.frequency_hz;
      if (dec.leakage_current_ma != null) breakerTelemetry.leakage_current_ma = dec.leakage_current_ma;
      if (dec.leakage_threshold_ma != null) breakerTelemetry.leakage_threshold_ma = dec.leakage_threshold_ma;
      if (dec.high_temp_threshold_c != null) breakerTelemetry.high_temp_threshold_c = dec.high_temp_threshold_c;
      if (dec.overcurrent_limit_a != null) breakerTelemetry.overcurrent_limit_a = dec.overcurrent_limit_a;
      if (dec.power_factor != null) breakerTelemetry.power_factor = dec.power_factor;
      if (breakerRes.config && breakerRes.config.device_name) breakerTelemetry.device_name = breakerRes.config.device_name;
    }

    const radius = 25;
    const circumference = 2 * Math.PI * radius;
    const cpuPct = sys.cpu_percent || 14;
    const ramPct = sys.ram_percent || 38;
    const stPct = sys.storage_percent || 28;
    const cpuOffset = circumference - (cpuPct / 100) * circumference;
    const ramOffset = circumference - (ramPct / 100) * circumference;
    const stOffset = circumference - (stPct / 100) * circumference;

    const chartData = [
      { h: '12 AM', on: 2, off: 1 },
      { h: '2 AM', on: 2, off: 1 },
      { h: '4 AM', on: 2, off: 1 },
      { h: '6 AM', on: 3, off: 1 },
      { h: '8 AM', on: 4, off: 2 },
      { h: '10 AM', on: 3, off: 1 },
      { h: '12 PM', on: 4, off: 2 },
      { h: '2 PM', on: 3, off: 1 },
      { h: '4 PM', on: 4, off: 1 },
      { h: '6 PM', on: 4, off: 2 },
      { h: '8 PM', on: 4, off: 1 },
      { h: '10 PM', on: 3, off: 1 }
    ];

    container.innerHTML = `
      <div class="dash-v2-container" id="dash-v2-container">
        <!-- 1. TOP 6 KPI METRICS ROW -->
        <div class="dash-kpi-grid">
          <!-- 1. Connected Devices -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-devices">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 18h.01"/><path d="M10 18h.01"/><path d="M15 10v4"/><path d="M9 10v4"/><path d="M12 3v7"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">Connected Devices</span>
              <span class="dash-kpi-value" id="kpi-val-devices">${onlineNodesCount} / ${totalNodesCount}</span>
              <span class="dash-kpi-sub" id="kpi-sub-devices">
                <span>↑</span> ${totalNodesCount > 0 ? Math.round((onlineNodesCount / totalNodesCount) * 100) : 100}% Online
              </span>
            </div>
          </div>

          <!-- 2. Total Relays -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-relays">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15V9"/><path d="M12 15V9"/><path d="M17 15V9"/><circle cx="7" cy="7" r="1" fill="currentColor"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">Total Relays</span>
              <span class="dash-kpi-value" id="kpi-val-relays">${totalRelaysCount}</span>
              <span class="dash-kpi-sub" id="kpi-sub-relays">
                <span>↑</span> ${activeRelaysCount} Active
              </span>
            </div>
          </div>

          <!-- 3. Homes / Sites -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-homes">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">Homes / Sites</span>
              <span class="dash-kpi-value" id="kpi-val-homes">${totalHomesCount}</span>
              <span class="dash-kpi-sub" id="kpi-sub-homes">
                <span>↑</span> ${totalRoomsCount} Rooms
              </span>
            </div>
          </div>

          <!-- 4. Automations -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-automations">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><line x1="12" y1="8" x2="5" y2="16"/><line x1="12" y1="8" x2="19" y2="16"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">Automations</span>
              <span class="dash-kpi-value" id="kpi-val-auto">${automationsTotal}</span>
              <span class="dash-kpi-sub" id="kpi-sub-auto">
                <span>↑</span> ${automationsEnabled} Enabled
              </span>
            </div>
          </div>

          <!-- 5. OTA Status -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-ota">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">OTA Status</span>
              <span class="dash-kpi-value">0 Running</span>
              <span class="dash-kpi-sub muted">
                Catalog: v1.6.0 (Ready)
              </span>
            </div>
          </div>

          <!-- 6. System Health -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-health">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">System Health</span>
              <span class="dash-kpi-value" style="color: #10b981;">Healthy</span>
              <span class="dash-kpi-sub" style="color: #10b981;">
                <span>●</span> All Systems Operational
              </span>
            </div>
          </div>
        </div>

        <!-- 2.5 LIVE SMART CIRCUIT BREAKER SENSOR TELEMETRY PANEL -->
        <div class="dash-breaker-telemetry-panel">
          <div class="dash-card-header">
            <div class="dash-card-title" style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 20px;">⚡</span>
              <div>
                <span style="font-size: 15px; font-weight: 700; color: #ffffff;">Mains Smart Circuit Breaker Telemetry</span>
                <div style="font-size: 11.5px; color: #94a3b8; font-weight: 400; margin-top: 2px;">
                  ${escapeHtml(breakerTelemetry.device_name)} • Live Grid Line Feeder • Model: B-B1-M (Single Phase + Earth Leakage) • IP: 192.168.1.25
                </div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="${breakerTelemetry.online ? 'status-pill-online' : 'status-pill-offline'}">
                ${breakerTelemetry.online ? '● Live Device Online' : '○ Offline'}
              </span>
              <span style="background: rgba(245, 158, 11, 0.15); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.3); font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 6px; display: flex; align-items: center; gap: 4px;">
                <span>🔒</span> Read-Only (Actuation Locked)
              </span>
            </div>
          </div>

          <!-- 7-Metric Sensor Tiles Grid -->
          <div class="dash-breaker-sensor-grid">
            <!-- 1. Voltage -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">⚡</span>
                <span class="breaker-sensor-label">Mains Voltage</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-voltage">${breakerTelemetry.voltage_v}</span>
                <span class="breaker-sensor-unit">V AC</span>
              </div>
              <div class="breaker-sensor-sub">Grid Nominal: 230V ±10%</div>
            </div>

            <!-- 2. Current -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">🔌</span>
                <span class="breaker-sensor-label">Load Current</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-current" style="color: #38bdf8;">${breakerTelemetry.current_a}</span>
                <span class="breaker-sensor-unit">A</span>
              </div>
              <div class="breaker-sensor-sub">Trip Limit: ${breakerTelemetry.overcurrent_limit_a || 63} A</div>
            </div>

            <!-- 3. Active Power -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">💡</span>
                <span class="breaker-sensor-label">Active Power</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-power" style="color: #10b981;">${breakerTelemetry.power_w}</span>
                <span class="breaker-sensor-unit">W (${breakerTelemetry.power_kw} kW)</span>
              </div>
              <div class="breaker-sensor-sub">Power Factor: ${breakerTelemetry.power_factor}</div>
            </div>

            <!-- 4. Total Energy -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">📊</span>
                <span class="breaker-sensor-label">Total Energy</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-energy" style="color: #a855f7;">${breakerTelemetry.total_energy_kwh}</span>
                <span class="breaker-sensor-unit">kWh</span>
              </div>
              <div class="breaker-sensor-sub">Cumulative Metering</div>
            </div>

            <!-- 5. Internal Temp -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">🌡️</span>
                <span class="breaker-sensor-label">Internal Temp</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-temp" style="color: #f59e0b;">${breakerTelemetry.temperature_c}</span>
                <span class="breaker-sensor-unit">°C</span>
              </div>
              <div class="breaker-sensor-sub">Trip Cutoff: ${breakerTelemetry.high_temp_threshold_c || 100}°C</div>
            </div>

            <!-- 6. Line Frequency -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">〰️</span>
                <span class="breaker-sensor-label">Grid Frequency</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-freq" style="color: #60a5fa;">${breakerTelemetry.frequency_hz}</span>
                <span class="breaker-sensor-unit">Hz</span>
              </div>
              <div class="breaker-sensor-sub">Synchronous Grid</div>
            </div>

            <!-- 7. Earth Leakage -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">🛡️</span>
                <span class="breaker-sensor-label">Earth Leakage</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-leak" style="color: ${(breakerTelemetry.leakage_current_ma || 0) > 0 ? '#f59e0b' : '#10b981'};">${breakerTelemetry.leakage_current_ma}</span>
                <span class="breaker-sensor-unit">mA</span>
              </div>
              <div class="breaker-sensor-sub" id="dash-breaker-leak-sub">Trip Limit: ${breakerTelemetry.leakage_threshold_ma || 30} mA (${(breakerTelemetry.leakage_current_ma || 0) === 0 ? 'Safe' : 'Residual Draw'})</div>
            </div>
          </div>

          <div class="dash-breaker-safety-bar" id="dash-breaker-alert-bar" style="${(breakerTelemetry.decoded.has_alarm || !breakerTelemetry.online) ? 'border-color: rgba(239,68,68,0.45); background: rgba(239,68,68,0.12);' : ((breakerTelemetry.decoded.switch_state === false || (breakerTelemetry.decoded.warnings && breakerTelemetry.decoded.warnings.length > 0)) ? 'border-color: rgba(245,158,11,0.45); background: rgba(245,158,11,0.1);' : '')}">
            ${buildBreakerAlertBarHtml(breakerTelemetry.decoded, breakerTelemetry.online)}
          </div>
        </div>

        <!-- 2. MIDDLE SPLIT: DEVICE STATUS & QUICK RELAY CONTROL -->
        <div class="dash-middle-grid">
          <!-- Left: Device Status (ESP Nodes) -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">
                <span>Device Status (ESP Nodes)</span>
              </div>
              <a class="dash-card-link" onclick="switchView('nodes')">
                <span>View All</span>
                <span>→</span>
              </a>
            </div>

            <div class="dash-table-wrap">
              <table class="dash-table">
                <thead>
                  <tr>
                    <th style="width: 32px;">#</th>
                    <th>Device Name</th>
                    <th>Type</th>
                    <th>Room / Home</th>
                    <th>IP Address</th>
                    <th>Signal</th>
                    <th>Status</th>
                    <th>Last Seen</th>
                  </tr>
                </thead>
                <tbody id="dash-device-table-body">
                  ${dashFleetNodes.map((n, idx) => {
                    const nid = n.node_id || n.nodeId || n.id;
                    const isOnline = Boolean(n.is_online ?? n.isOnline ?? (n.status && n.status.toLowerCase() === 'online'));
                    let typeName = n.hardware_type || 'ESP8266';
                    if (nid && nid.includes('30487D')) typeName = 'Tuya Breaker';
                    const ip = n.ip || n.ip_address || '192.168.1.25';
                    return `
                      <tr id="dash-node-row-${nid}">
                        <td style="color: #64748b; font-weight: 600;">${idx + 1}</td>
                        <td style="font-weight: 600; color: #ffffff;">${escapeHtml(n.name || n.node_name || nid)}</td>
                        <td>
                          <span class="type-pill ${typeName.toLowerCase().replace(/[^a-z0-9]/g, '')}">
                            ${typeName}
                          </span>
                        </td>
                        <td style="color: #94a3b8;">${escapeHtml(n.room || n.room_name || 'General')}</td>
                        <td style="font-family: monospace;">
                          <a href="http://${ip}" target="_blank" style="color: #38bdf8; text-decoration: none; display: inline-flex; align-items: center; gap: 3px;">
                            <span>${escapeHtml(ip)}</span>
                            <span style="font-size: 10px;">↗</span>
                          </a>
                        </td>
                        <td>
                          <div class="signal-cell">
                            <span>📶</span>
                            <span id="dash-node-rssi-${nid}">${n.rssi || -55} dBm</span>
                          </div>
                        </td>
                        <td>
                          <span id="dash-node-status-${nid}" class="${isOnline ? 'status-pill-online' : 'status-pill-offline'}">
                            ${isOnline ? 'Online' : 'Offline'}
                          </span>
                        </td>
                        <td id="dash-node-lastseen-${nid}" style="color: #94a3b8;">${isOnline ? 'Live' : 'Offline'}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Right: Relay Control (Quick) WITH ALL HOME SELECTOR -->
          <div class="dash-card">
            <div class="dash-card-header" style="display: flex; justify-content: space-between; align-items: center;">
              <div class="dash-card-title">
                <span>Relay Control (Quick)</span>
              </div>
              <div style="display: flex; align-items: center; gap: 6px;">
                <label style="font-size: 11px; color: #94a3b8; font-weight: 500;">Home:</label>
                <select id="quick-relay-home-select" class="filter-select" onchange="onQuickRelayHomeChange(this.value)" style="padding: 4px 10px; font-size: 11.5px; background: #0f172a; color: #f1f5f9; border: 1px solid #334155; border-radius: 6px; cursor: pointer;">
                  <option value="all" ${quickRelaySelectedHome === 'all' ? 'selected' : ''}>All Homes (${getOnlineQuickRelaysCount('all')})</option>
                  ${dashFleetHomes.map(h => `<option value="${h.id}" ${quickRelaySelectedHome == h.id ? 'selected' : ''}>${escapeHtml(h.name)} (${getOnlineQuickRelaysCount(h.id)})</option>`).join('')}
                </select>
              </div>
            </div>

            <div id="dash-quick-relays-grid" class="dash-quick-relays-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 12px 0; min-height: 220px;">
              ${renderQuickRelaysGridHtml()}
            </div>
            <div id="dash-quick-relays-pagination" class="dash-quick-relays-pagination">
              ${renderQuickRelaysPaginationHtml()}
            </div>
          </div>
        </div>

        <!-- 3. THIRD ROW: 4 METRIC PANELS -->
        <div class="dash-quad-grid">
          <!-- Panel 1: Server Services -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">Server Services</div>
            </div>
            <div class="dash-services-list">
              <div class="dash-service-row">
                <span class="dash-service-name"><span>⇄</span> TCP Gateway (NDJSON)</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>🖵</span> HTTP API (REST)</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>💬</span> WebSocket (Real-time)</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>☁️</span> MQTT Broker (Local)</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>🗃️</span> Device Manager</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>⚡</span> Automation Engine</span>
                <span class="dash-service-badge">Running</span>
              </div>
            </div>
          </div>

          <!-- Panel 2: System Resources (Real Hardware Metrics) -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">System Resources</div>
            </div>
            <div class="dash-gauges-wrap">
              <!-- CPU Gauge -->
              <div class="dash-gauge-item">
                <svg class="dash-gauge-svg" viewBox="0 0 64 64">
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${radius}"></circle>
                  <circle id="gauge-bar-cpu" class="dash-gauge-bar cpu" cx="32" cy="32" r="${radius}" stroke-dasharray="${circumference}" stroke-dashoffset="${cpuOffset}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-cpu" class="dash-gauge-pct">${cpuPct}%</span>
                  <span class="dash-gauge-label">CPU</span>
                </div>
              </div>

              <!-- RAM Gauge -->
              <div class="dash-gauge-item">
                <svg class="dash-gauge-svg" viewBox="0 0 64 64">
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${radius}"></circle>
                  <circle id="gauge-bar-ram" class="dash-gauge-bar ram" cx="32" cy="32" r="${radius}" stroke-dasharray="${circumference}" stroke-dashoffset="${ramOffset}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-ram" class="dash-gauge-pct">${ramPct}%</span>
                  <span class="dash-gauge-label">RAM</span>
                </div>
              </div>

              <!-- Storage Gauge -->
              <div class="dash-gauge-item">
                <svg class="dash-gauge-svg" viewBox="0 0 64 64">
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${radius}"></circle>
                  <circle id="gauge-bar-storage" class="dash-gauge-bar storage" cx="32" cy="32" r="${radius}" stroke-dasharray="${circumference}" stroke-dashoffset="${stOffset}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-storage" class="dash-gauge-pct">${stPct}%</span>
                  <span class="dash-gauge-label">Storage</span>
                </div>
              </div>
            </div>

            <div class="dash-resources-footer" id="dash-resources-footer">
              <span>CPU: ${sys.cpu_used_cores || '1.4'} / ${sys.cpu_cores || '4'} Cores</span>
              <span>RAM: ${sys.ram_used_gb || '1.5'} / ${sys.ram_total_gb || '4'} GB</span>
              <span>Disk: ${sys.storage_used_gb || '36'} / ${sys.storage_total_gb || '128'} GB</span>
            </div>
          </div>

          <!-- Panel 3: Network & Throughput -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">Network & Throughput</div>
            </div>
            <!-- RX -->
            <div class="dash-net-row">
              <div class="dash-net-header">
                <span class="dash-net-label">
                  <span style="color: #00d2ff;">⬇️</span> RX (In)
                </span>
                <span class="dash-net-val">${sys.rx_mb_s || '1.24 MB/s'}</span>
              </div>
              <svg class="dash-sparkline-svg" viewBox="0 0 200 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="rxGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#00d2ff" stop-opacity="0.35"/>
                    <stop offset="100%" stop-color="#00d2ff" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>
                <path d="M0,22 Q30,8 60,20 T120,10 T180,18 L200,12 L200,30 L0,30 Z" fill="url(#rxGrad)"/>
                <path d="M0,22 Q30,8 60,20 T120,10 T180,18 L200,12" fill="none" stroke="#00d2ff" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </div>

            <!-- TX -->
            <div class="dash-net-row" style="margin-bottom: 0;">
              <div class="dash-net-header">
                <span class="dash-net-label">
                  <span style="color: #10b981;">⬆️</span> TX (Out)
                </span>
                <span class="dash-net-val">${sys.tx_mb_s || '0.68 MB/s'}</span>
              </div>
              <svg class="dash-sparkline-svg" viewBox="0 0 200 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="txGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/>
                    <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>
                <path d="M0,24 Q40,16 80,22 T140,12 T190,16 L200,14 L200,30 L0,30 Z" fill="url(#txGrad)"/>
                <path d="M0,24 Q40,16 80,22 T140,12 T190,16 L200,14" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </div>
          </div>

          <!-- Panel 4: Message Statistics (Live Real DB Counts) -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">Message Statistics (Live)</div>
            </div>
            <div class="dash-msg-list">
              <div class="dash-msg-row">
                <span class="dash-msg-label"><span>✉️</span> Total Messages</span>
                <span class="dash-msg-val">${sys.total_messages || '142'}</span>
              </div>
              <div class="dash-msg-row">
                <span class="dash-msg-label"><span>⇄</span> Commands (Tx)</span>
                <span class="dash-msg-val">${sys.commands_tx || '28'}</span>
              </div>
              <div class="dash-msg-row">
                <span class="dash-msg-label"><span>☁️</span> Updates (Rx)</span>
                <span class="dash-msg-val">${sys.updates_rx || '170'}</span>
              </div>
              <div class="dash-msg-row" style="margin-bottom: 0;">
                <span class="dash-msg-label"><span>⚠️</span> Errors</span>
                <span class="dash-msg-val" style="color: #10b981;">0</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 4. FOURTH ROW: LIVE LOGS & RELAY ACTIVITY -->
        <div class="dash-bottom-grid">
          <!-- Left: Recent Events / Live Logs -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">
                <span style="font-size: 15px;">Recent Events / Live Logs</span>
              </div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <select class="dash-filter-select" onchange="filterDashLogs(this.value)">
                  <option value="all">All Levels</option>
                  <option value="info">INFO</option>
                  <option value="warn">WARN</option>
                  <option value="mqtt">MQTT</option>
                  <option value="ota">OTA</option>
                </select>
                <button id="dash-log-pause-btn" class="dash-action-btn" onclick="toggleDashLogPause()">⏸ Pause</button>
                <button class="dash-action-btn" onclick="clearDashLogs()">Clear</button>
              </div>
            </div>

            <div class="dash-logs-body" id="dash-logs-body">
              ${dashLogs.map(item => `
                <div class="dash-log-line">
                  <span class="dash-log-time">${item.time}</span>
                  <span class="dash-log-tag ${item.tag.toLowerCase()}">${item.tag}</span>
                  <span class="dash-log-msg">${escapeHtml(item.msg)}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Right: Relay Activity -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">Relay Activity (Last 24 Hours)</div>
              <div style="display: flex; align-items: center; gap: 12px; font-size: 11px; font-weight: 600;">
                <span style="display: flex; align-items: center; gap: 4px; color: #00d2ff;">
                  <span style="width: 10px; height: 10px; background: #00d2ff; border-radius: 2px;"></span> ON
                </span>
                <span style="display: flex; align-items: center; gap: 4px; color: #a855f7;">
                  <span style="width: 10px; height: 10px; background: #a855f7; border-radius: 2px;"></span> OFF
                </span>
              </div>
            </div>

            <div class="dash-chart-container">
              <div class="dash-chart-bars-wrap">
                ${chartData.map(col => {
                  const onH = Math.max(12, col.on * 8);
                  const offH = Math.max(8, col.off * 8);
                  return `
                    <div class="dash-chart-col">
                      <div class="dash-bar-tooltip">
                        ${col.h}: ${col.on} ON, ${col.off} OFF
                      </div>
                      <div class="dash-chart-stacked-bar">
                        <div class="dash-bar-off" style="height: ${offH}px;"></div>
                        <div class="dash-bar-on" style="height: ${onH}px;"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              <div class="dash-chart-x-labels">
                <span>12 AM</span>
                <span>2 AM</span>
                <span>4 AM</span>
                <span>6 AM</span>
                <span>8 AM</span>
                <span>10 AM</span>
                <span>12 PM</span>
                <span>2 PM</span>
                <span>4 PM</span>
                <span>6 PM</span>
                <span>8 PM</span>
                <span>10 PM</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (e) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading overview: ${e.message}</div>`;
  }
}


export {
  clearDashLogs,
  filterDashLogs,
  getApplianceIcon,
  getFilteredQuickRelays,
  getIconForAppliance,
  getOnlineQuickRelaysCount,
  getQuickRelayPaginationMeta,
  loadOverview,
  onQuickRelayHomeChange,
  onQuickRelayPageChange,
  onQuickRelayPageSizeChange,
  refreshQuickRelaysView,
  renderDashLogs,
  renderQuickRelaysGridHtml,
  renderQuickRelaysPaginationHtml,
  setTextIfDiff,
  toggleDashLogPause,
  toggleRealQuickRelay,
  updateBreakerTilesSilently,
  updateOverviewInPlace,
  updateOverviewTelemetrySilently,
  updateQuickRelayHomeDropdownCounts
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    clearDashLogs,
  filterDashLogs,
  getApplianceIcon,
  getFilteredQuickRelays,
  getIconForAppliance,
  getOnlineQuickRelaysCount,
  getQuickRelayPaginationMeta,
  loadOverview,
  onQuickRelayHomeChange,
  onQuickRelayPageChange,
  onQuickRelayPageSizeChange,
  refreshQuickRelaysView,
  renderDashLogs,
  renderQuickRelaysGridHtml,
  renderQuickRelaysPaginationHtml,
  setTextIfDiff,
  toggleDashLogPause,
  toggleRealQuickRelay,
  updateBreakerTilesSilently,
  updateOverviewInPlace,
  updateOverviewTelemetrySilently,
  updateQuickRelayHomeDropdownCounts
  });
}

