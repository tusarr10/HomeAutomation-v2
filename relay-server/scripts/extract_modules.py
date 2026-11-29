import os
import re

base = 'relay-server/web/js'
os.makedirs(base, exist_ok=True)

# 1. core/config.js
with open(os.path.join(base, 'core', 'config.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Core Application Configuration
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
with open(os.path.join(base, 'core', 'event-bus.js'), 'w', encoding='utf-8') as f:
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
with open(os.path.join(base, 'core', 'state.js'), 'w', encoding='utf-8') as f:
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
  quickRelaySelectedHome: 'all',
  quickRelayCurrentPage: 1,
  quickRelayPageSize: 6,
  dashLogFilter: 'all',
  isDashLogPaused: false,
  dashLogs: [
    { time: '00:15:22', tag: 'INFO', msg: 'Central Server operational on port 9100' },
    { time: '00:15:20', tag: 'MQTT', msg: 'Device NODE-BCDDC223386C telemetry synced' },
    { time: '00:15:15', tag: 'INFO', msg: 'Tuya Smart Breaker online at 192.168.1.25' },
    { time: '00:15:02', tag: 'OTA', msg: 'Firmware status checked: nodes up-to-date' },
  ],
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
with open(os.path.join(base, 'shared', 'formatters.js'), 'w', encoding='utf-8') as f:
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
with open(os.path.join(base, 'shared', 'dom.js'), 'w', encoding='utf-8') as f:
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

# 6. shared/modal.js
with open(os.path.join(base, 'shared', 'modal.js'), 'w', encoding='utf-8') as f:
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
}
''')

# 7. shared/toast.js
with open(os.path.join(base, 'shared', 'toast.js'), 'w', encoding='utf-8') as f:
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

# 8. api/http-client.js
with open(os.path.join(base, 'api', 'http-client.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Transparent Fetch Interceptor & Authenticated HTTP Client
 */
import { state, setAuthToken, setCurrentUser } from '../core/state.js';
import { API_BASE } from '../core/config.js';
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

    // Attach token if available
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

    // If token is rejected (401 Unauthorized), session has expired or been revoked
    if (res.status === 401 && !urlStr.includes('/auth/login')) {
      if (state.authToken || state.currentUser) {
        setAuthToken('');
        setCurrentUser(null);
        if (state.ws) {
          try { state.ws.close(); } catch {}
          state.ws = null;
        }
        closeModal();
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

# 9. api/auth-api.js
with open(os.path.join(base, 'api', 'auth-api.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Authentication Endpoints API
 */
import { API_BASE } from '../core/config.js';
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

export async function apiChangePassword(oldPassword, newPassword) {
  const res = await fetchWithAuth(`${API_BASE}/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oldPassword, newPassword })
  });
  return res.json();
}
''')

# 10. api/devices-api.js
with open(os.path.join(base, 'api', 'devices-api.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Devices & Fleet Endpoints API
 */
import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from './http-client.js';

export async function apiGetNodes() {
  const res = await fetchWithAuth(`${API_BASE}/nodes`);
  return res.json();
}

export async function apiGetRelays() {
  const res = await fetch(`${API_BASE}/relays`);
  return res.json();
}

export async function apiRebootNode(nodeId) {
  const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/reboot`, { method: 'POST' });
  return res.json();
}
''')

# 11. api/rooms-api.js
with open(os.path.join(base, 'api', 'rooms-api.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Rooms & Homes Endpoints API
 */
import { API_BASE } from '../core/config.js';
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

# 12. api/sync-api.js
with open(os.path.join(base, 'api', 'sync-api.js'), 'w', encoding='utf-8') as f:
    f.write('''/**
 * Configuration & Sync Endpoints API
 */
import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from './http-client.js';

export async function apiGetSyncStatus() {
  const res = await fetchWithAuth(`${API_BASE}/sync/status`);
  return res.json();
}

export async function apiTriggerSync() {
  const res = await fetchWithAuth(`${API_BASE}/sync/trigger`, { method: 'POST' });
  return res.json();
}
''')

print('Core, shared, and api modules created.')
