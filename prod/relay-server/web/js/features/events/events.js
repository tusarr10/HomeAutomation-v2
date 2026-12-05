/**
 * Feature: EVENTS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// --- 8. EVENTS ---
async function loadEvents() {
  const container = document.getElementById("content-area");
  try {
    const res = await fetch(`${API_BASE}/system/events`);
    const allEvents = await res.json();
    const events = Array.isArray(allEvents) ? allEvents : [];
    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h2 style="font-size: 18px; font-weight: 600;">System Event Stream</h2>
        <button class="btn btn-secondary" onclick="loadEvents()">🔄 Refresh</button>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Category / Type</th>
            <th>Severity</th>
            <th>Target Node</th>
            <th>Event Description</th>
          </tr>
        </thead>
        <tbody>
          ${events.length === 0 ? '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No events recorded yet.</td></tr>' : ''}
          ${events.map(ev => {
            let ts = 'Recent';
            if (ev.timestamp) {
              const epochMs = (typeof ev.timestamp === 'number')
                ? (ev.timestamp < 1e11 ? ev.timestamp * 1000 : ev.timestamp)
                : new Date(ev.timestamp).getTime();
              if (!isNaN(epochMs)) ts = new Date(epochMs).toLocaleString();
            }
            const cat = ev.category || ev.type || 'SYSTEM';
            const sev = ev.severity || ev.level || 'INFO';
            const node = ev.node_id || ev.nodeId || ev.target || 'System';
            let desc = ev.description || ev.details || ev.message || '';
            if (!desc && ev.data) {
              if (ev.data.channelId !== undefined) {
                desc = `Channel ${ev.data.channelId} (Pin ${ev.data.pin}) switched ${ev.data.state ? 'ON' : 'OFF'}`;
              } else {
                desc = JSON.stringify(ev.data);
              }
            }
            return `
              <tr>
                <td style="white-space: nowrap; font-size: 12.5px; color: var(--text-muted);">${ts}</td>
                <td><span class="status-badge badge-sync">${escapeHtml(cat)}</span></td>
                <td><span class="status-badge ${sev === 'WARNING' || sev === 'ERROR' ? 'badge-danger' : 'badge-online'}">${escapeHtml(sev)}</span></td>
                <td><code>${escapeHtml(node)}</code></td>
                <td style="font-size: 13px;">${escapeHtml(desc)}</td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    `;
  } catch (e) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading events: ${e.message}</div>`;
  }
}


export {
  loadEvents
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    loadEvents
  });
}

