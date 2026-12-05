/**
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
