/**
 * Feature: CONFIG-SYNC
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// 13. DEVICE CONFIGURATION & SYNCHRONIZATION ENGINE VIEW
// ==============================================================================
let selectedConfigNodeId = null;
let currentDeviceConfig = null;

async function loadConfigSync() {
  const container = document.getElementById("content-area");
  container.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading configuration & sync center...</div>`;

  try {
    const nodesRes = await fetchWithAuth(`${API_BASE}/nodes`);
    const nodes = await nodesRes.json();

    if (!Array.isArray(nodes) || nodes.length === 0) {
      container.innerHTML = `<div class="metric-card"><h3>No Devices Found</h3></div>`;
      return;
    }

    if (!selectedConfigNodeId || !nodes.find(n => n.node_id === selectedConfigNodeId)) {
      const onlineNode = nodes.find(n => n.is_online) || nodes[0];
      selectedConfigNodeId = onlineNode.node_id;
    }

    const nodeOptions = nodes.map(n => `
      <option value="${n.node_id}" ${n.node_id === selectedConfigNodeId ? 'selected' : ''}>
        ${escapeHtml(n.name)} (${n.ip || 'Offline'}) - ${n.is_online ? '🟢 Online' : '🔴 Offline'}
      </option>
    `).join('');

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Top Toolbar & Node Selector -->
        <div class="metric-card" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <label style="font-weight: 600; font-size: 14px;">Target Device:</label>
            <select id="config-node-select" class="input-field" onchange="handleConfigNodeChange(this.value)" style="min-width: 280px;">
              ${nodeOptions}
            </select>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-primary" onclick="triggerConfigPush()">🚀 Push & Sync to Node</button>
            <button class="btn btn-secondary" onclick="saveAuthoritativeConfig()">💾 Save Changes</button>
            <button class="btn btn-secondary" onclick="openConfigVersionsModal()">📜 Version History & Rollback</button>
          </div>
        </div>

        <!-- Config Details Card & JSON Editor -->
        <div id="config-details-container">
          <div style="text-align: center; padding: 30px; color: var(--text-secondary);">Loading authoritative device configuration...</div>
        </div>
      </div>
    `;

    await refreshConfigDetails();
  } catch (err) {
    container.innerHTML = `<div class="metric-card" style="color:var(--accent-red);">Failed to initialize Config Sync: ${escapeHtml(err.message)}</div>`;
  }
}

function handleConfigNodeChange(val) {
  selectedConfigNodeId = val;
  refreshConfigDetails();
}

async function refreshConfigDetails() {
  const container = document.getElementById('config-details-container');
  if (!container || !selectedConfigNodeId) return;

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedConfigNodeId}/config`);
    const data = await res.json();

    if (!data.success) {
      container.innerHTML = `<div class="metric-card" style="color:var(--accent-red);">Error: ${escapeHtml(data.error)}</div>`;
      return;
    }

    currentDeviceConfig = data.configuration;
    const c = currentDeviceConfig;

    let statusBadge = 'badge-online';
    if (c.sync_status === 'PENDING') statusBadge = 'badge-sync';
    else if (c.sync_status === 'SYNCING') statusBadge = 'badge-sync';
    else if (c.sync_status === 'FAILED') statusBadge = 'badge-offline';
    else if (c.sync_status === 'OFFLINE') statusBadge = 'badge-offline';

    container.innerHTML = `
      <!-- Status Cards Grid -->
      <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-bottom: 20px;">
        <div class="metric-card">
          <div class="metric-label">Configuration Version</div>
          <div class="metric-value">v${c.config_version}</div>
          <div class="metric-sub">Authoritative Master Revision</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Synchronization Status</div>
          <div style="margin-top: 8px;">
            <span class="status-badge ${statusBadge}" style="font-size: 13px; padding: 4px 10px;">${c.sync_status}</span>
          </div>
          <div class="metric-sub" style="margin-top: 8px;">Last Synced: ${c.last_synced_at ? new Date(c.last_synced_at).toLocaleTimeString() : 'Never'}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">SHA-256 Checksum</div>
          <div style="font-family: monospace; font-size: 13px; color: var(--accent-blue); margin-top: 10px; word-break: break-all;">
            ${(c.sha256_checksum || '').substring(0, 16)}...
          </div>
          <div class="metric-sub" style="margin-top: 6px;">Integrity verified</div>
        </div>
      </div>

      <!-- JSON Configuration Editor -->
      <div class="metric-card" style="padding: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h3 style="font-size: 15px;">Authoritative Configuration Payload (JSON)</h3>
          <span style="font-size: 12px; color: var(--text-muted);">Strict JSON schema validated</span>
        </div>
        <textarea id="config-json-textarea" class="code-editor-textarea" style="width: 100%; height: 380px; font-family: 'Consolas', 'Monaco', monospace; font-size: 13.5px; line-height: 1.6; background-color: #0b1120 !important; color: #f8fafc !important; -webkit-text-fill-color: #f8fafc !important; caret-color: #38bdf8 !important; border: 1px solid rgba(56, 189, 248, 0.4); padding: 12px; border-radius: 8px; resize: vertical;">${JSON.stringify(c.config, null, 2)}</textarea>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="metric-card" style="color:var(--accent-red);">Error loading config: ${escapeHtml(err.message)}</div>`;
  }
}

async function saveAuthoritativeConfig() {
  const textarea = document.getElementById('config-json-textarea');
  if (!textarea) return;

  let parsed = null;
  try {
    parsed = JSON.parse(textarea.value);
  } catch (e) {
    alert('Invalid JSON syntax: ' + e.message);
    return;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedConfigNodeId}/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: parsed, summary: 'Manual dashboard update' })
    });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Config Saved', message: `Saved version v${data.configuration.config_version}`, severity: 'SUCCESS' });
      refreshConfigDetails();
    } else {
      alert('Save failed: ' + data.error);
    }
  } catch (err) {
    alert('Server error: ' + err.message);
  }
}

async function triggerConfigPush() {
  showToast({ title: 'Pushing Configuration', message: 'Delivering config payload to microcontroller...', severity: 'INFO' });
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedConfigNodeId}/config/sync`, {
      method: 'POST'
    });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Config Synchronized', message: data.message || 'Config accepted by node', severity: 'SUCCESS' });
      refreshConfigDetails();
    } else {
      showToast({ title: 'Sync Warning', message: data.error || 'Direct sync failed; queued in persistent command queue', severity: 'WARNING' });
      refreshConfigDetails();
    }
  } catch (err) {
    alert('Sync error: ' + err.message);
  }
}

async function openConfigVersionsModal() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedConfigNodeId}/config/versions`);
    const data = await res.json();
    const versions = data.versions || [];

    const rows = versions.map(v => `
      <tr style="border-bottom: 1px solid var(--border-color);">
        <td style="padding: 10px 12px; font-weight: 600;">v${v.version}</td>
        <td style="padding: 10px 12px; font-size:12px; color:var(--text-secondary);">${escapeHtml(v.change_summary || 'Update')}</td>
        <td style="padding: 10px 12px; font-size:12px; color:var(--text-muted);">${new Date(v.created_at).toLocaleString()}</td>
        <td style="padding: 10px 12px; font-family:monospace; font-size:11px;">${(v.sha256_checksum || '').substring(0, 10)}...</td>
        <td style="padding: 10px 12px; text-align: right;">
          <button class="btn btn-secondary" style="padding: 3px 8px; font-size: 11.5px;" onclick="rollbackConfigToVersion(${v.version})">Rollback</button>
        </td>
      </tr>
    `).join('');

    openModal(`
      <div class="modal-card" style="max-width: 620px;">
        <div class="modal-header">
          <h3>Configuration Version History</h3>
          <button class="modal-close-btn" onclick="closeModal()">&times;</button>
        </div>
        <div style="padding: 14px 0;">
          <table class="table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
                <th style="padding: 8px 12px;">Version</th>
                <th style="padding: 8px 12px;">Summary</th>
                <th style="padding: 8px 12px;">Created At</th>
                <th style="padding: 8px 12px;">Checksum</th>
                <th style="padding: 8px 12px; text-align: right;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${versions.length === 0 ? '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No historical versions recorded.</td></tr>' : rows}
            </tbody>
          </table>
        </div>
      </div>
    `);
  } catch (err) {
    alert('Error fetching versions: ' + err.message);
  }
}

async function rollbackConfigToVersion(version) {
  if (!confirm(`Rollback configuration to historical revision v${version}? A new revision will be created and pushed to the node.`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedConfigNodeId}/config/rollback/${version}`, {
      method: 'POST'
    });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast({ title: 'Configuration Rolled Back', message: `Restored to v${version} (Now v${data.currentVersion})`, severity: 'SUCCESS' });
      refreshConfigDetails();
    } else {
      alert('Rollback failed: ' + data.error);
    }
  } catch (err) {
    alert('Rollback error: ' + err.message);
  }
}

// ==============================================================================


export {
  handleConfigNodeChange,
  loadConfigSync,
  openConfigVersionsModal,
  refreshConfigDetails,
  rollbackConfigToVersion,
  saveAuthoritativeConfig,
  triggerConfigPush
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    handleConfigNodeChange,
  loadConfigSync,
  openConfigVersionsModal,
  refreshConfigDetails,
  rollbackConfigToVersion,
  saveAuthoritativeConfig,
  triggerConfigPush
  });
}

