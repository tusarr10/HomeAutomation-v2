/**
 * Feature: SOLAR SYSTEM & ENERGY BILL COMPARISON
 * Styled cleanly using the Smart Breaker design system (breaker-header-bar, breaker-tabs-nav, breaker-metrics-grid).
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { escapeHtml } from '../../shared/formatters.js';
import { openModal, closeModal } from '../../shared/modal.js';

let solarSubTab = 'live';
let billSubTab = 'compare';
let latestSolarLive = null;
let latestSolarCalc = null;
let latestSolarDaily = null;
let latestSolarHourly = null;
let latestSolarBills = [];
let latestSolarHistory = [];
let latestSolarRaw = null;
let latestSolarCfg = {};
let solarHistoryRange = '24h';
let solarHistoryInv = 'all';
let dailyDaysWindow = '24h';

function fmtNum(v, digits = 1, fallback = '—') {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return fallback;
  return Number(v).toFixed(digits);
}

function todayISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function monthStartISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-01`;
}

// ---------------------------------------------------------------------------
// SVG Charts
// ---------------------------------------------------------------------------
function renderLiveGenerationSvg(history = []) {
  if (!Array.isArray(history) || history.length === 0) {
    return `<div style="padding:36px; text-align:center; color:var(--text-secondary);">Waiting for live inverter samples from Sofar &amp; GoodWe...</div>`;
  }
  const w = 720, h = 190, padL = 48, padR = 16, padT = 16, padB = 26;
  const maxW = Math.max(500, ...history.map((p) => Number(p.total_w) || 0));
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const stepX = history.length > 1 ? plotW / (history.length - 1) : plotW;

  const mkPath = (field) => history.map((p, idx) => {
    const x = padL + idx * stepX;
    const y = padT + plotH - ((Number(p[field]) || 0) / maxW) * plotH;
    return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  const totalArea = `${mkPath('total_w')} L${(padL + (history.length - 1) * stepX).toFixed(1)},${padT + plotH} L${padL},${padT + plotH} Z`;
  const firstT = escapeHtml(history[0]?.t || '');
  const lastT = escapeHtml(history[history.length - 1]?.t || '');

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:200px; display:block;">
      <defs>
        <linearGradient id="solarAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#10b981" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.22)" />
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.22)" />
      <line x1="${padL}" y1="${padT + plotH / 2}" x2="${w - padR}" y2="${padT + plotH / 2}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="4 4" />
      <text x="4" y="${padT + 10}" fill="#94a3b8" font-size="10">${Math.round(maxW)}W</text>
      <text x="4" y="${padT + plotH / 2 + 4}" fill="#94a3b8" font-size="10">${Math.round(maxW / 2)}W</text>
      <text x="4" y="${padT + plotH}" fill="#94a3b8" font-size="10">0W</text>
      <text x="${padL}" y="${h - 6}" fill="#94a3b8" font-size="10">${firstT}</text>
      <text x="${w - padR - 48}" y="${h - 6}" fill="#94a3b8" font-size="10">${lastT}</text>
      <path d="${totalArea}" fill="url(#solarAreaGrad)" />
      <path d="${mkPath('sm_w')}" fill="none" stroke="#38bdf8" stroke-width="2" />
      <path d="${mkPath('gw_w')}" fill="none" stroke="#a855f7" stroke-width="2" />
      <path d="${mkPath('total_w')}" fill="none" stroke="#10b981" stroke-width="2.5" />
    </svg>
    <div style="display:flex; gap:18px; justify-content:flex-end; font-size:12px; color:var(--text-secondary); margin-top:6px;">
      <span><span style="color:#10b981;">●</span> Combined AC</span>
      <span><span style="color:#38bdf8;">●</span> Inverter 1 (Sofar)</span>
      <span><span style="color:#a855f7;">●</span> Inverter 2 (GoodWe)</span>
    </div>
  `;
}

function renderDailyCompareSvg(rows = [], mode = 'inverters', isHourly = false) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return `<div style="padding:28px; text-align:center; color:var(--text-secondary);">No ${isHourly ? 'hourly' : 'daily'} records yet.</div>`;
  }
  const chronological = isHourly ? [...rows] : [...rows].slice(0, 14).reverse();
  const w = 740, h = 210, padL = 48, padR = 14, padT = 18, padB = 34;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const maxVal = Math.max(0.5, ...chronological.map((r) =>
    mode === 'inverters'
      ? Math.max(Number(r.combined_solar_kwh) || 0, Number(r.inv1_kwh) || 0, Number(r.inv2_kwh) || 0)
      : Math.max(Number(r.combined_solar_kwh) || 0, Number(r.consumption_kwh) || 0)
  ));

  const grpW = plotW / chronological.length;
  const barW = Math.max(4, Math.min(18, (grpW - 4) / (mode === 'inverters' ? 3 : 2)));

  const bars = chronological.map((r, i) => {
    const x0 = padL + i * grpW + 2;
    const rawLbl = isHourly ? (r.label || String(r.time_slot || '').slice(11)) : String(r.date || '').slice(5);
    const showLbl = !isHourly || (i % 2 === 0);
    const lbl = showLbl ? escapeHtml(rawLbl) : '';
    const tipTitle = isHourly ? (r.time_slot || rawLbl) : r.date;
    if (mode === 'inverters') {
      const h1 = ((Number(r.inv1_kwh) || 0) / maxVal) * plotH;
      const h2 = ((Number(r.inv2_kwh) || 0) / maxVal) * plotH;
      const h3 = ((Number(r.combined_solar_kwh) || 0) / maxVal) * plotH;
      return `
        <rect x="${x0}" y="${padT + plotH - h1}" width="${Math.max(2, barW - 1)}" height="${h1}" rx="1.5" fill="#38bdf8"><title>${tipTitle} Inv1: ${r.inv1_kwh} kWh</title></rect>
        <rect x="${x0 + barW}" y="${padT + plotH - h2}" width="${Math.max(2, barW - 1)}" height="${h2}" rx="1.5" fill="#a855f7"><title>${tipTitle} Inv2: ${r.inv2_kwh} kWh</title></rect>
        <rect x="${x0 + barW * 2}" y="${padT + plotH - h3}" width="${Math.max(2, barW - 1)}" height="${h3}" rx="1.5" fill="#10b981"><title>${tipTitle} Combined: ${r.combined_solar_kwh} kWh</title></rect>
        ${lbl ? `<text x="${x0 + barW}" y="${h - 10}" fill="#94a3b8" font-size="9" text-anchor="middle">${lbl}</text>` : ''}
      `;
    }
    const hSol = ((Number(r.combined_solar_kwh) || 0) / maxVal) * plotH;
    const hCon = ((Number(r.consumption_kwh) || 0) / maxVal) * plotH;
    return `
      <rect x="${x0}" y="${padT + plotH - hSol}" width="${Math.max(2, barW - 1)}" height="${hSol}" rx="1.5" fill="#10b981"><title>${tipTitle} Solar: ${r.combined_solar_kwh} kWh</title></rect>
      <rect x="${x0 + barW}" y="${padT + plotH - hCon}" width="${Math.max(2, barW - 1)}" height="${hCon}" rx="1.5" fill="#f59e0b"><title>${tipTitle} Load: ${r.consumption_kwh} kWh</title></rect>
      ${lbl ? `<text x="${x0 + barW * 0.8}" y="${h - 10}" fill="#94a3b8" font-size="9" text-anchor="middle">${lbl}</text>` : ''}
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:220px; display:block;">
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.22)" />
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.22)" />
      <text x="4" y="${padT + 10}" fill="#94a3b8" font-size="10">${maxVal < 10 ? maxVal.toFixed(1) : maxVal.toFixed(0)}kWh</text>
      <text x="4" y="${padT + plotH}" fill="#94a3b8" font-size="10">0</text>
      ${bars}
    </svg>
    <div style="display:flex; gap:18px; justify-content:flex-end; font-size:12px; color:var(--text-secondary); margin-top:4px;">
      ${mode === 'inverters'
        ? '<span><span style="color:#38bdf8;">■</span> Inverter 1 (Sofar)</span><span><span style="color:#a855f7;">■</span> Inverter 2 (GoodWe)</span><span><span style="color:#10b981;">■</span> Combined Solar</span>'
        : '<span><span style="color:#10b981;">■</span> Combined Solar Output (kWh)</span><span><span style="color:#f59e0b;">■</span> Home Breaker Consumption (kWh)</span>'}
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Solar System View (Mirrors Smart Breaker Architecture)
// ---------------------------------------------------------------------------
function renderInverterDetailCard(inv, invNum) {
  if (!inv) return '';
  const m = inv.metrics || {};
  const st = inv.status || {};
  const dev = inv.device || {};
  const conn = inv.connection || {};
  const fRegs = st.fault_registers || {};
  const isOnline = Boolean(inv.online);
  const badgeCls = isOnline ? (inv.stale ? 'badge-sync' : (st.has_fault ? 'badge-offline' : 'badge-online')) : 'badge-offline';
  const badgeTxt = isOnline ? (inv.stale ? '⏳ STALE' : (st.label || 'Normal')) : 'OFFLINE';

  const isSofar = inv.id === 'solarman_sofar';
  const pfDisplay = m.power_factor != null ? fmtNum(m.power_factor, 3) : '—';
  const secTempLabel = isSofar ? 'Inner Temp' : 'Heatsink Temp';
  const secTempVal = isSofar ? m.temp_inner_c : m.temp_heatsink_c;
  const regSummary = isSofar
    ? `alert=${fRegs.alert ?? 0} | comm_msg=${fRegs.comm_msg ?? 0} | fault1=${fRegs.fault1 ?? 0} | fault2=${fRegs.fault2 ?? 0} | fault3=${fRegs.fault3 ?? 0} | fault4=${fRegs.fault4 ?? 0} | fault5=${fRegs.fault5 ?? 0}`
    : `derating_u32=${fRegs.derating_u32 || '0x00000000'} | error_codes_u32=${fRegs.error_codes_u32 || '0x00000000'} | warning_code=${fRegs.warning_code ?? 0}`;

  const tile = (label, value, color = 'var(--text-primary)') => `
    <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); padding:9px 11px; border-radius:8px;">
      <div style="font-size:10.5px; color:var(--text-secondary); margin-bottom:2px;">${label}</div>
      <div style="font-size:15px; font-weight:700; color:${color};">${value}</div>
    </div>
  `;

  return `
    <div class="threshold-card" style="padding:18px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
        <div>
          <div style="font-size:10.5px; color:#38bdf8; font-weight:700; letter-spacing:0.6px;">INVERTER ${invNum}</div>
          <h3 style="margin:2px 0 0 0; font-size:16.5px;">${escapeHtml(inv.name || inv.id)}</h3>
          <div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">
            Model: <strong style="color:var(--text-primary);">${escapeHtml(dev.model || '—')}</strong> &bull; SN: <strong style="color:var(--text-primary);">${escapeHtml(dev.serial_number || '—')}</strong> &bull; ${escapeHtml(dev.country || '—')}
          </div>
          <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">
            ${escapeHtml(conn.protocol || '—')} @ <strong>${escapeHtml(conn.logger_ip || '—')}:${conn.port || '—'}</strong> &bull; AP: ${escapeHtml(conn.ap_node || '—')} &bull; RSSI: <strong>${escapeHtml(String(conn.wifi_rssi || '—'))}</strong> &bull; <strong>${fmtNum(inv.latency_ms, 1)} ms</strong>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:flex-end;">
          <button class="btn" style="padding:4px 10px; font-size:11.5px;" onclick="openSolarIpModal('${isSofar ? 'solarman' : 'goodwe'}')" title="Change Inverter IP / Port">✏️ Change IP</button>
          <span class="status-badge ${badgeCls}">${escapeHtml(badgeTxt)}</span>
        </div>
      </div>

      ${!isOnline && inv.error ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding:8px 10px; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.28); border-radius:8px; color:#fca5a5; font-size:12px; margin-bottom:12px;"><span>Offline / Unreachable &bull; Error: ${escapeHtml(inv.error)}</span><button class="btn" style="padding:3px 9px; font-size:11px; border-color:rgba(248,113,113,0.45);" onclick="openSolarIpModal('${isSofar ? 'solarman' : 'goodwe'}')">🔍 Scan / Change IP</button></div>` : ''}

      <div style="font-size:10.5px; font-weight:700; letter-spacing:0.7px; color:var(--text-secondary); margin:12px 0 6px 0;">AC OUTPUT &amp; GRID</div>
      <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px;">
        ${tile('AC Active Power', `${fmtNum(m.ac_power_w, 0)} W`, '#34d399')}
        ${tile('Grid Voltage', `${fmtNum(m.grid_voltage_v, 1)} V`, '#38bdf8')}
        ${tile('Grid Frequency', `${fmtNum(m.grid_frequency_hz, 2)} Hz`)}
        ${tile('Grid Current', `${fmtNum(m.grid_current_a, 2)} A`)}
        ${tile('Power Factor / VA', pfDisplay)}
        ${tile('Reactive Power', `${fmtNum(m.reactive_kvar, 2)} kVar`)}
      </div>

      <div style="font-size:10.5px; font-weight:700; letter-spacing:0.7px; color:var(--text-secondary); margin:14px 0 6px 0;">PV DC INPUT &amp; YIELD</div>
      <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px;">
        ${tile('PV1 Voltage', `${fmtNum(m.pv1_voltage_v, 1)} V`)}
        ${tile('PV1 Current', `${fmtNum(m.pv1_current_a, 2)} A`)}
        ${tile('PV Power', `${fmtNum(m.pv_power_w, 0)} W`, '#fbbf24')}
        ${tile('Today Energy', `${fmtNum(m.daily_energy_kwh, 2)} kWh`, '#c084fc')}
        ${tile('Total Energy', `${fmtNum(m.total_energy_kwh, 1)} kWh`)}
        ${tile('Total Hours', `${fmtNum(m.total_hours, 0)} h`)}
      </div>
      ${(Number(m.pv2_voltage_v) > 0 || Number(m.pv2_power_w) > 0) ? `
        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:6px; padding:6px 10px; background:rgba(255,255,255,0.02); border-radius:6px;">
          PV2 String: <strong style="color:var(--text-primary);">${fmtNum(m.pv2_voltage_v, 1)} V &bull; ${fmtNum(m.pv2_current_a, 2)} A &bull; ${fmtNum(m.pv2_power_w, 0)} W</strong>
        </div>
      ` : ''}

      <div style="font-size:10.5px; font-weight:700; letter-spacing:0.7px; color:var(--text-secondary); margin:14px 0 6px 0;">HEALTH, DIAGNOSTICS &amp; FIRMWARE</div>
      <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:7px 14px; font-size:12px; color:var(--text-secondary); background:rgba(255,255,255,0.02); padding:10px 12px; border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
        <div>Inverter Temp: <strong style="color:var(--text-primary);">${fmtNum(m.temp_inverter_c, 1)} °C</strong></div>
        <div>${secTempLabel}: <strong style="color:var(--text-primary);">${fmtNum(secTempVal, 1)} °C</strong></div>
        <div>DC Bus Voltage: <strong style="color:var(--text-primary);">${fmtNum(m.bus_voltage_v, 1)} V</strong></div>
        <div>Insulation (ISO): <strong style="color:var(--text-primary);">${m.insulation_kohm != null ? `${m.insulation_kohm} kΩ` : '—'}</strong></div>
        <div>Firmware: <strong style="color:var(--text-primary);">${escapeHtml(dev.firmware || '—')}</strong></div>
        <div>Logger SN / Cloud: <strong style="color:var(--text-primary);">${escapeHtml(conn.logger_sn || '—')} &bull; ${escapeHtml(conn.cloud_status || '—')}</strong></div>
      </div>

      <div style="margin-top:12px; padding:10px 12px; border-radius:8px; background:${st.has_fault ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.06)'}; border:1px solid ${st.has_fault ? 'rgba(239,68,68,0.28)' : 'rgba(16,185,129,0.2)'}; font-size:12px;">
        <div style="font-weight:600; color:${st.has_fault ? '#fca5a5' : '#34d399'};">
          ${st.has_fault ? `${st.faults.length} active fault(s) (State: ${escapeHtml(st.label || 'FAULT')})` : `No active faults or warnings (State: ${escapeHtml(st.label || (isOnline ? 'Normal' : 'Offline'))})`}
        </div>
        <div style="font-size:11px; color:var(--text-secondary); font-family:monospace; margin-top:4px; word-break:break-all;">Registers: ${escapeHtml(regSummary)}</div>
      </div>
      ${(st.faults || []).map((f) => `<div style="margin-top:6px; padding:6px 10px; background:rgba(239,68,68,0.14); border-radius:6px; color:#fca5a5; font-size:12px;">🚨 ${escapeHtml(f)}</div>`).join('')}
      ${(st.warnings || []).map((w) => `<div style="margin-top:6px; padding:6px 10px; background:rgba(245,158,11,0.14); border-radius:6px; color:#fcd34d; font-size:12px;">⚠️ ${escapeHtml(w)}</div>`).join('')}
    </div>
  `;
}

function renderSolarSubTabContent() {
  const live = latestSolarLive || { plant: {}, inverters: {}, history: [] };
  const p = live.plant || {};
  const sm = live.inverters?.solarman_sofar;
  const gw = live.inverters?.goodwe_solargo;

  if (solarSubTab === 'live') {
    const allOnline = (p.online_count || 0) === 2;
    const hasFault = (p.fault_count || 0) > 0;
    const bannerBg = hasFault ? 'rgba(239,68,68,0.12)' : (!allOnline ? 'rgba(245,158,11,0.12)' : 'rgba(16,185,129,0.08)');
    const bannerBorder = hasFault ? 'rgba(239,68,68,0.35)' : (!allOnline ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.25)');
    const bannerColor = hasFault ? '#f87171' : (!allOnline ? '#fbbf24' : '#34d399');
    const bannerLeft = hasFault
      ? `🚨 ${p.fault_count} Active Fault(s), ${p.warning_count || 0} Warning(s)`
      : (!allOnline ? `⚠️ One or more inverters offline (${p.online_count || 0}/2 online)` : `✅ All Systems Normal — 0 Active Faults, ${p.warning_count || 0} Warnings`);
    const bannerRight = hasFault || !allOnline ? 'Attention required' : 'Both loggers polling cleanly over LAN';

    return `
      <div class="breaker-metrics-grid" style="margin-bottom:14px;">
        <div class="breaker-metric-card pwr">
          <div class="breaker-metric-header"><span>Combined AC Output</span><span>⚡</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val" id="sm-kpi-ac">${fmtNum(p.total_ac_power_w, 0)}</span><span class="breaker-metric-unit">W</span></div>
          <div class="breaker-metric-footer"><span>PV Input: <strong>${fmtNum(p.total_pv_power_w, 0)} W</strong></span><span>Eff: <strong id="sm-kpi-eff">${fmtNum(p.efficiency_pct, 1)}%</strong></span></div>
        </div>
        <div class="breaker-metric-card energy">
          <div class="breaker-metric-header"><span>Today's Generation</span><span>🔋</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val" id="sm-kpi-daily">${fmtNum(p.total_daily_kwh, 2)}</span><span class="breaker-metric-unit">kWh</span></div>
          <div class="breaker-metric-footer"><span>Combined daily yield</span><span>Sofar + GoodWe</span></div>
        </div>
        <div class="breaker-metric-card freq">
          <div class="breaker-metric-header"><span>Lifetime Generation</span><span>📈</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val" id="sm-kpi-total">${fmtNum(p.total_lifetime_kwh, 1)}</span><span class="breaker-metric-unit">kWh</span></div>
          <div class="breaker-metric-footer"><span>Inverters online: <strong>${p.online_count || 0}/2</strong></span><span>Updated: ${escapeHtml((live.updated_at || '').slice(11) || '—')}</span></div>
        </div>
        <div class="breaker-metric-card ${hasFault ? 'leakage' : 'volt'}">
          <div class="breaker-metric-header"><span>Faults &amp; Warnings</span><span>🛡️</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val">${p.fault_count || 0}</span><span class="breaker-metric-unit">Faults</span></div>
          <div class="breaker-metric-footer"><span>Warnings / Derating: <strong>${p.warning_count || 0}</strong></span><span>${hasFault ? 'Check Alarms' : 'Protected'}</span></div>
        </div>
      </div>

      <div style="padding:11px 16px; background:${bannerBg}; border:1px solid ${bannerBorder}; border-radius:10px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:13px;">
        <strong style="color:${bannerColor};">${bannerLeft}</strong>
        <span style="color:var(--text-secondary); font-size:12px;">${bannerRight}</span>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(360px, 1fr)); gap:18px; margin-bottom:18px;">
        ${renderInverterDetailCard(sm, 1)}
        ${renderInverterDetailCard(gw, 2)}
      </div>

      <div class="threshold-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h3 style="margin:0; font-size:15px; color:#38bdf8;">📈 Live AC Power Output History (W)</h3>
          <span style="font-size:12px; color:var(--text-secondary);">Updated: ${escapeHtml(live.updated_at || '—')}</span>
        </div>
        ${renderLiveGenerationSvg(live.history || [])}
      </div>
    `;
  }

  if (solarSubTab === 'daily') {
    const isHourly = dailyDaysWindow === '24h';
    const src = isHourly ? (latestSolarHourly || { hours: [], totals: {} }) : (latestSolarDaily || { rows: [], totals: {} });
    const rows = isHourly ? (src.hours || []) : (src.rows || []);
    const tableRows = isHourly ? [...rows].reverse() : rows;
    const tot = src.totals || {};
    const periodLabel = isHourly ? 'Last 24h' : `${dailyDaysWindow}d`;
    const kwhDigits = isHourly ? 3 : 2;
    const periodButtons = [
      { id: '24h', label: '⏱️ Last 24h (Hourly)' },
      { id: 7, label: '7 Days' },
      { id: 30, label: '30 Days' },
      { id: 90, label: '90 Days' }
    ];

    return `
      <div class="threshold-card" style="margin-bottom:18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <h3 style="margin:0; font-size:15px; color:#38bdf8;">${isHourly ? '⏱️ Last 24 Hours Hourly Generation — Inverter 1, Inverter 2 & Combined' : '📅 Everyday Generation Log — Inverter 1, Inverter 2 & Combined'}</h3>
            <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${isHourly ? 'Hourly kWh & peak wattage generated across each of the last 24 hours' : 'Permanent daily generation history preserved for every calendar day'}</div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${periodButtons.map((b) => `<button class="btn ${dailyDaysWindow === b.id ? 'btn-primary' : ''}" onclick="changeSolarDailyWindow('${b.id}')" style="font-size:12px; padding:5px 10px;">${b.label}</button>`).join('')}
          </div>
        </div>

        <div class="breaker-metrics-grid" style="margin-bottom:16px;">
          <div class="breaker-metric-card volt" style="padding:12px;">
            <div class="breaker-metric-header"><span>Inverter 1 (Sofar)</span><span>${periodLabel}</span></div>
            <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:22px;">${fmtNum(tot.inv1_kwh, kwhDigits)}</span><span class="breaker-metric-unit">kWh</span></div>
          </div>
          <div class="breaker-metric-card energy" style="padding:12px;">
            <div class="breaker-metric-header"><span>Inverter 2 (GoodWe)</span><span>${periodLabel}</span></div>
            <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:22px;">${fmtNum(tot.inv2_kwh, kwhDigits)}</span><span class="breaker-metric-unit">kWh</span></div>
          </div>
          <div class="breaker-metric-card pwr" style="padding:12px;">
            <div class="breaker-metric-header"><span>Combined Solar Total</span><span>${periodLabel}</span></div>
            <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:22px;">${fmtNum(tot.combined_solar_kwh, kwhDigits)}</span><span class="breaker-metric-unit">kWh</span></div>
            ${isHourly ? `<div class="breaker-metric-footer"><span>Peak Hour: <strong>${escapeHtml(tot.peak_hour_label || '—')}</strong></span><span>${fmtNum(tot.peak_solar_kwh, 3)} kWh</span></div>` : ''}
          </div>
        </div>

        ${renderDailyCompareSvg(rows, 'inverters', isHourly)}
      </div>

      <div style="background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:12px; overflow:auto;">
        <table class="data-table">
          <thead>
            <tr>
              <th>${isHourly ? 'Hour Window' : 'Date'}</th>
              <th>Inv 1 Sofar (kWh)</th>
              <th>${isHourly ? 'Inv 1 Avg / Peak' : 'Inv 1 Peak'}</th>
              <th>Inv 2 GoodWe (kWh)</th>
              <th>${isHourly ? 'Inv 2 Avg / Peak' : 'Inv 2 Peak'}</th>
              <th>Combined Solar (kWh)</th>
              <th>Combined Peak</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows.map((r) => `
              <tr>
                <td><strong>${escapeHtml(isHourly ? (r.time_slot || r.label) : r.date)}</strong></td>
                <td style="color:#38bdf8; font-weight:600;">${fmtNum(r.inv1_kwh, kwhDigits)} kWh</td>
                <td>${isHourly ? `${fmtNum(r.inv1_avg_w, 0)} / ${fmtNum(r.inv1_peak_w, 0)} W` : `${fmtNum(r.inv1_peak_w, 0)} W`}</td>
                <td style="color:#c084fc; font-weight:600;">${fmtNum(r.inv2_kwh, kwhDigits)} kWh</td>
                <td>${isHourly ? `${fmtNum(r.inv2_avg_w, 0)} / ${fmtNum(r.inv2_peak_w, 0)} W` : `${fmtNum(r.inv2_peak_w, 0)} W`}</td>
                <td style="color:#34d399; font-weight:700;">${fmtNum(r.combined_solar_kwh, kwhDigits)} kWh</td>
                <td>${fmtNum(r.combined_peak_w, 0)} W</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  if (solarSubTab === 'alarms') {
    const faults = p.faults || [];
    const warnings = p.warnings || [];
    const smF = sm?.status?.fault_registers || {};
    const gwF = gw?.status?.fault_registers || {};
    return `
      <div style="padding:16px 20px; background:${faults.length ? 'rgba(239,68,68,0.12)' : 'rgba(16,185,129,0.08)'}; border:1px solid ${faults.length ? 'rgba(239,68,68,0.35)' : 'rgba(16,185,129,0.25)'}; border-radius:12px; margin-bottom:16px;">
        <div style="font-weight:700; font-size:15px; color:${faults.length ? '#f87171' : '#34d399'};">
          ${faults.length ? `🚨 ${faults.length} INVERTER FAULT(S) ACTIVE` : '✅ BOTH INVERTERS HEALTHY — NO FAULTS'}
        </div>
        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
          Warnings active: ${warnings.length} &bull; Sofar Status: ${escapeHtml(sm?.status?.label || '—')} &bull; GoodWe Mode: ${escapeHtml(gw?.status?.label || '—')}
        </div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:16px;">
        <div class="threshold-card">
          <h3 style="margin:0 0 10px 0; font-size:15px;">Sofar Fault Registers</h3>
          <div style="font-size:12.5px; color:var(--text-secondary); line-height:1.8;">
            Fault 1: <strong>${smF.fault1 ?? 0}</strong> &bull; Fault 2: <strong>${smF.fault2 ?? 0}</strong> &bull; Fault 3: <strong>${smF.fault3 ?? 0}</strong><br>
            Fault 4: <strong>${smF.fault4 ?? 0}</strong> &bull; Fault 5: <strong>${smF.fault5 ?? 0}</strong> &bull; Alert: <strong>${smF.alert ?? 0}</strong>
          </div>
          ${(sm?.status?.faults || []).map((f) => `<div style="margin-top:8px; color:#fca5a5; font-size:12px;">🚨 ${escapeHtml(f)}</div>`).join('') || '<div style="margin-top:8px; color:#34d399; font-size:12px;">No Sofar faults.</div>'}
        </div>

        <div class="threshold-card">
          <h3 style="margin:0 0 10px 0; font-size:15px;">GoodWe Error &amp; Derating Registers</h3>
          <div style="font-size:12.5px; color:var(--text-secondary); line-height:1.8;">
            Error U32: <strong>${escapeHtml(String(gwF.error_codes_u32 || '0x00000000'))}</strong><br>
            Derating U32: <strong>${escapeHtml(String(gwF.derating_u32 || '0x00000000'))}</strong> &bull; Warning Code: <strong>${gwF.warning_code ?? 0}</strong>
          </div>
          ${(gw?.status?.faults || []).map((f) => `<div style="margin-top:8px; color:#fca5a5; font-size:12px;">🚨 ${escapeHtml(f)}</div>`).join('')}
          ${(gw?.status?.warnings || []).map((w) => `<div style="margin-top:8px; color:#fcd34d; font-size:12px;">⚠️ ${escapeHtml(w)}</div>`).join('')}
          ${(!(gw?.status?.faults?.length) && !(gw?.status?.warnings?.length)) ? '<div style="margin-top:8px; color:#34d399; font-size:12px;">No GoodWe faults or derating.</div>' : ''}
        </div>
      </div>
    `;
  }

  // RAW REGISTERS & CONFIG
  const smRaw = latestSolarRaw?.solarman_sofar?.raw_registers || {};
  const gwRaw = latestSolarRaw?.goodwe_solargo?.raw_registers || {};
  const smCfg = latestSolarCfg?.solarman || {};
  const gwCfg = latestSolarCfg?.goodwe || {};
  const renderRegTable = (regs) => {
    const entries = Object.entries(regs);
    if (!entries.length) return `<div style="font-size:12px; color:var(--text-secondary);">No register data captured yet.</div>`;
    return `
      <div style="max-height:260px; overflow:auto; border:1px solid var(--border-color); border-radius:8px;">
        <table class="data-table" style="font-size:12px;">
          <thead><tr><th>Register</th><th>Decimal</th><th>Hex</th></tr></thead>
          <tbody>${entries.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${v}</td><td>0x${Number(v).toString(16).toUpperCase().padStart(4, '0')}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    `;
  };

  return `
    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(340px, 1fr)); gap:18px;">
      <div class="threshold-card">
        <h3 style="margin:0 0 12px 0; font-size:15px; color:#38bdf8;">⚙️ Inverter LAN Configuration</h3>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
          <label>Sofar IP<input id="sol-cfg-sm-ip" class="login-input" value="${escapeHtml(smCfg.ip || '192.168.1.179')}" style="width:100%; margin-top:4px;"></label>
          <label>Sofar Port<input id="sol-cfg-sm-port" type="number" class="login-input" value="${smCfg.port || 8899}" style="width:100%; margin-top:4px;"></label>
          <label>Logger Serial<input id="sol-cfg-sm-serial" type="number" class="login-input" value="${smCfg.serial || 2964136793}" style="width:100%; margin-top:4px;"></label>
          <label>Modbus Slave<input id="sol-cfg-sm-slave" type="number" class="login-input" value="${smCfg.slave || 1}" style="width:100%; margin-top:4px;"></label>
          <label>GoodWe IP<input id="sol-cfg-gw-ip" class="login-input" value="${escapeHtml(gwCfg.ip || '192.168.1.119')}" style="width:100%; margin-top:4px;"></label>
          <label>GoodWe Port<input id="sol-cfg-gw-port" type="number" class="login-input" value="${gwCfg.port || 502}" style="width:100%; margin-top:4px;"></label>
          <label>GoodWe Unit<input id="sol-cfg-gw-unit" type="number" class="login-input" value="${gwCfg.unit || 247}" style="width:100%; margin-top:4px;"></label>
          <label>Poll Interval (s)<input id="sol-cfg-interval" type="number" class="login-input" value="${latestSolarCfg?.poll_interval_seconds || 4}" style="width:100%; margin-top:4px;"></label>
        </div>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:14px;">
          <button class="btn btn-primary" onclick="saveSolarDeviceConfig('inline')">Save &amp; Re-Poll Inverters</button>
          <button class="btn" id="sol-cfg-scan-btn" onclick="runSolarLanScan('sol-cfg')">🔍 Scan LAN</button>
        </div>
        <div id="sol-cfg-scan-results" style="margin-top:10px;"></div>
      </div>

      <div class="threshold-card">
        <h3 style="margin:0 0 8px 0; font-size:15px;">🔍 Sofar Raw Registers (${Object.keys(smRaw).length})</h3>
        ${renderRegTable(smRaw)}
        <h3 style="margin:14px 0 8px 0; font-size:15px;">🔍 GoodWe Raw Registers (${Object.keys(gwRaw).length})</h3>
        ${renderRegTable(gwRaw)}
      </div>
    </div>
  `;
}

function renderSolarSystemPage() {
  const live = latestSolarLive || { plant: {}, inverters: {}, history: [] };
  const p = live.plant || {};
  const sm = live.inverters?.solarman_sofar || {};
  const gw = live.inverters?.goodwe_solargo || {};
  const onlineCnt = p.online_count || 0;

  return `
    <div class="breaker-header-bar">
      <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
        <div class="breaker-device-avatar" style="background:linear-gradient(135deg, rgba(245,158,11,0.2), rgba(16,185,129,0.2)); color:#fbbf24;">☀️</div>
        <div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="font-size:18px; font-weight:700;">Solar Plant Live Monitor — Solarman Smart &amp; SolarGo</span>
            <span class="status-badge ${onlineCnt > 0 ? 'badge-online' : 'badge-offline'}" id="solar-online-badge">
              <span class="pulse-dot"></span> ${onlineCnt} / 2 INVERTERS ONLINE
            </span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
            <span class="breaker-meta-pill" onclick="openSolarIpModal('solarman')" style="cursor:pointer;" title="Click to change Sofar IP">☀️ Inv 1 (Sofar): <strong>${escapeHtml(sm.connection?.logger_ip || '192.168.1.179')}:${sm.connection?.port || 8899}</strong> ✏️</span>
            <span class="breaker-meta-pill" onclick="openSolarIpModal('goodwe')" style="cursor:pointer;" title="Click to change GoodWe IP">⚡ Inv 2 (GoodWe): <strong>${escapeHtml(gw.connection?.logger_ip || '192.168.1.119')}:${gw.connection?.port || 502}</strong> ✏️</span>
            <span class="breaker-meta-pill">🔋 Today: <strong>${fmtNum(p.total_daily_kwh, 2)} kWh</strong></span>
          </div>
        </div>
      </div>

      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="switchView('solar-bill')">🧾 Energy &amp; Bill Compare</button>
        <button class="btn" onclick="openSolarIpModal('all')">🌐 Change IP</button>
        <button class="btn" onclick="switchSolarSubTab('raw')">⚙️ Raw &amp; Config</button>
        <button class="btn" onclick="refreshSolarNow()">🔄 Refresh Now</button>
      </div>
    </div>

    <div class="breaker-tabs-nav">
      <button class="breaker-tab-btn ${solarSubTab === 'live' ? 'active' : ''}" onclick="switchSolarSubTab('live')">☀️ Live Plant &amp; Inverters</button>
      <button class="breaker-tab-btn ${solarSubTab === 'daily' ? 'active' : ''}" onclick="switchSolarSubTab('daily')">📅 Daily Generation (Inv 1 &amp; 2)</button>
      <button class="breaker-tab-btn ${solarSubTab === 'alarms' ? 'active' : ''}" onclick="switchSolarSubTab('alarms')">
        🚨 Alarms &amp; Faults ${p.fault_count > 0 ? `<span class="status-badge badge-offline" style="font-size:9px; padding:1px 5px; margin-left:4px;">${p.fault_count}</span>` : ''}
      </button>
      <button class="breaker-tab-btn ${solarSubTab === 'raw' ? 'active' : ''}" onclick="switchSolarSubTab('raw')">🔍 Raw Registers &amp; Config</button>
    </div>

    <div id="solar-subtab-body">${renderSolarSubTabContent()}</div>
  `;
}

// ---------------------------------------------------------------------------
// Separate Tab: Energy Consumption vs Solar Output & Bill Compare / Write
// ---------------------------------------------------------------------------
function renderSolarBillPage() {
  const calc = latestSolarCalc || {};
  const lb = calc.live_balance || {};
  const pr = calc.projection || {};
  const s = calc.settings || {};
  const isHourly = dailyDaysWindow === '24h';
  const src = isHourly ? (latestSolarHourly || { hours: [], totals: {} }) : (latestSolarDaily || { rows: [], totals: {} });
  const rows = isHourly ? (src.hours || []) : (src.rows || []);
  const tableRows = isHourly ? [...rows].reverse() : rows;
  const tot = src.totals || {};
  const cur = escapeHtml(s.currency || '$');
  const periodLabel = isHourly ? '24h' : `${dailyDaysWindow}d`;
  const kwhDigits = isHourly ? 3 : 2;
  const periodButtons = [
    { id: '24h', label: '⏱️ Last 24h (Hourly)' },
    { id: 7, label: '7 Days' },
    { id: 30, label: '30 Days' },
    { id: 90, label: '90 Days' }
  ];

  const netW = Number(lb.net_grid_power_w) || 0;
  const netTxt = netW <= 0 ? `Exporting ${fmtNum(Math.abs(netW), 0)} W` : `Importing ${fmtNum(netW, 0)} W`;
  const netColor = netW <= 0 ? '#34d399' : '#fbbf24';
  const pctSavings = (Number(tot.bill_without_solar) || 0) > 0
    ? ((Number(tot.savings_amount) / Number(tot.bill_without_solar)) * 100)
    : 0;

  return `
    <div class="breaker-header-bar">
      <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
        <div class="breaker-device-avatar" style="background:linear-gradient(135deg, rgba(16,185,129,0.22), rgba(56,189,248,0.22)); color:#34d399;">🧾</div>
        <div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="font-size:18px; font-weight:700;">Solar Output vs Consumption &amp; Electricity Bill</span>
            <span class="status-badge badge-online"><span class="pulse-dot"></span> LIVE NET METERING</span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
            <span class="breaker-meta-pill">☀️ Live Solar: <strong>${fmtNum(lb.solar_ac_power_w, 0)} W</strong></span>
            <span class="breaker-meta-pill">⚡ Live Breaker Load: <strong>${fmtNum(lb.load_power_w, 0)} W</strong></span>
            <span class="breaker-meta-pill" style="color:${netColor};">🔁 Net Grid: <strong>${netTxt}</strong></span>
            <span class="breaker-meta-pill">💱 Import: <strong>${cur}${fmtNum(s.tariff_rate, 2)}/kWh</strong> &bull; Export: <strong>${cur}${fmtNum(s.solar_export_tariff, 2)}/kWh</strong></span>
          </div>
        </div>
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <button class="btn" onclick="switchView('solar')">☀️ Back to Solar Inverters</button>
        <button class="btn btn-primary" onclick="loadSolarBillView()">🔄 Refresh Comparison</button>
      </div>
    </div>

    <div class="breaker-tabs-nav">
      <button class="breaker-tab-btn ${billSubTab === 'compare' ? 'active' : ''}" onclick="switchSolarBillTab('compare')">📊 Output vs Consumption &amp; Bill</button>
      <button class="breaker-tab-btn ${billSubTab === 'write' ? 'active' : ''}" onclick="switchSolarBillTab('write')">✍️ Write &amp; Compare Utility Bill</button>
      <button class="breaker-tab-btn ${billSubTab === 'calculator' ? 'active' : ''}" onclick="switchSolarBillTab('calculator')">🧮 Tariff, Sizing &amp; ROI Calculator</button>
    </div>

    ${billSubTab === 'compare' ? `
      <div class="breaker-metrics-grid" style="margin-bottom:18px;">
        <div class="breaker-metric-card pwr">
          <div class="breaker-metric-header"><span>Solar Generated (${periodLabel})</span><span>☀️</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val">${fmtNum(tot.combined_solar_kwh, kwhDigits)}</span><span class="breaker-metric-unit">kWh</span></div>
          <div class="breaker-metric-footer"><span>Inv1: ${fmtNum(tot.inv1_kwh, isHourly ? 2 : 1)}</span><span>Inv2: ${fmtNum(tot.inv2_kwh, isHourly ? 2 : 1)}</span></div>
        </div>
        <div class="breaker-metric-card curr">
          <div class="breaker-metric-header"><span>Home Consumption (${periodLabel})</span><span>⚡</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val">${fmtNum(tot.consumption_kwh, kwhDigits)}</span><span class="breaker-metric-unit">kWh</span></div>
          <div class="breaker-metric-footer"><span>Smart Breaker Load</span><span>Today: ${fmtNum(lb.today_load_kwh, 2)} kWh</span></div>
        </div>
        <div class="breaker-metric-card leakage">
          <div class="breaker-metric-header"><span>Bill Without Solar (${periodLabel})</span><span>📄</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val">${cur}${fmtNum(tot.bill_without_solar, 2)}</span></div>
          <div class="breaker-metric-footer"><span>At ${cur}${fmtNum(s.tariff_rate, 2)}/kWh</span><span>100% Grid</span></div>
        </div>
        <div class="breaker-metric-card energy">
          <div class="breaker-metric-header"><span>Net Bill With Solar (${periodLabel})</span><span>💰</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="color:${Number(tot.net_bill_with_solar) <= 0 ? '#34d399' : 'var(--text-primary)'};">${cur}${fmtNum(tot.net_bill_with_solar, 2)}</span></div>
          <div class="breaker-metric-footer"><span>Savings: <strong style="color:#34d399;">${cur}${fmtNum(tot.savings_amount, 2)}</strong></span><span>${fmtNum(pctSavings, 1)}% reduction</span></div>
        </div>
      </div>

      <div class="threshold-card" style="margin-bottom:18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <h3 style="margin:0; font-size:15px; color:#38bdf8;">⚡ Solar Output vs Home Consumption (${isHourly ? 'Last 24h Hourly' : 'Daily'} Comparison)</h3>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${periodButtons.map((b) => `<button class="btn ${dailyDaysWindow === b.id ? 'btn-primary' : ''}" onclick="changeSolarDailyWindow('${b.id}', true)" style="font-size:12px; padding:5px 10px;">${b.label}</button>`).join('')}
          </div>
        </div>
        ${renderDailyCompareSvg(rows, 'compare', isHourly)}
      </div>

      <div style="background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:12px; overflow:auto;">
        <table class="data-table">
          <thead>
            <tr>
              <th>${isHourly ? 'Hour Window' : 'Date'}</th>
              <th>Inv 1 (kWh)</th>
              <th>Inv 2 (kWh)</th>
              <th>Total Solar</th>
              <th>Consumed</th>
              <th>Self-Used</th>
              <th>Exported</th>
              <th>Grid Import</th>
              <th>Bill w/o Solar</th>
              <th>Net Bill w/ Solar</th>
              <th>Savings</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows.map((r) => `
              <tr>
                <td><strong>${escapeHtml(isHourly ? (r.time_slot || r.label) : r.date)}</strong></td>
                <td>${fmtNum(r.inv1_kwh, kwhDigits)}</td>
                <td>${fmtNum(r.inv2_kwh, kwhDigits)}</td>
                <td style="color:#34d399; font-weight:700;">${fmtNum(r.combined_solar_kwh, kwhDigits)}</td>
                <td style="color:#fbbf24; font-weight:700;">${fmtNum(r.consumption_kwh, kwhDigits)}</td>
                <td>${fmtNum(r.self_consumed_kwh, kwhDigits)}</td>
                <td>${fmtNum(r.exported_kwh, kwhDigits)}</td>
                <td>${fmtNum(r.grid_import_kwh, kwhDigits)}</td>
                <td>${cur}${fmtNum(r.bill_without_solar, 2)}</td>
                <td><strong>${cur}${fmtNum(r.net_bill_with_solar, 2)}</strong></td>
                <td style="color:#34d399; font-weight:700;">${cur}${fmtNum(r.savings_amount, 2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : ''}

    ${billSubTab === 'write' ? `
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(340px, 1fr)); gap:18px;">
        <div class="threshold-card">
          <h3 style="margin:0 0 12px 0; font-size:15px; color:#38bdf8;">✍️ Write / Record Utility Electricity Bill</h3>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
            <label style="grid-column:span 2;">Billing Period Label<input id="bill-period" class="login-input" placeholder="e.g. December 2026" value="${escapeHtml(new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }))}" style="width:100%; margin-top:4px;"></label>
            <label>Start Date<input id="bill-start" type="date" class="login-input" value="${monthStartISO()}" style="width:100%; margin-top:4px;"></label>
            <label>End Date<input id="bill-end" type="date" class="login-input" value="${todayISO()}" style="width:100%; margin-top:4px;"></label>
            <label>Billed Grid Import (kWh)<input id="bill-import-kwh" type="number" step="0.1" class="login-input" value="0" style="width:100%; margin-top:4px;"></label>
            <label>Billed Grid Export (kWh)<input id="bill-export-kwh" type="number" step="0.1" class="login-input" value="0" style="width:100%; margin-top:4px;"></label>
            <label>Fixed Meter Charge (${cur})<input id="bill-fixed" type="number" step="1" class="login-input" value="${s.solar_fixed_charge || 0}" style="width:100%; margin-top:4px;"></label>
            <label>Taxes / Duty (${cur})<input id="bill-tax" type="number" step="1" class="login-input" value="0" style="width:100%; margin-top:4px;"></label>
            <label style="grid-column:span 2;">Actual Utility Bill Amount (${cur})<input id="bill-actual" type="number" step="0.01" class="login-input" placeholder="Amount printed on electricity bill" value="0" style="width:100%; margin-top:4px;"></label>
            <label style="grid-column:span 2;">Notes<input id="bill-notes" class="login-input" placeholder="Meter reading / remarks" style="width:100%; margin-top:4px;"></label>
          </div>
          <button class="btn btn-primary" onclick="saveUtilityBillEntry()" style="margin-top:14px;">💾 Save &amp; Compare Against Solar Logs</button>
        </div>

        <div class="threshold-card">
          <h3 style="margin:0 0 12px 0; font-size:15px;">📑 Written Bills vs Recorded Solar &amp; Breaker Data</h3>
          ${latestSolarBills.length === 0
            ? '<div style="padding:24px; text-align:center; color:var(--text-secondary);">No utility bills written yet. Enter your monthly bill on the left to compare against recorded Inv 1, Inv 2 &amp; Smart Breaker energy!</div>'
            : `<div style="overflow:auto;"><table class="data-table" style="font-size:12px;">
                <thead><tr><th>Period</th><th>Dates</th><th>Recorded Solar (Inv1+Inv2)</th><th>Recorded Load</th><th>Est. Net Bill</th><th>Written Bill</th><th>Variance</th><th></th></tr></thead>
                <tbody>
                  ${latestSolarBills.map((b) => `
                    <tr>
                      <td><strong>${escapeHtml(b.billing_period)}</strong></td>
                      <td>${escapeHtml(b.start_date)} → ${escapeHtml(b.end_date)}</td>
                      <td style="color:#34d399;">${fmtNum(b.recorded_solar_kwh, 2)} kWh <span style="color:var(--text-secondary);">(${fmtNum(b.recorded_inv1_kwh, 1)}+${fmtNum(b.recorded_inv2_kwh, 1)})</span></td>
                      <td>${fmtNum(b.recorded_consumption_kwh, 2)} kWh</td>
                      <td>${cur}${fmtNum(b.est_net_bill_with_solar, 2)}</td>
                      <td><strong>${cur}${fmtNum(b.actual_bill_amount, 2)}</strong></td>
                      <td style="color:${Number(b.variance_vs_actual) > 0 ? '#f87171' : '#34d399'};">${cur}${fmtNum(b.variance_vs_actual, 2)}</td>
                      <td><button class="btn btn-danger" onclick="deleteUtilityBillEntry(${b.id})" style="font-size:11px; padding:3px 8px;">✕</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table></div>`
          }
        </div>
      </div>
    ` : ''}

    ${billSubTab === 'calculator' ? `
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(340px, 1fr)); gap:18px;">
        <div class="threshold-card">
          <h3 style="margin:0 0 12px 0; font-size:15px; color:#38bdf8;">🧮 Tariff &amp; Solar ROI Calculator</h3>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
            <label>Plant Capacity (kWp)<input id="calc-kwp" type="number" step="0.1" class="login-input" value="${s.solar_capacity_kwp ?? 6.0}" style="width:100%; margin-top:4px;"></label>
            <label>Peak Sun Hours / Day<input id="calc-sun" type="number" step="0.1" class="login-input" value="${s.solar_peak_sun_hours ?? 5.0}" style="width:100%; margin-top:4px;"></label>
            <label>Derate Factor<input id="calc-derate" type="number" step="0.01" class="login-input" value="${s.solar_derate_factor ?? 0.82}" style="width:100%; margin-top:4px;"></label>
            <label>Currency<input id="calc-curr" class="login-input" value="${cur}" style="width:100%; margin-top:4px;"></label>
            <label>Import Tariff (/kWh)<input id="calc-import" type="number" step="0.01" class="login-input" value="${s.tariff_rate ?? 0.15}" style="width:100%; margin-top:4px;"></label>
            <label>Export Feed-in Tariff (/kWh)<input id="calc-export" type="number" step="0.01" class="login-input" value="${s.solar_export_tariff ?? 0.08}" style="width:100%; margin-top:4px;"></label>
            <label>Monthly Fixed Charge<input id="calc-fixed" type="number" step="1" class="login-input" value="${s.solar_fixed_charge ?? 0}" style="width:100%; margin-top:4px;"></label>
            <label>System Cost<input id="calc-cost" type="number" step="50" class="login-input" value="${s.solar_system_cost ?? 4500}" style="width:100%; margin-top:4px;"></label>
          </div>
          <div style="display:flex; gap:10px; margin-top:14px;">
            <button class="btn btn-primary" onclick="runSolarCalculation(false)">Calculate</button>
            <button class="btn" onclick="runSolarCalculation(true)">Save Tariff &amp; Defaults</button>
          </div>
        </div>

        <div class="threshold-card">
          <h3 style="margin:0 0 12px 0; font-size:15px;">📊 Live Balance &amp; Projected ROI</h3>
          <div class="breaker-metrics-grid">
            <div class="breaker-metric-card pwr" style="padding:12px;">
              <div class="breaker-metric-header"><span>Today Est. Savings</span><span>💰</span></div>
              <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:20px;">${cur}${fmtNum(lb.today_estimated_savings, 2)}</span></div>
              <div class="breaker-metric-footer"><span>Self-Use: ${fmtNum(lb.self_consumption_pct, 1)}%</span><span>Indep: ${fmtNum(lb.grid_independence_pct, 1)}%</span></div>
            </div>
            <div class="breaker-metric-card volt" style="padding:12px;">
              <div class="breaker-metric-header"><span>Est. Monthly / Annual Yield</span><span>☀️</span></div>
              <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:18px;">${fmtNum(pr.est_monthly_kwh, 0)} / ${fmtNum(pr.est_annual_kwh, 0)}</span><span class="breaker-metric-unit">kWh</span></div>
            </div>
            <div class="breaker-metric-card energy" style="padding:12px;">
              <div class="breaker-metric-header"><span>Est. Annual Savings</span><span>📈</span></div>
              <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:20px; color:#34d399;">${cur}${fmtNum(pr.est_annual_savings, 2)}</span></div>
              <div class="breaker-metric-footer"><span>Payback: ${fmtNum(pr.payback_years, 1)} yrs</span><span>ROI: ${fmtNum(pr.annual_roi_pct, 1)}%</span></div>
            </div>
            <div class="breaker-metric-card freq" style="padding:12px;">
              <div class="breaker-metric-header"><span>CO₂ Offset</span><span>🌿</span></div>
              <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:18px;">${fmtNum(lb.co2_offset_today_kg, 2)} / ${fmtNum(lb.co2_offset_lifetime_kg, 0)}</span><span class="breaker-metric-unit">kg</span></div>
            </div>
          </div>
        </div>
      </div>
    ` : ''}
  `;
}

// ---------------------------------------------------------------------------
// Loaders & Actions
// ---------------------------------------------------------------------------
async function loadSolarView() {
  const container = document.getElementById('content-area');
  try {
    const daysParam = dailyDaysWindow === '24h' ? 30 : dailyDaysWindow;
    const [liveRes, dailyRes, hourlyRes, rawRes, cfgRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/solar/live`).then((r) => r.json()),
      fetchWithAuth(`${API_BASE}/solar/daily?days=${daysParam}`).then((r) => r.json()),
      fetchWithAuth(`${API_BASE}/solar/hourly`).then((r) => r.json()),
      solarSubTab === 'raw' ? fetchWithAuth(`${API_BASE}/solar/raw`).then((r) => r.json()) : Promise.resolve(latestSolarRaw),
      solarSubTab === 'raw' ? fetchWithAuth(`${API_BASE}/solar/config`).then((r) => r.json()) : Promise.resolve({ config: latestSolarCfg })
    ]);
    latestSolarLive = liveRes;
    latestSolarDaily = dailyRes;
    latestSolarHourly = hourlyRes;
    latestSolarRaw = rawRes;
    latestSolarCfg = cfgRes?.config || latestSolarCfg;
    container.innerHTML = renderSolarSystemPage();
  } catch (err) {
    container.innerHTML = `<div class="threshold-card" style="color:#fca5a5;">Failed to load Solar System: ${escapeHtml(err.message)}</div>`;
  }
}

async function loadSolarBillView() {
  const container = document.getElementById('content-area');
  try {
    const daysParam = dailyDaysWindow === '24h' ? 30 : dailyDaysWindow;
    const [calcRes, dailyRes, hourlyRes, billsRes] = await Promise.all([
      fetchWithAuth(`${API_BASE}/solar/calculate`).then((r) => r.json()),
      fetchWithAuth(`${API_BASE}/solar/daily?days=${daysParam}`).then((r) => r.json()),
      fetchWithAuth(`${API_BASE}/solar/hourly`).then((r) => r.json()),
      fetchWithAuth(`${API_BASE}/solar/bills`).then((r) => r.json())
    ]);
    latestSolarCalc = calcRes;
    latestSolarDaily = dailyRes;
    latestSolarHourly = hourlyRes;
    latestSolarBills = billsRes?.bills || [];
    container.innerHTML = renderSolarBillPage();
  } catch (err) {
    container.innerHTML = `<div class="threshold-card" style="color:#fca5a5;">Failed to load Energy &amp; Bill Compare: ${escapeHtml(err.message)}</div>`;
  }
}

function updateSolarDom(livePayload) {
  if (!livePayload) return;
  latestSolarLive = livePayload;
  if (state.currentView === 'solar' && solarSubTab === 'live') {
    const body = document.getElementById('solar-subtab-body');
    if (body) body.innerHTML = renderSolarSubTabContent();
    const badge = document.getElementById('solar-online-badge');
    if (badge) {
      const cnt = livePayload.plant?.online_count || 0;
      badge.className = `status-badge ${cnt > 0 ? 'badge-online' : 'badge-offline'}`;
      badge.innerHTML = `<span class="pulse-dot"></span> ${cnt} / 2 INVERTERS ONLINE`;
    }
  }
}

async function switchSolarSubTab(tab) {
  solarSubTab = tab;
  await loadSolarView();
}

async function switchSolarBillTab(tab) {
  billSubTab = tab;
  await loadSolarBillView();
}

async function changeSolarDailyWindow(days, isBillView = false) {
  dailyDaysWindow = days === '24h' ? '24h' : Number(days);
  if (isBillView || state.currentView === 'solar-bill') await loadSolarBillView();
  else await loadSolarView();
}

async function refreshSolarNow() {
  try {
    latestSolarLive = await fetchWithAuth(`${API_BASE}/solar/refresh`, { method: 'POST' }).then((r) => r.json());
    await loadSolarView();
    showToast({ title: 'Solar Refreshed', message: 'Polled Inverter 1 (Sofar) & Inverter 2 (GoodWe).', severity: 'SUCCESS' });
  } catch (err) {
    showToast({ title: 'Solar Refresh Failed', message: err.message, severity: 'ERROR' });
  }
}

async function runSolarCalculation(save) {
  const payload = {
    solar_capacity_kwp: Number(document.getElementById('calc-kwp')?.value || 6),
    solar_peak_sun_hours: Number(document.getElementById('calc-sun')?.value || 5),
    solar_derate_factor: Number(document.getElementById('calc-derate')?.value || 0.82),
    currency: document.getElementById('calc-curr')?.value || '$',
    tariff_rate: Number(document.getElementById('calc-import')?.value || 0.15),
    solar_export_tariff: Number(document.getElementById('calc-export')?.value || 0.08),
    solar_fixed_charge: Number(document.getElementById('calc-fixed')?.value || 0),
    solar_system_cost: Number(document.getElementById('calc-cost')?.value || 4500),
    save: Boolean(save)
  };
  try {
    latestSolarCalc = await fetchWithAuth(`${API_BASE}/solar/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then((r) => r.json());
    const container = document.getElementById('content-area');
    if (container && state.currentView === 'solar-bill') container.innerHTML = renderSolarBillPage();
    if (save) showToast({ title: 'Tariff Settings Saved', message: 'Saved tariff and solar calculator defaults.', severity: 'SUCCESS' });
  } catch (err) {
    showToast({ title: 'Calculation Failed', message: err.message, severity: 'ERROR' });
  }
}

async function saveUtilityBillEntry() {
  const payload = {
    billing_period: document.getElementById('bill-period')?.value || 'Monthly Bill',
    start_date: document.getElementById('bill-start')?.value || monthStartISO(),
    end_date: document.getElementById('bill-end')?.value || todayISO(),
    grid_import_kwh: Number(document.getElementById('bill-import-kwh')?.value || 0),
    grid_export_kwh: Number(document.getElementById('bill-export-kwh')?.value || 0),
    fixed_charges: Number(document.getElementById('bill-fixed')?.value || 0),
    taxes_fees: Number(document.getElementById('bill-tax')?.value || 0),
    actual_bill_amount: Number(document.getElementById('bill-actual')?.value || 0),
    notes: document.getElementById('bill-notes')?.value || ''
  };
  try {
    const res = await fetchWithAuth(`${API_BASE}/solar/bills`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then((r) => r.json());
    if (!res.success) throw new Error(res.error || 'Failed to save bill');
    latestSolarBills = res.bills || [];
    const container = document.getElementById('content-area');
    if (container) container.innerHTML = renderSolarBillPage();
    showToast({ title: 'Utility Bill Saved', message: 'Bill compared against recorded solar & breaker data.', severity: 'SUCCESS' });
  } catch (err) {
    showToast({ title: 'Save Bill Failed', message: err.message, severity: 'ERROR' });
  }
}

async function deleteUtilityBillEntry(id) {
  try {
    const res = await fetchWithAuth(`${API_BASE}/solar/bills/${id}`, { method: 'DELETE' }).then((r) => r.json());
    latestSolarBills = res.bills || [];
    const container = document.getElementById('content-area');
    if (container) container.innerHTML = renderSolarBillPage();
  } catch (err) {
    showToast({ title: 'Delete Failed', message: err.message, severity: 'ERROR' });
  }
}

async function openSolarIpModal(focusTarget = 'all') {
  try {
    const cfgRes = await fetchWithAuth(`${API_BASE}/solar/config`).then((r) => r.json());
    if (cfgRes?.config) latestSolarCfg = cfgRes.config;
  } catch (_) {
    // Use cached latestSolarCfg fallback if config fetch fails
  }

  const cfg = latestSolarCfg || {};
  const smCfg = cfg.solarman || {};
  const gwCfg = cfg.goodwe || {};
  const liveInvs = latestSolarLive?.inverters || {};
  const smOn = Boolean(liveInvs.solarman_sofar?.online);
  const gwOn = Boolean(liveInvs.goodwe_solargo?.online);

  const smBorder = focusTarget === 'solarman' ? '1px solid #38bdf8' : '1px solid var(--border-color)';
  const gwBorder = focusTarget === 'goodwe' ? '1px solid #a855f7' : '1px solid var(--border-color)';

  openModal(`
    <div class="modal-card" style="max-width:640px;">
      <div class="modal-header">
        <h3>🌐 Change Inverter IP &amp; Network Settings</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:12px; font-size:12.5px;">
        <div style="padding:12px; border-radius:10px; border:${smBorder}; background:rgba(255,255,255,0.02);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong style="color:#38bdf8;">☀️ Inverter 1 — Sofar Solar (Solarman V5)</strong>
            <span class="status-badge ${smOn ? 'badge-online' : 'badge-offline'}" style="font-size:10px;">${smOn ? 'ONLINE' : 'OFFLINE'}</span>
          </div>
          <div style="display:grid; grid-template-columns:2fr 1fr 1.3fr 0.8fr; gap:8px;">
            <label>IP Address<input id="sol-modal-sm-ip" class="login-input" value="${escapeHtml(smCfg.ip || '192.168.1.179')}" style="width:100%; margin-top:4px;"></label>
            <label>Port<input id="sol-modal-sm-port" type="number" class="login-input" value="${smCfg.port || 8899}" style="width:100%; margin-top:4px;"></label>
            <label>Logger SN<input id="sol-modal-sm-serial" type="number" class="login-input" value="${smCfg.serial || 2964136793}" style="width:100%; margin-top:4px;"></label>
            <label>Slave<input id="sol-modal-sm-slave" type="number" class="login-input" value="${smCfg.slave || 1}" style="width:100%; margin-top:4px;"></label>
          </div>
        </div>

        <div style="padding:12px; border-radius:10px; border:${gwBorder}; background:rgba(255,255,255,0.02);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong style="color:#c084fc;">⚡ Inverter 2 — GoodWe GW3000-XS (Modbus TCP)</strong>
            <span class="status-badge ${gwOn ? 'badge-online' : 'badge-offline'}" style="font-size:10px;">${gwOn ? 'ONLINE' : 'OFFLINE'}</span>
          </div>
          <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:8px;">
            <label>IP Address<input id="sol-modal-gw-ip" class="login-input" value="${escapeHtml(gwCfg.ip || '192.168.1.119')}" style="width:100%; margin-top:4px;"></label>
            <label>Port<input id="sol-modal-gw-port" type="number" class="login-input" value="${gwCfg.port || 502}" style="width:100%; margin-top:4px;"></label>
            <label>Unit ID<input id="sol-modal-gw-unit" type="number" class="login-input" value="${gwCfg.unit || 247}" style="width:100%; margin-top:4px;"></label>
            <label>Poll (s)<input id="sol-modal-interval" type="number" class="login-input" value="${cfg.poll_interval_seconds || 4}" style="width:100%; margin-top:4px;"></label>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <button class="btn" id="sol-modal-scan-btn" onclick="runSolarLanScan('sol-modal')">🔍 Auto-Scan LAN for Inverters</button>
          <span style="font-size:11px; color:var(--text-secondary);">Changes save persistently to config.json &amp; immediately re-poll.</span>
        </div>
        <div id="sol-modal-scan-results"></div>

        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:6px; border-top:1px solid var(--border-color); padding-top:12px;">
          <button class="btn" onclick="closeModal()">Cancel</button>
          <button class="btn btn-primary" id="sol-modal-save-btn" onclick="saveSolarDeviceConfig('modal')">💾 Save &amp; Connect</button>
        </div>
      </div>
    </div>
  `);
}

function applyScannedSolarIp(prefix, target, ip) {
  const inputId = `${prefix}-${target === 'solarman' ? 'sm' : 'gw'}-ip`;
  const el = document.getElementById(inputId);
  if (el) {
    el.value = ip;
    el.focus();
  }
}

async function runSolarLanScan(prefix = 'sol-modal') {
  const btn = document.getElementById(`${prefix}-scan-btn`);
  const box = document.getElementById(`${prefix}-scan-results`);
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Scanning LAN...';
  }
  if (box) {
    box.innerHTML = `<div style="padding:8px 10px; border-radius:8px; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.25); font-size:12px; color:#38bdf8;">Scanning local /24 subnet for Solarman (:8899) &amp; GoodWe (:502)...</div>`;
  }
  try {
    const res = await fetchWithAuth(`${API_BASE}/solar/scan`, { method: 'POST' }).then((r) => r.json());
    const smList = res?.candidates?.solarman || [];
    const gwList = res?.candidates?.goodwe || [];
    const subnets = (res?.scanned_subnets || []).join(', ') || 'LAN';

    const renderGroup = (title, items, target, color) => {
      if (!items.length) return `<div style="color:var(--text-secondary); font-size:11.5px;">${title}: None found</div>`;
      return `
        <div style="margin-top:6px;">
          <div style="font-size:11px; font-weight:700; color:${color}; margin-bottom:4px;">${title}</div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${items.map((c) => {
              const info = c.model || c.serial_number ? ` (${escapeHtml([c.model, c.serial_number].filter(Boolean).join(' • '))})` : '';
              return `<button class="btn" style="padding:4px 10px; font-size:11.5px; border-color:${color};" onclick="applyScannedSolarIp('${prefix}', '${target}', '${escapeHtml(c.ip)}')">Use ${escapeHtml(c.ip)}:${c.port}${info}</button>`;
            }).join('')}
          </div>
        </div>
      `;
    };

    if (box) {
      box.innerHTML = `
        <div style="padding:10px 12px; border-radius:8px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); font-size:12px;">
          <div style="font-size:11px; color:var(--text-secondary);">Scanned: <strong>${escapeHtml(subnets)}</strong> — click a result to fill its IP box:</div>
          ${renderGroup('☀️ Sofar / Solarman (:8899)', smList, 'solarman', '#38bdf8')}
          ${renderGroup('⚡ GoodWe Modbus TCP (:502)', gwList, 'goodwe', '#c084fc')}
        </div>
      `;
    }
  } catch (err) {
    if (box) {
      box.innerHTML = `<div style="padding:8px 10px; border-radius:8px; background:rgba(239,68,68,0.12); color:#fca5a5; font-size:12px;">Scan failed: ${escapeHtml(err.message)}</div>`;
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = prefix === 'sol-modal' ? '🔍 Auto-Scan LAN for Inverters' : '🔍 Scan LAN';
    }
  }
}

async function saveSolarDeviceConfig(source = 'inline') {
  const pfx = source === 'modal' ? 'sol-modal' : 'sol-cfg';
  const smIp = (document.getElementById(`${pfx}-sm-ip`)?.value || '').trim();
  const gwIp = (document.getElementById(`${pfx}-gw-ip`)?.value || '').trim();
  if (!smIp || !gwIp) {
    showToast({ title: 'Invalid IP', message: 'Both Sofar and GoodWe IP addresses are required.', severity: 'WARNING' });
    return;
  }

  const payload = {
    enabled: true,
    direct_poll_enabled: true,
    poll_interval_seconds: Number(document.getElementById(`${pfx}-interval`)?.value || 4),
    solarman: {
      enabled: true,
      ip: smIp,
      port: Number(document.getElementById(`${pfx}-sm-port`)?.value || 8899),
      serial: Number(document.getElementById(`${pfx}-sm-serial`)?.value || 2964136793),
      slave: Number(document.getElementById(`${pfx}-sm-slave`)?.value || 1)
    },
    goodwe: {
      enabled: true,
      ip: gwIp,
      port: Number(document.getElementById(`${pfx}-gw-port`)?.value || 502),
      unit: Number(document.getElementById(`${pfx}-gw-unit`)?.value || 247)
    }
  };

  const saveBtn = document.getElementById(`${pfx}-save-btn`);
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ Saving & Polling...';
  }
  try {
    const resp = await fetchWithAuth(`${API_BASE}/solar/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (!resp.ok || !data?.success) {
      throw new Error(data?.error || `HTTP ${resp.status}`);
    }
    latestSolarCfg = data.config || payload;
    await fetchWithAuth(`${API_BASE}/solar/refresh`, { method: 'POST' }).catch(() => {});
    if (source === 'modal') closeModal();
    showToast({
      title: 'Inverter IP Updated',
      message: `Sofar: ${smIp} | GoodWe: ${gwIp} (saved & re-polled).`,
      severity: 'SUCCESS'
    });
    await loadSolarView();
  } catch (err) {
    showToast({ title: 'Config Save Failed', message: err.message, severity: 'ERROR' });
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = '💾 Save & Connect';
    }
  }
}

export {
  loadSolarView,
  loadSolarBillView,
  updateSolarDom,
  switchSolarSubTab,
  switchSolarBillTab,
  changeSolarDailyWindow,
  refreshSolarNow,
  runSolarCalculation,
  saveUtilityBillEntry,
  deleteUtilityBillEntry,
  openSolarIpModal,
  applyScannedSolarIp,
  runSolarLanScan,
  saveSolarDeviceConfig
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    loadSolarView,
    loadSolarBillView,
    updateSolarDom,
    switchSolarSubTab,
    switchSolarBillTab,
    changeSolarDailyWindow,
    refreshSolarNow,
    runSolarCalculation,
    saveUtilityBillEntry,
    deleteUtilityBillEntry,
    openSolarIpModal,
    applyScannedSolarIp,
    runSolarLanScan,
    saveSolarDeviceConfig
  });
}
