/**
 * Authentication Service & User Session Management
 */
import { state, setAuthToken, setCurrentUser } from '../core/state.js';
import { API_BASE } from '../core/config.js';
import { fetchWithAuth } from '../api/http-client.js';
import { showToast, checkUnreadNotifications } from '../shared/toast.js';
import { openModal, closeModal } from '../shared/modal.js';
import { escapeHtml } from '../shared/formatters.js';

async function checkCurrentUser() {
  if (!authToken) {
    currentUser = null;
    updateTopbarUserBadge();
    return false;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/auth/me`);
    if (res.status === 401) {
      currentUser = null;
      authToken = '';
      localStorage.removeItem('smarthome_token');
      updateTopbarUserBadge();
      return false;
    }
    const data = await res.json();
    if (data.success && data.user) {
      currentUser = data.user;
      updateTopbarUserBadge();
      return true;
    } else {
      currentUser = null;
      authToken = '';
      localStorage.removeItem('smarthome_token');
      updateTopbarUserBadge();
      return false;
    }
  } catch {
    currentUser = null;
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
  const roles = (user?.roles || []).map(r => String(r).toUpperCase());
  const isAdmin = Boolean(user?.is_superuser) || roles.some(r => r.includes('ADMIN') || r.includes('OWNER'));
  document.querySelectorAll('.admin-only-nav').forEach(el => {
    el.style.display = isAdmin ? '' : 'none';
  });
}

function updateTopbarUserBadge() {
  const nameEl = document.getElementById('topbar-username');
  const roleEl = document.getElementById('topbar-role');
  applyRoleNavVisibility(currentUser);
  if (!nameEl || !roleEl) return;

  if (currentUser) {
    nameEl.textContent = currentUser.username;
    const primaryRole = (currentUser.roles && currentUser.roles[0]) || (currentUser.is_superuser ? 'SUPER_ADMIN' : 'USER');
    roleEl.textContent = primaryRole;
    roleEl.className = 'status-badge ' + (primaryRole === 'SUPER_ADMIN' ? 'badge-sync' : 'badge-online');
  } else {
    nameEl.textContent = 'Not Signed In';
    roleEl.textContent = 'LOCKED';
    roleEl.className = 'status-badge badge-offline';
  }
}

function handleUserBadgeClick() {
  if (!currentUser) {
    showLoginScreen();
    return;
  }

  const rolesHtml = (currentUser.roles || ['SUPER_ADMIN']).map(r => `<span class="status-badge badge-online" style="margin-right: 4px;">${r}</span>`).join('');
  const scopesHtml = (currentUser.scopes || []).map(s => `<span class="status-badge badge-sync" style="margin-right: 4px;">${s.name || s.scope_identifier}</span>`).join('') || '<span style="color:var(--text-muted);">GLOBAL</span>';

  openModal(`
    <div class="modal-card" style="max-width: 480px;">
      <div class="modal-header">
        <h3>User Account Details</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 16px 0;">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:16px;">
          <div style="width:48px; height:48px; border-radius:50%; background:var(--accent-blue); display:flex; align-items:center; justify-content:center; font-size:20px;">👤</div>
          <div>
            <h4 style="font-size:16px;">${escapeHtml(currentUser.full_name || currentUser.username)}</h4>
            <div style="font-size:12.5px; color:var(--text-secondary);">@${escapeHtml(currentUser.username)} ${currentUser.email ? `(${escapeHtml(currentUser.email)})` : ''}</div>
          </div>
        </div>
        <div style="margin-bottom:12px;">
          <div style="font-size:12px; color:var(--text-muted); margin-bottom:4px;">Assigned Roles:</div>
          <div>${rolesHtml}</div>
        </div>
        <div style="margin-bottom:18px;">
          <div style="font-size:12px; color:var(--text-muted); margin-bottom:4px;">Resource Scopes:</div>
          <div>${scopesHtml}</div>
        </div>
        <div style="border-top:1px solid var(--border-color); padding-top:14px; margin-top:14px;">
          <h5 style="margin-bottom:8px;">Change Password</h5>
          <input type="password" id="modal-old-pwd" placeholder="Current Password" class="input-field" style="margin-bottom:8px; width:100%;">
          <input type="password" id="modal-new-pwd" placeholder="New Password (min 6 chars)" class="input-field" style="margin-bottom:12px; width:100%;">
          <button class="btn btn-secondary" onclick="submitPasswordChange()" style="width:100%; margin-bottom:12px;">Update Password</button>
        </div>
      </div>
      <div class="modal-footer" style="display:flex; justify-content:space-between;">
        <button class="btn btn-danger" onclick="logoutUser()">Sign Out</button>
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `);
}

async function handleLoginSubmit(e) {
  if (e) e.preventDefault();
  const uInput = document.getElementById('login-username');
  const pInput = document.getElementById('login-password');
  const errEl = document.getElementById('login-error-msg');
  const btn = document.getElementById('login-submit-btn');

  const u = uInput ? uInput.value.trim() : '';
  const p = pInput ? pInput.value : '';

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
      body: JSON.stringify({ username: u, password: p })
    });
    const data = await res.json();
    if (data.success && data.token) {
      authToken = data.token;
      currentUser = data.user;
      localStorage.setItem('smarthome_token', authToken);
      updateTopbarUserBadge();
      hideLoginScreen();
      if (pInput) pInput.value = '';
      showToast({ title: 'Signed In', message: `Welcome back, ${data.user.full_name || data.user.username}!`, severity: 'SUCCESS' });
      initWebSocket();
      checkUnreadNotifications();
      loadCurrentView();
    } else {
      if (errEl) {
        errEl.textContent = data.error || 'Authentication failed';
        errEl.style.display = 'flex';
      }
      if (pInput) pInput.focus();
    }
  } catch (err) {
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
  authToken = '';
  currentUser = null;
  localStorage.removeItem('smarthome_token');
  closeModal();

  if (ws) {
    try { ws.close(); } catch {}
    ws = null;
  }

  updateTopbarUserBadge();

  const container = document.getElementById("content-area");
  if (container) {
    container.innerHTML = '';
  }

  showToast({ title: 'Signed Out', message: 'You have been signed out.', severity: 'INFO' });
  showLoginScreen();
}

async function submitPasswordChange() {
  const oldPassword = document.getElementById('modal-old-pwd').value;
  const newPassword = document.getElementById('modal-new-pwd').value;
  if (!oldPassword || !newPassword) {
    alert('Both passwords are required');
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
      alert('Password updated successfully! Please sign in again.');
      logoutUser();
    } else {
      alert('Error: ' + data.error);
    }
  } catch (err) {
    alert('Error updating password: ' + err.message);
  }
}


export {
  checkCurrentUser,
  handleLoginSubmit,
  handleUserBadgeClick,
  hideLoginScreen,
  logoutUser,
  showLoginModal,
  showLoginScreen,
  submitPasswordChange,
  toggleLoginPasswordVisibility,
  updateTopbarUserBadge
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    checkCurrentUser,
  handleLoginSubmit,
  handleUserBadgeClick,
  hideLoginScreen,
  logoutUser,
  showLoginModal,
  showLoginScreen,
  submitPasswordChange,
  toggleLoginPasswordVisibility,
  updateTopbarUserBadge
  });
}

