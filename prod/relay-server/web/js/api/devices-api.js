/**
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
