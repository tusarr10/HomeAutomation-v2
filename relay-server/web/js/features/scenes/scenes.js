/**
 * Feature: DEDICATED SCENES MANAGER
 * Multi-room and whole-home 1-tap presets stored in SQLite automations (trigger_type='SCENE')
 * plus quick access to per-room saved scenes.
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal } from '../../shared/modal.js';
import { escapeHtml } from '../../shared/formatters.js';
import { isSensorChannel, getRoomRelays } from '../rooms-homes/room-classifier.js';
import { getRoomScenes, executeRoomScene } from '../rooms-homes/room-scenes.js';
import { renderUiSvg } from '../../utils/icons.js';

let cachedScenesList = [];
let cachedScenesRelays = [];
let cachedScenesRooms = [];

export async function loadScenes() {
  const container = document.getElementById('content-area');
  if (!container) return;

  try {
    const [autoRes, roomsRes, relaysRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/automations`),
      fetchWithAuth(`${API_BASE}/rooms`),
      fetchWithAuth(`${API_BASE}/relays`)
    ]);

    const autos = await autoRes.json();
    const roomsData = await roomsRes.json();
    const relaysData = await relaysRes.json();

    const allAutos = Array.isArray(autos) ? autos : [];
    cachedScenesList = allAutos.filter(a => String(a.trigger_type || '').toUpperCase() === 'SCENE');
    cachedScenesRooms = roomsData.rooms || [];
    cachedScenesRelays = Array.isArray(relaysData) ? relaysData : (relaysData.relays || []);
    state.cachedRoomsList = cachedScenesRooms;
    state.cachedRelaysList = cachedScenesRelays;

    renderScenesView();
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading Scenes: ${escapeHtml(err.message)}</div>`;
  }
}

export function renderScenesView() {
  const container = document.getElementById('content-area');
  if (!container) return;

  const actuators = cachedScenesRelays.filter(r => !isSensorChannel(r));
  const canEdit = typeof window.canUserEditOrManage === 'function' ? window.canUserEditOrManage() : true;

  container.innerHTML = `
    <div class="scenes-view-wrap">
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">✨ Smart Home Scenes</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">${canEdit ? 'One-tap presets, timed delays, relay triggers, and sensor actions' : 'One-tap room & whole-home scenes ready to play'}</p>
        </div>
        ${canEdit ? `
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="btn btn-secondary" onclick="switchView('tasks')">${renderUiSvg('tasks', 14)} Pending Tasks</button>
            <button class="btn-add-primary" onclick="window.openCreateGlobalSceneModal()">
              <span>+ Create Timed Scene</span>
            </button>
          </div>
        ` : ''}
      </div>

      <!-- Whole-Home Quick Presets -->
      <div class="sc-section-title">🏠 Whole-Home Quick Presets</div>
      <div class="sc-grid">
        <div class="sc-card sc-preset" onclick="window.runQuickHomePreset('morning')">
          <div class="sc-card-icon" style="color: #fbbf24;">${renderUiSvg('bulb', 26)}</div>
          <div class="sc-card-title">Good Morning</div>
          <div class="sc-card-desc">Common & kitchen lights ON, turn off bedroom night lamps</div>
          <button class="sc-run-btn">▶ Run Preset</button>
        </div>
        <div class="sc-card sc-preset" onclick="window.runQuickHomePreset('night')">
          <div class="sc-card-icon" style="color: #818cf8;">${renderUiSvg('moon', 26)}</div>
          <div class="sc-card-title">Goodnight Mode</div>
          <div class="sc-card-desc">Turn OFF all lights & media across home, keep fans ON</div>
          <button class="sc-run-btn">▶ Run Preset</button>
        </div>
        <div class="sc-card sc-preset" onclick="window.runQuickHomePreset('away')">
          <div class="sc-card-icon" style="color: #f87171;">${renderUiSvg('power', 26)}</div>
          <div class="sc-card-title">Away / Lockup</div>
          <div class="sc-card-desc">Turn OFF all switches across all rooms (${actuators.length} switches)</div>
          <button class="sc-run-btn sc-btn-danger">⏻ All OFF</button>
        </div>
      </div>

      <!-- Custom Saved Multi-Room Scenes (SQLite) -->
      <div class="sc-section-title" style="margin-top: 20px;">${renderUiSvg('sparkles', 15)} Custom Scenes (${cachedScenesList.length})</div>
      <div class="sc-grid">
        ${cachedScenesList.length === 0 ? `
          <div class="sb-empty-state" style="grid-column: 1 / -1;">
            No custom scenes saved yet. Click <strong>+ Create Scene</strong> to combine any switches across any rooms into one button.
          </div>
        ` : cachedScenesList.map(sc => {
          const actCount = Array.isArray(sc.actions) ? sc.actions.length : 0;
          return `
            <div class="sc-card">
              <div class="sc-card-top">
                <div class="sc-card-icon" style="color: #38bdf8;">${renderUiSvg('movie', 24)}</div>
                <div class="sc-card-meta">Runs: ${sc.execution_count || 0}</div>
              </div>
              <div class="sc-card-title">${escapeHtml(sc.name)}</div>
              <div class="sc-card-desc">${escapeHtml(sc.description || `${actCount} switch actions configured`)}</div>
              <div class="sc-card-actions">
                <button class="sc-run-btn" onclick="window.triggerSavedScene(${sc.id})">▶ Activate</button>
                ${canEdit ? `<button class="action-btn delete-btn" title="Delete Scene" onclick="window.deleteSavedScene(${sc.id})">🗑️</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Per-Room Scenes Overview -->
      <div class="sc-section-title" style="margin-top: 22px;">🛋️ Room Scenes</div>
      <div class="sc-rooms-list">
        ${cachedScenesRooms.map(room => {
          const roomRelays = getRoomRelays(room, cachedScenesRelays, []);
          const roomScenes = getRoomScenes(room, roomRelays);
          if (roomScenes.length === 0) return '';
          return `
            <div class="sc-room-row">
              <div class="sc-room-row-name">🚪 ${escapeHtml(room.name)}</div>
              <div class="sb-scenes-list">
                ${roomScenes.map(rs => `
                  <button class="sb-scene-chip" onclick="window.runRoomSceneFromTab(${room.id}, '${escapeHtml(rs.id)}')">
                    <span>${escapeHtml(rs.icon || '✨')}</span>
                    <span>${escapeHtml(rs.name)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

export async function runQuickHomePreset(mode) {
  const actuators = cachedScenesRelays.filter(r => !isSensorChannel(r));
  let count = 0;
  for (const r of actuators) {
    const text = `${r.name || ''} ${r.function || ''}`.toLowerCase();
    let targetState = null;
    if (mode === 'away') {
      targetState = false;
    } else if (mode === 'night') {
      targetState = text.includes('fan');
    } else if (mode === 'morning') {
      if (text.includes('lamp') || text.includes('night')) targetState = false;
      else if (text.includes('light') || text.includes('bulb')) targetState = true;
    }
    if (targetState !== null && typeof window.setRelayDirectState === 'function') {
      await window.setRelayDirectState(r.node_id, r.channel_id, targetState);
      count++;
    }
  }
  showToast(`Home preset "${mode}" applied across ${count} switches`, 'success');
}

export async function triggerSavedScene(id) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/automations/${id}/trigger`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || 'Scene triggered!', 'success');
      await loadScenes();
    } else {
      showToast(data.error || 'Scene failed', 'error');
    }
  } catch (err) {
    showToast('Error triggering scene: ' + err.message, 'error');
  }
}

export async function deleteSavedScene(id) {
  if (!confirm('Delete this saved scene?')) return;
  try {
    await fetchWithAuth(`${API_BASE}/automations/${id}`, { method: 'DELETE' });
    showToast('Scene deleted', 'success');
    await loadScenes();
  } catch (err) {
    showToast('Failed to delete scene: ' + err.message, 'error');
  }
}

export function onGlobalSceneTriggerChange() {
  const mode = document.getElementById('gs-trigger-mode')?.value || 'manual';
  const timerBox = document.getElementById('gs-trig-timer-wrap');
  const clockBox = document.getElementById('gs-trig-clock-wrap');
  const winBox = document.getElementById('gs-trig-window-wrap');
  const relayBox = document.getElementById('gs-trig-relay-wrap');
  const sensorBox = document.getElementById('gs-trig-sensor-wrap');
  if (timerBox) timerBox.style.display = mode === 'timer' ? 'flex' : 'none';
  if (clockBox) clockBox.style.display = mode === 'time' ? 'block' : 'none';
  if (winBox) winBox.style.display = mode === 'time_window' ? 'flex' : 'none';
  if (relayBox) relayBox.style.display = (mode === 'relay_on' || mode === 'relay_off') ? 'block' : 'none';
  if (sensorBox) sensorBox.style.display = (mode === 'voltage' || mode === 'motion') ? 'flex' : 'none';
}

export function onSceneRowDelayChange(idx, val) {
  const cust = document.querySelector(`.gs-delay-custom[data-idx="${idx}"]`);
  if (cust) cust.style.display = val === 'custom' ? 'inline-block' : 'none';
}

export function openCreateGlobalSceneModal() {
  const actuators = cachedScenesRelays.filter(r => !isSensorChannel(r));
  const html = `
    <div class="modal-content" style="max-width: 640px; width: 95%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 22px;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 14px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">✨ Create Scene / Timed Trigger</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Scene Name *</label>
          <input type="text" id="gs-name" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Movie Night, Pump 44m Auto-OFF">
        </div>
        <div class="form-group">
          <label class="settings-field-label">When to Run (Trigger / Timer)</label>
          <select id="gs-trigger-mode" class="filter-select-enhanced" style="width: 100%;" onchange="window.onGlobalSceneTriggerChange()">
            <option value="manual" selected>👆 Manual 1-Tap Scene (Run anytime)</option>
            <option value="time_window">🌇 Evening ON → 🌅 Morning OFF (Night Window)</option>
            <option value="timer">⏳ Countdown Timer (Queue in Pending Tasks now)</option>
            <option value="time">🕒 Daily at Clock Time (HH:MM)</option>
            <option value="relay_on">💡 When Light / Relay Turns ON</option>
            <option value="relay_off">🌑 When Light / Relay Turns OFF</option>
            <option value="motion">🏃 If Motion Sensor Detects</option>
            <option value="voltage">⚡ If Mains Voltage Exceeds Limit</option>
          </select>
        </div>
      </div>

      <!-- Conditional Trigger Inputs -->
      <div id="gs-trig-timer-wrap" style="display: none; gap: 10px; align-items: center; margin-bottom: 12px; padding: 10px; border-radius: 10px; background: rgba(56, 189, 248, 0.08); border: 1px solid rgba(56, 189, 248, 0.25);">
        <span style="font-size: 12px; color: #7dd3fc; font-weight: 600;">Run after:</span>
        <input type="number" id="gs-trig-hrs" min="0" max="48" value="1" class="auto-input" style="width: 64px; padding: 6px;"> <span style="font-size: 12px; color: #94a3b8;">hrs</span>
        <input type="number" id="gs-trig-mins" min="0" max="59" value="44" class="auto-input" style="width: 64px; padding: 6px;"> <span style="font-size: 12px; color: #94a3b8;">min</span>
      </div>

      <div id="gs-trig-clock-wrap" style="display: none; margin-bottom: 12px;">
        <label class="settings-field-label">Daily Clock Time (24h)</label>
        <input type="time" id="gs-trig-clock" class="auto-input" value="23:00" style="width: 180px; padding: 7px;">
      </div>

      <div id="gs-trig-window-wrap" style="display: none; gap: 10px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 12px; padding: 10px; border-radius: 10px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25);">
        <div>
          <label class="settings-field-label" style="color: #fbbf24;">🌇 Switch ON Time (Evening)</label>
          <input type="time" id="gs-win-on" class="auto-input" value="18:30" style="width: 135px; padding: 6px;">
        </div>
        <div>
          <label class="settings-field-label" style="color: #7dd3fc;">🌅 Switch OFF Time (Morning)</label>
          <input type="time" id="gs-win-off" class="auto-input" value="06:30" style="width: 135px; padding: 6px;">
        </div>
        <div>
          <label class="settings-field-label">Repeat</label>
          <select id="gs-win-days" class="filter-select-enhanced" style="padding: 6px 10px;">
            <option value="daily" selected>Every Day</option>
            <option value="weekdays">Weekdays (Mon–Fri)</option>
            <option value="weekends">Weekends (Sat–Sun)</option>
          </select>
        </div>
      </div>

      <div id="gs-trig-relay-wrap" style="display: none; margin-bottom: 12px;">
        <label class="settings-field-label">Trigger Source Switch (When this turns ON/OFF)</label>
        <select id="gs-trig-relay" class="filter-select-enhanced" style="width: 100%;">
          ${actuators.map(r => `
            <option value="${escapeHtml(r.node_id)}:${r.channel_id}">
              ${escapeHtml(r.name || 'CH' + r.channel_id)} (${escapeHtml(r.room || 'General')})
            </option>
          `).join('')}
        </select>
      </div>

      <div id="gs-trig-sensor-wrap" style="display: none; gap: 10px; align-items: center; margin-bottom: 12px;">
        <span style="font-size: 12px; color: #94a3b8;">Threshold / Condition:</span>
        <input type="number" id="gs-trig-sensor-val" class="auto-input" value="265" style="width: 110px; padding: 6px;" placeholder="Value (e.g. 265V)">
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Select Switches, States & Optional Delay</label>
        <div style="max-height: 250px; overflow-y: auto; border: 1px solid #1e293b; border-radius: 10px; padding: 8px; background: #090e1a; display: flex; flex-direction: column; gap: 6px;">
          ${actuators.map((r, i) => `
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 8px; border-radius: 8px; background: rgba(15, 23, 42, 0.7); flex-wrap: wrap;">
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; flex: 1; min-width: 170px; color: #e2e8f0; font-size: 12.5px;">
                <input type="checkbox" class="gs-chk" data-idx="${i}" data-node="${escapeHtml(r.node_id)}" data-ch="${r.channel_id}">
                <span>${escapeHtml(r.name || 'CH' + r.channel_id)}</span>
                <span style="color: #64748b; font-size: 11px;">(${escapeHtml(r.room || 'General')})</span>
              </label>
              <select class="filter-select-enhanced gs-state" data-idx="${i}" style="padding: 4px 8px; font-size: 11.5px;">
                <option value="true">Turn ON</option>
                <option value="false">Turn OFF</option>
              </select>
              <select class="filter-select-enhanced gs-delay" data-idx="${i}" onchange="window.onSceneRowDelayChange(${i}, this.value)" style="padding: 4px 8px; font-size: 11px;">
                <option value="0">Immediately</option>
                <option value="900">After 15m</option>
                <option value="1800">After 30m</option>
                <option value="2640">After 44m</option>
                <option value="3600">After 1h</option>
                <option value="6240">After 1h 44m</option>
                <option value="custom">Custom mins...</option>
              </select>
              <input type="number" class="auto-input gs-delay-custom" data-idx="${i}" min="1" placeholder="mins" style="display: none; width: 64px; padding: 4px 6px; font-size: 11px;">
            </div>
          `).join('')}
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="window.submitCreateGlobalScene()">Save Scene / Rule</button>
      </div>
    </div>
  `;
  openModal(html);
}

export async function submitCreateGlobalScene() {
  const name = document.getElementById('gs-name')?.value.trim();
  if (!name) {
    showToast('Please enter a scene name', 'error');
    return;
  }

  const mode = document.getElementById('gs-trigger-mode')?.value || 'manual';
  const actions = [];
  document.querySelectorAll('.gs-chk:checked').forEach(chk => {
    const idx = chk.getAttribute('data-idx');
    const sel = document.querySelector(`.gs-state[data-idx="${idx}"]`);
    const delSel = document.querySelector(`.gs-delay[data-idx="${idx}"]`);
    const custEl = document.querySelector(`.gs-delay-custom[data-idx="${idx}"]`);
    let delaySec = 0;
    if (delSel) {
      delaySec = delSel.value === 'custom' ? Math.max(0, Number(custEl?.value || 0) * 60) : Number(delSel.value || 0);
    }
    actions.push({
      node_id: chk.getAttribute('data-node'),
      channel_id: Number(chk.getAttribute('data-ch')),
      state: sel ? sel.value === 'true' : true,
      delay_sec: delaySec
    });
  });

  if (actions.length === 0) {
    showToast('Select at least one switch for the scene', 'error');
    return;
  }

  let trigger_type = 'SCENE';
  let conditions = [];
  let descExtra = `${actions.length} switch(es)`;

  if (mode === 'timer') {
    const hrs = Number(document.getElementById('gs-trig-hrs')?.value || 0);
    const mins = Number(document.getElementById('gs-trig-mins')?.value || 0);
    const totalSec = hrs * 3600 + mins * 60;
    if (totalSec <= 0) {
      showToast('Set a valid countdown duration (hours/minutes)', 'warning');
      return;
    }
    trigger_type = 'TIMER';
    conditions = [{ type: 'timer', delay_sec: totalSec }];
    descExtra = `Timer in ${hrs > 0 ? hrs + 'h ' : ''}${mins}m`;
  } else if (mode === 'time_window') {
    const onT = document.getElementById('gs-win-on')?.value || '18:30';
    const offT = document.getElementById('gs-win-off')?.value || '06:30';
    const daysMode = document.getElementById('gs-win-days')?.value || 'daily';
    const days = daysMode === 'daily' ? [] : [daysMode];
    trigger_type = 'SCHEDULED';
    conditions = [{ type: 'time_window', on_time: onT, off_time: offT, days }];
    descExtra = `🌇 ON ${onT} • 🌅 OFF ${offT} (${daysMode === 'daily' ? 'Every Day' : daysMode})`;
  } else if (mode === 'time') {
    const clk = document.getElementById('gs-trig-clock')?.value || '23:00';
    trigger_type = 'SCHEDULED';
    conditions = [{ type: 'time', value: clk }];
    descExtra = `Daily at ${clk}`;
  } else if (mode === 'relay_on' || mode === 'relay_off') {
    const relVal = document.getElementById('gs-trig-relay')?.value || '';
    const [rNode, rCh] = relVal.split(':');
    trigger_type = 'RULE';
    conditions = [{ type: mode, node_id: rNode, channel_id: Number(rCh) }];
    descExtra = `When CH${rCh} ${mode === 'relay_on' ? 'ON' : 'OFF'}`;
  } else if (mode === 'motion' || mode === 'voltage') {
    const val = document.getElementById('gs-trig-sensor-val')?.value || '265';
    trigger_type = 'RULE';
    conditions = [{ type: mode, op: 'gt', value: val }];
    descExtra = mode === 'motion' ? 'When Motion Detected' : `Voltage > ${val}`;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/automations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        description: `${descExtra} • ${actions.length} action(s)`,
        trigger_type,
        conditions,
        actions,
        enabled: true
      })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to create scene');
    closeModal();
    if (data.scheduled > 0) {
      showToast(`"${name}" queued ${data.scheduled} task(s) in Pending Tasks!`, 'success');
      if (typeof window.refreshPendingTasksBadge === 'function') window.refreshPendingTasksBadge();
    } else {
      showToast(`Scene "${name}" saved`, 'success');
    }
    await loadScenes();
  } catch (err) {
    showToast('Error saving scene: ' + err.message, 'error');
  }
}

export function bindScenesGlobals() {
  if (typeof window === 'undefined') return;
  Object.assign(window, {
    loadScenes,
    runQuickHomePreset,
    triggerSavedScene,
    deleteSavedScene,
    openCreateGlobalSceneModal,
    submitCreateGlobalScene,
    onGlobalSceneTriggerChange,
    onSceneRowDelayChange,
    runRoomSceneFromTab: async (roomId, sceneId) => {
      const room = cachedScenesRooms.find(r => Number(r.id) === Number(roomId));
      if (!room) return;
      const roomRelays = getRoomRelays(room, cachedScenesRelays, []);
      await executeRoomScene(room, roomRelays, sceneId);
    }
  });
}
