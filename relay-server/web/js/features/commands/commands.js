/**
 * Feature: COMMANDS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// 14. DEVICE COMMAND CENTER & ACKNOWLEDGEMENT TRACKER VIEW
// ==============================================================================
let cachedCommands = [];
let commandFilterNode = 'ALL';
let commandFilterStatus = 'ALL';

async function loadCommands() {
  const container = document.getElementById("content-area");
  container.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading persistent command center...</div>`;

  try {
    const [cRes, nRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/commands?limit=100`),
      fetchWithAuth(`${API_BASE}/nodes`)
    ]);

    const cData = await cRes.json();
    const nData = await nRes.json();

    cachedCommands = cData.commands || [];
    const nodes = nData || [];

    const nodeFilterOptions = [
      '<option value="ALL">All Nodes</option>',
      ...nodes.map(n => `<option value="${n.node_id}" ${commandFilterNode === n.node_id ? 'selected' : ''}>${escapeHtml(n.name)}</option>`)
    ].join('');

    const filtered = cachedCommands.filter(c => {
      if (commandFilterNode !== 'ALL' && c.node_id !== commandFilterNode) return false;
      if (commandFilterStatus !== 'ALL' && c.status !== commandFilterStatus) return false;
      return true;
    });

    const pendingCount = cachedCommands.filter(c => c.status === 'PENDING').length;
    const ackCount = cachedCommands.filter(c => c.status === 'ACKNOWLEDGED').length;

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Stats Banner -->
        <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));">
          <div class="metric-card">
            <div class="metric-label">Total Persistent Commands</div>
            <div class="metric-value">${cachedCommands.length}</div>
            <div class="metric-sub">Recorded in SQLite Fleet Queue</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Pending Delivery / In-Flight</div>
            <div class="metric-value" style="color:var(--accent-amber)">${pendingCount}</div>
            <div class="metric-sub">Waiting for heartbeat or socket</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Device Application ACKs</div>
            <div class="metric-value" style="color:var(--accent-green)">${ackCount}</div>
            <div class="metric-sub">Execution verified by firmware</div>
          </div>
        </div>

        <!-- Action & Filter Bar -->
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <select class="input-field" onchange="commandFilterNode = this.value; loadCommands();">
              ${nodeFilterOptions}
            </select>
            <select class="input-field" onchange="commandFilterStatus = this.value; loadCommands();">
              <option value="ALL" ${commandFilterStatus === 'ALL' ? 'selected' : ''}>All Statuses</option>
              <option value="PENDING" ${commandFilterStatus === 'PENDING' ? 'selected' : ''}>PENDING</option>
              <option value="DELIVERED" ${commandFilterStatus === 'DELIVERED' ? 'selected' : ''}>DELIVERED</option>
              <option value="ACKNOWLEDGED" ${commandFilterStatus === 'ACKNOWLEDGED' ? 'selected' : ''}>ACKNOWLEDGED</option>
              <option value="FAILED" ${commandFilterStatus === 'FAILED' ? 'selected' : ''}>FAILED</option>
            </select>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-primary" onclick="openDispatchCommandModal()">⚡ Dispatch Command</button>
            <button class="btn btn-secondary" onclick="loadCommands()">🔄 Refresh</button>
          </div>
        </div>

        <!-- Commands Queue Table -->
        <div class="metric-card" style="padding: 0; overflow-x: auto;">
          <table class="table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
                <th style="padding: 12px 16px;">UUID</th>
                <th style="padding: 12px 16px;">Target Node</th>
                <th style="padding: 12px 16px;">Action / Type</th>
                <th style="padding: 12px 16px;">Payload</th>
                <th style="padding: 12px 16px;">Status</th>
                <th style="padding: 12px 16px;">Timestamps</th>
                <th style="padding: 12px 16px; text-align: right;">Details</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 30px;">No commands matching filter.</td></tr>' : ''}
              ${filtered.map(c => {
                let badgeClass = 'badge-sync';
                if (c.status === 'ACKNOWLEDGED') badgeClass = 'badge-online';
                else if (c.status === 'FAILED') badgeClass = 'badge-offline';
                else if (c.status === 'PENDING') badgeClass = 'badge-sync';

                const shortUuid = (c.command_uuid || '').substring(0, 8);
                const createdStr = c.created_at ? new Date(c.created_at).toLocaleTimeString() : 'N/A';
                const ackStr = c.acknowledged_at ? new Date(c.acknowledged_at).toLocaleTimeString() : '-';

                return `
                  <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 12px 16px; font-family: monospace; font-size: 12px; color: var(--accent-blue);">
                      ${shortUuid}...
                    </td>
                    <td style="padding: 12px 16px; font-weight: 600;">
                      <code>${escapeHtml(c.node_id)}</code>
                    </td>
                    <td style="padding: 12px 16px;">
                      <span class="status-badge badge-sync">${escapeHtml(c.command_type || 'command')}</span>
                    </td>
                    <td style="padding: 12px 16px; font-size: 12.5px; font-family: monospace; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                      ${escapeHtml(JSON.stringify(c.payload || {}))}
                    </td>
                    <td style="padding: 12px 16px;">
                      <span class="status-badge ${badgeClass}">${c.status}</span>
                    </td>
                    <td style="padding: 12px 16px; font-size: 12px; color: var(--text-secondary);">
                      Sent: ${createdStr} | ACK: ${ackStr}
                    </td>
                    <td style="padding: 12px 16px; text-align: right;">
                      <button class="btn btn-secondary" style="padding: 3px 8px; font-size: 11px;" onclick="viewCommandDetails('${c.command_uuid}')">Inspect</button>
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
    container.innerHTML = `<div class="metric-card" style="color:var(--accent-red);">Error loading command center: ${escapeHtml(err.message)}</div>`;
  }
}

function openDispatchCommandModal() {
  const nodes = fleetData.nodes || [];
  const nodeOptions = nodes.map(n => `
    <option value="${n.node_id}">${escapeHtml(n.name)} (${n.ip || 'Offline'})</option>
  `).join('');

  openModal(`
    <div class="modal-card" style="max-width: 480px;">
      <div class="modal-header">
        <h3>Dispatch Device Command</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleDispatchCommandSubmit(event)" style="padding: 16px 0;">
        <div style="margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Target Node</label>
          <select id="dispatch-node-id" required class="input-field" style="width:100%;">
            ${nodeOptions}
          </select>
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Command Action</label>
          <select id="dispatch-action" class="input-field" style="width:100%;" onchange="toggleDispatchFields(this.value)">
            <option value="setState">setState (Switch GPIO Pin)</option>
            <option value="toggle">toggle (Toggle GPIO State)</option>
            <option value="pulse">pulse (Momentary Relay Pulse)</option>
            <option value="reboot">reboot (Restart Microcontroller)</option>
            <option value="syncConfig">syncConfig (Force Sync Configuration)</option>
            <option value="custom">custom (Arbitrary JSON Payload)</option>
          </select>
        </div>

        <div id="dispatch-gpio-fields">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px;">
            <div>
              <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Channel / Pin ID</label>
              <input type="number" id="dispatch-channel-id" value="1" min="1" max="16" class="input-field" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Desired State</label>
              <select id="dispatch-state" class="input-field" style="width:100%;">
                <option value="true">ON (High / Active)</option>
                <option value="false">OFF (Low / Inactive)</option>
              </select>
            </div>
          </div>
        </div>

        <div id="dispatch-pulse-field" style="display:none; margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Pulse Duration (ms)</label>
          <input type="number" id="dispatch-duration" value="500" min="50" max="10000" class="input-field" style="width:100%;">
        </div>

        <div id="dispatch-custom-field" style="display:none; margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Custom JSON Payload</label>
          <textarea id="dispatch-custom-json" class="input-field" style="width:100%; height:80px; font-family:monospace; font-size:12px;">{"action": "ping"}</textarea>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Dispatch Command</button>
        </div>
      </form>
    </div>
  `);
}

function toggleDispatchFields(action) {
  const gpioFields = document.getElementById('dispatch-gpio-fields');
  const pulseField = document.getElementById('dispatch-pulse-field');
  const customField = document.getElementById('dispatch-custom-field');

  if (gpioFields) gpioFields.style.display = (action === 'setState' || action === 'toggle' || action === 'pulse') ? 'block' : 'none';
  if (pulseField) pulseField.style.display = (action === 'pulse') ? 'block' : 'none';
  if (customField) customField.style.display = (action === 'custom') ? 'block' : 'none';
}

async function handleDispatchCommandSubmit(e) {
  e.preventDefault();
  const nodeId = document.getElementById('dispatch-node-id').value;
  const action = document.getElementById('dispatch-action').value;

  let payload = { action, node_id: nodeId };

  if (action === 'setState') {
    payload.id = Number(document.getElementById('dispatch-channel-id').value);
    payload.gpioId = payload.id;
    payload.state = document.getElementById('dispatch-state').value === 'true';
  } else if (action === 'toggle') {
    payload.id = Number(document.getElementById('dispatch-channel-id').value);
    payload.gpioId = payload.id;
  } else if (action === 'pulse') {
    payload.id = Number(document.getElementById('dispatch-channel-id').value);
    payload.gpioId = payload.id;
    payload.duration = Number(document.getElementById('dispatch-duration').value);
  } else if (action === 'custom') {
    try {
      const customObj = JSON.parse(document.getElementById('dispatch-custom-json').value);
      payload = { ...customObj, node_id: nodeId };
    } catch {
      alert('Invalid JSON in custom payload');
      return;
    }
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/commands/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast({
        title: 'Command Dispatched',
        message: `Delivery: ${data.delivery} (UUID: ${(data.command_uuid || '').substring(0, 8)})`,
        severity: data.delivery === 'direct_lan_http' ? 'SUCCESS' : 'INFO'
      });
      loadCommands();
    } else {
      alert('Dispatch failed: ' + data.error);
    }
  } catch (err) {
    alert('Server error: ' + err.message);
  }
}

async function viewCommandDetails(uuid) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/commands/${uuid}`);
    const data = await res.json();
    if (!data.success) return alert(data.error);

    const cmd = data.command;
    const results = data.results || [];

    const resultsHtml = results.map(r => `
      <div style="background: rgba(0,0,0,0.2); padding: 10px; border-radius: 6px; margin-bottom: 8px;">
        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
          <span class="status-badge ${r.success ? 'badge-online' : 'badge-offline'}">${r.status}</span>
          <span style="color:var(--text-muted);">${r.execution_time_ms} ms</span>
        </div>
        <div style="font-family:monospace; font-size:11.5px; color:var(--text-secondary); word-break:break-all;">
          ${escapeHtml(r.response_payload_json || '{}')}
        </div>
      </div>
    `).join('') || '<div style="color:var(--text-muted); font-size:12px;">No execution response packet received yet.</div>';

    openModal(`
      <div class="modal-card" style="max-width: 520px;">
        <div class="modal-header">
          <h3>Command Diagnostics</h3>
          <button class="modal-close-btn" onclick="closeModal()">&times;</button>
        </div>
        <div style="padding: 14px 0;">
          <div style="margin-bottom: 12px;">
            <div style="font-size: 11px; color: var(--text-muted);">UUID</div>
            <code style="color: var(--accent-blue);">${cmd.command_uuid}</code>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px;">
            <div>
              <div style="font-size: 11px; color: var(--text-muted);">Target Node</div>
              <strong>${escapeHtml(cmd.node_id)}</strong>
            </div>
            <div>
              <div style="font-size: 11px; color: var(--text-muted);">Delivery Status</div>
              <span class="status-badge ${cmd.status === 'ACKNOWLEDGED' ? 'badge-online' : 'badge-sync'}">${cmd.status}</span>
            </div>
          </div>
          <div style="margin-bottom: 14px;">
            <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 4px;">Command Payload</div>
            <pre style="background: #080c14; padding: 10px; border-radius: 6px; font-size: 12px; overflow-x: auto;">${JSON.stringify(cmd.payload, null, 2)}</pre>
          </div>
          <div>
            <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 6px;">Microcontroller Application ACK Results (${results.length})</div>
            ${resultsHtml}
          </div>
        </div>
      </div>
    `);
  } catch (err) {
    alert('Error: ' + err.message);
  }
}


export {
  handleDispatchCommandSubmit,
  loadCommands,
  openDispatchCommandModal,
  toggleDispatchFields,
  viewCommandDetails
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    handleDispatchCommandSubmit,
  loadCommands,
  openDispatchCommandModal,
  toggleDispatchFields,
  viewCommandDetails
  });
}

