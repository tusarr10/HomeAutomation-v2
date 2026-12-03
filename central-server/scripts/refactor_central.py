import os
import re

base_js = 'central-server/public/js'
os.makedirs(base_js, exist_ok=True)

with open('central-server/public/assets/app.js', 'r', encoding='utf-8', errors='ignore') as f:
    text = f.read()

print(f'Read {len(text)} characters from central-server/public/assets/app.js')

def get_chunk(s_kw, e_kw):
    s_idx = text.find(s_kw)
    if s_idx == -1:
        raise ValueError(f'Start marker not found: {s_kw}')
    line_start = text.rfind('\n', 0, s_idx)
    if line_start != -1:
        s_idx = line_start + 1

    if e_kw is not None:
        e_idx = text.find(e_kw, s_idx)
        if e_idx == -1:
            raise ValueError(f'End marker not found: {e_kw}')
        line_start_end = text.rfind('\n', 0, e_idx)
        if line_start_end != -1:
            e_idx = line_start_end + 1
        return text[s_idx:e_idx].strip()
    else:
        return text[s_idx:].strip()

def extract_funcs_from_text(chunk_text):
    return sorted(list(set(re.findall(r'^(?:async\s+)?function\s+([a-zA-Z0-9_$]+)\s*\(', chunk_text, re.MULTILINE))))

def make_export_block(funcs):
    if not funcs:
        return ''
    f_list = ',\n  '.join(funcs)
    return f'''
export {{
  {f_list}
}};

if (typeof window !== 'undefined') {{
  Object.assign(window, {{
    {f_list}
  }});
}}
'''

SHARED_STATE_VARS = [
    'dashFleetRelays',
    'dashFleetNodes',
    'dashFleetHomes',
    'cachedHomes',
    'cachedRooms',
    'cachedHomesList',
    'cachedRoomsList',
    'cachedRelaysList',
    'activeViewingRoomId',
    'capturedIrData',
    'selectedFsNodeId',
]

def bind_shared_state_vars(chunk_text):
    for v in SHARED_STATE_VARS:
        chunk_text = re.sub(
            rf'^let\s+{v}\s*=[^\n]*;',
            f'// Shared via core/state.js & window.{v}',
            chunk_text,
            flags=re.MULTILINE
        )
    return chunk_text

# 1. core/config.js
with open(os.path.join(base_js, 'core', 'config.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Core Application Configuration (Central Server)
 */
export const API_BASE = '/api/v1';
export const DEFAULT_PAGE_SIZE = 6;
export const WS_RECONNECT_INTERVAL_MS = 4000;
export const METRICS_POLL_INTERVAL_MS = 10000;
export const NOTIFS_POLL_INTERVAL_MS = 25000;

export const CONFIG = {
  apiBase: API_BASE,
  wsReconnectMs: WS_RECONNECT_INTERVAL_MS,
  metricsPollMs: METRICS_POLL_INTERVAL_MS,
  notifsPollMs: NOTIFS_POLL_INTERVAL_MS,
};

export default CONFIG;
''')

# 2. core/event-bus.js
with open(os.path.join(base_js, 'core', 'event-bus.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Lightweight Pub/Sub Event Bus
 */
class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  once(event, callback) {
    const wrapper = (...args) => {
      this.off(event, wrapper);
      callback(...args);
    };
    return this.on(event, wrapper);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      for (const callback of this.listeners.get(event)) {
        try {
          callback(data);
        } catch (err) {
          console.error(`[EventBus] Error in listener for event '${event}':`, err);
        }
      }
    }
  }
}

export const eventBus = new EventBus();
export default eventBus;
''')

# 3. core/state.js
with open(os.path.join(base_js, 'core', 'state.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Central Reactive Application State Store
 */
import { eventBus } from './event-bus.js';

export const state = {
  authToken: (typeof localStorage !== 'undefined' ? localStorage.getItem('smarthome_token') : '') || '',
  currentUser: null,
  currentView: 'overview',
  ws: null,
  fleetData: {
    nodes: [],
    relays: [],
    sensors: [],
    rules: [],
    firmware: [],
    events: [],
    overview: {}
  },
  dashFleetRelays: [],
  dashFleetNodes: [],
  dashFleetHomes: [],
  cachedHomes: [],
  cachedRooms: [],
  cachedHomesList: [],
  cachedRoomsList: [],
  cachedRelaysList: [],
  activeViewingRoomId: null,
  capturedIrData: null,
  selectedFsNodeId: null,
  unreadNotifCount: 0,
};

export function getAuthToken() {
  return state.authToken;
}

export function setAuthToken(token) {
  state.authToken = token || '';
  if (typeof localStorage !== 'undefined') {
    if (token) {
      localStorage.setItem('smarthome_token', token);
    } else {
      localStorage.removeItem('smarthome_token');
    }
  }
  eventBus.emit('auth:token-changed', state.authToken);
}

export function getCurrentUser() {
  return state.currentUser;
}

export function setCurrentUser(user) {
  state.currentUser = user || null;
  eventBus.emit('auth:user-changed', state.currentUser);
}

export function getCurrentView() {
  return state.currentView;
}

export function setCurrentView(view) {
  state.currentView = view;
  eventBus.emit('view:changed', view);
}

export default state;
''')

# 4. shared/formatters.js
with open(os.path.join(base_js, 'shared', 'formatters.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Shared Formatting & String Utilities
 */
export function formatUptime(seconds) {
  if (!seconds || seconds <= 0 || isNaN(seconds)) return '3d 12h';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${Math.floor(seconds % 60)}s`;
}

export function formatPinBadge(pin) {
  return pin != null ? 'GPIO ' + pin : 'GPIO';
}

export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatBytes(bytes, decimals = 2) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function timeAgo(timestamp) {
  if (!timestamp) return 'Never';
  const elapsed = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
  if (elapsed < 5) return 'Just now';
  if (elapsed < 60) return `${elapsed}s ago`;
  if (elapsed < 3600) return `${Math.floor(elapsed / 60)}m ago`;
  if (elapsed < 86400) return `${Math.floor(elapsed / 3600)}h ago`;
  return `${Math.floor(elapsed / 86400)}d ago`;
}
''')

# 5. shared/dom.js
with open(os.path.join(base_js, 'shared', 'dom.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Shared DOM Query & Manipulation Utilities
 */
export const $ = (selector) => document.querySelector(selector);
export const $$ = (selector) => Array.from(document.querySelectorAll(selector));

export function setElementText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

export function setElementHtml(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

export function setElementDisplay(id, display) {
  const el = document.getElementById(id);
  if (el) el.style.display = display;
}
''')

# 6. shared/modal.js (matches central-server's closeModal + closeAppModal)
with open(os.path.join(base_js, 'shared', 'modal.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Shared Modal Dialog Utilities
 */
export function openModal(htmlContent) {
  let overlay = document.getElementById('global-modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'global-modal-overlay';
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = htmlContent;
  overlay.style.display = 'flex';
}

export function closeModal() {
  const overlay = document.getElementById('global-modal-overlay');
  if (overlay) overlay.style.display = 'none';
  const appModal = document.getElementById('app-modal-container');
  if (appModal) appModal.innerHTML = '';
}

export function closeAppModal() {
  closeModal();
}

if (typeof window !== 'undefined') {
  window.openModal = openModal;
  window.closeModal = closeModal;
  window.closeAppModal = closeAppModal;
}
''')

# 7. shared/toast.js
with open(os.path.join(base_js, 'shared', 'toast.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Shared Notification Toast Utilities
 */
import { escapeHtml } from './formatters.js';
import { API_BASE } from '../core/config.js';
import { state } from '../core/state.js';

export function showToast(notif, optSeverity = 'INFO', optCategory = 'SYSTEM', optTitle = null) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  if (typeof notif === 'string') {
    let title = optTitle;
    if (!title) {
      const sevUpper = String(optSeverity).toUpperCase();
      if (sevUpper === 'SUCCESS') title = 'Success';
      else if (sevUpper === 'ERROR') title = 'Error';
      else if (sevUpper === 'WARNING') title = 'Warning';
      else title = 'Notification';
    }
    notif = {
      title,
      message: notif,
      severity: optSeverity,
      category: optCategory,
    };
  } else if (!notif || typeof notif !== 'object') {
    return;
  }

  const toast = document.createElement('div');
  const severity = (notif.severity || 'INFO').toLowerCase();
  toast.className = `toast-item toast-${severity}`;

  let icon = '🔔';
  if (severity === 'success') icon = '✅';
  else if (severity === 'error') icon = '❌';
  else if (severity === 'warning') icon = '⚠️';

  if (notif.category === 'PIN' || (notif.title && notif.title.includes('Pin'))) {
    icon = notif.title.includes('ON') ? '⚡' : (notif.title.includes('OFF') ? '⚪' : '🔌');
  } else if (notif.category === 'NODE' || (notif.title && notif.title.includes('Node'))) {
    icon = notif.title.includes('Online') ? '🟢' : '🔴';
  } else if (notif.category === 'RESTART' || (notif.title && (notif.title.includes('Reboot') || notif.title.includes('Restart')))) {
    icon = '🔄';
  } else if (notif.category === 'IR' || (notif.title && notif.title.includes('IR'))) {
    icon = '📡';
  }

  const timeStr = notif.timestamp ? new Date(notif.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString();

  toast.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <div class="toast-content">
      <div class="toast-title">${escapeHtml(notif.title || 'Notification')}</div>
      <div class="toast-msg">${escapeHtml(notif.message || '')}</div>
      <div class="toast-time">${timeStr}</div>
    </div>
    <button class="toast-close" title="Dismiss">&times;</button>
  `;

  const closeBtn = toast.querySelector('.toast-close');
  const dismiss = () => {
    toast.classList.add('toast-leave');
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 250);
  };

  if (closeBtn) closeBtn.onclick = (e) => { e.stopPropagation(); dismiss(); };
  setTimeout(dismiss, 5500);

  container.appendChild(toast);
}

export async function checkUnreadNotifications() {
  try {
    const res = await fetch(`${API_BASE}/system/notifications/unread-count`);
    const data = await res.json();
    setNotificationBadges(data.unreadCount || 0);
  } catch (e) {}
}

export function setNotificationBadges(count) {
  state.unreadNotifCount = Math.max(0, count);
  const navBadge = document.getElementById('nav-notif-badge');
  const topBadge = document.getElementById('topbar-notif-count');

  if (state.unreadNotifCount > 0) {
    if (navBadge) {
      navBadge.innerText = state.unreadNotifCount > 99 ? '99+' : state.unreadNotifCount;
      navBadge.style.display = 'inline-block';
    }
    if (topBadge) {
      topBadge.innerText = state.unreadNotifCount > 99 ? '99+' : state.unreadNotifCount;
      topBadge.style.display = 'inline-block';
    }
  } else {
    if (navBadge) navBadge.style.display = 'none';
    if (topBadge) topBadge.style.display = 'none';
  }
}

export function updateNotificationBadges(delta) {
  setNotificationBadges(state.unreadNotifCount + delta);
}
''')

# 8. api/http-client.js & endpoint clients
with open(os.path.join(base_js, 'api', 'http-client.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Transparent Fetch Interceptor & Authenticated HTTP Client
 */
import { state, setAuthToken, setCurrentUser } from '../core/state.js';
import { showToast } from '../shared/toast.js';
import { closeModal } from '../shared/modal.js';
import { eventBus } from '../core/event-bus.js';

let isInterceptorInstalled = false;

export function setupFetchInterceptor() {
  if (isInterceptorInstalled || typeof window === 'undefined') return;
  const nativeFetch = window.fetch;

  window.fetch = async function(resource, init = {}) {
    init = init || {};
    const urlStr = typeof resource === 'string' ? resource : (resource && resource.url ? resource.url : '');
    const token = state.authToken;

    if (token && (urlStr.includes('/api/') || urlStr.startsWith('/api'))) {
      if (!init.headers) {
        init.headers = { 'Authorization': `Bearer ${token}` };
      } else if (typeof Headers !== 'undefined' && init.headers instanceof Headers) {
        if (!init.headers.has('Authorization')) {
          init.headers.set('Authorization', `Bearer ${token}`);
        }
      } else if (Array.isArray(init.headers)) {
        if (!init.headers.some(([k]) => k.toLowerCase() === 'authorization')) {
          init.headers.push(['Authorization', `Bearer ${token}`]);
        }
      } else {
        if (!init.headers['Authorization'] && !init.headers['authorization']) {
          init.headers['Authorization'] = `Bearer ${token}`;
        }
      }
    }

    let res = await nativeFetch(resource, init);

    if (res.status === 401 && !urlStr.includes('/auth/login')) {
      if (state.authToken || state.currentUser) {
        setAuthToken('');
        setCurrentUser(null);
        if (state.ws) {
          try { state.ws.close(); } catch {}
          state.ws = null;
        }
        closeModal();
        if (typeof window.updateTopbarUserBadge === 'function') window.updateTopbarUserBadge();
        if (typeof window.showLoginScreen === 'function') window.showLoginScreen();
        eventBus.emit('auth:unauthorized');
        showToast({ title: 'Session Expired', message: 'Please sign in to continue.', severity: 'WARNING' });
      }
    }

    return res;
  };
  isInterceptorInstalled = true;
}

export async function fetchWithAuth(url, options = {}) {
  return window.fetch(url, options);
}
''')

with open(os.path.join(base_js, 'api', 'auth-api.js'), 'w', encoding='utf-8') as f:
    f.write('''import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from './http-client.js';

export async function apiLogin(username, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  return res.json();
}
export async function apiLogout() {
  return fetchWithAuth(`${API_BASE}/auth/logout`, { method: 'POST' });
}
export async function apiGetMe() {
  const res = await fetchWithAuth(`${API_BASE}/auth/me`);
  return res.json();
}
''')

with open(os.path.join(base_js, 'api', 'devices-api.js'), 'w', encoding='utf-8') as f:
    f.write('''import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from './http-client.js';

export async function apiGetNodes() {
  const res = await fetchWithAuth(`${API_BASE}/nodes`);
  return res.json();
}
export async function apiGetRelays() {
  const res = await fetch(`${API_BASE}/relays`);
  return res.json();
}
''')

with open(os.path.join(base_js, 'api', 'rooms-api.js'), 'w', encoding='utf-8') as f:
    f.write('''import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from './http-client.js';

export async function apiGetHomes() {
  const res = await fetchWithAuth(`${API_BASE}/homes`);
  return res.json();
}
export async function apiGetRooms() {
  const res = await fetchWithAuth(`${API_BASE}/rooms`);
  return res.json();
}
''')

with open(os.path.join(base_js, 'api', 'sync-api.js'), 'w', encoding='utf-8') as f:
    f.write('''import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from './http-client.js';

export async function apiGetSyncStatus() {
  const res = await fetchWithAuth(`${API_BASE}/sync/status`);
  return res.json();
}
''')

# 9. core/lifecycle.js
nav1_code = get_chunk('function toggleMobileSidebar(force)', '// --- HELPER UTILITIES ---')
nav2_code = get_chunk('function setupNavigation()', '// --- WEBSOCKET REALTIME ENGINE ---')

lifecycle_content = f'''/**
 * Core Application Lifecycle & Router (Central Server)
 */
import {{ state }} from './state.js';
import {{ checkCurrentUser, showLoginScreen, hideLoginScreen }} from '../services/auth.service.js';
import {{ initWebSocket }} from '../services/websocket.service.js';
import {{ checkUnreadNotifications }} from '../shared/toast.js';

// Feature Loaders
import {{ loadOverview }} from '../features/dashboard/dashboard.js';
import {{ loadNodes }} from '../features/devices/devices.js';
import {{ loadRelays }} from '../features/relays/relays.js';
import {{ loadRoomsAndHomes }} from '../features/rooms-homes/rooms-homes.js';
import {{ loadSensors }} from '../features/sensors/sensors.js';
import {{ loadBreakerView }} from '../features/breaker/breaker.js';
import {{ loadAutomation }} from '../features/automation/automation.js';
import {{ loadFirmware }} from '../features/firmware/firmware.js';
import {{ loadTelemetry }} from '../features/telemetry/telemetry.js';
import {{ loadEvents }} from '../features/events/events.js';
import {{ loadNotifications }} from '../features/notifications/notifications.js';
import {{ loadNetwork }} from '../features/network/network.js';
import {{ loadLittlefs }} from '../features/littlefs/littlefs.js';
import {{ loadConfigSync }} from '../features/config-sync/config-sync.js';
import {{ loadCommands }} from '../features/commands/commands.js';
import {{ loadUsers }} from '../features/users/users.js';
import {{ loadDatabase }} from '../features/database/database.js';
import {{ loadSettings }} from '../features/settings/settings.js';
import {{ loadLogs }} from '../features/logs/logs.js';

{nav1_code}

{nav2_code}

function initAppLifecycle() {{
  setupNavigation();
  checkCurrentUser().then(isAuthenticated => {{
    if (isAuthenticated) {{
      hideLoginScreen();
      initWebSocket();
      checkUnreadNotifications();
      loadCurrentView();
    }} else {{
      showLoginScreen();
    }}
  }});

  setInterval(() => {{
    if (state.currentUser && typeof window.refreshActiveMetrics === 'function') {{
      window.refreshActiveMetrics();
    }}
  }}, 10000);

  setInterval(() => {{
    if (state.currentUser) {{
      checkUnreadNotifications();
    }}
  }}, 25000);
}}

{make_export_block(['toggleMobileSidebar', 'switchView', 'setupNavigation', 'loadCurrentView', 'initAppLifecycle'])}
'''
with open(os.path.join(base_js, 'core', 'lifecycle.js'), 'w', encoding='utf-8') as f:
    f.write(lifecycle_content)
print('Wrote core/lifecycle.js')

# 10. services/auth.service.js
auth_code = get_chunk('async function checkCurrentUser()', 'function toggleMobileSidebar(force)')
auth_funcs = extract_funcs_from_text(auth_code)
with open(os.path.join(base_js, 'services', 'auth.service.js'), 'w', encoding='utf-8') as f:
    f.write(f'''/**
 * Authentication Service & User Session Management
 */
import {{ state, setAuthToken, setCurrentUser }} from '../core/state.js';
import {{ API_BASE }} from '../core/config.js';
import {{ fetchWithAuth }} from '../api/http-client.js';
import {{ showToast, checkUnreadNotifications }} from '../shared/toast.js';
import {{ openModal, closeModal }} from '../shared/modal.js';
import {{ escapeHtml }} from '../shared/formatters.js';

{auth_code}

{make_export_block(auth_funcs)}
''')
print('Wrote services/auth.service.js')

# 11. services/websocket.service.js
ws_code = get_chunk('// --- WEBSOCKET REALTIME ENGINE ---', '// --- MODAL UTILITIES ---')
ws_funcs = extract_funcs_from_text(ws_code)
with open(os.path.join(base_js, 'services', 'websocket.service.js'), 'w', encoding='utf-8') as f:
    f.write(f'''/**
 * WebSocket Realtime Engine & Live Event Dispatcher
 */
import {{ state }} from '../core/state.js';
import {{ API_BASE }} from '../core/config.js';
import {{ showToast, updateNotificationBadges }} from '../shared/toast.js';

{ws_code}

{make_export_block(ws_funcs)}
''')
print('Wrote services/websocket.service.js')

# 12. services/realtime.service.js
realtime_code = get_chunk('function handleRealtimeIrEvent', '// --- 1. OVERVIEW / RELAY SERVER DASHBOARD')
realtime_funcs = extract_funcs_from_text(realtime_code)
with open(os.path.join(base_js, 'services', 'realtime.service.js'), 'w', encoding='utf-8') as f:
    f.write(f'''/**
 * Realtime IR & Telemetry Listeners
 */
import {{ state }} from '../core/state.js';
import {{ showToast }} from '../shared/toast.js';
import {{ escapeHtml }} from '../shared/formatters.js';

{realtime_code}

{make_export_block(realtime_funcs)}
''')
print('Wrote services/realtime.service.js')

# 13. Features
features_config = [
    ('dashboard', 'dashboard', '// --- 1. OVERVIEW / RELAY SERVER DASHBOARD', '// --- 2. HOME-CENTRIC NODE MANAGEMENT'),
    ('devices', 'devices', '// --- 2. HOME-CENTRIC NODE MANAGEMENT', 'VIEW ②: RELAYS & I/O'),
    ('relays', 'relays', 'VIEW ②: RELAYS & I/O', 'VIEW ③ & ④: ROOMS & HOMES MANAGEMENT'),
    ('rooms-homes', 'rooms-homes', 'VIEW ③ & ④: ROOMS & HOMES MANAGEMENT', 'VIEW ⑤ & ⑥: AUTOMATION & RULE EDITOR'),
    ('sensors', 'sensors', '// --- 4. SENSORS & TELEMETRY MODULE ---', '// --- 5. AUTOMATION UTILITIES ---'),
    ('telemetry', 'telemetry', '// --- 7. TELEMETRY (FIXED & LIVE STREAMING) ---', '// --- 8. EVENTS ---'),
    ('events', 'events', '// --- 8. EVENTS ---', '// --- 9. NOTIFICATIONS ---'),
    ('notifications', 'notifications', '// --- 9. NOTIFICATIONS ---', '// --- 10. NETWORK ---'),
    ('network', 'network', '// --- 10. NETWORK ---', '11. RBAC & USER ADMINISTRATION CONSOLE'),
    ('users', 'users', '11. RBAC & USER ADMINISTRATION CONSOLE', '12. LITTLEFS FILESYSTEM MANAGER VIEW'),
    ('littlefs', 'littlefs', '12. LITTLEFS FILESYSTEM MANAGER VIEW', '13. DEVICE CONFIGURATION & SYNCHRONIZATION ENGINE VIEW'),
    ('config-sync', 'config-sync', '13. DEVICE CONFIGURATION & SYNCHRONIZATION ENGINE VIEW', '14. DEVICE COMMAND CENTER & ACKNOWLEDGEMENT TRACKER VIEW'),
    ('commands', 'commands', '14. DEVICE COMMAND CENTER & ACKNOWLEDGEMENT TRACKER VIEW', '// --- 12. DATABASE ---'),
    ('database', 'database', '// --- 12. DATABASE ---', '// --- 13. SETTINGS & AUTO-SYNC POLLER ---'),
    ('settings', 'settings', '// --- 13. SETTINGS & AUTO-SYNC POLLER ---', '// --- 14. LOGS & AUDIT TRAIL ---'),
    ('logs', 'logs', '// --- 14. LOGS & AUDIT TRAIL ---', '// === DEVICE-TYPE HARDWARE ISOLATION & SEPARATION HELPERS ==='),
    ('breaker', 'breaker', '// === SMART CIRCUIT BREAKER (TUYA LAN INTEGRATION) ===', None),
]

for dir_name, file_name, s_kw, e_kw in features_config:
    f_chunk = bind_shared_state_vars(get_chunk(s_kw, e_kw))
    f_funcs = extract_funcs_from_text(f_chunk)
    file_path = os.path.join(base_js, 'features', dir_name, f'{file_name}.js')
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(f'''/**
 * Feature: {dir_name.upper()}
 */
import {{ state }} from '../../core/state.js';
import {{ API_BASE }} from '../../core/config.js';
import {{ fetchWithAuth }} from '../../api/http-client.js';
import {{ showToast }} from '../../shared/toast.js';
import {{ openModal, closeModal, closeAppModal }} from '../../shared/modal.js';
import {{ escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo }} from '../../shared/formatters.js';

{f_chunk}

{make_export_block(f_funcs)}
''')
    print(f'Wrote features/{dir_name}/{file_name}.js ({len(f_funcs)} functions)')

# Automation (combines parts 1 & 2)
auto_chunk1 = bind_shared_state_vars(get_chunk('VIEW ⑤ & ⑥: AUTOMATION & RULE EDITOR', '// --- 4. SENSORS & TELEMETRY MODULE ---'))
auto_chunk2 = bind_shared_state_vars(get_chunk('// --- 5. AUTOMATION UTILITIES ---', '// --- 6. FIRMWARE & LONG-TERM SUPPORT (LTS) OTA MANAGEMENT ---'))
auto_chunk = f'{auto_chunk1}\n\n{auto_chunk2}'
auto_funcs = extract_funcs_from_text(auto_chunk)
with open(os.path.join(base_js, 'features', 'automation', 'automation.js'), 'w', encoding='utf-8') as f:
    f.write(f'''/**
 * Feature: AUTOMATION & RULE ENGINE
 */
import {{ state }} from '../../core/state.js';
import {{ API_BASE }} from '../../core/config.js';
import {{ fetchWithAuth }} from '../../api/http-client.js';
import {{ showToast }} from '../../shared/toast.js';
import {{ openModal, closeModal, closeAppModal }} from '../../shared/modal.js';
import {{ escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo }} from '../../shared/formatters.js';

{auto_chunk}

{make_export_block(auto_funcs)}
''')
print(f'Wrote features/automation/automation.js ({len(auto_funcs)} functions)')

# Firmware (combines parts 1 & 2)
fw_chunk1 = bind_shared_state_vars(get_chunk('// --- 6. FIRMWARE & LONG-TERM SUPPORT (LTS) OTA MANAGEMENT ---', '// --- 7. TELEMETRY (FIXED & LIVE STREAMING) ---'))
fw_chunk2 = bind_shared_state_vars(get_chunk('// === DEVICE-TYPE HARDWARE ISOLATION & SEPARATION HELPERS ===', '// === SMART CIRCUIT BREAKER (TUYA LAN INTEGRATION) ==='))
fw_chunk = f'{fw_chunk1}\n\n{fw_chunk2}'
fw_funcs = extract_funcs_from_text(fw_chunk)
with open(os.path.join(base_js, 'features', 'firmware', 'firmware.js'), 'w', encoding='utf-8') as f:
    f.write(f'''/**
 * Feature: FIRMWARE & LONG-TERM SUPPORT (LTS) OTA MANAGEMENT
 */
import {{ state }} from '../../core/state.js';
import {{ API_BASE }} from '../../core/config.js';
import {{ fetchWithAuth }} from '../../api/http-client.js';
import {{ showToast }} from '../../shared/toast.js';
import {{ openModal, closeModal, closeAppModal }} from '../../shared/modal.js';
import {{ escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo }} from '../../shared/formatters.js';

{fw_chunk}

{make_export_block(fw_funcs)}
''')
print(f'Wrote features/firmware/firmware.js ({len(fw_funcs)} functions)')

# 14. compatibility/legacy-globals.js
with open(os.path.join(base_js, 'compatibility', 'legacy-globals.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Legacy Global Window Bindings & Adapter Layer
 * Bridges ES module scope with existing HTML inline event attributes
 */
import { state } from '../core/state.js';
import { API_BASE } from '../core/config.js';

export function bindLegacyGlobals() {
  if (typeof window === 'undefined') return;

  window.API_BASE = API_BASE;
  window.state = state;

  const stateKeys = [
    'authToken',
    'currentUser',
    'currentView',
    'fleetData',
    'ws',
    'dashFleetRelays',
    'dashFleetNodes',
    'dashFleetHomes',
    'cachedHomes',
    'cachedRooms',
    'cachedHomesList',
    'cachedRoomsList',
    'cachedRelaysList',
    'activeViewingRoomId',
    'capturedIrData',
    'selectedFsNodeId',
    'unreadNotifCount',
  ];

  for (const key of stateKeys) {
    if (!(key in window)) {
      Object.defineProperty(window, key, {
        configurable: true,
        get() { return state[key]; },
        set(val) { state[key] = val; }
      });
    }
  }
}

export default bindLegacyGlobals;
''')
print('Wrote compatibility/legacy-globals.js')

# 15. js/app.js
with open(os.path.join(base_js, 'app.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * SmartHome Central Management Platform - Main Application Entry Point
 * Modular Architecture (Clean ES Modules)
 */

// Core
import { API_BASE } from './core/config.js';
import { state } from './core/state.js';
import { eventBus } from './core/event-bus.js';
import { setupFetchInterceptor, fetchWithAuth } from './api/http-client.js';
import { initAppLifecycle, toggleMobileSidebar, switchView, setupNavigation, loadCurrentView } from './core/lifecycle.js';

// Shared
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from './shared/formatters.js';
import { $, $$, setElementText, setElementHtml, setElementDisplay } from './shared/dom.js';
import { openModal, closeModal, closeAppModal } from './shared/modal.js';
import { showToast, checkUnreadNotifications, setNotificationBadges, updateNotificationBadges } from './shared/toast.js';

// Services
import * as AuthService from './services/auth.service.js';
import * as WsService from './services/websocket.service.js';
import * as RealtimeService from './services/realtime.service.js';

// Features
import * as Dashboard from './features/dashboard/dashboard.js';
import * as Devices from './features/devices/devices.js';
import * as Relays from './features/relays/relays.js';
import * as RoomsHomes from './features/rooms-homes/rooms-homes.js';
import * as Sensors from './features/sensors/sensors.js';
import * as Automation from './features/automation/automation.js';
import * as Firmware from './features/firmware/firmware.js';
import * as Telemetry from './features/telemetry/telemetry.js';
import * as Events from './features/events/events.js';
import * as Notifications from './features/notifications/notifications.js';
import * as Network from './features/network/network.js';
import * as Users from './features/users/users.js';
import * as Littlefs from './features/littlefs/littlefs.js';
import * as ConfigSync from './features/config-sync/config-sync.js';
import * as Commands from './features/commands/commands.js';
import * as Database from './features/database/database.js';
import * as Settings from './features/settings/settings.js';
import * as Logs from './features/logs/logs.js';
import * as Breaker from './features/breaker/breaker.js';

// Compatibility Layer
import { bindLegacyGlobals } from './compatibility/legacy-globals.js';

setupFetchInterceptor();
bindLegacyGlobals();

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAppLifecycle);
  } else {
    initAppLifecycle();
  }
}

export {
  API_BASE,
  state,
  eventBus,
  fetchWithAuth,
  showToast,
  openModal,
  closeModal,
  closeAppModal,
  switchView,
  loadCurrentView,
  initAppLifecycle
};
''')
print('Wrote js/app.js')
