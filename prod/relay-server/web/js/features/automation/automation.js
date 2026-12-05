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
    const res = await fetch(url, { method: "POST" });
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
  if (!confirm(`Permanently remove ${nodeId} from fleet?`)) return;
  await fetch(`${API_BASE}/nodes/${nodeId}`, { method: "DELETE" });
  loadNodes();
}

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
  deleteAutomationRule,
  deleteNode,
  loadAutomation,
  openAutomationEditor,
  restartNode,
  saveAutomationRuleFromEditor,
  switchAutoSubTab,
  syncPinsWithHardware,
  toggleAutomationRule,
  toggleAutomationRuleState
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    broadcastRelays,
  closeAutomationEditor,
  deleteAutomationRule,
  deleteNode,
  loadAutomation,
  openAutomationEditor,
  restartNode,
  saveAutomationRuleFromEditor,
  switchAutoSubTab,
  syncPinsWithHardware,
  toggleAutomationRule,
  toggleAutomationRuleState
  });
}

