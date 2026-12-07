/**
 * Shared Notification Toast Utilities
 */
import { escapeHtml } from './formatters.js';
import { API_BASE } from '../core/config.js';
import { state } from '../core/state.js';

export function showToast(notif, optSeverity = 'INFO', optCategory = 'SYSTEM', optTitle = null) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  if (typeof notif === 'string') {
    let title = optTitle;
    if (!title) {
      const sevUpper = String(optSeverity).toUpperCase();
      if (sevUpper === 'SUCCESS') title = 'Success';
      else if (sevUpper === 'ERROR') title = 'Error';
      else if (sevUpper === 'WARNING') title = 'Warning';
      else title = 'Notification';
    }
    notif = {
      title,
      message: notif,
      severity: optSeverity,
      category: optCategory,
    };
  } else if (!notif || typeof notif !== 'object') {
    return;
  }

  const toast = document.createElement('div');
  const severity = (notif.severity || 'INFO').toLowerCase();
  toast.className = `toast-item toast-${severity}`;

  let icon = '🔔';
  if (severity === 'success') icon = '✅';
  else if (severity === 'error') icon = '❌';
  else if (severity === 'warning') icon = '⚠️';

  if (notif.category === 'PIN' || (notif.title && notif.title.includes('Pin'))) {
    icon = notif.title.includes('ON') ? '⚡' : (notif.title.includes('OFF') ? '⚪' : '🔌');
  } else if (notif.category === 'BREAKER' || notif.category === 'POWER' || (notif.title && /breaker|power|leakage|voltage/i.test(notif.title))) {
    icon = severity === 'error' ? '🚨' : (severity === 'success' ? '⚡' : '⚠️');
  } else if (notif.category === 'NODE' || (notif.title && notif.title.includes('Node'))) {
    icon = notif.title.includes('Online') ? '🟢' : '🔴';
  } else if (notif.category === 'RESTART' || (notif.title && (notif.title.includes('Reboot') || notif.title.includes('Restart')))) {
    icon = '🔄';
  } else if (notif.category === 'IR' || (notif.title && notif.title.includes('IR'))) {
    icon = '📡';
  }

  const timeStr = notif.timestamp ? new Date(notif.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString();

  toast.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <div class="toast-content">
      <div class="toast-title">${escapeHtml(notif.title || 'Notification')}</div>
      <div class="toast-msg">${escapeHtml(notif.message || '')}</div>
      <div class="toast-time">${timeStr}</div>
    </div>
    <button class="toast-close" title="Dismiss">&times;</button>
  `;

  const closeBtn = toast.querySelector('.toast-close');
  const dismiss = () => {
    toast.classList.add('toast-leave');
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 250);
  };

  if (closeBtn) closeBtn.onclick = (e) => { e.stopPropagation(); dismiss(); };
  setTimeout(dismiss, 5500);

  container.appendChild(toast);
}

export async function checkUnreadNotifications() {
  try {
    const res = await fetch(`${API_BASE}/system/notifications/unread-count`);
    const data = await res.json();
    setNotificationBadges(data.unreadCount ?? data.unread ?? data.count ?? 0);
  } catch (e) {}
}

export function setNotificationBadges(count) {
  state.unreadNotifCount = Math.max(0, count);
  const navBadge = document.getElementById('nav-notif-badge');
  const topBadge = document.getElementById('topbar-notif-count');

  if (state.unreadNotifCount > 0) {
    if (navBadge) {
      navBadge.innerText = state.unreadNotifCount > 99 ? '99+' : state.unreadNotifCount;
      navBadge.style.display = 'inline-block';
    }
    if (topBadge) {
      topBadge.innerText = state.unreadNotifCount > 99 ? '99+' : state.unreadNotifCount;
      topBadge.style.display = 'inline-block';
    }
  } else {
    if (navBadge) navBadge.style.display = 'none';
    if (topBadge) topBadge.style.display = 'none';
  }
}

export function updateNotificationBadges(delta) {
  setNotificationBadges(state.unreadNotifCount + delta);
}
