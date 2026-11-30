/**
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
