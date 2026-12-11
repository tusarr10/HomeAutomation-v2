/**
 * Feature: PENDING TASKS & RETRY QUEUE
 * Shows time-scheduled relay actions held on the Relay Server, live countdowns,
 * automatic retry status, and failure notifications.
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { escapeHtml } from '../../shared/formatters.js';
import { isSensorChannel } from '../rooms-homes/room-classifier.js';
import { renderApplianceSvg, renderUiSvg } from '../../utils/icons.js';

let cachedTasks = [];
let cachedTaskRelays = [];
let cachedDailySchedules = [];
let serverEpochOffsetSec = 0;
let countdownTimerId = null;

export function formatCountdownSec(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  if (sec <= 0) return 'Due now...';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
  if (mins > 0) return `${mins}m ${String(rem).padStart(2, '0')}s`;
  return `${rem}s`;
}

export async function refreshPendingTasksBadge() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/tasks`);
    const data = await res.json();
    const active = Number(data.pending_count || 0) + Number(data.retrying_count || 0);
    const badge = document.getElementById('nav-tasks-badge');
    if (badge) {
      badge.textContent = String(active);
      badge.style.display = active > 0 ? 'inline-block' : 'none';
    }
    return data;
  } catch {
    return null;
  }
}

export async function loadTasks() {
  const container = document.getElementById('content-area');
  if (!container) return;

  try {
    const [tasksRes, relaysRes, autosRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/tasks`),
      fetchWithAuth(`${API_BASE}/relays`).catch(() => null),
      fetchWithAuth(`${API_BASE}/automations`).catch(() => null)
    ]);
    const tData = await tasksRes.json();
    cachedTasks = Array.isArray(tData.tasks) ? tData.tasks : [];
    if (tData.nowEpoch) {
      serverEpochOffsetSec = Number(tData.nowEpoch) - Math.floor(Date.now() / 1000);
    }
    if (relaysRes) {
      const rData = await relaysRes.json().catch(() => []);
      cachedTaskRelays = Array.isArray(rData) ? rData : (rData.relays || []);
    }
    if (autosRes) {
      const aData = await autosRes.json().catch(() => []);
      const allAutos = Array.isArray(aData) ? aData : [];
      cachedDailySchedules = allAutos.filter(a => {
        if (!a || !a.enabled) return false;
        const c = Array.isArray(a.conditions) && a.conditions[0] ? a.conditions[0] : {};
        return c.type === 'time_window' || c.type === 'time' || c.type === 'daily';
      });
    }

    refreshPendingTasksBadgeSync(cachedTasks);
    renderTasksView(container);
    startTasksCountdownTicker();
  } catch (err) {
    container.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading tasks: ${escapeHtml(err.message)}</div>`;
  }
}

function refreshPendingTasksBadgeSync(tasks = []) {
  const active = tasks.filter(t => t.status === 'PENDING' || t.status === 'RETRYING').length;
  const badge = document.getElementById('nav-tasks-badge');
  if (badge) {
    badge.textContent = String(active);
    badge.style.display = active > 0 ? 'inline-block' : 'none';
  }
}

function getServerNowEpoch() {
  return Math.floor(Date.now() / 1000) + serverEpochOffsetSec;
}

function startTasksCountdownTicker() {
  if (countdownTimerId) {
    clearInterval(countdownTimerId);
    countdownTimerId = null;
  }
  countdownTimerId = setInterval(() => {
    if (state.currentView !== 'tasks') {
      clearInterval(countdownTimerId);
      countdownTimerId = null;
      return;
    }
    const now = getServerNowEpoch();
    document.querySelectorAll('[data-task-exec]').forEach(el => {
      const execAt = Number(el.getAttribute('data-task-exec'));
      const status = el.getAttribute('data-task-status') || 'PENDING';
      const rem = execAt - now;
      if (status === 'RETRYING') {
        el.textContent = rem > 0 ? `Retrying in ${formatCountdownSec(rem)}` : 'Retrying now...';
      } else {
        el.textContent = rem > 0 ? `in ${formatCountdownSec(rem)}` : 'Sending to node...';
      }
    });
  }, 1000);
}

function renderTasksView(container) {
  const actuators = cachedTaskRelays.filter(r => !isSensorChannel(r));
  const activeTasks = cachedTasks.filter(t => t.status === 'PENDING' || t.status === 'RETRYING');
  const historyTasks = cachedTasks.filter(t => t.status !== 'PENDING' && t.status !== 'RETRYING');
  const retryingCount = activeTasks.filter(t => t.status === 'RETRYING').length;
  const completedCount = historyTasks.filter(t => t.status === 'COMPLETED').length;
  const failedCount = historyTasks.filter(t => t.status === 'FAILED').length;
  const now = getServerNowEpoch();

  container.innerHTML = `
    <div class="tasks-view-wrap">
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0; display: flex; align-items: center; gap: 8px;">
            ${renderUiSvg('tasks', 20)} <span>Relay Server Pending Tasks</span>
          </h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">
            Held persistently on Relay Server • Sends to node at exact time • Auto-retries once on failure, alerts if retry fails
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn btn-secondary" onclick="switchView('scenes')">✨ Scenes</button>
          <button class="btn btn-secondary" onclick="switchView('automation')">⚙️ Automations</button>
          <button class="btn btn-secondary" onclick="window.loadTasks()">↻ Refresh</button>
        </div>
      </div>

      <!-- KPI Summary -->
      <div class="tasks-kpi-row">
        <div class="tasks-kpi-card">
          <div class="tasks-kpi-val" style="color: #38bdf8;">${activeTasks.length}</div>
          <div class="tasks-kpi-lbl">Pending Queue</div>
        </div>
        <div class="tasks-kpi-card">
          <div class="tasks-kpi-val" style="color: #fbbf24;">${retryingCount}</div>
          <div class="tasks-kpi-lbl">Retrying</div>
        </div>
        <div class="tasks-kpi-card">
          <div class="tasks-kpi-val" style="color: #34d399;">${completedCount}</div>
          <div class="tasks-kpi-lbl">Completed</div>
        </div>
        <div class="tasks-kpi-card">
          <div class="tasks-kpi-val" style="color: #f87171;">${failedCount}</div>
          <div class="tasks-kpi-lbl">Failed & Notified</div>
        </div>
      </div>

      <!-- Quick Timer / Task Creator -->
      <div class="task-creator-card">
        <div class="task-creator-head">
          <span style="font-weight: 700; font-size: 14px; color: #ffffff;">⏳ Schedule Quick Relay Task</span>
          <div class="task-quick-presets">
            <span style="font-size: 11px; color: #94a3b8;">Quick Set:</span>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(0, 15)">15m</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(0, 30)">30m</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(0, 44)">44m</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(1, 0)">1h</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(1, 44)">1h 44m</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(2, 0)">2h</button>
          </div>
        </div>

        <div class="task-creator-grid">
          <div>
            <label class="settings-field-label">Target Switch / Relay</label>
            <select id="task-target-relay" class="auto-select" style="width: 100%; padding: 8px 10px;">
              ${actuators.length === 0 ? '<option value="">No relays discovered</option>' : actuators.map(r => `
                <option value="${escapeHtml(r.node_id)}:${r.channel_id}">
                  ${escapeHtml(r.name || 'Relay ' + r.channel_id)} (${escapeHtml(r.room || 'General')} • CH${r.channel_id})
                </option>
              `).join('')}
            </select>
          </div>

          <div>
            <label class="settings-field-label">Action</label>
            <select id="task-target-state" class="auto-select" style="width: 100%; padding: 8px 10px;">
              <option value="false" selected>Turn OFF</option>
              <option value="true">Turn ON</option>
            </select>
          </div>

          <div class="task-duration-inputs">
            <div>
              <label class="settings-field-label">Hours</label>
              <input type="number" id="task-delay-hrs" class="auto-input" min="0" max="48" value="1" style="width: 68px; padding: 8px;">
            </div>
            <div>
              <label class="settings-field-label">Minutes</label>
              <input type="number" id="task-delay-mins" class="auto-input" min="0" max="59" value="44" style="width: 68px; padding: 8px;">
            </div>
            <div>
              <label class="settings-field-label">Secs</label>
              <input type="number" id="task-delay-secs" class="auto-input" min="0" max="59" value="0" style="width: 64px; padding: 8px;">
            </div>
          </div>

          <div>
            <label class="settings-field-label">Or Clock Time (HH:MM)</label>
            <input type="time" id="task-clock-time" class="auto-input" style="width: 100%; padding: 7px 8px;">
          </div>

          <div style="display: flex; align-items: flex-end;">
            <button class="btn-add-primary" style="width: 100%; justify-content: center; padding: 9px 14px;" onclick="window.submitQuickTask()">
              ⏳ Hold & Schedule
            </button>
          </div>
        </div>
      </div>

      <!-- Active Queue -->
      <div class="sc-section-title" style="margin-top: 6px;">⏳ Active Pending & Retrying Tasks (${activeTasks.length})</div>
      <div class="tasks-list">
        ${activeTasks.length === 0 ? `
          <div class="sb-empty-state">
            No pending tasks waiting right now. Schedule a timer above, or trigger a timed Scene / Rule.
          </div>
        ` : activeTasks.map(t => renderTaskCard(t, now, true)).join('')}
      </div>

      ${cachedDailySchedules.length > 0 ? `
        <div class="sc-section-title" style="margin-top: 10px;">🌇 Active Daily Evening-ON / Morning-OFF Schedules (${cachedDailySchedules.length})</div>
        <div class="tasks-list">
          ${cachedDailySchedules.map(s => {
            const c = s.conditions[0] || {};
            const schedLabel = c.type === 'time_window'
              ? `🌇 ON at ${c.on_time || '--:--'} • 🌅 OFF at ${c.off_time || '--:--'}`
              : `🕒 Daily at ${c.value || '--:--'}`;
            const daysTxt = Array.isArray(c.days) && c.days.length > 0 ? c.days.join(', ').toUpperCase() : 'Every Day';
            return `
              <div class="task-row-card" style="border-left: 4px solid #f59e0b;">
                <div class="task-row-left">
                  <div class="task-row-icon to-on" style="color: #fbbf24;">${renderUiSvg('tasks', 20)}</div>
                  <div>
                    <div class="task-row-title">
                      <span>${escapeHtml(s.name)}</span>
                      <span class="task-source-pill">${escapeHtml(schedLabel)}</span>
                    </div>
                    <div class="task-row-meta">
                      <span>Repeat: <strong>${escapeHtml(daysTxt)}</strong></span>
                      <span>• ${(Array.isArray(s.actions) ? s.actions.length : 0)} switch target(s) • Auto-retry enabled</span>
                    </div>
                  </div>
                </div>
                <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 10px;" onclick="switchView('automation')">Manage</button>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      <!-- Task History -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px;">
        <div class="sc-section-title" style="margin: 0;">📋 Recent Execution History (${historyTasks.length})</div>
        ${historyTasks.length > 0 ? `
          <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="window.clearFinishedTasks()">Clear History</button>
        ` : ''}
      </div>
      <div class="tasks-list">
        ${historyTasks.length === 0 ? `
          <div style="padding: 14px; font-size: 12px; color: #64748b; background: rgba(15, 23, 42, 0.45); border-radius: 10px; border: 1px solid rgba(255,255,255,0.05);">
            Executed, retried, and failed tasks appear here.
          </div>
        ` : historyTasks.map(t => renderTaskCard(t, now, false)).join('')}
      </div>
    </div>
  `;
}

function renderTaskCard(t, nowEpoch, isActive) {
  const relayMeta = cachedTaskRelays.find(r => r.node_id === t.node_id && Number(r.channel_id) === Number(t.channel_id)) || {};
  const iconHtml = renderApplianceSvg(relayMeta.name || t.title, relayMeta.function || '', relayMeta.icon || '', { size: 22 });
  const targetClock = new Date(Number(t.execute_at) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const rem = Number(t.execute_at) - nowEpoch;

  let statusClass = 'pending';
  let statusText = 'PENDING';
  let countdownHtml = '';

  if (t.status === 'PENDING') {
    statusClass = 'pending';
    statusText = '⏳ PENDING';
    countdownHtml = `<span class="task-countdown pending" data-task-exec="${t.execute_at}" data-task-status="PENDING">in ${formatCountdownSec(rem)}</span>`;
  } else if (t.status === 'RETRYING') {
    statusClass = 'retrying';
    statusText = `🔄 RETRYING (${t.attempt}/${t.max_attempts})`;
    countdownHtml = `<span class="task-countdown retrying" data-task-exec="${t.execute_at}" data-task-status="RETRYING">Retrying in ${formatCountdownSec(rem)}</span>`;
  } else if (t.status === 'COMPLETED') {
    statusClass = 'completed';
    statusText = `✓ COMPLETED (${t.attempt || 1} attempt)`;
  } else if (t.status === 'FAILED') {
    statusClass = 'failed';
    statusText = `✕ FAILED (${t.attempt}/${t.max_attempts} attempts)`;
  }

  return `
    <div class="task-row-card status-${statusClass}">
      <div class="task-row-left">
        <div class="task-row-icon ${t.target_state ? 'to-on' : 'to-off'}">${iconHtml}</div>
        <div>
          <div class="task-row-title">
            <span>${escapeHtml(t.title)}</span>
            <span class="task-source-pill">${escapeHtml(t.source_type || 'TIMER')}</span>
            <span class="task-status-pill ${statusClass}">${statusText}</span>
          </div>
          <div class="task-row-meta">
            <span>Node: <strong>${escapeHtml(t.node_id)}</strong> • CH${t.channel_id}</span>
            <span>• Target Time: <strong>${escapeHtml(targetClock)}</strong></span>
            ${countdownHtml}
          </div>
          ${t.last_error ? `
            <div class="task-row-error">
              ⚠ ${escapeHtml(t.last_error)}
              ${t.status === 'FAILED' ? ' • 🔔 Failure Notification Triggered' : ' • Queued automatic retry'}
            </div>
          ` : ''}
        </div>
      </div>

      <div class="task-row-actions">
        ${isActive || t.status === 'FAILED' ? `
          <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 10px;" onclick="window.runTaskNow(${t.id})">▶ Run Now</button>
        ` : ''}
        <button class="action-btn delete-btn" title="${isActive ? 'Cancel Task' : 'Remove Entry'}" onclick="window.deleteScheduledTask(${t.id})">✕</button>
      </div>
    </div>
  `;
}

export function setTaskDurationPreset(hrs, mins) {
  const hEl = document.getElementById('task-delay-hrs');
  const mEl = document.getElementById('task-delay-mins');
  const sEl = document.getElementById('task-delay-secs');
  const tEl = document.getElementById('task-clock-time');
  if (hEl) hEl.value = hrs;
  if (mEl) mEl.value = mins;
  if (sEl) sEl.value = 0;
  if (tEl) tEl.value = '';
}

export async function submitQuickTask() {
  const relayVal = document.getElementById('task-target-relay')?.value || '';
  if (!relayVal.includes(':')) {
    showToast('Select a target relay channel first', 'warning');
    return;
  }
  const [node_id, chStr] = relayVal.split(':');
  const channel_id = Number(chStr);
  const stateVal = document.getElementById('task-target-state')?.value === 'true';
  const hrs = Number(document.getElementById('task-delay-hrs')?.value || 0);
  const mins = Number(document.getElementById('task-delay-mins')?.value || 0);
  const secs = Number(document.getElementById('task-delay-secs')?.value || 0);
  const clockTime = document.getElementById('task-clock-time')?.value?.trim() || '';

  const delay_seconds = (hrs * 3600) + (mins * 60) + secs;
  if (!clockTime && delay_seconds <= 0) {
    showToast('Set a delay duration (hrs/min/sec) or exact clock time', 'warning');
    return;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        node_id,
        channel_id,
        state: stateVal,
        delay_seconds,
        execute_at_time: clockTime,
        source_type: 'TIMER',
        max_attempts: 2,
        retry_delay_sec: 15,
        notify_on_fail: true
      })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to schedule task');
    showToast(data.message || 'Task held in Relay Server queue', 'success');
    await loadTasks();
  } catch (err) {
    showToast('Schedule failed: ' + err.message, 'error');
  }
}

export async function runTaskNow(id) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/tasks/${id}/run`, { method: 'POST' });
    const data = await res.json();
    showToast(data.message || 'Task triggered', data.success ? 'success' : 'warning');
    await loadTasks();
  } catch (err) {
    showToast('Run failed: ' + err.message, 'error');
  }
}

export async function deleteScheduledTask(id) {
  try {
    await fetchWithAuth(`${API_BASE}/tasks/${id}`, { method: 'DELETE' });
    showToast('Task removed from queue', 'info');
    await loadTasks();
  } catch (err) {
    showToast('Cancel failed: ' + err.message, 'error');
  }
}

export async function clearFinishedTasks() {
  try {
    await fetchWithAuth(`${API_BASE}/tasks/clear`, { method: 'DELETE' });
    showToast('Task history cleared', 'info');
    await loadTasks();
  } catch (err) {
    showToast('Clear failed: ' + err.message, 'error');
  }
}

export function bindTasksGlobals() {
  if (typeof window === 'undefined') return;
  Object.assign(window, {
    loadTasks,
    refreshPendingTasksBadge,
    setTaskDurationPreset,
    submitQuickTask,
    runTaskNow,
    deleteScheduledTask,
    clearFinishedTasks
  });
}
