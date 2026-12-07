/**
 * Feature: NOTIFICATIONS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// --- 9. NOTIFICATIONS ---
let currentNotifFilter = 'all';

async function loadNotifications() {
  const container = document.getElementById("content-area");
  try {
    const res = await fetch(`${API_BASE}/system/notifications?limit=100`);
    const allNotifs = await res.json();
    const notifs = Array.isArray(allNotifs) ? allNotifs : (allNotifs.notifications || []);
    
    // Auto-mark badges read
    markAllNotificationsRead(false);

    // Apply filter
    const filtered = notifs.filter(n => {
      if (currentNotifFilter === 'breaker') return n.category === 'BREAKER' || n.category === 'POWER' || (n.title && /breaker|power|leakage|voltage|fault|alarm/i.test(n.title));
      if (currentNotifFilter === 'pins') return n.category === 'PIN' || (n.title && n.title.includes('Pin'));
      if (currentNotifFilter === 'nodes') return n.category === 'NODE' || (n.title && n.title.includes('Node') && !n.title.includes('Reboot'));
      if (currentNotifFilter === 'restarts') return n.category === 'RESTART' || (n.title && (n.title.includes('Reboot') || n.title.includes('Restart')));
      if (currentNotifFilter === 'system') return n.category === 'SYSTEM' || !n.category;
      return true;
    });

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h2 style="font-size: 18px; font-weight: 600;">Fleet Notifications & Status Alerts</h2>
          <div style="font-size: 13px; color: var(--text-secondary); margin-top: 2px;">
            Showing ${filtered.length} of ${notifs.length} events (Breaker Faults & Power Loss, Pin ON/OFF, Node Status)
          </div>
        </div>
        <div style="display: flex; gap: 10px;">
          <button class="btn btn-secondary" onclick="markAllNotificationsRead(true)">✓ Mark All Read</button>
          <button class="btn btn-danger" onclick="clearAllNotifications()">🗑️ Clear All</button>
        </div>
      </div>

      <div class="filter-pills">
        <button class="filter-btn ${currentNotifFilter === 'all' ? 'active' : ''}" onclick="setNotifFilter('all')">All Alerts (${notifs.length})</button>
        <button class="filter-btn ${currentNotifFilter === 'breaker' ? 'active' : ''}" onclick="setNotifFilter('breaker')">🚨 Breaker / Power</button>
        <button class="filter-btn ${currentNotifFilter === 'pins' ? 'active' : ''}" onclick="setNotifFilter('pins')">⚡ Pin Status</button>
        <button class="filter-btn ${currentNotifFilter === 'nodes' ? 'active' : ''}" onclick="setNotifFilter('nodes')">🟢 Node Online/Offline</button>
        <button class="filter-btn ${currentNotifFilter === 'restarts' ? 'active' : ''}" onclick="setNotifFilter('restarts')">🔄 Node Restarts</button>
        <button class="filter-btn ${currentNotifFilter === 'system' ? 'active' : ''}" onclick="setNotifFilter('system')">⚙️ System</button>
      </div>

      <div class="cards-grid">
        ${filtered.length === 0 ? '<div style="color: var(--text-secondary); padding: 24px; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color); grid-column: 1/-1; text-align: center;">No alerts matching the selected filter.</div>' : ''}
        ${filtered.map(n => {
          let icon = '🔔';
          let borderClass = 'toast-info';
          const sevUpper = (n.severity || 'INFO').toUpperCase();
          if (n.category === 'BREAKER' || n.category === 'POWER' || (n.title && /breaker|power|leakage|voltage|fault|alarm/i.test(n.title))) {
            icon = sevUpper === 'ERROR' ? '🚨' : (sevUpper === 'SUCCESS' ? '⚡' : '⚠️');
            borderClass = sevUpper === 'ERROR' ? 'toast-danger' : (sevUpper === 'SUCCESS' ? 'toast-success' : 'toast-warning');
          } else if (n.category === 'PIN' || (n.title && n.title.includes('Pin'))) {
            icon = n.title.includes('ON') ? '⚡' : '⚪';
            borderClass = n.title.includes('ON') ? 'toast-success' : 'toast-info';
          } else if (n.category === 'NODE' || (n.title && n.title.includes('Node'))) {
            icon = n.title.includes('Online') ? '🟢' : '🔴';
            borderClass = n.title.includes('Online') ? 'toast-success' : (sevUpper === 'ERROR' ? 'toast-danger' : 'toast-warning');
          } else if (n.category === 'RESTART' || (n.title && (n.title.includes('Reboot') || n.title.includes('Restart')))) {
            icon = '🔄';
            borderClass = 'toast-warning';
          } else if (sevUpper === 'SUCCESS') {
            icon = '✅';
            borderClass = 'toast-success';
          }
          const borderColor = borderClass === 'toast-success' ? 'var(--accent-green)' : borderClass === 'toast-danger' ? 'var(--accent-red)' : borderClass === 'toast-warning' ? 'var(--accent-amber)' : 'var(--accent-blue)';
          const tsRaw = n.timestamp || n.createdAt;
          return `
            <div class="node-card" style="border-left: 4px solid ${borderColor};">
              <div class="card-header">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="font-size: 18px;">${icon}</span>
                  <div class="card-title">${escapeHtml(n.title)}</div>
                </div>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <span class="status-badge ${borderClass === 'toast-success' ? 'badge-online' : borderClass === 'toast-danger' ? 'badge-offline' : 'badge-sync'}">${escapeHtml(n.severity || 'INFO')}</span>
                  <button onclick="dismissNotification('${escapeHtml(String(n.id))}')" title="Delete" style="background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 16px; padding: 2px 6px;">&times;</button>
                </div>
              </div>
              <p style="font-size: 13.5px; color: var(--text-secondary); margin: 10px 0; line-height: 1.5;">${escapeHtml(n.message)}</p>
              <div style="font-size: 11px; color: var(--text-muted); display: flex; justify-content: space-between;">
                <span>${tsRaw ? new Date(tsRaw).toLocaleString() : 'Just now'}</span>
                <span>Category: <strong>${escapeHtml(n.category || 'SYSTEM')}</strong></span>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  } catch (e) {
    container.innerHTML = `<div style="color: var(--accent-red);">Error loading notifications: ${e.message}</div>`;
  }
}

function setNotifFilter(filter) {
  currentNotifFilter = filter;
  loadNotifications();
}

async function markAllNotificationsRead(reload = true) {
  try {
    await fetch(`${API_BASE}/system/notifications/mark-read`, { method: "POST" });
    setNotificationBadges(0);
    if (reload) loadNotifications();
  } catch (e) {}
}

async function dismissNotification(id) {
  try {
    await fetch(`${API_BASE}/system/notifications/${id}`, { method: "DELETE" });
    loadNotifications();
  } catch (e) {}
}

async function clearAllNotifications() {
  if (!confirm("Clear all notification history?")) return;
  try {
    await fetch(`${API_BASE}/system/notifications`, { method: "DELETE" });
    setNotificationBadges(0);
    loadNotifications();
  } catch (e) {}
}


export {
  clearAllNotifications,
  dismissNotification,
  loadNotifications,
  markAllNotificationsRead,
  setNotifFilter
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    clearAllNotifications,
  dismissNotification,
  loadNotifications,
  markAllNotificationsRead,
  setNotifFilter
  });
}

