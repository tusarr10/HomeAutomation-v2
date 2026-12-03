/**
 * Feature: LOGS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// --- 14. LOGS & AUDIT TRAIL ---
let currentLogCategory = 'ALL';
let logSearchKeyword = '';

async function loadLogs() {
  const container = document.getElementById("content-area");
  try {
    const res = await fetch(`${API_BASE}/system/logs?limit=200`);
    const allData = await res.json();
    const data = Array.isArray(allData) ? allData : [];

    const filtered = data.filter(l => {
      const act = l.action || l.category || '';
      if (currentLogCategory === 'PIN') {
        if (!act.startsWith('PIN_') && !act.includes('RELAY')) return false;
      } else if (currentLogCategory === 'NODE') {
        if (!act.startsWith('NODE_ON') && !act.startsWith('NODE_OFF') && !act.includes('ONLINE') && !act.includes('OFFLINE')) return false;
      } else if (currentLogCategory === 'REBOOT') {
        if (!act.includes('REBOOT') && !act.includes('RESTART')) return false;
      } else if (currentLogCategory === 'COMMAND_SENT') {
        if (act !== 'COMMAND_SENT' && !act.includes('COMMAND')) return false;
      }

      if (!logSearchKeyword) return true;
      const kw = logSearchKeyword.toLowerCase();
      return (act.toLowerCase().includes(kw)) ||
             ((l.target || l.node_id || '').toLowerCase().includes(kw)) ||
             ((l.details || l.message || '').toLowerCase().includes(kw)) ||
             ((l.timestamp || '').toLowerCase().includes(kw));
    });

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h2 style="font-size: 18px; font-weight: 600;">System Audit & Event Logs</h2>
          <div style="font-size: 13px; color: var(--text-secondary); margin-top: 2px;">
            Showing ${filtered.length} entries (Pin status, Node online/offline, Restarts, Commands)
          </div>
        </div>
        <div style="display: flex; gap: 10px; align-items: center;">
          <input type="text" id="log-search-input" placeholder="🔍 Search logs..." value="${escapeHtml(logSearchKeyword)}" 
            oninput="handleLogSearch(this.value)" 
            style="background: rgba(255,255,255,0.06); border: 1px solid var(--border-color); color: var(--text-primary); border-radius: 6px; padding: 6px 12px; font-size: 13px; width: 220px;">
          <button class="btn btn-secondary" onclick="loadLogs()">🔄 Refresh</button>
        </div>
      </div>

      <div class="filter-pills">
        <button class="filter-btn ${currentLogCategory === 'ALL' ? 'active' : ''}" onclick="setLogCategory('ALL')">All Logs</button>
        <button class="filter-btn ${currentLogCategory === 'PIN' ? 'active' : ''}" onclick="setLogCategory('PIN')">⚡ Pin ON / OFF</button>
        <button class="filter-btn ${currentLogCategory === 'NODE' ? 'active' : ''}" onclick="setLogCategory('NODE')">🟢 Node Online/Offline</button>
        <button class="filter-btn ${currentLogCategory === 'REBOOT' ? 'active' : ''}" onclick="setLogCategory('REBOOT')">🔄 Node Restarts</button>
        <button class="filter-btn ${currentLogCategory === 'COMMAND_SENT' ? 'active' : ''}" onclick="setLogCategory('COMMAND_SENT')">🚀 Commands</button>
      </div>

      <table class="data-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Action / Event</th>
            <th>Target Node</th>
            <th>Event Details & Status</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length === 0 ? '<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 28px;">No log entries found for current filter.</td></tr>' : ''}
          ${filtered.map(l => {
            const timeStr = l.timestamp ? new Date(l.timestamp).toLocaleString() : 'Just now';
            let tagClass = 'tag-sync';
            let actionLabel = l.action || l.category || 'SYSTEM';

            if (actionLabel === 'PIN_ON' || actionLabel.includes('PIN_ON')) {
              tagClass = 'tag-pin-on';
              actionLabel = '⚡ PIN ON';
            } else if (actionLabel === 'PIN_OFF' || actionLabel.includes('PIN_OFF')) {
              tagClass = 'tag-pin-off';
              actionLabel = '⚪ PIN OFF';
            } else if (actionLabel === 'NODE_ONLINE' || actionLabel.includes('ONLINE')) {
              tagClass = 'tag-node-online';
              actionLabel = '🟢 ONLINE';
            } else if (actionLabel === 'NODE_OFFLINE' || actionLabel.includes('OFFLINE')) {
              tagClass = 'tag-node-offline';
              actionLabel = '🔴 OFFLINE';
            } else if (actionLabel.includes('REBOOT') || actionLabel.includes('RESTART')) {
              tagClass = 'tag-reboot';
              actionLabel = '🔄 RESTART';
            } else if (actionLabel === 'COMMAND_SENT' || actionLabel.includes('COMMAND')) {
              tagClass = 'badge-sync';
              actionLabel = '🚀 COMMAND';
            }

            return `
              <tr>
                <td style="white-space: nowrap; font-size: 12.5px; color: var(--text-muted);">${timeStr}</td>
                <td><span class="${tagClass}">${actionLabel}</span></td>
                <td><code>${escapeHtml(l.target || l.node_id || 'System')}</code></td>
                <td style="font-size: 13px; line-height: 1.4;">${escapeHtml(l.details || l.message || '')}</td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    `;
  } catch (e) {
    container.innerHTML = `<div style="color: var(--accent-red);">Error loading audit logs: ${e.message}</div>`;
  }
}

function setLogCategory(cat) {
  currentLogCategory = cat;
  loadLogs();
}

function handleLogSearch(kw) {
  logSearchKeyword = kw;
  loadLogs();
}

function refreshActiveMetrics() {
  if (currentView === "overview") updateOverviewTelemetrySilently();
}


export {
  handleLogSearch,
  loadLogs,
  refreshActiveMetrics,
  setLogCategory
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    handleLogSearch,
  loadLogs,
  refreshActiveMetrics,
  setLogCategory
  });
}

