/**
 * Legacy Global Window Bindings & Adapter Layer
 * Bridges ES module scope with existing HTML inline event attributes
 */
import { state } from '../core/state.js';
import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from '../api/http-client.js';
import { openModal, closeModal, closeAppModal } from '../shared/modal.js';
import { showToast, checkUnreadNotifications, setNotificationBadges, updateNotificationBadges } from '../shared/toast.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../shared/formatters.js';

export function bindLegacyGlobals() {
  if (typeof window === 'undefined') return;

  // Expose core global state variables & shared UI/utility helpers for inline HTML handlers
  window.API_BASE = API_BASE;
  window.state = state;
  Object.assign(window, {
    fetchWithAuth,
    openModal,
    closeModal,
    closeAppModal,
    showToast,
    checkUnreadNotifications,
    setNotificationBadges,
    updateNotificationBadges,
    escapeHtml,
    formatBytes,
    formatUptime,
    formatPinBadge,
    timeAgo,
  });

  // Define property accessors on window for backwards compatibility with legacy code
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
