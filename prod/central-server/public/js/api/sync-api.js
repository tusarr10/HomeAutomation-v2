import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from './http-client.js';

export async function apiGetSyncStatus() {
  const res = await fetchWithAuth(`${API_BASE}/sync/status`);
  return res.json();
}
