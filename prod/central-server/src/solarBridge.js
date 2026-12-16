const net = require('node:net');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');

// ---------------------------------------------------------------------------
// Lookup Tables (Sofar Solar / Solarman V5 & GoodWe / Modbus TCP)
// ---------------------------------------------------------------------------
const SOFAR_STATUS = {
  0: 'Stand-by',
  1: 'Self-checking',
  2: 'Normal',
  3: 'FAULT',
  4: 'Permanent Fault'
};

const SOFAR_FAULT_1 = {
  1: 'ID01 Grid Over Voltage Protection',
  2: 'ID02 Grid Under Voltage Protection',
  4: 'ID03 Grid Over Frequency Protection',
  8: 'ID04 Grid Under Frequency Protection',
  16: 'ID05 PV Under Voltage Protection',
  32: 'ID06 Grid Low Voltage Ride Through',
  64: 'ID07 Fault',
  128: 'ID08 Fault',
  256: 'ID09 PV Over Voltage Protection',
  512: 'ID10 PV Input Current Unbalanced',
  1024: 'ID11 PV Input Mode Wrong Configuration',
  2048: 'ID12 GFCI Fault',
  4096: 'ID13 Phase Sequence Fault',
  8192: 'ID14 Hardware Boost Over Current Protection',
  16384: 'ID15 Hardware AC Over Current Protection',
  32768: 'ID16 Grid Current Too High'
};

const SOFAR_FAULT_2 = {
  1: 'ID17 Grid Current Sampling Error',
  2: 'ID18 DCI Sampling Error',
  4: 'ID19 Grid Voltage Sampling Error',
  8: 'ID20 GFCI Device Sampling Error',
  16: 'ID21 Main Chip Fault',
  32: 'ID22 Hardware Auxiliary Power Fault',
  64: 'ID23 Bus Voltage Zero Fault',
  128: 'ID24 Output Current Not Balanced',
  256: 'ID25 Bus Under Voltage Protection',
  512: 'ID26 Bus Over Voltage Protection',
  1024: 'ID27 Bus Voltage Unbalanced',
  2048: 'ID28 DCI Too High',
  4096: 'ID29 Grid Current Too High',
  8192: 'ID30 Input Current Too High',
  16384: 'ID31 Fault',
  32768: 'ID32 Fault'
};

const SOFAR_FAULT_4 = {
  1: 'ID49 Grid Voltage Master/Slave DSP Mismatch',
  2: 'ID50 Grid Frequency Master/Slave DSP Mismatch',
  4: 'ID51 DCI Master/Slave DSP Mismatch',
  8: 'ID52 GFCI Master/Slave DSP Mismatch',
  16: 'ID53 Master/Slave DSP Comm Failure',
  32: 'ID54 Slave/Comm Board Comm Failure',
  64: 'ID55 Relay Fault',
  128: 'ID56 PV Array Insulation Too Low',
  256: 'ID57 Inverter Temperature Too High',
  512: 'ID58 Boost Temperature Too High',
  1024: 'ID59 Environment Temperature Too High',
  2048: 'ID60 Ground (PE) Not Connected'
};

const SOFAR_FAULT_5 = {
  1: 'ID65 Unrecoverable Grid Over Current',
  2: 'ID66 Unrecoverable Bus Over Voltage',
  4: 'ID67 Unrecoverable Grid Current Unbalanced',
  8: 'ID68 Unrecoverable Input Current Unbalanced',
  16: 'ID69 Unrecoverable Bus Voltage Unbalanced',
  32: 'ID70 Unrecoverable Grid Current Too High',
  64: 'ID71 Unrecoverable PV Input Mode Config Error',
  512: 'ID74 Unrecoverable Input Current Too High',
  1024: 'ID75 EEPROM Read Error',
  2048: 'ID76 EEPROM Write Error',
  4096: 'ID77 Unrecoverable Relay Failure'
};

const SOFAR_COUNTRIES = {
  0: 'Germany', 1: 'CEI0-21 Internal', 2: 'Australia', 3: 'Spain RD1699',
  7: 'Netherlands', 10: 'China', 18: 'EU EN50438', 19: 'EU EN61727',
  22: 'Europe General', 25: 'India', 26: 'Philippines'
};

const GOODWE_WORK_MODES = {
  0: 'Wait Mode',
  1: 'Normal',
  2: 'Error',
  4: 'Check Mode'
};

const GOODWE_ERROR_CODES = {
  31: 'Internal Communication Failure',
  30: 'EEPROM R/W Failure',
  29: 'Fac Failure',
  28: 'DSP Communication Failure',
  27: 'PhaseAngleFailure',
  25: 'Relay Check Failure',
  23: 'Vac Consistency Failure',
  22: 'Fac Consistency Failure',
  20: 'Back-Up Over Load',
  19: 'DC Injection High',
  18: 'Isolation Failure',
  17: 'Vac Failure',
  16: 'External Fan Failure',
  15: 'PV Over Voltage',
  14: 'Utility Phase Failure',
  13: 'Over Temperature',
  12: 'Internal Fan Failure',
  11: 'DC Bus High',
  10: 'Ground I Failure',
  9: 'Utility Loss',
  8: 'AC HCT Failure',
  7: 'Relay Device Failure',
  6: 'GFCI Device Failure',
  4: 'GFCI Consistency Failure',
  3: 'DCI Consistency Failure',
  1: 'AC HCT Check Failure',
  0: 'GFCI Device Check Failure'
};

const GOODWE_DERATING_CODES = {
  10: 'Power Calibration Limit Power',
  9: 'Overvoltage Derating',
  8: 'Maximum Current Derating',
  7: 'Limited Power Start Derating',
  6: 'DRED Derating',
  5: 'Export Power Derating',
  4: 'PU Curve',
  3: 'Power vs Frequency',
  2: 'Reactive Power Derating',
  1: 'Active Power Derating',
  0: 'Overtemperature Derating'
};

const GOODWE_SAFETY_COUNTRIES = {
  31: 'India',
  54: 'India Higher',
  32: '50Hz 230Vac Default'
};

function decodeBitmask16(val, table, prefix = '') {
  if (!val) return [];
  const out = [];
  for (const [bitStr, label] of Object.entries(table)) {
    if (val & Number(bitStr)) out.push(`${prefix}${label}`);
  }
  if (out.length === 0) {
    out.push(`${prefix}Unknown bitmask 0x${val.toString(16).toUpperCase().padStart(4, '0')}`);
  }
  return out;
}

function decodeBitindex32(val, table) {
  if (!val) return [];
  const out = [];
  for (let bit = 0; bit < 32; bit++) {
    if ((val >>> 0) & (1 << bit)) {
      const label = table[bit] || `Bit ${bit}`;
      out.push(`${label} (bit ${bit})`);
    }
  }
  return out;
}

function s16(val) {
  return val >= 0x8000 ? val - 0x10000 : val;
}

function u32(hi, lo) {
  return (((hi & 0xFFFF) << 16) | (lo & 0xFFFF)) >>> 0;
}

function s32(hi, lo) {
  return ((hi & 0xFFFF) << 16) | (lo & 0xFFFF);
}

function crc16Modbus(buf) {
  let crc = 0xFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let b = 0; b < 8; b++) {
      crc = (crc & 1) ? ((crc >>> 1) ^ 0xA001) : (crc >>> 1);
    }
  }
  return crc & 0xFFFF;
}

function roundTo(val, digits = 2) {
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

function isoLocalNow(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function timeOnlyNow(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function buildSolarmanV5Request(slave, fc, start, count, seq, serial) {
  const p = Buffer.alloc(6);
  p.writeUInt8(slave, 0);
  p.writeUInt8(fc, 1);
  p.writeUInt16BE(start, 2);
  p.writeUInt16BE(count, 4);
  const crcBuf = Buffer.alloc(2);
  crcBuf.writeUInt16LE(crc16Modbus(p), 0);
  const rtu = Buffer.concat([p, crcBuf]);

  const payload = Buffer.concat([Buffer.from([0x02, 0x00, 0x00]), Buffer.alloc(12), rtu]);
  const hdr = Buffer.alloc(10);
  hdr.writeUInt16LE(payload.length, 0);
  hdr.writeUInt16LE(0x4510, 2);
  hdr.writeUInt16LE(seq & 0xFFFF, 4);
  hdr.writeUInt32LE(serial >>> 0, 6);

  const body = Buffer.concat([hdr, payload]);
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum = (sum + body[i]) & 0xFF;

  return Buffer.concat([Buffer.from([0xA5]), body, Buffer.from([sum, 0x15])]);
}

function parseSolarmanV5Response(resp, slave, expFC, expBytes) {
  if (!resp || resp.length < 29 || resp[0] !== 0xA5 || resp[resp.length - 1] !== 0x15) {
    throw new Error(`Invalid Solarman V5 frame (len=${resp ? resp.length : 0})`);
  }
  let sum = 0;
  for (let i = 1; i < resp.length - 2; i++) sum = (sum + resp[i]) & 0xFF;
  if (sum !== resp[resp.length - 2]) {
    throw new Error('Solarman V5 frame checksum mismatch');
  }

  const rtuResp = resp.subarray(25, resp.length - 2);
  if (rtuResp.length < 5) {
    throw new Error(`Short Modbus RTU payload (len=${rtuResp.length})`);
  }
  const expectedCRC = rtuResp.readUInt16LE(rtuResp.length - 2);
  if (crc16Modbus(rtuResp.subarray(0, rtuResp.length - 2)) !== expectedCRC) {
    throw new Error(`Modbus RTU CRC mismatch (len=${rtuResp.length})`);
  }
  if (rtuResp[0] !== slave) {
    throw new Error(`Unexpected slave ID: ${rtuResp[0]}`);
  }
  if (rtuResp[1] & 0x80) {
    throw new Error(`Modbus exception 0x${rtuResp[2].toString(16).toUpperCase().padStart(2, '0')}`);
  }
  if (rtuResp[1] !== expFC) {
    throw new Error(`Unexpected Modbus FC ${rtuResp[1]} (expected ${expFC})`);
  }
  const nbytes = rtuResp[2];
  if (nbytes !== expBytes || rtuResp.length !== 5 + nbytes) {
    throw new Error(`Unexpected Modbus byte count ${nbytes} (expected ${expBytes})`);
  }

  const data = rtuResp.subarray(3, 3 + nbytes);
  const regs = [];
  for (let i = 0; i < data.length; i += 2) {
    regs.push(data.readUInt16BE(i));
  }
  return { regs, data };
}

function decodeSofarRegisters(regs, meta = {}, latencyMs = 0) {
  if (!Array.isArray(regs) || regs.length < 40) {
    throw new Error(`Expected 40 registers, got ${regs ? regs.length : 0}`);
  }

  const statusCode = regs[0x00];
  const f1 = regs[0x01], f2 = regs[0x02], f3 = regs[0x03], f4 = regs[0x04], f5 = regs[0x05];
  const faults = [
    ...decodeBitmask16(f1, SOFAR_FAULT_1),
    ...decodeBitmask16(f2, SOFAR_FAULT_2),
    ...(f3 ? [`Fault3 0x${f3.toString(16).toUpperCase().padStart(4, '0')}`] : []),
    ...decodeBitmask16(f4, SOFAR_FAULT_4),
    ...decodeBitmask16(f5, SOFAR_FAULT_5)
  ];

  const pv1V = roundTo(regs[0x06] * 0.1, 1);
  const pv1I = roundTo(regs[0x07] * 0.01, 2);
  const pv2V = roundTo(regs[0x08] * 0.1, 1);
  const pv2I = roundTo(regs[0x09] * 0.01, 2);
  const pv1P = regs[0x0A] * 10;
  const pv2P = regs[0x0B] * 10;

  const acPowerW = s16(regs[0x0C]) * 10;
  const reactiveKVar = roundTo(s16(regs[0x0D]) * 0.01, 2);
  const gridFreq = roundTo(regs[0x0E] * 0.01, 2);
  const gridV = roundTo(regs[0x0F] * 0.1, 1);
  const gridI = roundTo(regs[0x10] * 0.01, 2);

  const totalKWh = u32(regs[0x15], regs[0x16]);
  const totalHours = u32(regs[0x17], regs[0x18]);
  const dailyKWh = roundTo(regs[0x19] * 0.01, 2);
  const dailyMin = regs[0x1A];

  const tempModule = s16(regs[0x1B]);
  const tempInner = s16(regs[0x1C]);
  const busV = roundTo(regs[0x1D] * 0.1, 1);
  const countdownS = regs[0x20];
  const alertMsg = regs[0x21];
  const inputMode = regs[0x22];
  const commMsg = regs[0x23];
  const isoPV1 = regs[0x24];
  const isoPV2 = regs[0x25];
  const isoPVNeg = regs[0x26];
  const countryCode = regs[0x27];

  const id = meta.identity || {};
  const lh = meta.loggerHttp || {};
  const sn = id.serial_number || 'SA3ES430Q55795';

  const raw = {};
  for (let i = 0; i < regs.length; i++) {
    raw[`0x${i.toString(16).toUpperCase().padStart(4, '0')} (${i})`] = regs[i];
  }

  return {
    id: 'solarman_sofar',
    name: 'Sofar Solar (Solarman Smart)',
    online: true,
    stale: false,
    latency_ms: roundTo(latencyMs, 1),
    timestamp: isoLocalNow(),
    connection: {
      logger_ip: meta.host || '192.168.1.179',
      port: meta.port || 8899,
      protocol: 'Solarman V5 (Modbus RTU)',
      logger_sn: String(meta.serial || '2964136793'),
      logger_fw: lh.cover_ver || 'LSW3',
      wifi_ssid: lh.cover_sta_ssid || 'Highspeed Net 0',
      wifi_rssi: lh.cover_sta_rssi || 'N/A',
      cloud_status: lh.status_a === '1' ? 'Connected' : 'Unknown',
      ap_node: 'T-Media-Mesh-01 (192.168.1.2)'
    },
    device: {
      brand: 'Sofar Solar',
      model: `Sofar G3 (${sn.slice(0, 6)})`,
      serial_number: sn,
      firmware: `HW:${id.hardware_version || 'G430'} SW:${id.software_version || 'V200'} DSP:${id.dsp_version || 'V430'}`,
      country: SOFAR_COUNTRIES[countryCode] || `Code ${countryCode}`
    },
    status: {
      code: statusCode,
      label: SOFAR_STATUS[statusCode] || `Unknown (${statusCode})`,
      has_fault: faults.length > 0 || statusCode === 3 || statusCode === 4,
      faults,
      warnings: alertMsg ? [`Alert Message Code: ${alertMsg}`] : [],
      fault_registers: { fault1: f1, fault2: f2, fault3: f3, fault4: f4, fault5: f5, alert: alertMsg, comm_msg: commMsg }
    },
    metrics: {
      ac_power_w: acPowerW,
      pv_power_w: pv1P + pv2P,
      reactive_kvar: reactiveKVar,
      grid_voltage_v: gridV,
      grid_current_a: gridI,
      grid_frequency_hz: gridFreq,
      pv1_voltage_v: pv1V,
      pv1_current_a: pv1I,
      pv1_power_w: pv1P,
      pv2_voltage_v: pv2V,
      pv2_current_a: pv2I,
      pv2_power_w: pv2P,
      bus_voltage_v: busV,
      daily_energy_kwh: dailyKWh,
      total_energy_kwh: totalKWh,
      daily_hours: roundTo(dailyMin / 60, 2),
      daily_minutes: dailyMin,
      total_hours: totalHours,
      temp_inverter_c: tempModule,
      temp_inner_c: tempInner,
      insulation_kohm: isoPV1,
      iso_pv2_kohm: isoPV2,
      iso_pv_neg_kohm: isoPVNeg,
      countdown_s: countdownS,
      input_mode: inputMode
    },
    raw_registers: raw
  };
}

function decodeGoodWeRegisters(regs, meta = {}, latencyMs = 0) {
  if (!Array.isArray(regs) || regs.length < 76) {
    throw new Error(`Expected 76 GoodWe registers, got ${regs ? regs.length : 0}`);
  }
  const r = (addr) => regs[addr - 30100];
  const validU16 = (addr, scale = 1.0, digits = 2) => {
    const v = r(addr);
    if (v === 0xFFFF) return null;
    return roundTo(v * scale, digits);
  };
  const p2 = (n) => String(n).padStart(2, '0');

  const yy = (r(30100) >> 8) & 0xFF;
  const mm = r(30100) & 0xFF;
  const dd = (r(30101) >> 8) & 0xFF;
  const hh = r(30101) & 0xFF;
  const mi = (r(30102) >> 8) & 0xFF;
  const ss = r(30102) & 0xFF;
  const invRtc = `20${p2(yy)}-${p2(mm)}-${p2(dd)} ${p2(hh)}:${p2(mi)}:${p2(ss)}`;

  const vpv1 = validU16(30103, 0.1, 1) || 0.0;
  const ipv1 = validU16(30104, 0.1, 1) || 0.0;
  const ppv1 = Math.round(vpv1 * ipv1);
  const vpv2 = validU16(30105, 0.1, 1);
  const ipv2 = validU16(30106, 0.1, 1);
  const ppv2 = (vpv2 !== null && ipv2 !== null) ? Math.round(vpv2 * ipv2) : 0;

  const vgrid1 = validU16(30118, 0.1, 1) || 0.0;
  const igrid1 = validU16(30121, 0.1, 1) || 0.0;
  const fgrid1 = validU16(30124, 0.01, 2) || 0.0;

  const pac = s32(r(30127), r(30128));
  const workMode = r(30129);
  const errBits = (r(30130) === 0xFFFF && r(30131) === 0xFFFF) ? 0 : u32(r(30130), r(30131));
  const warnCode = r(30132);
  const apparentVA = u32(r(30133), r(30134));
  const reactiveVAR = s32(r(30135), r(30136));
  const totalInputW = s32(r(30137), r(30138));
  const pf = roundTo(s16(r(30139)) / 1000.0, 3);

  const tempInv = validU16(30141, 0.1, 1);
  const tempHs = validU16(30142, 0.1, 1);
  const eDay = validU16(30144, 0.1, 1) || 0.0;
  const eTotal = roundTo(u32(r(30145), r(30146)) * 0.1, 1);
  const hTotal = u32(r(30147), r(30148));
  const countryCode = r(30149);
  const vbus = validU16(30163, 0.1, 1);
  const deratingBits = (r(30165) === 0xFFFF && r(30166) === 0xFFFF) ? 0 : u32(r(30165), r(30166));
  const rssi = r(30172);
  const isoKohm = r(30173);

  const faults = decodeBitindex32(errBits, GOODWE_ERROR_CODES);
  const derating = decodeBitindex32(deratingBits, GOODWE_DERATING_CODES);
  const warnings = [];
  if (warnCode && warnCode !== 0xFFFF) {
    warnings.push(`Warning Code 0x${warnCode.toString(16).toUpperCase().padStart(4, '0')} (${warnCode})`);
  }
  for (const d of derating) warnings.push(`Derating: ${d}`);

  const id = meta.identity || {};
  const sn = id.serial_number || '53000N3A258LC673';
  const model = id.model || 'GW3000-XS-';
  const armFw = id.arm_firmware || '410-02065-15';

  const raw = {};
  for (let i = 0; i < regs.length; i++) {
    if (regs[i] !== 0xFFFF) {
      const addr = 30100 + i;
      raw[`${addr} (0x${addr.toString(16).toUpperCase().padStart(4, '0')})`] = regs[i];
    }
  }

  return {
    id: 'goodwe_solargo',
    name: 'GoodWe GW3000-XS (SolarGo)',
    online: true,
    stale: false,
    latency_ms: roundTo(latencyMs, 1),
    timestamp: isoLocalNow(),
    inverter_rtc: invRtc,
    connection: {
      logger_ip: meta.host || '192.168.1.119',
      port: meta.port || 502,
      protocol: 'Modbus TCP (Unit 247)',
      logger_sn: sn,
      logger_fw: armFw,
      wifi_ssid: 'Highspeed Net 0',
      wifi_rssi: `${rssi}%`,
      cloud_status: 'Connected (SEMS MQTT)',
      ap_node: 'T-Media-Mesh-01 (192.168.1.2)'
    },
    device: {
      brand: 'GoodWe',
      model: model.replace(/-+$/, ''),
      serial_number: sn,
      firmware: `ARM ${armFw}`,
      country: GOODWE_SAFETY_COUNTRIES[countryCode] || `Code ${countryCode}`
    },
    status: {
      code: workMode,
      label: GOODWE_WORK_MODES[workMode] || `Unknown (${workMode})`,
      has_fault: faults.length > 0 || workMode === 2,
      faults,
      warnings,
      fault_registers: {
        error_codes_u32: `0x${errBits.toString(16).toUpperCase().padStart(8, '0')}`,
        warning_code: warnCode,
        derating_u32: `0x${deratingBits.toString(16).toUpperCase().padStart(8, '0')}`
      }
    },
    metrics: {
      ac_power_w: pac,
      pv_power_w: totalInputW > 0 ? totalInputW : (ppv1 + ppv2),
      apparent_va: apparentVA,
      reactive_kvar: roundTo(reactiveVAR / 1000.0, 3),
      power_factor: pf,
      grid_voltage_v: vgrid1,
      grid_current_a: igrid1,
      grid_frequency_hz: fgrid1,
      pv1_voltage_v: vpv1,
      pv1_current_a: ipv1,
      pv1_power_w: ppv1,
      pv2_voltage_v: vpv2 || 0.0,
      pv2_current_a: ipv2 || 0.0,
      pv2_power_w: ppv2,
      bus_voltage_v: vbus,
      daily_energy_kwh: eDay,
      total_energy_kwh: eTotal,
      total_hours: hTotal,
      temp_inverter_c: tempInv,
      temp_heatsink_c: tempHs,
      insulation_kohm: isoKohm !== 0xFFFF ? isoKohm : null
    },
    raw_registers: raw
  };
}

class SolarmanClient {
  constructor(cfg = {}) {
    this.updateConfig(cfg);
    this.seq = 1;
    this.identity = null;
    this.loggerHttp = {};
    this.lastHttpFetch = 0;
    this.lastIdAttempt = 0;
  }

  updateConfig(cfg = {}) {
    const changed = this.host !== cfg.ip || this.port !== Number(cfg.port || 8899) || this.serial !== Number(cfg.serial || 2964136793);
    this.host = cfg.ip || '192.168.1.179';
    this.port = Number(cfg.port || 8899);
    this.serial = Number(cfg.serial || 2964136793);
    this.slave = Number(cfg.slave || 1);
    this.httpUser = cfg.http_user || 'admin';
    this.httpPass = cfg.http_pass || 'admin';
    if (changed) {
      this.identity = null;
      this.loggerHttp = {};
      this.lastHttpFetch = 0;
      this.lastIdAttempt = 0;
    }
  }

  _nextSeq() {
    this.seq = (this.seq + 1) & 0xFFFF;
    if (this.seq === 0) this.seq = 1;
    return this.seq;
  }

  _readRegistersOnce(fc, start, count, timeoutMs, expectedFC, expectedBytes) {
    const expFC = expectedFC ?? fc;
    const expBytes = expectedBytes ?? count * 2;
    const pkt = buildSolarmanV5Request(this.slave, fc, start, count, this._nextSeq(), this.serial);

    return new Promise((resolve, reject) => {
      const sock = net.createConnection({ host: this.host, port: this.port });
      const chunks = [];
      let done = false;

      const finish = (err, val) => {
        if (done) return;
        done = true;
        sock.destroy();
        if (err) reject(err);
        else resolve(val);
      };

      sock.setTimeout(timeoutMs);
      sock.on('connect', () => sock.write(pkt));
      sock.on('data', (chunk) => {
        chunks.push(chunk);
        const buf = Buffer.concat(chunks);
        if (buf.length >= 3 && buf[0] === 0xA5) {
          const frameLen = buf.readUInt16LE(1);
          const totalLen = 13 + frameLen;
          if (buf.length >= totalLen) {
            try {
              finish(null, parseSolarmanV5Response(buf.subarray(0, totalLen), this.slave, expFC, expBytes));
            } catch (e) {
              finish(e);
            }
          }
        }
      });
      sock.on('timeout', () => finish(new Error('Solarman V5 socket timeout')));
      sock.on('error', (err) => finish(err));
      sock.on('end', () => {
        const buf = Buffer.concat(chunks);
        try {
          finish(null, parseSolarmanV5Response(buf, this.slave, expFC, expBytes));
        } catch (e) {
          finish(e);
        }
      });
    });
  }

  async readRegisters(fc, start, count, timeoutMs = 2500, retries = 2, expectedFC = null, expectedBytes = null) {
    let lastErr = null;
    for (let i = 0; i <= retries; i++) {
      try {
        return await this._readRegistersOnce(fc, start, count, timeoutMs, expectedFC, expectedBytes);
      } catch (err) {
        lastErr = err;
        if (i < retries) await new Promise((r) => setTimeout(r, 350));
      }
    }
    throw lastErr;
  }

  async refreshIdentity() {
    const now = Date.now();
    if (!this.identity && now - this.lastIdAttempt > 120000) {
      this.lastIdAttempt = now;
      try {
        const { data } = await this.readRegisters(3, 0x0200, 10, 2000, 1, 4, 32);
        const sn = data.subarray(2, 16).toString('ascii').replace(/[\x00 ]+/g, '');
        if (sn && /^[a-zA-Z0-9]+$/.test(sn)) {
          this.identity = {
            product_code: data.readUInt16BE(0),
            serial_number: sn,
            hardware_version: data.subarray(16, 20).toString('ascii').replace(/[\x00 ]+/g, ''),
            software_version: data.subarray(20, 24).toString('ascii').replace(/[\x00 ]+/g, ''),
            dsp_version: data.subarray(24, 28).toString('ascii').replace(/[\x00 ]+/g, '')
          };
        }
      } catch {
        // optional
      }
    }

    if (now - this.lastHttpFetch < 60000 && Object.keys(this.loggerHttp).length > 0) return;
    try {
      const auth = Buffer.from(`${this.httpUser}:${this.httpPass}`).toString('base64');
      const html = await new Promise((resolve, reject) => {
        const req = http.get(`http://${this.host}/status.html`, {
          timeout: 2000,
          headers: { Authorization: `Basic ${auth}` }
        }, (res) => {
          let raw = '';
          res.on('data', (c) => { raw += c; });
          res.on('end', () => resolve(raw));
        });
        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('HTTP timeout')); });
      });
      const keys = ['cover_mid', 'cover_ver', 'cover_wmode', 'cover_sta_ssid', 'cover_sta_rssi', 'cover_sta_ip', 'cover_sta_mac', 'status_a', 'status_b'];
      const extracted = {};
      for (const k of keys) {
        const m = html.match(new RegExp(`var\\s+${k}\\s*=\\s*"([^"]*)";`));
        if (m) extracted[k] = m[1];
      }
      this.loggerHttp = extracted;
      this.lastHttpFetch = Date.now();
    } catch {
      // optional
    }
  }

  async poll() {
    const t0 = Date.now();
    await this.refreshIdentity();
    const { regs } = await this.readRegisters(3, 0x0000, 40, 2500, 2);
    return decodeSofarRegisters(regs, {
      host: this.host,
      port: this.port,
      serial: this.serial,
      identity: this.identity,
      loggerHttp: this.loggerHttp
    }, Date.now() - t0);
  }
}

class GoodWeClient {
  constructor(cfg = {}) {
    this.updateConfig(cfg);
    this.tid = 1;
    this.identity = null;
  }

  updateConfig(cfg = {}) {
    const changed = this.host !== cfg.ip || this.port !== Number(cfg.port || 502) || this.unit !== Number(cfg.unit || 247);
    this.host = cfg.ip || '192.168.1.119';
    this.port = Number(cfg.port || 502);
    this.unit = Number(cfg.unit || 247);
    if (changed) this.identity = null;
  }

  readHolding(start, count, timeoutMs = 2000) {
    this.tid = (this.tid + 1) & 0xFFFF || 1;
    const req = Buffer.alloc(12);
    req.writeUInt16BE(this.tid, 0);
    req.writeUInt16BE(0, 2);
    req.writeUInt16BE(6, 4);
    req.writeUInt8(this.unit, 6);
    req.writeUInt8(3, 7);
    req.writeUInt16BE(start, 8);
    req.writeUInt16BE(count, 10);

    return new Promise((resolve, reject) => {
      const sock = net.createConnection({ host: this.host, port: this.port });
      const chunks = [];
      let done = false;

      const finish = (err, val) => {
        if (done) return;
        done = true;
        sock.destroy();
        if (err) reject(err);
        else resolve(val);
      };

      sock.setTimeout(timeoutMs);
      sock.on('connect', () => sock.write(req));
      sock.on('data', (chunk) => {
        chunks.push(chunk);
        const buf = Buffer.concat(chunks);
        if (buf.length >= 9) {
          if (buf[7] & 0x80) {
            return finish(new Error(`Modbus exception 0x${buf[8].toString(16).toUpperCase().padStart(2, '0')} at addr ${start}`));
          }
          const nb = buf[8];
          if (buf.length >= 9 + nb) {
            const data = buf.subarray(9, 9 + nb);
            const regs = [];
            for (let i = 0; i < data.length; i += 2) regs.push(data.readUInt16BE(i));
            finish(null, regs);
          }
        }
      });
      sock.on('timeout', () => finish(new Error('GoodWe Modbus TCP timeout')));
      sock.on('error', (err) => finish(err));
      sock.on('end', () => finish(new Error('Short Modbus TCP response')));
    });
  }

  async refreshIdentity() {
    if (this.identity) return;
    try {
      const cleanAscii = (buf) => buf.toString('ascii').replace(/[^\x20-\x7E]+/g, '').trim();
      const regsId = await this.readHolding(512, 24);
      const rawId = Buffer.alloc(regsId.length * 2);
      regsId.forEach((v, i) => rawId.writeUInt16BE(v, i * 2));
      const sn = cleanAscii(rawId.subarray(0, 16));
      const model = cleanAscii(rawId.subarray(32, 44));
      const armRegs = await this.readHolding(30221, 6);
      const rawArm = Buffer.alloc(armRegs.length * 2);
      armRegs.forEach((v, i) => rawArm.writeUInt16BE(v, i * 2));
      const armFw = cleanAscii(rawArm);
      this.identity = {
        serial_number: sn || '53000N3A258LC673',
        model: model || 'GW3000-XS-',
        arm_firmware: armFw || '410-02065-15'
      };
    } catch {
      // optional
    }
  }

  async poll() {
    const t0 = Date.now();
    await this.refreshIdentity();
    const regs = await this.readHolding(30100, 76);
    return decodeGoodWeRegisters(regs, {
      host: this.host,
      port: this.port,
      identity: this.identity
    }, Date.now() - t0);
  }
}

class SolarBridge {
  constructor(nodeManager, db, config = {}, configPath = null) {
    this.nodeManager = nodeManager;
    this.db = db;
    this.config = config;
    this.configPath = configPath;
    this.solarCfg = this._normalizeConfig(config.solar || {});
    this.solarmanClient = new SolarmanClient(this.solarCfg.solarman);
    this.goodweClient = new GoodWeClient(this.solarCfg.goodwe);

    this.timer = null;
    this.isPolling = false;
    this.lastEdgeSyncMs = 0;
    this.consecutiveFailures = { solarman_sofar: 0, goodwe_solargo: 0 };
    this.prevOnline = {};
    this.prevFaults = {};

    this.state = {
      updated_at: null,
      plant: {
        total_ac_power_w: 0,
        total_pv_power_w: 0,
        total_daily_kwh: 0,
        total_lifetime_kwh: 0,
        efficiency_pct: 0,
        online_count: 0,
        fault_count: 0,
        warning_count: 0,
        faults: [],
        warnings: []
      },
      inverters: {
        solarman_sofar: { id: 'solarman_sofar', name: 'Sofar Solar (Solarman Smart)', online: false, stale: false, error: 'Initializing...' },
        goodwe_solargo: { id: 'goodwe_solargo', name: 'GoodWe GW3000-XS (SolarGo)', online: false, stale: false, error: 'Initializing...' }
      },
      history: []
    };

    if (this.nodeManager) {
      this.nodeManager.solarBridge = this;
    }
  }

  _normalizeConfig(raw = {}) {
    return {
      enabled: raw.enabled !== false,
      direct_poll_enabled: raw.direct_poll_enabled !== false,
      poll_interval_seconds: Math.max(2, Number(raw.poll_interval_seconds || 4)),
      solarman: {
        enabled: raw.solarman?.enabled !== false,
        ip: String(raw.solarman?.ip || '192.168.1.179').trim(),
        port: Number(raw.solarman?.port || 8899),
        serial: Number(raw.solarman?.serial || 2964136793),
        slave: Number(raw.solarman?.slave || 1),
        http_user: raw.solarman?.http_user || 'admin',
        http_pass: raw.solarman?.http_pass || 'admin'
      },
      goodwe: {
        enabled: raw.goodwe?.enabled !== false,
        ip: String(raw.goodwe?.ip || '192.168.1.119').trim(),
        port: Number(raw.goodwe?.port || 502),
        unit: Number(raw.goodwe?.unit || 247)
      }
    };
  }

  start() {
    if (!this.solarCfg.enabled || !this.solarCfg.direct_poll_enabled) {
      console.log('[SolarBridge] Direct LAN polling disabled (operating in Relay edge_snapshot ingest mode).');
      return;
    }
    const intervalMs = this.solarCfg.poll_interval_seconds * 1000;
    console.log(`[SolarBridge] Starting Solar Monitor (Sofar ${this.solarCfg.solarman.ip}:${this.solarCfg.solarman.port}, GoodWe ${this.solarCfg.goodwe.ip}:${this.solarCfg.goodwe.port}, Poll: ${intervalMs}ms)`);
    setTimeout(() => this.pollIfEdgeIdle(), 1500);
    this.timer = setInterval(() => {
      this.pollIfEdgeIdle().catch(() => {});
    }, intervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async pollIfEdgeIdle() {
    // Yield to Relay Server edge_snapshot updates if received within last 15 seconds
    if (Date.now() - this.lastEdgeSyncMs < 15000) {
      return;
    }
    return this.pollOnce();
  }

  async pollOnce() {
    if (this.isPolling) return this.getLive(false);
    this.isPolling = true;
    try {
      const targets = [
        { key: 'solarman_sofar', name: 'Sofar Solar (Solarman Smart)', enabled: this.solarCfg.solarman.enabled, client: this.solarmanClient },
        { key: 'goodwe_solargo', name: 'GoodWe GW3000-XS (SolarGo)', enabled: this.solarCfg.goodwe.enabled, client: this.goodweClient }
      ];
      const nextInvs = {};

      for (const tgt of targets) {
        if (!tgt.enabled) {
          nextInvs[tgt.key] = { id: tgt.key, name: tgt.name, online: false, stale: false, error: 'Disabled in config', timestamp: isoLocalNow() };
          continue;
        }
        try {
          const res = await tgt.client.poll();
          this.consecutiveFailures[tgt.key] = 0;
          nextInvs[tgt.key] = res;
        } catch (err) {
          this.consecutiveFailures[tgt.key] = (this.consecutiveFailures[tgt.key] || 0) + 1;
          const streak = this.consecutiveFailures[tgt.key];
          const prev = this.state.inverters[tgt.key] || {};
          if (prev.online && streak < 3) {
            nextInvs[tgt.key] = { ...prev, stale: true, last_error: err.message };
          } else {
            nextInvs[tgt.key] = {
              ...prev,
              id: tgt.key,
              name: tgt.name,
              online: false,
              stale: false,
              error: err.message,
              timestamp: isoLocalNow()
            };
          }
        }
      }

      this._commitInverters(nextInvs, 'direct');
      return this.getLive(false);
    } finally {
      this.isPolling = false;
    }
  }

  updateFromEdge(edgeSolar) {
    if (!edgeSolar || !edgeSolar.inverters) return;
    this.lastEdgeSyncMs = Date.now();
    this._commitInverters(edgeSolar.inverters, 'edge_snapshot', edgeSolar.history, edgeSolar.updated_at);
  }

  _commitInverters(invs, source, externalHistory = null, externalUpdatedAt = null) {
    const sm = invs.solarman_sofar || { id: 'solarman_sofar', name: 'Sofar Solar (Solarman Smart)', online: false };
    const gw = invs.goodwe_solargo || { id: 'goodwe_solargo', name: 'GoodWe GW3000-XS (SolarGo)', online: false };
    const smM = sm.online ? (sm.metrics || {}) : {};
    const gwM = gw.online ? (gw.metrics || {}) : {};

    const totalAC = (Number(smM.ac_power_w) || 0) + (Number(gwM.ac_power_w) || 0);
    const totalPV = (Number(smM.pv_power_w) || 0) + (Number(gwM.pv_power_w) || 0);
    const effPct = totalPV > 0 ? roundTo((totalAC / totalPV) * 100, 1) : 0;

    const allFaults = [];
    const allWarnings = [];
    for (const inv of [sm, gw]) {
      const st = inv.status || {};
      for (const f of (st.faults || [])) allFaults.push({ inverter: inv.name, message: f });
      for (const w of (st.warnings || [])) allWarnings.push({ inverter: inv.name, message: w });

      if (inv.online && this.db && typeof this.db.recordSolarSnapshot === 'function') {
        const m = inv.metrics || {};
        this.db.recordSolarSnapshot({
          inverter_id: inv.id,
          online: true,
          ac_power_w: Number(m.ac_power_w) || 0,
          pv_power_w: Number(m.pv_power_w) || 0,
          grid_voltage_v: Number(m.grid_voltage_v) || 0,
          grid_frequency_hz: Number(m.grid_frequency_hz) || 50,
          daily_energy_kwh: Number(m.daily_energy_kwh) || 0,
          total_energy_kwh: Number(m.total_energy_kwh) || 0,
          temp_inverter_c: Number(m.temp_inverter_c) || 0,
          fault_count: (st.faults || []).length,
          warning_count: (st.warnings || []).length
        });
      }

      // Transition alerts
      const prevOn = this.prevOnline[inv.id];
      if (prevOn !== undefined && prevOn !== Boolean(inv.online) && this.nodeManager?.broadcastNotification) {
        if (inv.online) {
          this.nodeManager.broadcastNotification('☀️ Solar Inverter Online', `${inv.name} is online (${Number(inv.metrics?.ac_power_w) || 0} W AC).`, 'SUCCESS', 'SOLAR');
        } else {
          this.nodeManager.broadcastNotification('🌙 Solar Inverter Offline', `${inv.name} went offline (${inv.error || 'No response'}).`, 'INFO', 'SOLAR');
        }
      }
      this.prevOnline[inv.id] = Boolean(inv.online);

      const hadFault = Boolean(this.prevFaults[inv.id]);
      const hasFault = Boolean(inv.online && st.has_fault);
      if (hasFault && !hadFault && this.nodeManager?.broadcastNotification) {
        this.nodeManager.broadcastNotification('🚨 Solar Inverter Fault', `${inv.name}: ${(st.faults || []).join(', ')}`, 'ERROR', 'SOLAR');
      } else if (!hasFault && hadFault && this.nodeManager?.broadcastNotification) {
        this.nodeManager.broadcastNotification('✅ Solar Inverter Fault Cleared', `${inv.name} faults cleared.`, 'SUCCESS', 'SOLAR');
      }
      this.prevFaults[inv.id] = hasFault;
    }

    let history = this.state.history || [];
    if (Array.isArray(externalHistory) && externalHistory.length > 0) {
      history = externalHistory.slice(-120);
    } else {
      history = [
        ...history,
        {
          t: timeOnlyNow(),
          sm_w: Number(smM.ac_power_w) || 0,
          gw_w: Number(gwM.ac_power_w) || 0,
          total_w: totalAC,
          sm_v: smM.grid_voltage_v ?? null,
          gw_v: gwM.grid_voltage_v ?? null
        }
      ].slice(-120);
    }

    this.state = {
      updated_at: externalUpdatedAt || isoLocalNow(),
      source,
      plant: {
        total_ac_power_w: totalAC,
        total_pv_power_w: totalPV,
        total_daily_kwh: roundTo((Number(smM.daily_energy_kwh) || 0) + (Number(gwM.daily_energy_kwh) || 0), 2),
        total_lifetime_kwh: roundTo((Number(smM.total_energy_kwh) || 0) + (Number(gwM.total_energy_kwh) || 0), 1),
        efficiency_pct: effPct,
        online_count: [sm, gw].filter((i) => i.online).length,
        fault_count: allFaults.length,
        warning_count: allWarnings.length,
        faults: allFaults,
        warnings: allWarnings
      },
      inverters: {
        solarman_sofar: sm,
        goodwe_solargo: gw
      },
      history
    };

    if (this.nodeManager && typeof this.nodeManager.broadcast === 'function') {
      this.nodeManager.broadcast('solar_update', this.getLive(false));
    }
  }

  getLive(includeRaw = false) {
    const slimInvs = {};
    for (const [k, v] of Object.entries(this.state.inverters || {})) {
      if (includeRaw) {
        slimInvs[k] = v;
      } else {
        const { raw_registers, ...rest } = v || {};
        slimInvs[k] = rest;
      }
    }
    return {
      success: true,
      updated_at: this.state.updated_at,
      source: this.state.source || 'init',
      plant: this.state.plant,
      inverters: slimInvs,
      history: this.state.history || []
    };
  }

  getRaw() {
    const invs = this.state.inverters || {};
    return {
      success: true,
      updated_at: this.state.updated_at,
      solarman_sofar: {
        online: Boolean(invs.solarman_sofar?.online),
        raw_registers: invs.solarman_sofar?.raw_registers || {}
      },
      goodwe_solargo: {
        online: Boolean(invs.goodwe_solargo?.online),
        raw_registers: invs.goodwe_solargo?.raw_registers || {}
      }
    };
  }

  getConfig(redact = true) {
    const cfg = JSON.parse(JSON.stringify(this.solarCfg));
    if (redact && cfg.solarman) cfg.solarman.http_pass = '';
    return cfg;
  }

  saveConfig(nextCfg = {}) {
    const prevPass = this.solarCfg.solarman.http_pass;
    const mergedRaw = {
      ...this.solarCfg,
      ...nextCfg,
      solarman: { ...this.solarCfg.solarman, ...(nextCfg.solarman || {}) },
      goodwe: { ...this.solarCfg.goodwe, ...(nextCfg.goodwe || {}) }
    };
    const merged = this._normalizeConfig(mergedRaw);
    if (!nextCfg.solarman?.http_pass) merged.solarman.http_pass = prevPass;
    this.solarCfg = merged;
    this.config.solar = merged;
    this.consecutiveFailures = { solarman_sofar: 0, goodwe_solargo: 0 };
    this.solarmanClient.updateConfig(merged.solarman);
    this.goodweClient.updateConfig(merged.goodwe);

    if (this.configPath) {
      try {
        let onDisk = {};
        if (fs.existsSync(this.configPath)) {
          onDisk = JSON.parse(fs.readFileSync(this.configPath, 'utf-8'));
        }
        onDisk.solar = merged;
        fs.writeFileSync(this.configPath, `${JSON.stringify(onDisk, null, 2)}\n`, 'utf-8');
      } catch (err) {
        console.error('[SolarBridge] Failed to persist config.json:', err.message);
      }
    }
    return this.getConfig(true);
  }

  _probeTcp(host, port, timeoutMs = 450) {
    return new Promise((resolve) => {
      const sock = new net.Socket();
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        sock.destroy();
        resolve(ok);
      };
      sock.setTimeout(timeoutMs);
      sock.once('connect', () => finish(true));
      sock.once('timeout', () => finish(false));
      sock.once('error', () => finish(false));
      sock.connect(port, host);
    });
  }

  async scanLan() {
    const smPort = Number(this.solarCfg.solarman?.port || 8899);
    const gwPort = Number(this.solarCfg.goodwe?.port || 502);
    const gwUnit = Number(this.solarCfg.goodwe?.unit || 247);

    const prefixSet = new Set();
    const addIpPrefix = (ip) => {
      const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/.exec(String(ip || '').trim());
      if (!m || m[1] === '127') return;
      prefixSet.add(`${m[1]}.${m[2]}.${m[3]}`);
    };
    addIpPrefix(this.solarCfg.solarman?.ip);
    addIpPrefix(this.solarCfg.goodwe?.ip);

    const ifaces = os.networkInterfaces();
    for (const addrs of Object.values(ifaces)) {
      for (const a of (addrs || [])) {
        if (a && a.family === 'IPv4' && !a.internal) {
          addIpPrefix(a.address);
        }
      }
    }

    const prefixes = Array.from(prefixSet).sort().slice(0, 2);
    const targets = [];
    for (const p of prefixes) {
      for (let h = 1; h <= 254; h++) targets.push(`${p}.${h}`);
    }

    const solarmanHits = [];
    const goodweHits = [];
    let idx = 0;
    const worker = async () => {
      while (idx < targets.length) {
        const ip = targets[idx++];
        const [smOpen, gwOpen] = await Promise.all([
          this._probeTcp(ip, smPort, 450),
          this._probeTcp(ip, gwPort, 450)
        ]);
        if (smOpen) {
          solarmanHits.push({ ip, port: smPort, verified: true });
        }
        if (gwOpen) {
          let verified = false;
          let model = '';
          let serial = '';
          try {
            const probeClient = new GoodWeClient({ ip, port: gwPort, unit: gwUnit });
            const regs = await probeClient.readHolding(512, 24, 1200);
            const raw = Buffer.alloc(regs.length * 2);
            regs.forEach((v, i) => raw.writeUInt16BE(v, i * 2));
            serial = raw.subarray(0, 16).toString('ascii').replace(/[\x00\xff\s]+/g, ' ').trim();
            model = raw.subarray(32, 44).toString('ascii').replace(/[\x00\xff\s-]+/g, ' ').trim();
            verified = Boolean(serial || model);
          } catch (_) {
            // Leave verified=false if Modbus ID read fails
          }
          goodweHits.push({ ip, port: gwPort, verified, model, serial_number: serial });
        }
      }
    };

    await Promise.all(Array.from({ length: 40 }, () => worker()));
    return {
      success: true,
      scanned_subnets: prefixes.map((p) => `${p}.0/24`),
      candidates: {
        solarman: solarmanHits,
        goodwe: goodweHits
      }
    };
  }

  calculateSolarMetrics(overrides = {}) {
    let settings = this.db && typeof this.db.getSolarSettings === 'function'
      ? (overrides?.save && typeof this.db.updateSolarSettings === 'function'
          ? this.db.updateSolarSettings(overrides)
          : this.db.getSolarSettings())
      : {
          solar_capacity_kwp: 6.0,
          tariff_rate: 0.15,
          solar_export_tariff: 0.08,
          solar_system_cost: 4500.0,
          solar_peak_sun_hours: 5.0,
          solar_derate_factor: 0.82,
          currency: '$'
        };

    const numOverride = (key, minVal) => {
      if (overrides && overrides[key] !== undefined && Number(overrides[key]) >= minVal) {
        settings[key] = Number(overrides[key]);
      }
    };
    numOverride('solar_capacity_kwp', 0.1);
    numOverride('tariff_rate', 0);
    numOverride('solar_export_tariff', 0);
    numOverride('solar_system_cost', 0);
    numOverride('solar_peak_sun_hours', 0.5);
    numOverride('solar_derate_factor', 0.1);
    if (overrides?.currency) settings.currency = String(overrides.currency);

    const plant = this.state.plant || {};
    const solarAC = Number(plant.total_ac_power_w) || 0;
    const solarPV = Number(plant.total_pv_power_w) || 0;
    const effPct = Number(plant.efficiency_pct) || 0;
    const todaySolarKWh = Number(plant.total_daily_kwh) || 0;
    const lifetimeKWh = Number(plant.total_lifetime_kwh) || 0;

    const breakerStatus = this.nodeManager?.tuyaBridge ? this.nodeManager.tuyaBridge.getStatus() : {};
    const breakerOnline = Boolean(breakerStatus?.reading?.online);
    const loadPowerW = breakerOnline ? (Number(breakerStatus?.reading?.decoded?.power_w) || 0) : 0;

    let todayLoadKWh = 0;
    if (this.db && typeof this.db.getEnergySummary === 'function') {
      const eSum = this.db.getEnergySummary('NODE-30487DE85D5C');
      todayLoadKWh = Number(eSum?.today?.kwh) || 0;
    }

    const netGridW = roundTo(loadPowerW - solarAC, 1);
    const selfConsumedW = Math.min(Math.max(solarAC, 0), Math.max(loadPowerW, 0));
    const exportedW = Math.max(0, solarAC - loadPowerW);
    const importedW = Math.max(0, loadPowerW - solarAC);

    const selfConsumptionPct = solarAC > 0 ? roundTo((selfConsumedW / solarAC) * 100, 1) : 0;
    const gridIndependencePct = loadPowerW > 0 ? roundTo((selfConsumedW / loadPowerW) * 100, 1) : (solarAC > 0 ? 100 : 0);

    const todaySelfKWh = todayLoadKWh > 0 ? Math.min(todaySolarKWh, todayLoadKWh) : todaySolarKWh * 0.7;
    const todayExportKWh = Math.max(0, todaySolarKWh - todaySelfKWh);
    const todaySavings = roundTo(todaySelfKWh * settings.tariff_rate + todayExportKWh * settings.solar_export_tariff, 2);

    const estDailyKWh = roundTo(settings.solar_capacity_kwp * settings.solar_peak_sun_hours * settings.solar_derate_factor, 2);
    const estMonthlyKWh = roundTo(estDailyKWh * 30, 1);
    const estAnnualKWh = roundTo(estDailyKWh * 365, 1);
    const blendedTariff = 0.7 * settings.tariff_rate + 0.3 * settings.solar_export_tariff;
    const estMonthlySavings = roundTo(estMonthlyKWh * blendedTariff, 2);
    const estAnnualSavings = roundTo(estAnnualKWh * blendedTariff, 2);
    const paybackYears = (estAnnualSavings > 0 && settings.solar_system_cost > 0)
      ? roundTo(settings.solar_system_cost / estAnnualSavings, 1)
      : 0;
    const annualRoiPct = (estAnnualSavings > 0 && settings.solar_system_cost > 0)
      ? roundTo((estAnnualSavings / settings.solar_system_cost) * 100, 1)
      : 0;

    return {
      success: true,
      settings,
      live_balance: {
        solar_ac_power_w: solarAC,
        solar_pv_power_w: solarPV,
        conversion_efficiency_pct: effPct,
        load_power_w: loadPowerW,
        net_grid_power_w: netGridW,
        self_consumed_w: selfConsumedW,
        exported_w: exportedW,
        imported_w: importedW,
        self_consumption_pct: selfConsumptionPct,
        grid_independence_pct: gridIndependencePct,
        today_solar_kwh: todaySolarKWh,
        today_load_kwh: todayLoadKWh,
        today_self_consumed_kwh: roundTo(todaySelfKWh, 2),
        today_exported_kwh: roundTo(todayExportKWh, 2),
        today_estimated_savings: todaySavings,
        co2_offset_today_kg: roundTo(todaySolarKWh * 0.82, 2),
        co2_offset_lifetime_kg: roundTo(lifetimeKWh * 0.82, 1)
      },
      projection: {
        est_daily_kwh: estDailyKWh,
        est_monthly_kwh: estMonthlyKWh,
        est_annual_kwh: estAnnualKWh,
        est_monthly_savings: estMonthlySavings,
        est_annual_savings: estAnnualSavings,
        payback_years: paybackYears,
        annual_roi_pct: annualRoiPct
      }
    };
  }
}

module.exports = {
  SolarBridge,
  SolarmanClient,
  GoodWeClient,
  buildSolarmanV5Request,
  parseSolarmanV5Response,
  decodeSofarRegisters,
  decodeGoodWeRegisters,
  crc16Modbus
};
