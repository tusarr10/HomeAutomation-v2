/**
 * Feature: AUTOMATION & RULE ENGINE
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { escapeHtml } from '../../shared/formatters.js';

let currentAutoSubTab = 'automations';
let editingAutomationId = null;
let cachedAutomationsList = [];
let cachedAutoRelays = [];
let cachedAutoRooms = [];

const READY_TEMPLATES = [
  {
    icon: '🌇',
    name: 'Evening ON → Morning OFF (6:30 PM → 6:30 AM)',
    desc: 'Automatically turn porch/corridor/night lights ON at 18:30 and OFF at 06:30 daily',
    trigger_type: 'SCHEDULED',
    condition: { type: 'time_window', on_time: '18:30', off_time: '06:30', days: [] },
    actionType: 'evening_morning_lights'
  },
  {
    icon: '⚡',
    name: 'Morning Pump / Geyser Window (6:00 AM → 7:00 AM)',
    desc: 'Turn socket/geyser ON at 06:00 AM and automatically turn OFF at 07:00 AM',
    trigger_type: 'SCHEDULED',
    condition: { type: 'time_window', on_time: '06:00', off_time: '07:00', days: [] },
    actionType: 'morning_sockets_window'
  },
  {
    icon: '🌙',
    name: 'Night Lights Auto-OFF (11:00 PM)',
    desc: 'Automatically turn off all lights across the home at 11:00 PM',
    trigger_type: 'SCHEDULED',
    condition: { type: 'time', op: 'at', value: '23:00' },
    actionType: 'all_lights_off'
  },
  {
    icon: '🛡️',
    name: 'High Voltage Mains Protection (> 265V)',
    desc: 'Shed heavy sockets and notify if mains voltage exceeds 265V',
    trigger_type: 'RULE',
    condition: { type: 'voltage', op: 'gt', value: '265' },
    actionType: 'all_sockets_off'
  },
  {
    icon: '☀️',
    name: 'Morning Lights OFF (07:00 AM)',
    desc: 'Turn off porch, veranda, and night lamps at sunrise',
    trigger_type: 'SCHEDULED',
    condition: { type: 'time', op: 'at', value: '07:00' },
    actionType: 'all_lights_off'
  }
];

function getRuleIcon(title = '', type = '') {
  const t = `${title} ${type}`.toLowerCase();
  if (t.includes('scene')) return '🎬';
  if (t.includes('night') || t.includes('sleep') || t.includes('security')) return '🌙';
  if (t.includes('morning') || t.includes('evening') || t.includes('light')) return '☀️';
  if (t.includes('motion')) return '🏃';
  if (t.includes('volt') || t.includes('breaker') || t.includes('temp')) return '🛡️';
  if (t.includes('sched')) return '⏱️';
  return '⚡';
}

function filterRulesByTab(rules = []) {
  if (currentAutoSubTab === 'scenes') {
    return rules.filter(r => String(r.trigger_type || '').toUpperCase() === 'SCENE');
  }
  if (currentAutoSubTab === 'schedules') {
    return rules.filter(r => String(r.trigger_type || '').toUpperCase().includes('SCHED'));
  }
  return rules.filter(r => String(r.trigger_type || '').toUpperCase() !== 'SCENE');
}

async function loadAutomation() {
  const container = document.getElementById('content-area');
  try {
    const [autoRes, relaysRes, roomsRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/automations`),
      fetchWithAuth(`${API_BASE}/relays`).catch(() => null),
      fetchWithAuth(`${API_BASE}/rooms`).catch(() => null)
    ]);

    const rules = await autoRes.json();
    cachedAutomationsList = Array.isArray(rules) ? rules : [];
    if (relaysRes) {
      const rd = await relaysRes.json().catch(() => []);
      cachedAutoRelays = Array.isArray(rd) ? rd : (rd.relays || []);
    }
    if (roomsRes) {
      const rmd = await roomsRes.json().catch(() => ({}));
      cachedAutoRooms = rmd.rooms || [];
    }

    renderAutomationView(container);
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading automation: ${escapeHtml(err.message)}</div>`;
  }
}

function renderAutomationView(container) {
  const filtered = filterRulesByTab(cachedAutomationsList);
  const bodyHtml = currentAutoSubTab === 'templates'
    ? renderTemplatesGrid()
    : renderRulesListHtml(filtered);

  container.innerHTML = `
    <div class="automation-view-wrap">
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">⚙️ Automation & Schedules</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Create smart rules, time schedules, and connect room scenes</p>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="btn btn-secondary" onclick="switchView('tasks')">⏱️ Pending Tasks</button>
          <button class="btn btn-secondary" onclick="switchView('scenes')">✨ Manage Scenes</button>
          <button class="btn-add-primary" onclick="openAutomationEditor()">
            <span>+ Create Automation</span>
          </button>
        </div>
      </div>

      <div class="automation-tabs-bar">
        <button class="auto-tab-btn ${currentAutoSubTab === 'automations' ? 'active' : ''}" onclick="switchAutoSubTab('automations', this)">Automations</button>
        <button class="auto-tab-btn ${currentAutoSubTab === 'scenes' ? 'active' : ''}" onclick="switchAutoSubTab('scenes', this)">Scenes</button>
        <button class="auto-tab-btn ${currentAutoSubTab === 'schedules' ? 'active' : ''}" onclick="switchAutoSubTab('schedules', this)">Schedules</button>
        <button class="auto-tab-btn ${currentAutoSubTab === 'templates' ? 'active' : ''}" onclick="switchAutoSubTab('templates', this)">Templates</button>
      </div>

      <div class="automation-cards-list" id="automation-rules-list">
        ${bodyHtml}
      </div>

      <div id="automation-editor-view" style="display: none; margin-top: 10px;"></div>
    </div>
  `;
}

function renderRulesListHtml(rules) {
  if (!rules || rules.length === 0) {
    return `
      <div class="sb-empty-state">
        No items in this tab yet. Click <strong>+ Create Automation</strong> or pick a preset from <strong>Templates</strong>.
      </div>
    `;
  }
  return rules.map(r => {
    const isOn = Boolean(r.enabled);
    const actCount = Array.isArray(r.actions) ? r.actions.length : 0;
    const typeLabel = r.trigger_type || 'RULE';
    return `
      <div class="automation-rule-card">
        <div class="auto-rule-left">
          <div class="auto-rule-icon">${getRuleIcon(r.name, typeLabel)}</div>
          <div class="auto-rule-info">
            <div class="auto-rule-name">${escapeHtml(r.name)}</div>
            <div class="auto-rule-desc">
              ${escapeHtml(r.description || 'Smart Automation')}
              <span style="color: #38bdf8; margin-left: 8px; font-size: 11px;">• ${escapeHtml(typeLabel)} • ${actCount} action${actCount === 1 ? '' : 's'}</span>
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 10px;">
          <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 10px;" title="Run Now" onclick="triggerAutomationRule(${r.id})">▶ Run</button>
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
  }).join('');
}

function renderTemplatesGrid() {
  return `
    <div class="sc-grid">
      ${READY_TEMPLATES.map((tpl, idx) => `
        <div class="sc-card">
          <div class="sc-card-icon">${tpl.icon}</div>
          <div class="sc-card-title">${escapeHtml(tpl.name)}</div>
          <div class="sc-card-desc">${escapeHtml(tpl.desc)}</div>
          <button class="sc-run-btn" onclick="applyAutomationTemplate(${idx})">+ Use Template</button>
        </div>
      `).join('')}
    </div>
  `;
}

function switchAutoSubTab(tab) {
  currentAutoSubTab = tab;
  const container = document.getElementById('content-area');
  if (container) renderAutomationView(container);
}

async function applyAutomationTemplate(idx) {
  const tpl = READY_TEMPLATES[idx];
  if (!tpl) return;

  const actions = [];
  for (const r of cachedAutoRelays) {
    const text = `${r.name || ''} ${r.function || ''}`.toLowerCase();
    if (tpl.actionType === 'all_lights_off' && (text.includes('light') || text.includes('bulb') || text.includes('lamp'))) {
      actions.push({ node_id: r.node_id, channel_id: r.channel_id, state: false });
    } else if (tpl.actionType === 'all_sockets_off' && (text.includes('socket') || text.includes('plug') || text.includes('geyser'))) {
      actions.push({ node_id: r.node_id, channel_id: r.channel_id, state: false });
    } else if (tpl.actionType === 'evening_morning_lights' && (text.includes('porch') || text.includes('corridor') || text.includes('veranda') || text.includes('balcony') || text.includes('night') || text.includes('bulb') || text.includes('light'))) {
      actions.push({ node_id: r.node_id, channel_id: r.channel_id, state: true });
    } else if (tpl.actionType === 'morning_sockets_window' && (text.includes('geyser') || text.includes('pump') || text.includes('socket'))) {
      actions.push({ node_id: r.node_id, channel_id: r.channel_id, state: true });
    }
  }

  try {
    await fetchWithAuth(`${API_BASE}/automations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: tpl.name,
        description: tpl.desc,
        trigger_type: tpl.trigger_type,
        conditions: [tpl.condition],
        actions,
        enabled: true
      })
    });
    currentAutoSubTab = tpl.trigger_type === 'SCHEDULED' ? 'schedules' : 'automations';
    showToast(`Template "${tpl.name}" added`, 'success');
    await loadAutomation();
  } catch (err) {
    showToast('Failed to add template: ' + err.message, 'error');
  }
}

async function triggerAutomationRule(id) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/automations/${id}/trigger`, { method: 'POST' });
    const data = await res.json();
    showToast(data.message || 'Automation executed', data.success ? 'success' : 'error');
  } catch (err) {
    showToast('Trigger failed: ' + err.message, 'error');
  }
}

async function toggleAutomationRuleState(id, enabled) {
  try {
    await fetchWithAuth(`${API_BASE}/automations/${id}/toggle`, { method: 'POST' });
    const rule = cachedAutomationsList.find(r => Number(r.id) === Number(id));
    if (rule) rule.enabled = enabled ? 1 : 0;
  } catch (e) {
    console.error('Toggle rule failed:', e);
  }
}

function buildActionRowHtml(selectedNodeCh = '', selectedState = 'true', delaySec = 0) {
  const relayOptions = cachedAutoRelays.map(r => {
    const key = `${r.node_id}:${r.channel_id}`;
    const label = `${r.name || 'CH' + r.channel_id} (${r.room || 'General'})`;
    return `<option value="${escapeHtml(key)}" ${key === selectedNodeCh ? 'selected' : ''}>${escapeHtml(label)}</option>`;
  }).join('');
  const roomOptions = cachedAutoRooms.map(rm => {
    const key = `ROOM:${rm.name}`;
    return `<option value="${escapeHtml(key)}" ${key === selectedNodeCh ? 'selected' : ''}>🏠 Entire Room: ${escapeHtml(rm.name)}</option>`;
  }).join('');
  const hrs = Math.floor(Number(delaySec || 0) / 3600);
  const mins = Math.floor((Number(delaySec || 0) % 3600) / 60);

  return `
    <div class="auto-item-row auto-action-item" style="flex-wrap: wrap; gap: 6px;">
      <span style="font-size: 16px;">⚡</span>
      <select class="auto-select auto-act-target" style="flex: 1; min-width: 170px; padding: 6px 8px;">
        ${relayOptions}
        ${roomOptions}
      </select>
      <select class="auto-select auto-act-state" style="padding: 6px 8px;">
        <option value="true" ${selectedState === 'true' ? 'selected' : ''}>Turn ON</option>
        <option value="false" ${selectedState === 'false' ? 'selected' : ''}>Turn OFF</option>
      </select>
      <div class="auto-delay-pill" title="Optional delay held in Relay Server Pending Tasks">
        <span>After</span>
        <input type="number" class="auto-input auto-act-hrs" min="0" max="48" value="${hrs}" style="width: 44px; padding: 3px 4px;">
        <span>h</span>
        <input type="number" class="auto-input auto-act-mins" min="0" max="59" value="${mins}" style="width: 44px; padding: 3px 4px;">
        <span>m</span>
      </div>
      <button class="action-btn delete-btn" style="padding: 2px 6px;" onclick="this.closest('.auto-item-row').remove()">🗑️</button>
    </div>
  `;
}

function addAutomationActionRow() {
  const container = document.getElementById('actions-container');
  if (container) container.insertAdjacentHTML('beforeend', buildActionRowHtml());
}

function onAutoCondTypeChange() {
  const typ = document.getElementById('auto-cond-type')?.value || 'time';
  const relayWrap = document.getElementById('auto-cond-relay-wrap');
  const valWrap = document.getElementById('auto-cond-val-wrap');
  const timerWrap = document.getElementById('auto-cond-timer-wrap');
  const windowWrap = document.getElementById('auto-cond-window-wrap');
  const winHint = document.getElementById('auto-window-action-hint');
  if (relayWrap) relayWrap.style.display = (typ === 'relay_on' || typ === 'relay_off') ? 'block' : 'none';
  if (valWrap) valWrap.style.display = (typ === 'time' || typ === 'voltage') ? 'block' : 'none';
  if (timerWrap) timerWrap.style.display = typ === 'timer' ? 'flex' : 'none';
  if (windowWrap) windowWrap.style.display = typ === 'time_window' ? 'flex' : 'none';
  if (winHint) winHint.style.display = typ === 'time_window' ? 'block' : 'none';
  document.querySelectorAll('.auto-act-state').forEach(el => {
    el.style.display = typ === 'time_window' ? 'none' : '';
  });
  const modeEl = document.getElementById('auto-editor-mode');
  if (modeEl && typ === 'time_window') modeEl.value = 'SCHEDULED';
}

function setAutoWindowPreset(onTime, offTime) {
  const onEl = document.getElementById('auto-cond-on-time');
  const offEl = document.getElementById('auto-cond-off-time');
  if (onEl) onEl.value = onTime;
  if (offEl) offEl.value = offTime;
}

function openAutomationEditor(ruleId = null) {
  editingAutomationId = ruleId;
  const existing = ruleId ? cachedAutomationsList.find(r => Number(r.id) === Number(ruleId)) : null;
  const listEl = document.getElementById('automation-rules-list');
  const editorEl = document.getElementById('automation-editor-view');
  if (listEl) listEl.style.display = 'none';
  if (!editorEl) return;

  const existingCond = Array.isArray(existing?.conditions) && existing.conditions[0] ? existing.conditions[0] : { type: 'time_window', on_time: '18:30', off_time: '06:30', days: [] };
  const existingActs = Array.isArray(existing?.actions) && existing.actions.length > 0
    ? existing.actions
    : [null];
  const existingRelayKey = existingCond.node_id ? `${existingCond.node_id}:${existingCond.channel_id}` : '';
  const condDelaySec = Number(existingCond.delay_sec || 0);
  const cType = existingCond.type || 'time_window';
  const existingDays = Array.isArray(existingCond.days) ? existingCond.days.map(d => String(d).toLowerCase()) : [];
  const WEEK_DAYS = [
    { id: 'sun', lbl: 'Sun' },
    { id: 'mon', lbl: 'Mon' },
    { id: 'tue', lbl: 'Tue' },
    { id: 'wed', lbl: 'Wed' },
    { id: 'thu', lbl: 'Thu' },
    { id: 'fri', lbl: 'Fri' },
    { id: 'sat', lbl: 'Sat' }
  ];

  editorEl.style.display = 'block';
  editorEl.innerHTML = `
    <div class="auto-editor-box">
      <div style="display: flex; align-items: center; gap: 10px; cursor: pointer;" onclick="closeAutomationEditor()">
        <span style="font-size: 18px; color: #38bdf8;">←</span>
        <h3 style="margin: 0; font-size: 17px; font-weight: 700; color: #ffffff;">
          ${ruleId ? 'Edit Automation' : 'Create Automation / Evening-Morning Schedule'}
        </h3>
      </div>

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 14px;">
        <div>
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Automation Name</label>
          <input type="text" id="auto-editor-name" class="auto-input" style="width: 100%; font-size: 13.5px;" value="${escapeHtml(existing?.name || 'Porch Evening ON → Morning OFF')}">
        </div>
        <div>
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Mode</label>
          <select id="auto-editor-mode" class="auto-select" style="width: 100%; font-size: 13.5px;">
            <option value="RULE" ${existing?.trigger_type === 'RULE' ? 'selected' : ''}>Rule (Condition → Action) ⚡</option>
            <option value="SCHEDULED" ${(!existing || existing?.trigger_type === 'SCHEDULED') ? 'selected' : ''}>Schedule (Time-Based) ⏱️</option>
            <option value="TIMER" ${existing?.trigger_type === 'TIMER' ? 'selected' : ''}>Countdown Timer (Queue Task) ⏳</option>
            <option value="SCENE" ${existing?.trigger_type === 'SCENE' ? 'selected' : ''}>Scene (One-Tap Preset) 🎬</option>
          </select>
        </div>
      </div>

      <div class="auto-editor-row">
        <div class="auto-section-card condition-card">
          <div class="auto-section-header"><span>★</span> IF (Trigger / Schedule Window)</div>
          <div id="conditions-container" style="display: flex; flex-direction: column; gap: 10px;">
            <div class="auto-item-row" style="flex-wrap: wrap; gap: 8px;">
              <select id="auto-cond-type" class="auto-select" style="padding: 6px 8px; flex: 1;" onchange="window.onAutoCondTypeChange()">
                <option value="time_window" ${cType === 'time_window' ? 'selected' : ''}>🌇 Evening ON → Morning OFF (Schedule Window)</option>
                <option value="time" ${cType === 'time' ? 'selected' : ''}>🕒 Daily Clock Time (Single HH:MM)</option>
                <option value="timer" ${cType === 'timer' ? 'selected' : ''}>⏳ Countdown Timer (In Xh Ym)</option>
                <option value="relay_on" ${cType === 'relay_on' ? 'selected' : ''}>💡 When Relay Turns ON</option>
                <option value="relay_off" ${cType === 'relay_off' ? 'selected' : ''}>🌑 When Relay Turns OFF</option>
                <option value="motion" ${cType === 'motion' ? 'selected' : ''}>🏃 Motion / PIR Detected</option>
                <option value="voltage" ${cType === 'voltage' ? 'selected' : ''}>⚡ Mains Voltage &gt;</option>
                <option value="manual" ${cType === 'manual' ? 'selected' : ''}>👆 Manual 1-Tap</option>
              </select>

              <div id="auto-cond-val-wrap" style="display: ${(cType === 'time' || cType === 'voltage') ? 'block' : 'none'}; flex: 1;">
                <input type="text" id="auto-cond-value" class="auto-input" style="padding: 6px 8px; width: 100%;" value="${escapeHtml(existingCond.value || '22:30')}" placeholder="e.g. 22:30 or 265">
              </div>
            </div>

            <div id="auto-cond-window-wrap" style="display: ${cType === 'time_window' ? 'flex' : 'none'}; flex-direction: column; gap: 10px; padding: 10px; border-radius: 10px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25);">
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div>
                  <label style="font-size: 11px; color: #fbbf24; font-weight: 700; display: block; margin-bottom: 4px;">🌇 Switch ON Time (Evening)</label>
                  <input type="time" id="auto-cond-on-time" class="auto-input" style="width: 100%; padding: 6px 8px;" value="${escapeHtml(existingCond.on_time || '18:30')}">
                </div>
                <div>
                  <label style="font-size: 11px; color: #7dd3fc; font-weight: 700; display: block; margin-bottom: 4px;">🌅 Switch OFF Time (Morning)</label>
                  <input type="time" id="auto-cond-off-time" class="auto-input" style="width: 100%; padding: 6px 8px;" value="${escapeHtml(existingCond.off_time || '06:30')}">
                </div>
              </div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">
                <span style="font-size: 10.5px; color: #94a3b8;">Presets:</span>
                <button type="button" class="task-preset-chip" onclick="window.setAutoWindowPreset('18:30','06:30')">6:30 PM → 6:30 AM</button>
                <button type="button" class="task-preset-chip" onclick="window.setAutoWindowPreset('19:00','06:00')">7:00 PM → 6:00 AM</button>
                <button type="button" class="task-preset-chip" onclick="window.setAutoWindowPreset('06:00','07:00')">6:00 AM → 7:00 AM</button>
              </div>
              <div>
                <div style="font-size: 10.5px; color: #94a3b8; margin-bottom: 5px;">Repeat Days (leave all unchecked for Every Day):</div>
                <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                  ${WEEK_DAYS.map(d => `
                    <label class="auto-day-chip">
                      <input type="checkbox" class="auto-cond-day" value="${d.id}" ${existingDays.includes(d.id) ? 'checked' : ''}>
                      <span>${d.lbl}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
            </div>

            <div id="auto-cond-relay-wrap" style="display: ${(cType === 'relay_on' || cType === 'relay_off') ? 'block' : 'none'};">
              <label style="font-size: 11px; color: #94a3b8; display: block; margin-bottom: 4px;">Watch Which Switch?</label>
              <select id="auto-cond-relay" class="auto-select" style="width: 100%; padding: 6px 8px;">
                ${cachedAutoRelays.map(r => {
                  const key = `${r.node_id}:${r.channel_id}`;
                  return `<option value="${escapeHtml(key)}" ${key === existingRelayKey ? 'selected' : ''}>${escapeHtml(r.name || 'CH' + r.channel_id)} (${escapeHtml(r.room || 'General')})</option>`;
                }).join('')}
              </select>
            </div>

            <div id="auto-cond-timer-wrap" style="display: ${cType === 'timer' ? 'flex' : 'none'}; align-items: center; gap: 8px;">
              <span style="font-size: 12px; color: #94a3b8;">Trigger after:</span>
              <input type="number" id="auto-cond-hrs" min="0" max="48" value="${Math.floor(condDelaySec / 3600) || 1}" class="auto-input" style="width: 58px; padding: 5px;"> <span style="font-size: 11px; color: #94a3b8;">hr</span>
              <input type="number" id="auto-cond-mins" min="0" max="59" value="${Math.floor((condDelaySec % 3600) / 60) || 44}" class="auto-input" style="width: 58px; padding: 5px;"> <span style="font-size: 11px; color: #94a3b8;">min</span>
            </div>
          </div>
        </div>

        <div class="auto-section-card action-card">
          <div class="auto-section-header"><span>★</span> THEN (Target Switches / Rooms)</div>
          <div id="auto-window-action-hint" style="display: ${cType === 'time_window' ? 'block' : 'none'}; font-size: 11px; color: #fbbf24; margin-bottom: 8px; padding: 6px 9px; border-radius: 7px; background: rgba(245, 158, 11, 0.1);">
            Selected switches turn <strong>ON</strong> at Evening Time and <strong>OFF</strong> at Morning Time automatically (with auto-retry on failure).
          </div>
          <div id="actions-container" style="display: flex; flex-direction: column; gap: 8px;">
            ${existingActs.map(a => {
              if (!a) return buildActionRowHtml();
              const targetKey = a.room ? `ROOM:${a.room}` : `${a.node_id || a.nodeId}:${a.channel_id || a.channelId}`;
              return buildActionRowHtml(targetKey, String(Boolean(a.state)), Number(a.delay_sec || 0));
            }).join('')}
          </div>
          <button class="btn-action-neutral" style="font-size: 11.5px; padding: 6px 12px; align-self: flex-start; margin-top: 4px;" onclick="window.addAutomationActionRow()">
            + Add Switch / Room
          </button>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 14px;">
        <button class="btn-action-neutral" onclick="closeAutomationEditor()">Cancel</button>
        <button class="btn-add-primary" onclick="saveAutomationRuleFromEditor()">★ Save Schedule / Rule</button>
      </div>
    </div>
  `;
  onAutoCondTypeChange();
}

function closeAutomationEditor() {
  const listEl = document.getElementById('automation-rules-list');
  const editorEl = document.getElementById('automation-editor-view');
  if (listEl) listEl.style.display = 'flex';
  if (editorEl) editorEl.style.display = 'none';
}

async function saveAutomationRuleFromEditor() {
  const name = document.getElementById('auto-editor-name')?.value.trim() || 'Smart Rule';
  const trigger_type = document.getElementById('auto-editor-mode')?.value || 'RULE';
  const condType = document.getElementById('auto-cond-type')?.value || 'time';
  const condVal = document.getElementById('auto-cond-value')?.value.trim() || '';

  const condObj = { type: condType, value: condVal };
  let descCond = `${condType}: ${condVal}`;
  if (condType === 'time_window') {
    const onTime = document.getElementById('auto-cond-on-time')?.value || '18:30';
    const offTime = document.getElementById('auto-cond-off-time')?.value || '06:30';
    const days = Array.from(document.querySelectorAll('.auto-cond-day:checked')).map(el => el.value);
    condObj.on_time = onTime;
    condObj.off_time = offTime;
    condObj.days = days;
    condObj.value = `${onTime}-${offTime}`;
    const dayTxt = days.length === 0 ? 'Every Day' : days.map(d => d.toUpperCase()).join(',');
    descCond = `🌇 ON ${onTime} • 🌅 OFF ${offTime} (${dayTxt})`;
  } else if (condType === 'time') {
    descCond = `At ${condVal}`;
  } else if (condType === 'relay_on' || condType === 'relay_off') {
    const rKey = document.getElementById('auto-cond-relay')?.value || '';
    const [rNode, rCh] = rKey.split(':');
    condObj.node_id = rNode;
    condObj.channel_id = Number(rCh);
    condObj.value = rKey;
    descCond = `When CH${rCh} turns ${condType === 'relay_on' ? 'ON' : 'OFF'}`;
  } else if (condType === 'timer') {
    const h = Number(document.getElementById('auto-cond-hrs')?.value || 0);
    const m = Number(document.getElementById('auto-cond-mins')?.value || 0);
    const totalSec = h * 3600 + m * 60;
    condObj.delay_sec = totalSec;
    condObj.value = String(totalSec);
    descCond = `In ${h > 0 ? h + 'h ' : ''}${m}m`;
  } else if (condType === 'motion') {
    descCond = 'If Motion Detected';
  }

  const actions = [];
  document.querySelectorAll('.auto-action-item').forEach(row => {
    const target = row.querySelector('.auto-act-target')?.value || '';
    const stateVal = row.querySelector('.auto-act-state')?.value === 'true';
    const hrs = Number(row.querySelector('.auto-act-hrs')?.value || 0);
    const mins = Number(row.querySelector('.auto-act-mins')?.value || 0);
    const delay_sec = Math.max(0, hrs * 3600 + mins * 60);
    if (target.startsWith('ROOM:')) {
      actions.push({ room: target.slice(5), state: stateVal, delay_sec });
    } else if (target.includes(':')) {
      const [node_id, chStr] = target.split(':');
      actions.push({ node_id, channel_id: Number(chStr), state: stateVal, delay_sec });
    }
  });

  const description = `${descCond} → ${actions.length} action(s)`;
  const url = editingAutomationId ? `${API_BASE}/automations/${editingAutomationId}` : `${API_BASE}/automations`;
  const method = editingAutomationId ? 'PUT' : 'POST';

  try {
    const res = await fetchWithAuth(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        description,
        trigger_type,
        conditions: [condObj],
        actions,
        enabled: true
      })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Save failed');
    if (data.scheduled > 0) {
      showToast(`"${name}" saved & queued ${data.scheduled} pending task(s)!`, 'success');
      if (typeof window.refreshPendingTasksBadge === 'function') window.refreshPendingTasksBadge();
    } else {
      showToast(`Automation "${name}" saved`, 'success');
    }
    closeAutomationEditor();
    await loadAutomation();
  } catch (e) {
    showToast('Save automation failed: ' + e.message, 'error');
  }
}

async function syncPinsWithHardware(nodeId) {
  try {
    const url = nodeId ? `${API_BASE}/nodes/${nodeId}/sync-pins` : `${API_BASE}/relays/sync`;
    const res = await fetchWithAuth(url, { method: 'POST' });
    const data = await res.json();
    if (data.success || data.status === 'ok') {
      const msg = data.message || (data.count ? `Synchronized ${data.count} pins from hardware node` : 'Hardware pin synchronization complete');
      showToast(msg, 'success');
      if (state.currentView === 'relays' && typeof window.loadRelays === 'function') window.loadRelays();
      else if (state.currentView === 'sensors' && typeof window.loadSensors === 'function') window.loadSensors();
      else if (state.currentView === 'nodes' && typeof window.loadNodes === 'function') window.loadNodes();
      else if (state.currentView === 'rooms-homes' && typeof window.loadRoomsAndHomes === 'function') window.loadRoomsAndHomes();
    } else {
      showToast(`Sync failed: ${data.error || data.message || 'Unknown error'}`, 'error');
    }
  } catch (err) {
    showToast(`Sync request error: ${err.message}`, 'error');
  }
}

async function broadcastRelays(targetState) {
  await fetchWithAuth(`${API_BASE}/relays/broadcast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'setState', state: targetState })
  });
  if (typeof window.loadRelays === 'function') window.loadRelays();
}

async function restartNode(nodeId) {
  if (!confirm(`Reboot node ${nodeId}?`)) return;
  await fetchWithAuth(`${API_BASE}/nodes/${nodeId}/restart`, { method: 'POST' });
  showToast('Reboot command sent.', 'info');
}

async function deleteNode(nodeId) {
  if (!confirm(`Permanently remove ${nodeId} from fleet?`)) return;
  await fetchWithAuth(`${API_BASE}/nodes/${nodeId}`, { method: 'DELETE' });
  if (typeof window.loadNodes === 'function') window.loadNodes();
}

async function toggleAutomationRule(id) {
  await fetchWithAuth(`${API_BASE}/automations/${id}/toggle`, { method: 'POST' });
}

async function deleteAutomationRule(id) {
  if (!confirm('Delete this automation rule?')) return;
  await fetchWithAuth(`${API_BASE}/automations/${id}`, { method: 'DELETE' });
  loadAutomation();
}

export {
  addAutomationActionRow,
  applyAutomationTemplate,
  broadcastRelays,
  closeAutomationEditor,
  deleteAutomationRule,
  deleteNode,
  loadAutomation,
  openAutomationEditor,
  onAutoCondTypeChange,
  setAutoWindowPreset,
  restartNode,
  saveAutomationRuleFromEditor,
  switchAutoSubTab,
  syncPinsWithHardware,
  toggleAutomationRule,
  toggleAutomationRuleState,
  triggerAutomationRule
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    addAutomationActionRow,
    applyAutomationTemplate,
    broadcastRelays,
    closeAutomationEditor,
    deleteAutomationRule,
    deleteNode,
    loadAutomation,
    openAutomationEditor,
    onAutoCondTypeChange,
    setAutoWindowPreset,
    restartNode,
    saveAutomationRuleFromEditor,
    switchAutoSubTab,
    syncPinsWithHardware,
    toggleAutomationRule,
    toggleAutomationRuleState,
    triggerAutomationRule
  });
}
