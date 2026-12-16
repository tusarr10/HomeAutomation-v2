/**
 * Feature: ROOM SCENES STRIP & PRESET MANAGER
 * Provides 1-tap Sleep / Movie / Leave presets and "+ Save as Scene" persisted in rooms.layout_json.
 */
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal } from '../../shared/modal.js';
import { escapeHtml } from '../../shared/formatters.js';
import { classifyRelayCategory, isSensorChannel, parseRoomLayout } from './room-classifier.js';
import { renderUiSvg } from '../../utils/icons.js';

export function buildDefaultRoomScenes(roomRelays = []) {
  const actuators = roomRelays.filter(r => !isSensorChannel(r));
  if (actuators.length === 0) return [];

  const sleepActions = actuators.map(r => {
    const cat = classifyRelayCategory(r);
    return { node_id: r.node_id, channel_id: r.channel_id, state: cat === 'fan' };
  });

  const movieActions = actuators.map(r => {
    const cat = classifyRelayCategory(r);
    return { node_id: r.node_id, channel_id: r.channel_id, state: cat === 'media' || cat === 'fan' };
  });

  const leaveActions = actuators.map(r => ({
    node_id: r.node_id,
    channel_id: r.channel_id,
    state: false
  }));

  return [
    { id: 'builtin_sleep', icon: '🌙', name: 'Sleep Mode', builtin: true, actions: sleepActions },
    { id: 'builtin_movie', icon: '🎬', name: 'Movie / TV', builtin: true, actions: movieActions },
    { id: 'builtin_leave', icon: '🚪', name: 'Leave Room', builtin: true, actions: leaveActions }
  ];
}

export function getRoomScenes(room, roomRelays = []) {
  const layout = parseRoomLayout(room);
  const custom = Array.isArray(layout.scenes) ? layout.scenes : [];
  const defaults = buildDefaultRoomScenes(roomRelays);
  // Allow user overrides of defaults by matching id or name
  const merged = [...defaults];
  for (const sc of custom) {
    const idx = merged.findIndex(d => d.id === sc.id || d.name.toLowerCase() === String(sc.name || '').toLowerCase());
    if (idx >= 0) merged[idx] = sc;
    else merged.push(sc);
  }
  return merged;
}

export function renderRoomScenesStrip(room, roomRelays = [], opts = {}) {
  const scenes = getRoomScenes(room, roomRelays);
  const canSaveScene = opts.allowEdit !== undefined
    ? Boolean(opts.allowEdit)
    : (typeof window.canUserEditOrManage === 'function' ? window.canUserEditOrManage() : true);
  return `
    <div class="sb-scenes-bar">
      <div class="sb-scenes-label">Scenes (${escapeHtml(room.name)}):</div>
      <div class="sb-scenes-list">
        ${scenes.map(sc => `
          <button class="sb-scene-chip" onclick="window.handleExecuteRoomScene(${room.id}, '${escapeHtml(sc.id)}')">
            <span class="sb-scene-icon">${renderUiSvg(sc.icon || 'sparkles', 14)}</span>
            <span>${escapeHtml(sc.name)}</span>
          </button>
        `).join('')}
        ${canSaveScene ? `
          <button class="sb-scene-chip sb-scene-add" onclick="window.openSaveRoomSceneModal(${room.id})">
            <span>+ Save as Scene</span>
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

export async function executeRoomScene(room, roomRelays, sceneId) {
  const scenes = getRoomScenes(room, roomRelays);
  const scene = scenes.find(s => String(s.id) === String(sceneId));
  if (!scene) return;

  const actions = Array.isArray(scene.actions) ? scene.actions : [];
  let immediate = 0;
  let scheduled = 0;

  for (const act of actions) {
    const delaySec = Number(act.delay_sec || 0);
    if (delaySec > 0) {
      try {
        await fetchWithAuth(`${API_BASE}/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: scene.name,
            source_type: 'SCENE',
            node_id: act.node_id,
            channel_id: act.channel_id,
            state: Boolean(act.state),
            delay_seconds: delaySec,
            max_attempts: 2,
            retry_delay_sec: 15,
            notify_on_fail: true
          })
        });
        scheduled++;
      } catch {}
    } else if (typeof window.setRelayDirectState === 'function') {
      await window.setRelayDirectState(act.node_id, act.channel_id, Boolean(act.state));
      immediate++;
    }
  }
  if (scheduled > 0 && typeof window.refreshPendingTasksBadge === 'function') {
    window.refreshPendingTasksBadge();
  }
  const msg = scheduled > 0
    ? `Scene "${scene.name}" applied (${immediate} now, ${scheduled} held in Pending Tasks)`
    : `Scene "${scene.name}" applied (${immediate} switches)`;
  showToast(msg, 'success');
}

export function openSaveRoomSceneModal(room, roomRelays) {
  const actuators = roomRelays.filter(r => !isSensorChannel(r));
  const summaryLines = actuators.map(r => {
    const isOn = Boolean(r.current_state);
    return `
      <div class="sb-scene-preview-row">
        <span>${escapeHtml(r.name || 'CH' + r.channel_id)}</span>
        <span class="${isOn ? 'on' : 'off'}">${isOn ? 'ON' : 'OFF'}</span>
      </div>
    `;
  }).join('');

  const html = `
    <div class="modal-content" style="max-width: 460px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 22px;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 14px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">✨ Save Current "${escapeHtml(room.name)}" State as Scene</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div style="display: grid; grid-template-columns: 90px 1fr; gap: 10px; margin-bottom: 14px;">
        <div class="form-group">
          <label class="settings-field-label">Icon</label>
          <select id="room-scene-icon" class="filter-select-enhanced" style="width: 100%;">
            <option value="🌙">🌙</option>
            <option value="☀️">☀️</option>
            <option value="🎬">🎬</option>
            <option value="📚">📚</option>
            <option value="🚪">🚪</option>
            <option value="🎉">🎉</option>
            <option value="✨" selected>✨</option>
          </select>
        </div>
        <div class="form-group">
          <label class="settings-field-label">Scene Name</label>
          <input type="text" id="room-scene-name" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Evening Relax, Study Mode">
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Captured Switch States (${actuators.length})</label>
        <div class="sb-scene-preview-box">
          ${summaryLines || '<div style="color:#64748b; padding: 8px;">No switches in room yet.</div>'}
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Optional Auto-OFF Timer (Schedule turn-off in Pending Tasks)</label>
        <select id="room-scene-auto-off" class="filter-select-enhanced" style="width: 100%;">
          <option value="0" selected>None (Switch immediately only)</option>
          <option value="900">Auto-OFF ON switches after 15 min</option>
          <option value="1800">Auto-OFF ON switches after 30 min</option>
          <option value="2640">Auto-OFF ON switches after 44 min</option>
          <option value="3600">Auto-OFF ON switches after 1 hour</option>
          <option value="6240">Auto-OFF ON switches after 1 hr 44 min</option>
        </select>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="window.submitSaveRoomScene(${room.id})">Save Scene</button>
      </div>
    </div>
  `;
  openModal(html);
}

export async function submitSaveRoomScene(room, roomRelays, onSaved) {
  const name = document.getElementById('room-scene-name')?.value.trim();
  const icon = document.getElementById('room-scene-icon')?.value || '✨';
  if (!name) {
    showToast('Please enter a scene name', 'error');
    return;
  }

  const actuators = roomRelays.filter(r => !isSensorChannel(r));
  const autoOffSec = Number(document.getElementById('room-scene-auto-off')?.value || 0);
  const actions = actuators.map(r => ({
    node_id: r.node_id,
    channel_id: r.channel_id,
    name: r.name,
    state: Boolean(r.current_state),
    delay_sec: 0
  }));
  if (autoOffSec > 0) {
    actuators.filter(r => Boolean(r.current_state)).forEach(r => {
      actions.push({
        node_id: r.node_id,
        channel_id: r.channel_id,
        name: r.name,
        state: false,
        delay_sec: autoOffSec
      });
    });
  }

  const layout = parseRoomLayout(room);
  const existingCustom = Array.isArray(layout.scenes) ? layout.scenes : [];
  const nextScene = {
    id: `custom_${Date.now()}`,
    icon,
    name,
    actions
  };
  const updatedScenes = [...existingCustom.filter(s => s.name.toLowerCase() !== name.toLowerCase()), nextScene];

  try {
    const res = await fetchWithAuth(`${API_BASE}/rooms/${room.id}/layout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenes: updatedScenes })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to save scene');

    if (data.layout_json) room.layout_json = data.layout_json;
    closeModal();
    showToast(`Scene "${name}" saved to ${room.name}`, 'success');
    if (typeof onSaved === 'function') await onSaved();
  } catch (err) {
    showToast('Failed to save scene: ' + err.message, 'error');
  }
}
