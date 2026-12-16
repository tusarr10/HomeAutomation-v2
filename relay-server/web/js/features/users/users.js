/**
 * Feature: USERS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// 11. RBAC & USER ADMINISTRATION CONSOLE
// ==============================================================================
let cachedUsers = [];
let cachedRoles = [];
let cachedScopes = [];

async function loadUsers() {
  const container = document.getElementById("content-area");
  container.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading user administration and access control...</div>`;

  try {
    const [uRes, rRes, sRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/admin/users`),
      fetchWithAuth(`${API_BASE}/admin/roles`),
      fetchWithAuth(`${API_BASE}/admin/scopes`)
    ]);

    const uData = await uRes.json();
    const rData = await rRes.json();
    const sData = await sRes.json();

    cachedUsers = uData.users || [];
    cachedRoles = rData.roles || [];
    cachedScopes = sData.scopes || [];

    const activeCount = cachedUsers.filter(u => u.is_active).length;

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Top Stats Banner -->
        <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));">
          <div class="metric-card">
            <div class="metric-label">Total Users</div>
            <div class="metric-value">${cachedUsers.length}</div>
            <div class="metric-sub">${activeCount} Active / ${cachedUsers.length - activeCount} Deactivated</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">System Roles</div>
            <div class="metric-value">${cachedRoles.length}</div>
            <div class="metric-sub">Hierarchical RBAC Configured</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Access Scopes</div>
            <div class="metric-value">${cachedScopes.length}</div>
            <div class="metric-sub">Location & Device Boundaries</div>
          </div>
        </div>

        <!-- Action Toolbar -->
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <h2 style="font-size: 18px; font-weight: 600;">User & Scope Directory</h2>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-primary" onclick="openCreateUserModal()">+ Create New User</button>
            <button class="btn btn-secondary" onclick="openScopesModal()">🌐 Manage Scopes</button>
            <button class="btn btn-secondary" onclick="openPermissionsModal()">🛡️ Permissions Matrix</button>
          </div>
        </div>

        <!-- Users Table -->
        <div class="metric-card" style="padding: 0; overflow-x: auto;">
          <table class="table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
                <th style="padding: 14px 16px;">User</th>
                <th style="padding: 14px 16px;">Contact</th>
                <th style="padding: 14px 16px;">Assigned Roles</th>
                <th style="padding: 14px 16px;">Resource Scopes</th>
                <th style="padding: 14px 16px;">Status</th>
                <th style="padding: 14px 16px; text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${cachedUsers.length === 0 ? '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 30px;">No user accounts found.</td></tr>' : ''}
              ${cachedUsers.map(u => {
                const rolesHtml = (u.roles || []).map(r => {
                  let badgeClass = 'badge-sync';
                  if (r === 'SUPER_ADMIN') badgeClass = 'badge-offline';
                  else if (r === 'ADMIN') badgeClass = 'badge-sync';
                  else if (r === 'OPERATOR') badgeClass = 'badge-online';
                  return `<span class="status-badge ${badgeClass}" style="margin: 2px;">${escapeHtml(r)}</span>`;
                }).join('') || '<span style="color:var(--text-muted); font-size:12px;">None</span>';

                const scopesHtml = (u.scopes || []).map(s => {
                  return `<span class="status-badge badge-sync" style="margin: 2px;">${escapeHtml(s.name || s.scope_identifier)}</span>`;
                }).join('') || '<span style="color:var(--text-muted); font-size:12px;">GLOBAL</span>';

                return `
                  <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 14px 16px;">
                      <div style="display: flex; align-items: center; gap: 10px;">
                        <div class="user-avatar-chip" style="width:34px; height:34px; font-size:14px;">${escapeHtml((u.full_name || u.username || 'U').trim().charAt(0).toUpperCase())}</div>
                        <div>
                          <div style="font-weight: 600; color: var(--text-primary);">${escapeHtml(u.username)} ${u.is_superuser ? '<span class="status-badge badge-sync" style="font-size:9px; margin-left:4px;">MASTER</span>' : ''}</div>
                          <div style="font-size: 12px; color: var(--text-secondary);">${escapeHtml(u.full_name || 'No full name')}</div>
                        </div>
                      </div>
                    </td>
                    <td style="padding: 14px 16px; font-size: 13px; color: var(--text-secondary);">
                      ${escapeHtml(u.email || 'N/A')}
                    </td>
                    <td style="padding: 14px 16px;">${rolesHtml}</td>
                    <td style="padding: 14px 16px;">${scopesHtml}</td>
                    <td style="padding: 14px 16px;">
                      <span class="status-badge ${u.is_active ? 'badge-online' : 'badge-offline'}">
                        ${u.is_active ? 'ACTIVE' : 'DEACTIVATED'}
                      </span>
                      ${Number(u.active_sessions || 0) > 0 ? `<div style="font-size:10.5px; color:#38bdf8; margin-top:4px;">${u.active_sessions} active session${u.active_sessions === 1 ? '' : 's'}</div>` : ''}
                    </td>
                    <td style="padding: 14px 16px; text-align: right;">
                      <div style="display: inline-flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="openEditUserModal(${u.id})">Edit</button>
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="openResetPasswordModal(${u.id}, '${escapeHtml(u.username)}')">Password</button>
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="openUserSessionsModal(${u.id}, '${escapeHtml(u.username)}')">Sessions</button>
                        ${u.username !== 'admin' ? `<button class="btn btn-danger" style="padding: 4px 8px; font-size: 11.5px;" onclick="deleteUser(${u.id}, '${escapeHtml(u.username)}')">Delete</button>` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="metric-card" style="color:var(--accent-red);">Error loading user management: ${escapeHtml(err.message)}</div>`;
  }
}

function openCreateUserModal() {
  const rolesCheckboxes = cachedRoles.map(r => `
    <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; cursor: pointer;">
      <input type="checkbox" name="user_role" value="${r.name}" ${r.name === 'OPERATOR' ? 'checked' : ''}>
      <span>${r.name}</span>
    </label>
  `).join('');

  const scopesOptions = cachedScopes.map(s => `
    <option value="${s.id}">[${s.scope_type}] ${s.name} (${s.scope_identifier})</option>
  `).join('');

  openModal(`
    <div class="modal-card" style="max-width: 520px;">
      <div class="modal-header">
        <h3>Create New User Account</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleCreateUserSubmit(event)" style="padding: 16px 0;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Username *</label>
            <input type="text" id="new-user-name" required class="input-field" style="width:100%;">
          </div>
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Initial Password *</label>
            <input type="password" id="new-user-pwd" required minlength="6" class="input-field" style="width:100%;">
          </div>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Full Name</label>
            <input type="text" id="new-user-fullname" class="input-field" style="width:100%;">
          </div>
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Email</label>
            <input type="email" id="new-user-email" class="input-field" style="width:100%;">
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:6px;">Assign Roles *</label>
          <div style="display: flex; flex-wrap: wrap; gap: 12px; background: rgba(0,0,0,0.2); padding: 10px; border-radius: 8px;">
            ${rolesCheckboxes}
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Assign Scope (Optional)</label>
          <select id="new-user-scopes" multiple class="input-field" style="width:100%; height: 80px;">
            ${scopesOptions}
          </select>
          <small style="color:var(--text-muted); font-size:11px;">Hold Ctrl/Cmd to select multiple scopes</small>
        </div>

        <div style="margin-bottom: 16px;">
          <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer;">
            <input type="checkbox" id="new-user-superuser">
            <span>Grant Superuser / Master Ownership</span>
          </label>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Create User</button>
        </div>
      </form>
    </div>
  `);
}

async function handleCreateUserSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('new-user-name').value.trim();
  const password = document.getElementById('new-user-pwd').value;
  const full_name = document.getElementById('new-user-fullname').value.trim();
  const email = document.getElementById('new-user-email').value.trim();
  const is_superuser = document.getElementById('new-user-superuser').checked;

  const roleBoxes = document.querySelectorAll('input[name="user_role"]:checked');
  const role_names = Array.from(roleBoxes).map(b => b.value);

  const scopeSelect = document.getElementById('new-user-scopes');
  const scope_ids = Array.from(scopeSelect.selectedOptions).map(o => Number(o.value));

  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, full_name, email, is_superuser, role_names, scope_ids })
    });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast({ title: 'User Created', message: `User '${username}' created successfully`, severity: 'SUCCESS' });
      loadUsers();
    } else {
      showToast(data.error || 'Error creating user', 'error');
    }
  } catch (err) {
    showToast('Server error: ' + err.message, 'error');
  }
}

function openEditUserModal(userId) {
  const user = cachedUsers.find(u => u.id === userId);
  if (!user) return;

  const userRoleNames = user.roles || [];
  const userScopeIds = (user.scopes || []).map(s => s.id);

  const rolesCheckboxes = cachedRoles.map(r => `
    <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; cursor: pointer;">
      <input type="checkbox" name="edit_user_role" value="${r.name}" ${userRoleNames.includes(r.name) ? 'checked' : ''}>
      <span>${r.name}</span>
    </label>
  `).join('');

  const scopesOptions = cachedScopes.map(s => `
    <option value="${s.id}" ${userScopeIds.includes(s.id) ? 'selected' : ''}>[${s.scope_type}] ${s.name} (${s.scope_identifier})</option>
  `).join('');

  openModal(`
    <div class="modal-card" style="max-width: 500px;">
      <div class="modal-header">
        <h3>Edit User: ${escapeHtml(user.username)}</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleEditUserSubmit(event, ${userId})" style="padding: 16px 0;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Full Name</label>
            <input type="text" id="edit-user-fullname" value="${escapeHtml(user.full_name || '')}" class="input-field" style="width:100%;">
          </div>
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Email</label>
            <input type="email" id="edit-user-email" value="${escapeHtml(user.email || '')}" class="input-field" style="width:100%;">
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:6px;">Assigned Roles</label>
          <div style="display: flex; flex-wrap: wrap; gap: 12px; background: rgba(0,0,0,0.2); padding: 10px; border-radius: 8px;">
            ${rolesCheckboxes}
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Assigned Scopes</label>
          <select id="edit-user-scopes" multiple class="input-field" style="width:100%; height: 80px;">
            ${scopesOptions}
          </select>
        </div>

        <div style="margin-bottom: 16px; display: flex; gap: 20px;">
          <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer;">
            <input type="checkbox" id="edit-user-active" ${user.is_active ? 'checked' : ''}>
            <span>Account Active</span>
          </label>
          <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer;">
            <input type="checkbox" id="edit-user-superuser" ${user.is_superuser ? 'checked' : ''}>
            <span>Superuser Authority</span>
          </label>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Changes</button>
        </div>
      </form>
    </div>
  `);
}

async function handleEditUserSubmit(e, userId) {
  e.preventDefault();
  const full_name = document.getElementById('edit-user-fullname').value.trim();
  const email = document.getElementById('edit-user-email').value.trim();
  const is_active = document.getElementById('edit-user-active').checked;
  const is_superuser = document.getElementById('edit-user-superuser').checked;

  const roleBoxes = document.querySelectorAll('input[name="edit_user_role"]:checked');
  const role_names = Array.from(roleBoxes).map(b => b.value);

  const scopeSelect = document.getElementById('edit-user-scopes');
  const scope_ids = Array.from(scopeSelect.selectedOptions).map(o => Number(o.value));

  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/users/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name, email, is_active, is_superuser, role_names, scope_ids })
    });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast({ title: 'User Updated', message: 'User account updated successfully', severity: 'SUCCESS' });
      loadUsers();
    } else {
      showToast(data.error || 'Failed to update user', 'error');
    }
  } catch (err) {
    showToast('Server error: ' + err.message, 'error');
  }
}

function openResetPasswordModal(userId, username) {
  openModal(`
    <div class="modal-card" style="max-width: 400px;">
      <div class="modal-header">
        <h3>Reset Password: ${username}</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleResetPasswordSubmit(event, ${userId})" style="padding: 16px 0;">
        <div style="margin-bottom: 16px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">New Password (min 6 characters)</label>
          <input type="password" id="reset-user-pwd" required minlength="6" class="input-field" style="width:100%;">
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Reset Password</button>
        </div>
      </form>
    </div>
  `);
}

async function handleResetPasswordSubmit(e, userId) {
  e.preventDefault();
  const newPassword = document.getElementById('reset-user-pwd').value;
  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/users/${userId}/password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword })
    });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast({ title: 'Password Reset', message: 'Password updated and sessions revoked', severity: 'SUCCESS' });
      loadUsers();
    } else {
      showToast(data.error || 'Password reset failed', 'error');
    }
  } catch (err) {
    showToast('Server error: ' + err.message, 'error');
  }
}

async function openUserSessionsModal(userId, username) {
  openModal(`
    <div class="modal-card" style="max-width: 620px; max-height: 85vh; overflow-y: auto;">
      <div class="modal-header">
        <h3>Login Sessions: @${escapeHtml(username)}</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div id="admin-user-sessions-body" style="padding: 14px 0;">
        <div style="color: var(--text-muted); font-size: 13px;">Loading sessions...</div>
      </div>
      <div class="modal-footer" style="display: flex; justify-content: space-between;">
        <button class="btn btn-danger" onclick="revokeUserSessions(${userId})">Revoke All Active Sessions</button>
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `);

  const bodyEl = document.getElementById('admin-user-sessions-body');
  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/users/${userId}/sessions`);
    const data = await res.json();
    const sessions = data.sessions || [];
    if (!bodyEl) return;
    if (sessions.length === 0) {
      bodyEl.innerHTML = `<div style="color: var(--text-muted); text-align:center; padding: 20px;">No login sessions recorded yet.</div>`;
      return;
    }
    bodyEl.innerHTML = `
      <div class="auth-sessions-list">
        ${sessions.map(s => `
          <div class="auth-session-row">
            <div style="min-width:0; flex:1;">
              <div style="font-size: 12.5px; font-weight: 600; color: #f8fafc;">
                ${escapeHtml(s.ip_address || 'Unknown IP')}
                <span class="status-badge ${s.is_revoked ? 'badge-offline' : 'badge-online'}" style="font-size: 9px; margin-left: 6px;">
                  ${s.is_revoked ? 'REVOKED' : 'ACTIVE'}
                </span>
                ${s.is_current ? '<span class="status-badge badge-sync" style="font-size: 9px; margin-left: 4px;">CURRENT</span>' : ''}
              </div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${escapeHtml(s.user_agent || 'Client')}</div>
              <div style="font-size: 10.5px; color: #64748b; margin-top: 2px;">Token: <code>${escapeHtml(s.token_prefix || '')}</code> • Last active ${s.last_active_at ? timeAgo(s.last_active_at) : '--'}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    if (bodyEl) bodyEl.innerHTML = `<div style="color: var(--accent-red);">Failed to load sessions: ${escapeHtml(err.message)}</div>`;
  }
}

async function revokeUserSessions(userId) {
  if (!confirm('Revoke all active sessions for this user? They will be forced to log in again.')) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/users/${userId}/revoke-sessions`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Sessions Revoked', message: 'All active sessions terminated', severity: 'INFO' });
      closeModal();
      loadUsers();
    } else {
      showToast(data.error || 'Failed to revoke sessions', 'error');
    }
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

async function deleteUser(userId, username) {
  if (!confirm(`Are you sure you want to permanently delete user '${username}'?`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/users/${userId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'User Deleted', message: `User '${username}' removed`, severity: 'WARNING' });
      loadUsers();
    } else {
      showToast(data.error || 'Delete failed', 'error');
    }
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

function openScopesModal() {
  const scopesListHtml = cachedScopes.map(s => `
    <tr style="border-bottom: 1px solid var(--border-color);">
      <td style="padding: 10px 12px;"><strong>${escapeHtml(s.name)}</strong></td>
      <td style="padding: 10px 12px;"><span class="status-badge badge-sync">${escapeHtml(s.scope_type)}</span></td>
      <td style="padding: 10px 12px;"><code>${escapeHtml(s.scope_identifier)}</code></td>
      <td style="padding: 10px 12px; font-size:12px; color:var(--text-secondary);">${escapeHtml(s.description || '')}</td>
      <td style="padding: 10px 12px; text-align:right;">
        ${s.scope_identifier !== 'global' ? `<button class="btn btn-danger" style="padding:3px 7px; font-size:11px;" onclick="deleteScope(${s.id})">Delete</button>` : '<span style="font-size:11px; color:var(--text-muted);">Master</span>'}
      </td>
    </tr>
  `).join('');

  openModal(`
    <div class="modal-card" style="max-width: 650px;">
      <div class="modal-header">
        <h3>Hierarchical Scope Boundaries</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 14px 0;">
        <table class="table" style="width: 100%; border-collapse: collapse; margin-bottom: 18px;">
          <thead>
            <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
              <th style="padding: 8px 12px;">Name</th>
              <th style="padding: 8px 12px;">Type</th>
              <th style="padding: 8px 12px;">Identifier</th>
              <th style="padding: 8px 12px;">Description</th>
              <th style="padding: 8px 12px; text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${scopesListHtml}
          </tbody>
        </table>

        <div style="border-top: 1px solid var(--border-color); padding-top: 14px;">
          <h4 style="font-size: 14px; margin-bottom: 10px;">+ Create New Scope</h4>
          <form onsubmit="handleCreateScopeSubmit(event)" style="display: grid; grid-template-columns: 140px 140px 1fr auto; gap: 8px;">
            <select id="new-scope-type" class="input-field">
              <option value="ROOM">ROOM</option>
              <option value="LOCATION">LOCATION</option>
              <option value="BUILDING">BUILDING</option>
              <option value="FLOOR">FLOOR</option>
              <option value="DEVICE_GROUP">DEVICE_GROUP</option>
              <option value="INDIVIDUAL_DEVICE">INDIVIDUAL_DEVICE</option>
            </select>
            <input type="text" id="new-scope-ident" placeholder="Identifier (e.g. kitchen)" required class="input-field">
            <input type="text" id="new-scope-name" placeholder="Scope Name" required class="input-field">
            <button type="submit" class="btn btn-primary" style="padding: 6px 14px;">Add</button>
          </form>
        </div>
      </div>
    </div>
  `);
}

async function handleCreateScopeSubmit(e) {
  e.preventDefault();
  const scope_type = document.getElementById('new-scope-type').value;
  const scope_identifier = document.getElementById('new-scope-ident').value.trim();
  const name = document.getElementById('new-scope-name').value.trim();

  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/scopes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope_type, scope_identifier, name, description: `${scope_type} scope for ${name}` })
    });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Scope Created', message: `Scope '${name}' created`, severity: 'SUCCESS' });
      closeModal();
      loadUsers();
    } else {
      showToast(data.error || 'Failed to create scope', 'error');
    }
  } catch (err) {
    showToast('Server error: ' + err.message, 'error');
  }
}

async function deleteScope(scopeId) {
  if (!confirm('Delete this scope? Any user assignments to this scope will be unlinked.')) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/scopes/${scopeId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Scope Deleted', message: 'Scope removed', severity: 'INFO' });
      closeModal();
      loadUsers();
    } else {
      showToast(data.error || 'Failed to delete scope', 'error');
    }
  } catch (err) {
    showToast('Server error: ' + err.message, 'error');
  }
}

function openPermissionsModal() {
  const rolesHtml = cachedRoles.map(r => `
    <div style="margin-bottom: 16px; background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <strong style="color: var(--accent-blue); font-size: 14px;">${r.name}</strong>
        <span style="font-size: 11.5px; color: var(--text-muted);">${(r.permissions || []).length} permissions</span>
      </div>
      <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">${escapeHtml(r.description || '')}</div>
      <div style="display: flex; flex-wrap: wrap; gap: 4px;">
        ${(r.permissions || []).map(p => `<span class="status-badge badge-sync" style="font-size: 10.5px;">${p}</span>`).join('')}
      </div>
    </div>
  `).join('');

  openModal(`
    <div class="modal-card" style="max-width: 620px; max-height: 85vh; overflow-y: auto;">
      <div class="modal-header">
        <h3>Role & Permission Matrix</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 14px 0;">
        ${rolesHtml}
      </div>
    </div>
  `);
}

// ==============================================================================


export {
  deleteScope,
  deleteUser,
  handleCreateScopeSubmit,
  handleCreateUserSubmit,
  handleEditUserSubmit,
  handleResetPasswordSubmit,
  loadUsers,
  openCreateUserModal,
  openEditUserModal,
  openPermissionsModal,
  openResetPasswordModal,
  openScopesModal,
  openUserSessionsModal,
  revokeUserSessions
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    deleteScope,
    deleteUser,
    handleCreateScopeSubmit,
    handleCreateUserSubmit,
    handleEditUserSubmit,
    handleResetPasswordSubmit,
    loadUsers,
    openCreateUserModal,
    openEditUserModal,
    openPermissionsModal,
    openResetPasswordModal,
    openScopesModal,
    openUserSessionsModal,
    revokeUserSessions
  });
}

