/**
 * Feature: AUTOMATION & RULE ENGINE
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// VIEW ⑤ & ⑥: AUTOMATION & RULE EDITOR (MATCHING PANELS ⑤ & ⑥)
// ==========================================================================
let currentAutoSubTab = 'automations';
let editingAutomationId = null;

async function loadAutomation() {
  const container = document.getElementById("content-area");
  try {
    const res = await fetch(`${API_BASE}/automations`);
    const rules = await res.json();

    container.innerHTML = `
      <div class="automation-view-wrap">
        <!-- Topbar -->
        <div class="devices-topbar-actions">
          <div>
            <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">Automation</h2>
            <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Create rules, schedules and smart scenes</p>
          </div>
          <button class="btn-add-primary" onclick="openAutomationEditor()">
            <span>+ Create Automation</span>
          </button>
        </div>

        <!-- Navigation Tabs -->
        <div class="automation-tabs-bar">
          <button class="auto-tab-btn ${currentAutoSubTab === 'automations' ? 'active' : ''}" onclick="switchAutoSubTab('automations', this)">Automations</button>
          <button class="auto-tab-btn ${currentAutoSubTab === 'scenes' ? 'active' : ''}" onclick="switchAutoSubTab('scenes', this)">Scenes</button>
          <button class="auto-tab-btn ${currentAutoSubTab === 'schedules' ? 'active' : ''}" onclick="switchAutoSubTab('schedules', this)">Schedules</button>
          <button class="auto-tab-btn ${currentAutoSubTab === 'templates' ? 'active' : ''}" onclick="switchAutoSubTab('templates', this)">Templates</button>
        </div>

        <!-- Rules Cards List -->
        <div class="automation-cards-list" id="automation-rules-list">
          ${rules.map(r => {
            const getAutoIcon = (title = '') => {
              const t = title.toLowerCase();
              if (t.includes('evening') || t.includes('light')) return '☀️';
              if (t.includes('night') || t.includes('security')) return '🌙';
              if (t.includes('motion')) return '🏃';
              if (t.includes('temp') || t.includes('exhaust')) return '🌡️';
              return '⚡';
            };

            const isOn = Boolean(r.enabled);
            return `
              <div class="automation-rule-card">
                <div class="auto-rule-left">
                  <div class="auto-rule-icon">${getAutoIcon(r.name)}</div>
                  <div class="auto-rule-info">
                    <div class="auto-rule-name">${escapeHtml(r.name)}</div>
                    <div class="auto-rule-desc">${escapeHtml(r.description || 'Configured Smart Scene')}</div>
                  </div>
                </div>

                <div style="display: flex; align-items: center; gap: 14px;">
                  <label class="switch-toggle-wrap">
                    <input type="checkbox" ${isOn ? 'checked' : ''} onchange="toggleAutomationRuleState(${r.id}, this.checked)">
                    <span class="switch-toggle-slider">
                      <span class="switch-toggle-label">${isOn ? 'ON' : 'OFF'}</span>
                    </span>
                  </label>
                  <button class="action-btn" title="Edit Automation" onclick="openAutomationEditor(${r.id})">✏️</button>
                  <button class="action-btn delete-btn" title="Delete Automation" onclick="deleteAutomationRule(${r.id})">🗑️</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Inline Automation Editor View (Panel ⑥) -->
        <div id="automation-editor-view" style="display: none; margin-top: 10px;">
          <!-- Injected via openAutomationEditor -->
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading automation: ${err.message}</div>`;
  }
}

function switchAutoSubTab(tab, btn) {
  currentAutoSubTab = tab;
  document.querySelectorAll('.auto-tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
}

async function toggleAutomationRuleState(id, state) {
  try {
    await fetch(`${API_BASE}/automations/${id}/toggle`, { method: 'POST' });
  } catch (e) {
    console.error("Toggle rule failed:", e);
  }
}

function openAutomationEditor(ruleId = null) {
  editingAutomationId = ruleId;
  const listEl = document.getElementById("automation-rules-list");
  const editorEl = document.getElementById("automation-editor-view");
  if (listEl) listEl.style.display = "none";
  if (!editorEl) return;

  editorEl.style.display = "block";
  editorEl.innerHTML = `
    <div class="auto-editor-box">
      <!-- Header -->
      <div style="display: flex; align-items: center; gap: 10px; cursor: pointer;" onclick="closeAutomationEditor()">
        <span style="font-size: 18px; color: #38bdf8;">←</span>
        <h3 style="margin: 0; font-size: 17px; font-weight: 700; color: #ffffff;">
          ${ruleId ? 'Edit Automation' : 'Create Automation'}
        </h3>
      </div>

      <!-- Form Inputs Row -->
      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 14px;">
        <div>
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Automation Name</label>
          <input type="text" id="auto-editor-name" class="auto-input" style="width: 100%; font-size: 13.5px;" value="${ruleId ? 'Evening Lights' : 'New Smart Rule'}">
        </div>
        <div>
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Mode</label>
          <select id="auto-editor-mode" class="auto-select" style="width: 100%; font-size: 13.5px;">
            <option value="rule">Rule (Condition → Action) ⚡</option>
            <option value="scene">Scene (One-Tap Action) 🎬</option>
            <option value="schedule">Schedule (Time-Based) ⏱️</option>
          </select>
        </div>
      </div>

      <!-- Split: IF (Condition) & THEN (Action) -->
      <div class="auto-editor-row">
        <!-- Left: IF (Condition) -->
        <div class="auto-section-card condition-card">
          <div class="auto-section-header">
            <span>★</span> IF (Condition)
          </div>

          <div id="conditions-container" style="display: flex; flex-direction: column; gap: 8px;">
            <div class="auto-item-row">
              <span style="font-size: 16px;">⏱️</span>
              <span style="font-size: 12.5px; font-weight: 600; color: #cbd5e1;">Time</span>
              <select class="auto-select" style="padding: 4px 8px;">
                <option value="at">At ▾</option>
                <option value="after">After ▾</option>
              </select>
              <input type="text" class="auto-input" style="padding: 4px 8px; width: 85px;" value="06:00 PM">
            </div>
          </div>

          <button class="btn-action-neutral" style="font-size: 11.5px; padding: 6px 12px; align-self: flex-start; margin-top: 4px;">
            + Add Condition
          </button>
        </div>

        <!-- Right: THEN (Action) -->
        <div class="auto-section-card action-card">
          <div class="auto-section-header">
            <span>★</span> THEN (Action)
          </div>

          <div id="actions-container" style="display: flex; flex-direction: column; gap: 8px;">
            <div class="auto-item-row">
              <span style="font-size: 16px;">💡</span>
              <span style="font-size: 12.5px; font-weight: 600; color: #cbd5e1; flex: 1;">Main Light (Living Room)</span>
              <select class="auto-select" style="padding: 4px 8px;">
                <option value="turn_on">Turn ON ▾</option>
                <option value="turn_off">Turn OFF ▾</option>
              </select>
              <button class="action-btn delete-btn" style="padding: 2px 4px;">🗑️</button>
            </div>

            <div class="auto-item-row">
              <span style="font-size: 16px;">💡</span>
              <span style="font-size: 12.5px; font-weight: 600; color: #cbd5e1; flex: 1;">Veranda Light</span>
              <select class="auto-select" style="padding: 4px 8px;">
                <option value="turn_on">Turn ON ▾</option>
                <option value="turn_off">Turn OFF ▾</option>
              </select>
              <button class="action-btn delete-btn" style="padding: 2px 4px;">🗑️</button>
            </div>
          </div>

          <button class="btn-action-neutral" style="font-size: 11.5px; padding: 6px 12px; align-self: flex-start; margin-top: 4px;">
            + Add Action
          </button>
        </div>
      </div>

      <!-- Footer Buttons -->
      <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 14px;">
        <button class="btn-action-neutral" onclick="closeAutomationEditor()">Cancel</button>
        <button class="btn-add-primary" onclick="saveAutomationRuleFromEditor()">★ Save Automation</button>
      </div>
    </div>
  `;
}

function closeAutomationEditor() {
  const listEl = document.getElementById("automation-rules-list");
  const editorEl = document.getElementById("automation-editor-view");
  if (listEl) listEl.style.display = "flex";
  if (editorEl) editorEl.style.display = "none";
}

async function saveAutomationRuleFromEditor() {
  const name = document.getElementById("auto-editor-name")?.value || 'Smart Rule';
  try {
    await fetch(`${API_BASE}/automations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        description: 'Automated Scene Condition',
        type: 'SCHEDULED',
        enabled: 1
      })
    });
    closeAutomationEditor();
    loadAutomation();
  } catch (e) {
    console.error("Save automation failed:", e);
  }
}

async function syncPinsWithHardware(nodeId) {
  try {
    const url = nodeId ? `${API_BASE}/nodes/${nodeId}/sync-pins` : `${API_BASE}/relays/sync`;
    const res = await fetchWithAuth(url, { method: "POST" });
    const data = await res.json();
    if (data.success || data.status === "ok") {
      const msg = data.message || (data.count ? `Synchronized ${data.count} pins from hardware node` : 'Hardware pin synchronization complete');
      if (typeof showToast === 'function') {
        showToast(msg, 'success');
      } else {
        alert(msg);
      }
      if (typeof currentView !== 'undefined') {
        if (currentView === 'relays') loadRelays();
        else if (currentView === 'sensors') loadSensors();
        else if (currentView === 'nodes') loadNodes();
        else if (currentView === 'pin-matrix') loadPinMatrix();
      } else {
        loadRelays();
      }
    } else {
      const errMsg = data.error || data.message || 'Unknown error';
      if (typeof showToast === 'function') {
        showToast(`Sync failed: ${errMsg}`, 'error');
      } else {
        alert(`Sync failed: ${errMsg}`);
      }
    }
  } catch (err) {
    if (typeof showToast === 'function') {
      showToast(`Sync request error: ${err.message}`, 'error');
    } else {
      alert(`Sync request error: ${err.message}`);
    }
  }
}

async function broadcastRelays(state) {
  await fetch(`${API_BASE}/relays/broadcast`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "setState", state: state })
  });
  loadRelays();
}

async function restartNode(nodeId) {
  if (!confirm(`Reboot node ${nodeId}?`)) return;
  await fetch(`${API_BASE}/nodes/${nodeId}/restart`, { method: "POST" });
  alert("Reboot command sent.");
}

async function deleteNode(nodeId) {
  const node = (fleetData.nodes || []).find(n => n.node_id === nodeId);
  await confirmDeleteNode(nodeId, node ? node.name : nodeId);
}
window.deleteNode = deleteNode;

async function confirmDeleteNode(nodeId, nodeName) {
  if (nodeId === 'NODE-30487DE85D5C') {
    alert("The Main Smart Circuit Breaker is locked and protected from deletion.");
    return;
  }
  const displayName = nodeName || nodeId;
  const msg = `Are you sure you want to remove '${displayName}' from the active fleet?\n\n` +
              `• The device will be unmapped from rooms and channels.\n` +
              `• Its incoming telemetry will be suppressed so it will not auto-reconnect.\n` +
              `• It will be safely archived in "Deleted Devices" and can be restored at any time.`;

  if (!confirm(msg)) return;

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "User deleted from fleet dashboard" })
    });
    const result = await res.json();
    if (result.success) {
      alert(result.message || `Device '${displayName}' removed from active fleet.`);
      loadNodes();
      if (typeof loadRelays === 'function') loadRelays();
    } else {
      alert("Error removing device: " + (result.error || "Unknown error"));
    }
  } catch (err) {
    alert("Request failed: " + err.message);
  }
}
window.confirmDeleteNode = confirmDeleteNode;

async function showDeletedNodesModal() {
  let deletedList = [];
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/deleted`);
    const data = await res.json();
    deletedList = data.deletedNodes || [];
  } catch (err) {
    console.error("Failed to load deleted nodes:", err);
  }

  const nowEpoch = Date.now() / 1000;

  const html = `
    <div class="modal-content" style="max-width: 680px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <h3 style="margin: 0; color: #fff; font-size: 17px;">🗑️ Deleted & Inactive Devices</h3>
          <span style="background: rgba(239, 68, 68, 0.2); color: #ef4444; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 10px;">${deletedList.length} Archived</span>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <p style="font-size: 12.5px; color: #94a3b8; margin: 0 0 16px 0; line-height: 1.5;">
        These devices were previously removed from the fleet. Their telemetry is ignored so they do not auto-reconnect. 
        You can re-add or restore any device below at any time to bring it back into the active fleet.
      </p>

      ${deletedList.length === 0 ? `
        <div style="text-align: center; padding: 40px 20px; color: #64748b; background: rgba(30, 41, 59, 0.4); border-radius: 10px; border: 1px dashed #334155;">
          <div style="font-size: 32px; margin-bottom: 10px;">✨</div>
          <div style="font-weight: 600; color: #94a3b8; margin-bottom: 4px;">No Deleted Devices</div>
          <div style="font-size: 12px;">All discovered fleet nodes are currently active.</div>
        </div>
      ` : `
        <div style="max-height: 380px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding-right: 4px;">
          ${deletedList.map(item => {
            const isAliveOnLan = item.last_seen_epoch && (nowEpoch - item.last_seen_epoch < 90);
            const deletedDateStr = item.deleted_at ? new Date(item.deleted_at * 1000).toLocaleString() : 'Recently';
            return `
              <div style="background: rgba(30, 41, 59, 0.6); border: 1px solid #1e293b; border-radius: 10px; padding: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px;">
                <div style="flex: 1;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-weight: 600; color: #ffffff; font-size: 14px;">${escapeHtml(item.name || item.node_id)}</span>
                    <span style="font-size: 10px; font-weight: 600; background: #334155; color: #cbd5e1; padding: 2px 6px; border-radius: 4px;">${escapeHtml(item.hardware_type || 'ESP8266')}</span>
                  </div>
                  <div style="font-size: 11.5px; color: #64748b; font-family: monospace; margin-top: 3px;">
                    ${escapeHtml(item.node_id)} ${item.ip_address ? `• IP: ${escapeHtml(item.ip_address)}` : ''}
                  </div>
                  <div style="display: flex; align-items: center; gap: 12px; margin-top: 6px; font-size: 11.5px;">
                    <span style="color: #94a3b8;">Removed: ${deletedDateStr}</span>
                    ${isAliveOnLan ? `
                      <span style="color: #10b981; font-weight: 600;">● Active on LAN (Heard recently)</span>
                    ` : `
                      <span style="color: #64748b;">○ Offline</span>
                    `}
                  </div>
                </div>
                <div>
                  <button class="btn btn-primary" style="background: #10b981; color: #ffffff; border: none; font-size: 12px; font-weight: 600; padding: 7px 14px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 6px;" onclick="restoreDeletedNode('${item.node_id}', '${escapeHtml(item.name || item.node_id)}')">
                    <span>➕ Re-Add Device</span>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}

      <div style="display: flex; justify-content: flex-end; padding-top: 16px; margin-top: 16px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;
  openModal(html);
}
window.showDeletedNodesModal = showDeletedNodesModal;

async function restoreDeletedNode(nodeId, nodeName) {
  const displayName = nodeName || nodeId;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${encodeURIComponent(nodeId)}/restore`, {
      method: "POST"
    });
    const result = await res.json();
    if (result.success) {
      alert(result.message || `Device '${displayName}' restored to active fleet!`);
      closeModal();
      loadNodes();
      if (typeof loadRelays === 'function') loadRelays();
    } else {
      alert("Error restoring device: " + (result.error || "Unknown error"));
    }
  } catch (err) {
    alert("Request failed: " + err.message);
  }
}
window.restoreDeletedNode = restoreDeletedNode;

// --- 5. AUTOMATION UTILITIES ---
async function toggleAutomationRule(id) {
  await fetch(`${API_BASE}/automations/${id}/toggle`, { method: "POST" });
}

async function deleteAutomationRule(id) {
  if (!confirm("Delete this automation rule?")) return;
  await fetch(`${API_BASE}/automations/${id}`, { method: "DELETE" });
  loadAutomation();
}


export {
  broadcastRelays,
  closeAutomationEditor,
  confirmDeleteNode,
  deleteAutomationRule,
  deleteNode,
  loadAutomation,
  openAutomationEditor,
  restartNode,
  restoreDeletedNode,
  saveAutomationRuleFromEditor,
  showDeletedNodesModal,
  switchAutoSubTab,
  syncPinsWithHardware,
  toggleAutomationRule,
  toggleAutomationRuleState
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    broadcastRelays,
  closeAutomationEditor,
  confirmDeleteNode,
  deleteAutomationRule,
  deleteNode,
  loadAutomation,
  openAutomationEditor,
  restartNode,
  restoreDeletedNode,
  saveAutomationRuleFromEditor,
  showDeletedNodesModal,
  switchAutoSubTab,
  syncPinsWithHardware,
  toggleAutomationRule,
  toggleAutomationRuleState
  });
}

