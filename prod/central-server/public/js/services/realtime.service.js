/**
 * Realtime IR & Telemetry Listeners
 */
import { state } from '../core/state.js';
import { showToast } from '../shared/toast.js';
import { escapeHtml } from '../shared/formatters.js';

function handleRealtimeIrEvent(nodeId, evt) {
  const code = evt.ir_code || evt.code;
  const protocol = evt.ir_protocol || evt.protocol || 'NEC';
  if (!code) return;

  // Auto-populate active IR Learning modal if open
  const statusBox = document.getElementById("ir-train-status-box");
  const saveContainer = document.getElementById("ir-save-container");
  const btnStart = document.getElementById("btn-start-ir-train");

  if (statusBox) {
    if (typeof stopIrTrainingTimer === 'function') stopIrTrainingTimer();
    if (btnStart) btnStart.disabled = false;
    capturedIrData = {
      protocol: protocol,
      code: code,
      bits: evt.bits || 32
    };
    statusBox.innerHTML = `
      <div style="color: #10b981; font-weight: 600; font-size: 13px;">✅ IR Code Captured Instantly!</div>
      <div style="font-family: monospace; color: #fff; font-size: 14px; margin-top: 4px;">${escapeHtml(code)} <span style="font-size: 11px; color: #38bdf8;">(${protocol})</span></div>
    `;
    if (saveContainer) saveContainer.style.display = 'flex';
  }

  showToast({
    title: '📡 IR Signal Received',
    message: `${code} (${protocol}) from ${nodeId}`,
    severity: 'INFO',
    category: 'IR'
  });
}

function updateRelaysViewTelemetrySilently(data) {
  const nodeId = data.nodeId || data.node_id;
  if (!nodeId) return;

  // Update channels state if provided
  if (Array.isArray(data.channels)) {
    for (const ch of data.channels) {
      const chId = ch.id ?? ch.channel_id;
      if (chId != null && ch.state !== undefined) {
        updateRelayUiState(nodeId, chId, Boolean(ch.state));
      }
    }
  }

  // Update sensor readings if provided
  if (Array.isArray(data.sensors)) {
    for (const s of data.sensors) {
      const chId = s.channel_id ?? s.id;
      if (chId == null) continue;

      const r = (fleetData.relays || []).find(relay => relay.node_id === nodeId && (relay.channel_id == chId || relay.pin == s.pin));
      if (r) {
        if (s.value !== undefined) r.last_sensor_value = s.value;
        if (s.strValue) r.last_sensor_str = s.strValue;
        if (!r.sensor_meta) r.sensor_meta = {};
        if (s.dcVoltage !== undefined) r.sensor_meta.dcVoltage = s.dcVoltage;
        if (s.acRms !== undefined) r.sensor_meta.acRms = s.acRms;
        if (s.rawAdc !== undefined) r.sensor_meta.rawAdc = s.rawAdc;
        if (s.code) r.sensor_meta.code = s.code;
        if (s.protocol) r.sensor_meta.protocol = s.protocol;
        if (r.sensor_config) {
          Object.assign(r.sensor_config, r.sensor_meta);
        }
      }

      const sensorEl = document.getElementById(`sensor-reading-${nodeId}-${chId}`);
      if (sensorEl) {
        let badgeHtml = '';
        if (s.type === 'VOLTAGE_ADC' || s.type === 'VOLTAGE' || (r && (r.sensor_type === 'VOLTAGE' || r.sensor_type === 'VOLTAGE_ADC' || r.function?.toLowerCase().includes('voltage')))) {
          const dc = s.dcVoltage != null ? s.dcVoltage : s.value;
          const rms = s.acRms;
          const rawAdc = s.rawAdc;
          let badgeText = '';
          if (rms != null && Number(rms) > 0.005) {
            badgeText = `⚡ AC ${Number(rms).toFixed(2)}V | DC ${Number(dc ?? 0).toFixed(2)}V`;
          } else if (dc != null) {
            badgeText = `⚡ ${Number(dc).toFixed(3)} V`;
          } else {
            badgeText = `⚡ -- V`;
          }
          const tooltip = `title="DC: ${dc != null ? Number(dc).toFixed(3) : '--'}V | AC RMS: ${rms != null ? Number(rms).toFixed(3) : '--'}V | Raw ADC: ${rawAdc ?? '--'}"`;
          badgeHtml = `<span ${tooltip} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${badgeText}</span>`;
        } else if (s.type === 'IR_RECEIVER' || (r && (r.sensor_type === 'IR_RECEIVER' || r.function === 'IR Receiver'))) {
          const irStr = s.strValue || s.code || (r ? r.last_sensor_str : null) || 'Listening...';
          badgeHtml = `<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">📡 ${escapeHtml(irStr)}</span>`;
        } else if (s.type === 'PIR_MOTION' || (r && (r.sensor_type === 'PIR_MOTION' || r.function === 'PIR Motion'))) {
          const mState = s.strValue || (s.value ? 'ACTIVE' : 'Clear');
          badgeHtml = `<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">🚶 ${escapeHtml(mState)}</span>`;
        } else {
          const valText = s.strValue || (s.value != null ? s.value + ' ' + (s.unit || '') : 'Active');
          badgeHtml = `<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${escapeHtml(valText)}</span>`;
        }
        sensorEl.innerHTML = badgeHtml;
      }
    }
  }
}


export {
  handleRealtimeIrEvent,
  updateRelaysViewTelemetrySilently
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    handleRealtimeIrEvent,
  updateRelaysViewTelemetrySilently
  });
}

