/**
 * Authentication Service, User Profile & Active Session Management
 */
import { state, setAuthToken, setCurrentUser } from '../core/state.js';
import { API_BASE } from '../core/config.js';
import { eventBus } from '../core/event-bus.js';
import { fetchWithAuth } from '../api/http-client.js';
import { showToast, checkUnreadNotifications } from '../shared/toast.js';
import { openModal, closeModal } from '../shared/modal.js';
import { escapeHtml, timeAgo } from '../shared/formatters.js';

let authListenersBound = false;

function bindAuthEvents() {
  if (authListenersBound) return;
  authListenersBound = true;
  eventBus.on('auth:unauthorized', () => {
    updateTopbarUserBadge();
    showLoginScreen();
  });
}
bindAuthEvents();

function isAdminUserObj(user) {
  if (!user) return false;
  const roles = (user.roles || []).map(r => String(r).toUpperCase());
  return Boolean(user.is_superuser) || roles.some(r => r.includes('ADMIN') || r.includes('OWNER'));
}

function canUserEditOrManageObj(user) {
  if (isAdminUserObj(user)) return true;
  if (!user) return false;
  const roles = (user.roles || []).map(r => String(r).toUpperCase());
  if (roles.some(r => r === 'HOME_ADMIN' || r === 'DEVICE_MANAGER' || r === 'DEVELOPER')) return true;
  const perms = user.permissions || [];
  return perms.includes('*') || perms.includes('rooms:manage') || perms.includes('devices:manage') || perms.includes('homes:manage');
}

function canUserMonitorObj(user) {
  if (canUserEditOrManageObj(user)) return true;
  if (!user) return false;
  const roles = (user.roles || []).map(r => String(r).toUpperCase());
  // FAMILY_MEMBER and GUEST only see Home & Play Scenes
  return roles.some(r => r === 'OPERATOR' || r === 'VIEWER');
}

async function checkCurrentUser() {
  if (!state.authToken) {
    setCurrentUser(null);
    updateTopbarUserBadge();
    return false;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/auth/me`);
    if (res.status === 401) {
      setCurrentUser(null);
      setAuthToken('');
      updateTopbarUserBadge();
      return false;
    }
    const data = await res.json();
    if (data.success && data.user) {
      setCurrentUser(data.user);
      updateTopbarUserBadge();
      return true;
    }
    setCurrentUser(null);
    setAuthToken('');
    updateTopbarUserBadge();
    return false;
  } catch {
    setCurrentUser(null);
    updateTopbarUserBadge();
    return false;
  }
}

function showLoginScreen() {
  const screen = document.getElementById('login-screen');
  if (screen) {
    screen.style.display = 'flex';
    const uInput = document.getElementById('login-username');
    if (uInput) {
      setTimeout(() => uInput.focus(), 60);
    }
    const errEl = document.getElementById('login-error-msg');
    if (errEl) {
      errEl.style.display = 'none';
      errEl.textContent = '';
    }
  }
  const mainWrapper = document.querySelector('.main-wrapper');
  const sidebar = document.querySelector('.sidebar');
  if (mainWrapper) mainWrapper.style.visibility = 'hidden';
  if (sidebar) sidebar.style.visibility = 'hidden';
}

function hideLoginScreen() {
  const screen = document.getElementById('login-screen');
  if (screen) {
    screen.style.display = 'none';
  }
  const mainWrapper = document.querySelector('.main-wrapper');
  const sidebar = document.querySelector('.sidebar');
  if (mainWrapper) mainWrapper.style.visibility = 'visible';
  if (sidebar) sidebar.style.visibility = 'visible';
}

function toggleLoginPasswordVisibility() {
  const pwd = document.getElementById('login-password');
  if (!pwd) return;
  pwd.type = pwd.type === 'password' ? 'text' : 'password';
}

function showLoginModal() {
  showLoginScreen();
}

function applyRoleNavVisibility(user) {
  if (typeof document === 'undefined') return;
  const isAdmin = isAdminUserObj(user);
  const canMonitor = canUserMonitorObj(user);

  document.querySelectorAll('.admin-only-nav').forEach(el => {
    el.style.display = isAdmin ? '' : 'none';
  });
  document.querySelectorAll('.manager-only-nav').forEach(el => {
    el.style.display = canMonitor ? '' : 'none';
  });

  // Ensure restricted signed-in users never remain stranded on hidden monitoring or admin views
  if (user && state.currentView) {
    const activeItem = document.querySelector(`.nav-item[data-view="${state.currentView}"]`);
    const blockedAdmin = activeItem && activeItem.classList.contains('admin-only-nav') && !isAdmin;
    const blockedMonitor = activeItem && activeItem.classList.contains('manager-only-nav') && !canMonitor;
    if ((blockedAdmin || blockedMonitor) && typeof window.switchView === 'function') {
      window.switchView('home-control');
    }
  }
}

function updateTopbarUserBadge() {
  const user = state.currentUser;
  const nameEl = document.getElementById('topbar-username');
  const roleEl = document.getElementById('topbar-role');
  const avatarEl = document.getElementById('topbar-avatar-initial');

  applyRoleNavVisibility(user);

  if (avatarEl) {
    const src = user ? (user.full_name || user.username || 'U') : '?';
    avatarEl.textContent = src.trim().charAt(0).toUpperCase();
  }
  if (nameEl) {
    nameEl.textContent = user ? (user.full_name || user.username) : 'Not Signed In';
  }
  if (roleEl) {
    if (user) {
      const primaryRole = (user.roles && user.roles[0]) || (user.is_superuser ? 'SUPER_ADMIN' : 'FAMILY_MEMBER');
      roleEl.textContent = primaryRole;
      roleEl.className = 'status-badge ' + (isAdminUserObj(user) ? 'badge-sync' : 'badge-online');
    } else {
      roleEl.textContent = 'LOCKED';
      roleEl.className = 'status-badge badge-offline';
    }
  }
}

function handleUserBadgeClick() {
  const user = state.currentUser;
  if (!user) {
    showLoginScreen();
    return;
  }

  const rolesHtml = (user.roles || ['FAMILY_MEMBER']).map(r => {
    const cls = String(r).toUpperCase().includes('ADMIN') ? 'badge-sync' : 'badge-online';
    return `<span class="status-badge ${cls}" style="margin-right: 4px;">${escapeHtml(r)}</span>`;
  }).join('');

  const scopesHtml = (user.scopes || []).map(s =>
    `<span class="status-badge badge-sync" style="margin-right: 4px;">${escapeHtml(s.name || s.scope_identifier)}</span>`
  ).join('') || '<span style="color:var(--text-muted); font-size:12px;">Default Assigned Scope</span>';

  const initials = (user.full_name || user.username || 'U').trim().charAt(0).toUpperCase();

  openModal(`
    <div class="modal-card" style="max-width: 540px; max-height: 90vh; overflow-y: auto;">
      <div class="modal-header">
        <h3>Account & Session Security</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 16px 0; display: flex; flex-direction: column; gap: 14px;">
        <div style="display:flex; align-items:center; gap:14px;">
          <div class="user-avatar-chip">${escapeHtml(initials)}</div>
          <div style="flex:1;">
            <h4 style="font-size:16px; margin:0;">${escapeHtml(user.full_name || user.username)}</h4>
            <div style="font-size:12.5px; color:var(--text-secondary);">
              @${escapeHtml(user.username)} ${user.email ? `&bull; ${escapeHtml(user.email)}` : ''}
            </div>
            <div style="margin-top:6px;">${rolesHtml}</div>
          </div>
        </div>

        <div class="auth-profile-section">
          <div style="font-size:11.5px; color:var(--text-muted); margin-bottom:5px; font-weight:600;">Resource Scopes</div>
          <div>${scopesHtml}</div>
        </div>

        <!-- Edit Own Profile -->
        <div class="auth-profile-section">
          <h5 style="margin:0 0 8px 0; font-size:13px; color:#e2e8f0;">Update Profile Details</h5>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
            <input type="text" id="profile-full-name" value="${escapeHtml(user.full_name || '')}" placeholder="Full Name" class="input-field" style="width:100%;">
            <input type="email" id="profile-email" value="${escapeHtml(user.email || '')}" placeholder="Email Address" class="input-field" style="width:100%;">
          </div>
          <button class="btn btn-secondary" onclick="submitProfileUpdate()" style="width:100%; font-size:12px;">Save Profile</button>
        </div>

        <!-- Active Sessions -->
        <div class="auth-profile-section">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <h5 style="margin:0; font-size:13px; color:#e2e8f0;">Active Login Sessions</h5>
            <button class="btn btn-secondary" onclick="revokeOtherOwnSessions()" style="font-size:11px; padding:4px 8px;">Sign Out Other Devices</button>
          </div>
          <div id="own-sessions-list" class="auth-sessions-list">
            <div style="font-size:12px; color:var(--text-muted);">Loading active sessions...</div>
          </div>
        </div>

        <!-- Change Password -->
        <div class="auth-profile-section">
          <h5 style="margin:0 0 8px 0; font-size:13px; color:#e2e8f0;">Change Password</h5>
          <input type="password" id="modal-old-pwd" placeholder="Current Password" class="input-field" style="margin-bottom:8px; width:100%;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
            <input type="password" id="modal-new-pwd" placeholder="New Password (min 6)" class="input-field" style="width:100%;">
            <input type="password" id="modal-confirm-pwd" placeholder="Confirm New Password" class="input-field" style="width:100%;">
          </div>
          <button class="btn btn-primary" onclick="submitPasswordChange()" style="width:100%; font-size:12.5px;">Update Password & Revoke Sessions</button>
        </div>
      </div>
      <div class="modal-footer" style="display:flex; justify-content:space-between; border-top:1px solid var(--border-color); padding-top:12px;">
        <button class="btn btn-danger" onclick="logoutUser()">Sign Out</button>
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `);

  loadOwnActiveSessions();
}

async function loadOwnActiveSessions() {
  const box = document.getElementById('own-sessions-list');
  if (!box) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/auth/sessions`);
    const data = await res.json();
    const sessions = (data.sessions || []).filter(s => !s.is_revoked);
    if (sessions.length === 0) {
      box.innerHTML = `<div style="font-size:12px; color:var(--text-muted);">No active sessions found.</div>`;
      return;
    }
    box.innerHTML = sessions.map(s => {
      const ua = String(s.user_agent || 'Browser / Client').slice(0, 48);
      return `
        <div class="auth-session-row">
          <div style="min-width:0;">
            <div style="font-size:12px; font-weight:600; color:#f1f5f9;">
              ${escapeHtml(s.ip_address || 'LAN Client')}
              ${s.is_current ? '<span class="status-badge badge-online" style="font-size:9px; margin-left:6px;">THIS DEVICE</span>' : ''}
            </div>
            <div style="font-size:10.5px; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(ua)}</div>
          </div>
          <div style="font-size:10.5px; color:#94a3b8; white-space:nowrap;">${s.last_active_at ? timeAgo(s.last_active_at) : 'Active'}</div>
        </div>
      `;
    }).join('');
  } catch {
    box.innerHTML = `<div style="font-size:12px; color:var(--accent-red);">Unable to fetch sessions.</div>`;
  }
}

async function submitProfileUpdate() {
  const full_name = document.getElementById('profile-full-name')?.value.trim() || '';
  const email = document.getElementById('profile-email')?.value.trim() || '';
  try {
    const res = await fetchWithAuth(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name, email })
    });
    const data = await res.json();
    if (data.success && data.user) {
      setCurrentUser(data.user);
      updateTopbarUserBadge();
      showToast({ title: 'Profile Saved', message: 'Account details updated.', severity: 'SUCCESS' });
      closeModal();
    } else {
      showToast(data.error || 'Profile update failed', 'error');
    }
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

async function revokeOtherOwnSessions() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/auth/sessions/revoke-others`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Devices Signed Out', message: data.message || 'Other active sessions revoked.', severity: 'INFO' });
      loadOwnActiveSessions();
    } else {
      showToast(data.error || 'Failed to revoke sessions', 'error');
    }
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

async function handleLoginSubmit(e) {
  if (e) e.preventDefault();
  const uInput = document.getElementById('login-username');
  const pInput = document.getElementById('login-password');
  const remInput = document.getElementById('login-remember-me');
  const errEl = document.getElementById('login-error-msg');
  const btn = document.getElementById('login-submit-btn');

  const u = uInput ? uInput.value.trim() : '';
  const p = pInput ? pInput.value : '';
  const remember_me = remInput ? Boolean(remInput.checked) : true;

  if (!u || !p) {
    if (errEl) {
      errEl.textContent = 'Please enter both username and password';
      errEl.style.display = 'flex';
    }
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>Signing In...</span>';
  }
  if (errEl) errEl.style.display = 'none';

  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: u, password: p, remember_me })
    });
    const data = await res.json();
    if (data.success && data.token) {
      setAuthToken(data.token);
      setCurrentUser(data.user);
      updateTopbarUserBadge();
      hideLoginScreen();
      if (pInput) pInput.value = '';
      showToast({ title: 'Signed In', message: `Welcome back, ${data.user.full_name || data.user.username}!`, severity: 'SUCCESS' });
      if (typeof window.initWebSocket === 'function') window.initWebSocket();
      checkUnreadNotifications();
      if (typeof window.refreshPendingTasksBadge === 'function') window.refreshPendingTasksBadge();
      if (typeof window.loadCurrentView === 'function') window.loadCurrentView();
    } else {
      if (errEl) {
        errEl.textContent = data.error || 'Authentication failed';
        errEl.style.display = 'flex';
      }
      if (pInput) pInput.focus();
    }
  } catch {
    if (errEl) {
      errEl.textContent = 'Server connection error. Please try again.';
      errEl.style.display = 'flex';
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>Sign In to Dashboard</span><span class="login-btn-arrow">→</span>';
    }
  }
}

async function logoutUser() {
  try {
    await fetchWithAuth(`${API_BASE}/auth/logout`, { method: 'POST' });
  } catch {}
  setAuthToken('');
  setCurrentUser(null);
  closeModal();

  if (state.ws) {
    try { state.ws.close(); } catch {}
    state.ws = null;
  }

  updateTopbarUserBadge();

  const container = document.getElementById('content-area');
  if (container) {
    container.innerHTML = '';
  }

  showToast({ title: 'Signed Out', message: 'You have been signed out.', severity: 'INFO' });
  showLoginScreen();
}

async function submitPasswordChange() {
  const oldPassword = document.getElementById('modal-old-pwd')?.value || '';
  const newPassword = document.getElementById('modal-new-pwd')?.value || '';
  const confirmPassword = document.getElementById('modal-confirm-pwd')?.value || '';
  if (!oldPassword || !newPassword) {
    showToast('Please enter your current and new password', 'warning');
    return;
  }
  if (newPassword.length < 6) {
    showToast('New password must be at least 6 characters', 'warning');
    return;
  }
  if (newPassword !== confirmPassword) {
    showToast('New password and confirmation do not match', 'error');
    return;
  }
  try {
    const res = await fetchWithAuth(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPassword, newPassword })
    });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Password Updated', message: 'Please sign in again with your new password.', severity: 'SUCCESS' });
      logoutUser();
    } else {
      showToast(data.error || 'Password update failed', 'error');
    }
  } catch (err) {
    showToast('Error updating password: ' + err.message, 'error');
  }
}

export {
  canUserEditOrManageObj,
  canUserMonitorObj,
  checkCurrentUser,
  handleLoginSubmit,
  handleUserBadgeClick,
  hideLoginScreen,
  isAdminUserObj,
  logoutUser,
  revokeOtherOwnSessions,
  showLoginModal,
  showLoginScreen,
  submitPasswordChange,
  submitProfileUpdate,
  toggleLoginPasswordVisibility,
  updateTopbarUserBadge
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    canUserEditOrManage: () => canUserEditOrManageObj(state.currentUser),
    canUserMonitor: () => canUserMonitorObj(state.currentUser),
    isAdminUser: () => isAdminUserObj(state.currentUser),
    checkCurrentUser,
    handleLoginSubmit,
    handleUserBadgeClick,
    hideLoginScreen,
    logoutUser,
    revokeOtherOwnSessions,
    showLoginModal,
    showLoginScreen,
    submitPasswordChange,
    submitProfileUpdate,
    toggleLoginPasswordVisibility,
    updateTopbarUserBadge
  });
}
