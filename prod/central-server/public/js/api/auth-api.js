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
