const FAULT_BITS = [
  'leakage_alarm',
  'overcurrent_alarm',
  'overvoltage_alarm',
  'undervoltage_alarm',
  'credit_alarm',
  'high_temp_alarm',
  'unbalance_alarm',
  'phase_loss_alarm',
  'reverse_phase_alarm',
  'overpower_alarm',
  'overload_alarm',
  'relay_failure_alarm'
];

/**
 * Decode Tuya DP 102 8-byte big-endian live electrical telemetry payload.
 * Bytes 0..1: Voltage (uint16 / 10 V)
 * Bytes 2..4: Current (uint24 / 1000 A)
 * Bytes 5..7: Active Power (uint24 W)
 */
function decodeDp102(payload) {
  if (typeof payload !== 'string' || !payload) return null;
  let raw;
  try {
    raw = Buffer.from(payload, 'base64');
  } catch {
    return null;
  }
  if (raw.length !== 8) return null;

  const vRaw = raw.readUInt16BE(0);
  const iRaw = (raw[2] << 16) | (raw[3] << 8) | raw[4];
  const pRaw = (raw[5] << 16) | (raw[6] << 8) | raw[7];

  return {
    voltage: Math.round((vRaw / 10.0) * 10) / 10,
    current: Math.round((iRaw / 1000.0) * 1000) / 1000,
    power_w: pRaw,
    power_kw: Math.round((pRaw / 1000.0) * 1000) / 1000,
    raw_hex: raw.toString('hex')
  };
}

/**
 * Decode Tuya DP 26 12-bit hardware fault bitmap.
 */
function decodeFaultBitmap(faultVal) {
  const val = Number(faultVal) || 0;
  const map = {};
  for (let i = 0; i < FAULT_BITS.length; i++) {
    map[FAULT_BITS[i]] = (val & (1 << i)) !== 0;
  }
  return map;
}

/**
 * Decode packed 4-byte rules in DP 109 (alarm_set_1) and DP 110 (alarm_set_2).
 */
function decodeAlarmRules(dps = {}) {
  let leakageThresholdMa = 30;
  let highTempThresholdC = 100;
  let overcurrentLimitA = dps['120'] !== undefined && Number(dps['120']) > 0 ? Number(dps['120']) : 63;

  const parseRules = (b64, onRule) => {
    if (typeof b64 !== 'string' || !b64) return;
    try {
      const raw = Buffer.from(b64, 'base64');
      for (let i = 0; i + 3 < raw.length; i += 4) {
        const typeId = raw[i];
        const status = raw[i + 1];
        const valU16 = raw.readUInt16BE(i + 2);
        const valI16 = raw.readInt16BE(i + 2);
        onRule(typeId, status, valU16, valI16);
      }
    } catch {}
  };

  parseRules(dps['109'], (typeId, _st, valU16, valI16) => {
    if (typeId === 4) leakageThresholdMa = valU16;
    else if (typeId === 5) highTempThresholdC = valI16;
  });

  parseRules(dps['110'], (typeId, _st, valU16) => {
    if (typeId === 1) overcurrentLimitA = valU16;
  });

  return { leakageThresholdMa, highTempThresholdC, overcurrentLimitA };
}

/**
 * Decode raw Tuya Thing Model (z5humpatqlqefnfe / tdq) DPS map into structured telemetry.
 * Avoids synthetic/mock electrical fallbacks when DPs are missing.
 */
function decodeDPS(dps = {}) {
  const dp102 = decodeDp102(dps['102']);
  const voltage = dp102 ? dp102.voltage : 0;
  const current = dp102 ? dp102.current : 0;
  const powerW = dp102 ? dp102.power_w : 0;
  const powerKw = dp102 ? dp102.power_kw : 0;
  const apparentVa = voltage > 0 && current > 0 ? Math.round(voltage * current * 10) / 10 : 0;

  let pf = 0;
  if (dps['115'] !== undefined && dps['115'] !== null) {
    pf = Math.round((Number(dps['115']) / 100.0) * 100) / 100;
  } else if (apparentVa > 0) {
    pf = Math.min(1.0, Math.round((powerW / apparentVa) * 1000) / 1000);
  }

  const freqRaw = dps['112'];
  const frequency = freqRaw !== undefined && freqRaw !== null ? Math.round((Number(freqRaw) / 10.0) * 10) / 10 : 50.0;
  const temperature = dps['114'] !== undefined && dps['114'] !== null ? Number(dps['114']) : 0;
  const energyRaw = dps['101'];
  const totalEnergyKwh = energyRaw !== undefined && energyRaw !== null ? Math.round((Number(energyRaw) / 100.0) * 100) / 100 : 0;

  // Contactor switch state: DP 108 primary, fallback to 1, 16, 103
  let breakerState = dps['108'];
  if (breakerState === undefined) breakerState = dps['1'];
  if (breakerState === undefined) breakerState = dps['16'];
  if (breakerState === undefined) breakerState = dps['103'];
  const switchState = breakerState === undefined ? true : Boolean(breakerState);

  const faultRaw = Number(dps['26'] || 0);
  const faults = decodeFaultBitmap(faultRaw);

  // Official Thing Model: DP 107 = leakage_current (mA), DP 126 = notice_display bitmap
  const leakageMa = Number(dps['107'] || 0);
  const noticeRaw = Number(dps['126'] || 0);
  const { leakageThresholdMa, highTempThresholdC, overcurrentLimitA } = decodeAlarmRules(dps);

  return {
    switch_state: switchState,
    voltage_v: voltage,
    current_a: current,
    power_w: powerW,
    power_kw: powerKw,
    power_factor: pf,
    frequency_hz: frequency,
    temperature_c: temperature,
    total_energy_kwh: totalEnergyKwh,
    leakage_current_ma: leakageMa,
    leakage_threshold_ma: leakageThresholdMa,
    leakage_recovery_delay_s: Number(dps['132'] !== undefined ? dps['132'] : 200),
    leakage_count: Number(dps['133'] !== undefined ? dps['133'] : 10),
    leakage_master_enabled: dps['127'] !== undefined ? Boolean(dps['127']) : true,
    oc_protection_delay_s: Number(dps['129'] !== undefined ? dps['129'] : 1),
    oc_recovery_delay_s: Number(dps['130'] !== undefined ? dps['130'] : 30),
    oc_count: Number(dps['131'] || 0),
    leakage_delay_s: Number(dps['129'] !== undefined ? dps['129'] : 1),
    high_temp_threshold_c: highTempThresholdC,
    overcurrent_limit_a: overcurrentLimitA,
    overcurrent_delay_s: Number(dps['116'] !== undefined ? dps['116'] : 5),
    protection_delay_s: Number(dps['117'] !== undefined ? dps['117'] : 1),
    auto_reclose_delay_s: Number(dps['118'] !== undefined ? dps['118'] : 30),
    auto_reclose_enabled: dps['119'] !== undefined ? Boolean(dps['119']) : true,
    auto_reclose_attempts: Number(dps['133'] !== undefined ? dps['133'] : 10),
    overvoltage_threshold: Number(dps['121'] !== undefined ? dps['121'] : 14144),
    overvoltage_delay_s: Number(dps['105'] || 0),
    balance_threshold: Number(dps['123'] !== undefined ? dps['123'] : 1000),
    notice_display_raw: noticeRaw,
    outage_power_notice: (noticeRaw & 1) !== 0,
    arrearage_notice: (noticeRaw & 2) !== 0,
    insufficient_notice: (noticeRaw & 4) !== 0,
    child_lock: Boolean(dps['40']),
    power_on_behavior: String(dps['38'] || 'memory'),
    model_str: String(dps['111'] || 'B-B1-M').trim(),
    fault_raw: faultRaw,
    faults,
    has_alarm: Object.values(faults).some(Boolean),
    apparent_power_va: apparentVa,
    raw_dp102_base64: typeof dps['102'] === 'string' ? dps['102'] : '',
    raw_dp102_hex: dp102 ? dp102.raw_hex : ''
  };
}

module.exports = {
  FAULT_BITS,
  decodeDp102,
  decodeFaultBitmap,
  decodeAlarmRules,
  decodeDPS
};
