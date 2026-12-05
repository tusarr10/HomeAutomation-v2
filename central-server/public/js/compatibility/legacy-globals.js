/**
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
