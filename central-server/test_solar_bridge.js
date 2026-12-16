const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const FleetDatabase = require('./src/database');
const {
  SolarBridge,
  buildSolarmanV5Request,
  parseSolarmanV5Response,
  decodeSofarRegisters,
  decodeGoodWeRegisters,
  crc16Modbus
} = require('./src/solarBridge');

function buildMockSolarmanV5Response(slave, fc, payload, seq, serial) {
  const rtuHead = Buffer.from([slave, fc, payload.length]);
  const rtuNoCrc = Buffer.concat([rtuHead, payload]);
  const crcBuf = Buffer.alloc(2);
  crcBuf.writeUInt16LE(crc16Modbus(rtuNoCrc), 0);
  const rtu = Buffer.concat([rtuNoCrc, crcBuf]);

  const v5Payload = Buffer.concat([Buffer.from([0x02]), Buffer.alloc(13), rtu]);
  const hdr = Buffer.alloc(10);
  hdr.writeUInt16LE(v5Payload.length, 0);
  hdr.writeUInt16LE(0x1510, 2);
  hdr.writeUInt16LE(seq, 4);
  hdr.writeUInt32LE(serial >>> 0, 6);

  const body = Buffer.concat([hdr, v5Payload]);
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum = (sum + body[i]) & 0xFF;
  return Buffer.concat([Buffer.from([0xA5]), body, Buffer.from([sum, 0x15])]);
}

// 1. CRC16 & Solarman V5 frame round-trip
assert.equal(crc16Modbus(Buffer.from([0x01, 0x03, 0x00, 0x00, 0x00, 0x28])), 0xD445);
const req = buildSolarmanV5Request(1, 3, 0x0000, 40, 7, 2964136793);
assert.equal(req[0], 0xA5);
assert.equal(req[req.length - 1], 0x15);

const idPayload = Buffer.alloc(32);
idPayload.writeUInt16BE(0x1234, 0);
idPayload.write('SA3ES430Q55795', 2, 'ascii');
const v5Resp = buildMockSolarmanV5Response(1, 4, idPayload, 7, 2964136793);
const parsed = parseSolarmanV5Response(v5Resp, 1, 4, 32);
assert.equal(parsed.regs.length, 16);

// 2. Sofar decode
const sofarRegs = new Array(40).fill(0);
sofarRegs[0x00] = 2;
sofarRegs[0x01] = 1;
sofarRegs[0x06] = 3250;
sofarRegs[0x07] = 450;
sofarRegs[0x0A] = 146;
sofarRegs[0x0B] = 124;
sofarRegs[0x0C] = 260;
sofarRegs[0x0E] = 5001;
sofarRegs[0x0F] = 2315;
sofarRegs[0x16] = 4321;
sofarRegs[0x19] = 1245;
sofarRegs[0x27] = 25;
const sofarSnap = decodeSofarRegisters(sofarRegs, { host: '192.168.1.179', port: 8899, serial: 2964136793 }, 12);
assert.equal(sofarSnap.device.country, 'India');
assert.equal(sofarSnap.metrics.ac_power_w, 2600);
assert.equal(sofarSnap.metrics.daily_energy_kwh, 12.45);
assert.equal(sofarSnap.status.has_fault, true);

// 3. GoodWe decode
const gwRegs = new Array(76).fill(0xFFFF);
const setGw = (addr, val) => { gwRegs[addr - 30100] = val; };
setGw(30100, (26 << 8) | 12);
setGw(30101, (13 << 8) | 10);
setGw(30102, (30 << 8) | 45);
setGw(30103, 3400);
setGw(30104, 52);
setGw(30118, 2324);
setGw(30121, 75);
setGw(30124, 5002);
setGw(30127, 0);
setGw(30128, 1740);
setGw(30129, 1);
setGw(30130, 0);
setGw(30131, 0);
setGw(30132, 0);
setGw(30137, 0);
setGw(30138, 1800);
setGw(30139, 995);
setGw(30141, 385);
setGw(30144, 84);
setGw(30145, 0);
setGw(30146, 12500);
setGw(30149, 31);
setGw(30165, 0);
setGw(30166, 1 << 9);
setGw(30172, 82);
const gwSnap = decodeGoodWeRegisters(gwRegs, { host: '192.168.1.75', port: 502 }, 15);
assert.equal(gwSnap.inverter_rtc, '2026-12-13 10:30:45');
assert.equal(gwSnap.device.country, 'India');
assert.equal(gwSnap.metrics.ac_power_w, 1740);
assert.equal(gwSnap.metrics.insulation_kohm, null);
assert.equal(gwSnap.status.warnings.length, 1);

// 4. SolarBridge + DB + Calculator integration
const tmpDbPath = path.join(os.tmpdir(), `solar_test_${Date.now()}.db`);
const db = new FleetDatabase(tmpDbPath);
const broadcasts = [];
const mockNodeManager = {
  tuyaBridge: {
    getStatus: () => ({ reading: { online: true, decoded: { power_w: 1500 } } })
  },
  broadcast: (evt, data) => broadcasts.push({ evt, data }),
  broadcastNotification: () => {}
};

const bridge = new SolarBridge(mockNodeManager, db, { solar: { direct_poll_enabled: false } });
bridge.updateFromEdge({
  updated_at: '2026-12-13T12:25:00',
  inverters: {
    solarman_sofar: sofarSnap,
    goodwe_solargo: gwSnap
  }
});

const live = bridge.getLive(false);
assert.equal(live.plant.total_ac_power_w, 4340);
assert.equal(live.plant.online_count, 2);
assert.equal(live.inverters.solarman_sofar.raw_registers, undefined);
assert.equal(broadcasts.some((b) => b.evt === 'solar_update'), true);

const calc = bridge.calculateSolarMetrics({
  solar_capacity_kwp: 6.0,
  tariff_rate: 0.20,
  solar_export_tariff: 0.10,
  solar_system_cost: 4000,
  solar_peak_sun_hours: 5.0,
  solar_derate_factor: 0.80,
  save: true
});
assert.equal(calc.live_balance.solar_ac_power_w, 4340);
assert.equal(calc.live_balance.load_power_w, 1500);
assert.equal(calc.live_balance.exported_w, 2840);
assert.equal(calc.live_balance.net_grid_power_w, -2840);
assert.equal(calc.projection.est_daily_kwh, 24);
assert.ok(db.getSolarHistory('24h', 'all').length >= 1);

// 5. Everyday generation (Inv1, Inv2, Combined) & Utility Bill comparison
const dailyCmp = db.getSolarDailyComparison(7);
assert.ok(dailyCmp.rows.length >= 1);
const todayRow = dailyCmp.rows[0];
assert.equal(todayRow.inv1_kwh, 12.45);
assert.equal(todayRow.inv2_kwh, 8.4);
assert.equal(todayRow.combined_solar_kwh, 20.85);

const billId = db.createUtilityBill({
  billing_period: 'Dec 2026',
  start_date: todayRow.date,
  end_date: todayRow.date,
  grid_import_kwh: 4,
  grid_export_kwh: 15,
  fixed_charges: 50,
  taxes_fees: 10,
  actual_bill_amount: 60,
  notes: 'Unit test bill'
});
const bills = db.listUtilityBills();
assert.equal(bills.length, 1);
assert.equal(bills[0].recorded_inv1_kwh, 12.45);
assert.equal(bills[0].recorded_inv2_kwh, 8.4);
assert.equal(bills[0].recorded_solar_kwh, 20.85);
db.deleteUtilityBill(billId);
assert.equal(db.listUtilityBills().length, 0);

const hourly24 = db.getSolarHourly24h();
assert.equal(hourly24.rows.length, 24);

// 6. Partial IP config update test
const savedCfg = bridge.saveConfig({ goodwe: { ip: '192.168.1.119' } });
assert.equal(savedCfg.goodwe.ip, '192.168.1.119');
assert.equal(savedCfg.goodwe.port, 502);
assert.equal(savedCfg.solarman.ip, '192.168.1.179');

db.db.close();
fs.unlinkSync(tmpDbPath);
console.log('ALL CENTRAL SOLAR TESTS PASSED');
