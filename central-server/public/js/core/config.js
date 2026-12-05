/**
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
