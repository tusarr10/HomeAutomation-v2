/**
 * Legacy Global Window Bindings & Adapter Layer
 * Bridges ES module scope with existing HTML inline event attributes
 */
import { state } from '../core/state.js';
import { API_BASE } from '../core/config.js';

export function bindLegacyGlobals() {
  if (typeof window === 'undefined') return;

  // Expose core global state variables
  window.API_BASE = API_BASE;
  window.state = state;

  // Define property accessors on window for backwards compatibility with legacy code
  if (!('authToken' in window)) {
    Object.defineProperty(window, 'authToken', {
      get() { return state.authToken; },
      set(val) { state.authToken = val; }
    });
  }

  if (!('currentUser' in window)) {
    Object.defineProperty(window, 'currentUser', {
      get() { return state.currentUser; },
      set(val) { state.currentUser = val; }
    });
  }

  if (!('currentView' in window)) {
    Object.defineProperty(window, 'currentView', {
      get() { return state.currentView; },
      set(val) { state.currentView = val; }
    });
  }

  if (!('fleetData' in window)) {
    Object.defineProperty(window, 'fleetData', {
      get() { return state.fleetData; },
      set(val) { state.fleetData = val; }
    });
  }

  if (!('ws' in window)) {
    Object.defineProperty(window, 'ws', {
      get() { return state.ws; },
      set(val) { state.ws = val; }
    });
  }
}

export default bindLegacyGlobals;
