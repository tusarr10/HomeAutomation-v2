const { TuyaClient } = require('./tuyaClient');
const { decodeDPS } = require('./tuyaDecoder');

/**
 * Direct LAN Tuya Smart Circuit Breaker bridge using native Node.js Tuya Protocol v3.5.
 * Replaces the legacy external Python :8085 HTTP microservice.
 */
class TuyaBreakerBridge {
  constructor(nodeManager, db, config = {}) {
    this.nodeManager = nodeManager;
    this.db = db;
    this.config = config;

    this.nodeId = 'NODE-30487DE85D5C';
    this.macAddress = '30:48:7d:e8:5d:5c';
    this.defaultIp = '192.168.1.25';

    this.pollIntervalMs = Number(config.tuya_poll_interval_ms || 2500);
    this.timer = null;
    this.isPolling = false;
    this.client = null;
    this.activeDeviceId = null;
    this.lastReading = null;
    this.lastConfig = null;
    this.failedAttempts = 0;
    this.startTime = Date.now();
    this.serialLogs = [];
    this.serialCounter = 0;

    // Transition tracking for fault, offline/power-loss, and power-restored alerts
    this.alertBaselineSet = false;
    this.prevBreakerOnline = false;
    this.prevSwitchState = false;
    this.prevVoltage = 0;
    this.prevHasAlarm = false;
    this.prevFaults = {};
    this.prevWarns = {};
    this.voltageOutageActive = false;

    if (this.nodeManager) {
      this.nodeManager.tuyaBridge = this;
    }
  }

  isBreakerOnline() {
    if (this.alertBaselineSet) return Boolean(this.prevBreakerOnline);
    return Boolean(this.lastReading?.online);
  }

  start() {
    this.initDevices();
    console.log(`[TuyaBridge] Starting Direct Tuya v3.5 LAN Bridge (${this.defaultIp}:6668, Poll: ${this.pollIntervalMs}ms)`);

    setTimeout(() => this.poll(), 1000);
    this.timer = setInterval(() => {
      this.poll().catch(() => {});
    }, this.pollIntervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    console.log('[TuyaBridge] Stopped Direct Tuya v3.5 LAN Bridge.');
  }

  _buildConfigPayload(dev) {
    return {
      device_name: dev?.name || 'Wi-Fi Smart Circuit Breaker (Main)',
      device_id: dev?.id || 'd705ffaccaf4d0f1b1addg',
      local_key: dev?.local_key || 'gp->j2_X[Bx=.ovC',
      ip_address: dev?.ip || this.defaultIp,
      protocol_version: Number(dev?.protocol_version || 3.5),
      mac_address: dev?.mac || this.macAddress,
      model_sn: dev?.model || 'B-B1-M',
      poll_interval_sec: Math.max(1, Math.round(this.pollIntervalMs / 1000)),
      simulation_mode: false
    };
  }

  _formatTimestamp(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  async poll() {
    if (this.isPolling) return;
    if (!this.client) this.initDevices();
    if (!this.client) return;
    this.isPolling = true;

    try {
      const dps = await this.client.queryStatus();
      const decoded = decodeDPS(dps);
      const active = (typeof this.db.getActiveTuyaDevice === 'function' && this.db.getActiveTuyaDevice()) || null;
      const cfg = this.lastConfig || this._buildConfigPayload(active);
      const reading = {
        online: true,
        source: 'direct_socket',
        timestamp: this._formatTimestamp(),
        dps,
        decoded,
        errors: []
      };

      this.failedAttempts = 0;
      this.lastReading = reading;
      this.lastConfig = cfg;
      await this.syncToFleet({ config: cfg, reading });
    } catch (err) {
      this.failedAttempts++;
      if (this.failedAttempts >= 3) {
        const cachedDps = { ...(this.client?.cachedDPS || this.lastReading?.dps || {}) };
        this.lastReading = {
          online: false,
          source: 'direct_socket_error',
          timestamp: this._formatTimestamp(),
          dps: cachedDps,
          decoded: this.lastReading?.decoded || decodeDPS(cachedDps),
          errors: [err.message]
        };
        this.handleBreakerOffline(err.message);
      }
    } finally {
      this.isPolling = false;
    }
  }

  handleBreakerOffline(reason = 'Direct socket unreachable') {
    const devName = this.lastConfig?.device_name || 'Wi-Fi Smart Circuit Breaker';
    const ip = this.lastConfig?.ip_address || this.defaultIp;
    this.db.setNodeOnline(this.nodeId, false);
    this.evaluateBreakerAlerts({
      isLive: false,
      decoded: this.lastReading?.decoded || {},
      dps: this.lastReading?.dps || {},
      ip,
      deviceName: devName,
      reason
    });
    if (this.nodeManager && typeof this.nodeManager.broadcast === 'function') {
      this.nodeManager.broadcast('node_status', {
        node_id: this.nodeId,
        nodeId: this.nodeId,
        is_online: false,
        isOnline: false,
        status: 'Offline',
        name: devName
      });
    }
  }

  decodeFaultMap(decoded = {}, dps = {}) {
    const faultMap = { ...(decoded.faults || {}) };
    const faultRaw = Number(dps['26'] !== undefined ? dps['26'] : (decoded.fault_raw || 0));
    const bits = [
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
    if (Number.isFinite(faultRaw) && faultRaw > 0) {
      bits.forEach((key, idx) => {
        if ((faultRaw & (1 << idx)) !== 0) faultMap[key] = true;
      });
    }
    return { faultMap, faultRaw };
  }

  evaluateBreakerAlerts({ isLive, decoded = {}, dps = {}, ip = '', deviceName = 'Wi-Fi Smart Circuit Breaker', reason = '' }) {
    if (!this.nodeManager) return;

    const faultLabels = {
      leakage_alarm: 'Earth Leakage Trip',
      overcurrent_alarm: 'Overcurrent / Overload',
      overvoltage_alarm: 'Over-Voltage Fault',
      undervoltage_alarm: 'Under-Voltage Fault',
      credit_alarm: 'Prepaid Credit Alarm',
      high_temp_alarm: 'High Temperature Overheat',
      unbalance_alarm: 'Phase Unbalance Fault',
      phase_loss_alarm: 'Phase Loss Fault',
      reverse_phase_alarm: 'Reverse Phase Fault',
      overpower_alarm: 'Over-Power Fault',
      overload_alarm: 'Overload Alarm',
      relay_failure_alarm: 'Relay Hardware Failure'
    };

    const { faultMap, faultRaw } = this.decodeFaultMap(decoded, dps);
    const hasAlarm = Boolean(decoded.has_alarm) || faultRaw > 0 || Object.values(faultMap).some(Boolean);
    const switchState = Boolean(decoded.switch_state);
    const voltage = Number(decoded.voltage_v) || 0;
    const currentA = Number(decoded.current_a) || 0;
    const powerW = Number(decoded.power_w) || 0;
    const leakageMa = Number(decoded.leakage_current_ma) || 0;
    const leakageLimit = Number(decoded.leakage_threshold_ma) || 30;
    const tempC = Number(decoded.temperature_c) || 0;
    const currentLimit = Number(decoded.overcurrent_limit_a) || 63;
    const noticeRaw = Number(dps['126'] !== undefined ? dps['126'] : (decoded.notice_display_raw || 0));

    const warns = {};
    if (!isLive) {
      warns.offline = `${deviceName} (${ip}) is offline / unreachable${reason ? ` (${reason})` : ''} — hardware fault or mains power loss suspected.`;
    } else {
      if (voltage > 265) warns.high_voltage = `High mains voltage detected: ${voltage.toFixed(1)} V (nominal 230 V)`;
      else if (voltage >= 50 && voltage < 185) warns.low_voltage = `Low mains voltage / brownout: ${voltage.toFixed(1)} V (nominal 230 V)`;
      if (leakageMa > 0) warns.leakage = `Residual earth leakage draw: ${leakageMa.toFixed(0)} mA (limit ${leakageLimit} mA)`;
      if (tempC >= 65) warns.high_temp = `Elevated internal breaker temperature: ${tempC.toFixed(0)}°C`;
      if (currentLimit > 0 && currentA >= currentLimit * 0.85) warns.high_current = `Load current near trip limit: ${currentA.toFixed(2)} A / ${currentLimit} A`;
      if (Boolean(decoded.outage_power_notice) || (noticeRaw & 1) !== 0) warns.outage_notice = 'Power outage notice flag active (DP 126 bit 0)';
      if (Boolean(decoded.arrearage_notice) || (noticeRaw & 2) !== 0) warns.arrearage_notice = 'Prepaid arrearage notice active (DP 126 bit 1)';
      if (Boolean(decoded.insufficient_notice) || (noticeRaw & 4) !== 0) warns.insufficient_notice = 'Insufficient prepaid energy balance notice (DP 126 bit 2)';
    }

    if (!this.alertBaselineSet) {
      this.alertBaselineSet = true;
      this.prevBreakerOnline = isLive;
      this.prevSwitchState = switchState;
      this.prevVoltage = voltage;
      this.prevHasAlarm = hasAlarm;
      this.prevFaults = faultMap;
      this.prevWarns = warns;
      return;
    }

    // 1. Breaker Offline -> Fault or Power Loss
    if (this.prevBreakerOnline && !isLive) {
      const msg = warns.offline;
      this.db.logSystemEvent(this.nodeId, 'BREAKER_OFFLINE', 'ERROR', msg);
      this.nodeManager.broadcastNotification(
        '🔴 Breaker Offline — Fault or Power Loss',
        msg,
        'ERROR',
        'POWER',
        { nodeId: this.nodeId, ip, isOnline: false, suspectedPowerLoss: true }
      );
    } else if (!this.prevBreakerOnline && isLive) {
      this.voltageOutageActive = false;
      const msg = `${deviceName} is back online (${voltage.toFixed(1)} V • Breaker ${switchState ? 'ON' : 'OFF'}). Power/LAN connectivity restored.`;
      this.db.logSystemEvent(this.nodeId, 'BREAKER_POWER_RESTORED', 'INFO', msg);
      this.nodeManager.broadcastNotification(
        '✅ Power Restored — Circuit Breaker Online',
        msg,
        'SUCCESS',
        'POWER',
        { nodeId: this.nodeId, ip, isOnline: true, voltage, switchState }
      );
    }

    // 2. Mains Voltage Outage while breaker stays reachable
    if (isLive) {
      if (!this.voltageOutageActive && this.prevVoltage >= 80 && voltage < 50) {
        this.voltageOutageActive = true;
        const msg = `Mains voltage dropped to ${voltage.toFixed(1)} V on ${deviceName} — power loss detected.`;
        this.db.logSystemEvent(this.nodeId, 'BREAKER_POWER_LOSS', 'ERROR', msg);
        this.nodeManager.broadcastNotification(
          '🚨 Mains Power Loss Detected',
          msg,
          'ERROR',
          'POWER',
          { nodeId: this.nodeId, voltage, powerLoss: true }
        );
      } else if (this.voltageOutageActive && voltage >= 80) {
        this.voltageOutageActive = false;
        const msg = `Mains voltage returned to ${voltage.toFixed(1)} V on ${deviceName}.`;
        this.db.logSystemEvent(this.nodeId, 'BREAKER_POWER_RESTORED', 'INFO', msg);
        this.nodeManager.broadcastNotification(
          '✅ Mains Power Restored',
          msg,
          'SUCCESS',
          'POWER',
          { nodeId: this.nodeId, voltage, powerRestored: true }
        );
      }
    } else {
      this.voltageOutageActive = false;
    }

    // 3. Hardware Faults (DP 26)
    const newlyTriggeredFaults = Object.keys(faultMap)
      .filter((k) => faultMap[k] && !this.prevFaults[k])
      .map((k) => faultLabels[k] || k);

    if (newlyTriggeredFaults.length > 0) {
      const msg = `Smart Breaker fault(s) active (DP 26 = 0x${faultRaw.toString(16).toUpperCase()}): ${newlyTriggeredFaults.join(', ')}`;
      this.db.logSystemEvent(this.nodeId, 'BREAKER_ALARM', 'ERROR', msg);
      this.nodeManager.broadcastNotification(
        '🚨 Circuit Breaker Fault Alarm',
        msg,
        'ERROR',
        'BREAKER',
        { nodeId: this.nodeId, faultRaw, faults: newlyTriggeredFaults }
      );
    } else if (this.prevHasAlarm && !hasAlarm) {
      const msg = 'All circuit breaker hardware safety alarms cleared (DP 26 = 0).';
      this.db.logSystemEvent(this.nodeId, 'BREAKER_RECOVERED', 'INFO', msg);
      this.nodeManager.broadcastNotification(
        '✅ Breaker Alarms Cleared',
        msg,
        'SUCCESS',
        'BREAKER',
        { nodeId: this.nodeId }
      );
    }

    // 4. Contact Switch Trip / Recovery
    if (this.prevBreakerOnline && isLive && this.prevSwitchState !== switchState) {
      if (!switchState) {
        const msg = `Main Circuit Breaker TRIPPED / OPENED (V=${voltage.toFixed(1)}V, I=${currentA.toFixed(2)}A, P=${powerW.toFixed(0)}W)`;
        this.db.logSystemEvent(this.nodeId, 'BREAKER_TRIP', 'WARNING', msg);
        this.nodeManager.broadcastNotification('⚡ Breaker Tripped / Opened', msg, 'WARNING', 'BREAKER', { nodeId: this.nodeId, switchState: false });
      } else {
        const msg = 'Main Circuit Breaker CLOSED (Energized)';
        this.db.logSystemEvent(this.nodeId, 'BREAKER_SWITCH', 'INFO', msg);
        this.nodeManager.broadcastNotification('⚡ Breaker Closed', msg, 'SUCCESS', 'BREAKER', { nodeId: this.nodeId, switchState: true });
      }
    }

    // 5. Power / Safety Warnings
    for (const [k, msg] of Object.entries(warns)) {
      if (k === 'offline' || this.prevWarns[k]) continue;
      const isCritLeak = k === 'leakage' && leakageLimit > 0 && leakageMa > leakageLimit;
      const sev = isCritLeak ? 'ERROR' : 'WARNING';
      const title = isCritLeak ? '🚨 Earth Leakage Exceeded Limit' : '⚠️ Power / Breaker Warning';
      this.db.logSystemEvent(this.nodeId, 'BREAKER_WARNING', sev, msg);
      this.nodeManager.broadcastNotification(title, msg, sev, 'POWER', { nodeId: this.nodeId, warningKey: k });
    }

    this.prevBreakerOnline = isLive;
    if (isLive) {
      this.prevSwitchState = switchState;
      if (voltage > 0) this.prevVoltage = voltage;
    }
    this.prevHasAlarm = hasAlarm;
    this.prevFaults = faultMap;
    this.prevWarns = warns;
  }

  async syncToFleet(statusData) {
    const { config = {}, reading = {} } = statusData;
    const decoded = reading.decoded || {};
    const dps = reading.dps || {};
    const isLive = Boolean(reading.online);
    const ip = config.ip_address || this.defaultIp;
    const deviceName = config.device_name || 'Wi-Fi Smart Circuit Breaker';

    const switchState = Boolean(decoded.switch_state);
    const uptimeSec = Math.floor((Date.now() - this.startTime) / 1000);

    const channels = [
      {
        id: 1,
        pin: 103,
        name: 'Main Circuit Breaker',
        room: 'Main DB',
        function: 'Circuit Breaker',
        activeLow: false,
        state: switchState ? 1 : 0
      }
    ];

    const nodeData = {
      nodeId: this.nodeId,
      name: deviceName,
      hardware: 'Tuya Smart Breaker (Single Phase + Earth Leakage)',
      firmwareVersion: `v${config.protocol_version || '3.5'}`,
      ip,
      mac: this.macAddress,
      rssi: -55,
      uptimeSec,
      freeHeap: 48120,
      channels,
      device_group: 'PROTECTION',
      room: 'Main DB',
      category: 'Power & Breakers'
    };

    this.db.upsertNode(nodeData);

    if (isLive) {
      this.db.setNodeOnline(this.nodeId, true);
      this.db.touchNode(this.nodeId);
    } else {
      this.db.setNodeOnline(this.nodeId, false);
    }

    this.evaluateBreakerAlerts({ isLive, decoded, dps, ip, deviceName });

    if (this.nodeManager && typeof this.nodeManager.broadcast === 'function') {
      this.nodeManager.broadcast('node_status', {
        node_id: this.nodeId,
        nodeId: this.nodeId,
        is_online: isLive,
        isOnline: isLive,
        status: isLive ? 'Online' : 'Offline',
        name: deviceName
      });
    }

    const sensorReadings = [
      { sensorType: 'VOLTAGE', name: 'Mains Voltage', value: Number(decoded.voltage_v) || 0, unit: 'V' },
      { sensorType: 'CURRENT', name: 'Load Current', value: Number(decoded.current_a) || 0, unit: 'A' },
      { sensorType: 'POWER', name: 'Active Power', value: Number(decoded.power_w) || 0, unit: 'W' },
      { sensorType: 'ENERGY', name: 'Total Energy', value: Number(decoded.total_energy_kwh) || 0, unit: 'kWh' },
      { sensorType: 'FREQUENCY', name: 'Line Frequency', value: Number(decoded.frequency_hz) || 50.0, unit: 'Hz' },
      { sensorType: 'TEMPERATURE', name: 'Internal Temp', value: Number(decoded.temperature_c) || 0, unit: '°C' },
      { sensorType: 'LEAKAGE_CURRENT', name: 'Earth Leakage Current', value: Number(decoded.leakage_current_ma) || 0, unit: 'mA' }
    ];

    for (const s of sensorReadings) {
      if (typeof this.db.upsertSensor === 'function') {
        this.db.upsertSensor({
          nodeId: this.nodeId,
          sensorType: s.sensorType,
          name: s.name,
          room: 'Main DB',
          value: s.value,
          unit: s.unit
        });
      }
    }

    if (isLive && typeof this.db.recordEnergySnapshot === 'function') {
      this.db.recordEnergySnapshot({
        nodeId: this.nodeId,
        source: 'tuya_breaker',
        voltage_v: Number(decoded.voltage_v) || 0,
        current_a: Number(decoded.current_a) || 0,
        power_w: Number(decoded.power_w) || 0,
        power_factor: Number(decoded.power_factor) || 1.0,
        frequency_hz: Number(decoded.frequency_hz) || 50.0,
        total_energy_kwh: Number(decoded.total_energy_kwh) || 0,
        leakage_current_ma: Number(decoded.leakage_current_ma) || 0,
        temperature_c: Number(decoded.temperature_c) || 0
      });
    }

    this.logSerial('RX', 'FRAME', `[LAN ${ip}:6668] Protocol v${config.protocol_version || '3.5'} AES-GCM Socket Frame Received (${Object.keys(dps).length} DPs)`);
    if (dps['102']) {
      this.logSerial('RX', 'DP102', `Stream: "${dps['102']}" -> V=${decoded.voltage_v}V | I=${decoded.current_a}A | P=${decoded.power_w}W | PF=${decoded.power_factor || '0.99'}`);
    }
    this.logSerial('RX', 'STATUS', `Contact=${decoded.switch_state ? 'ON (Closed)' : 'OFF (Tripped)'} | Lock=${decoded.child_lock ? 'LOCKED' : 'Unlocked'} | Temp=${decoded.temperature_c}°C (Cutoff=${decoded.high_temp_threshold_c || 100}°C)`);
    this.logSerial('RX', 'PROTECT', `EarthLeakage=${decoded.leakage_current_ma}mA (DP 107, Limit=${decoded.leakage_threshold_ma || 30}mA) | NoticeBit(DP 126)=${dps['126'] ?? 0} | PF(DP 115)=${decoded.power_factor}`);
    this.logSerial('RX', 'RAW_DPS', JSON.stringify(dps));

    if (this.nodeManager && typeof this.nodeManager.broadcast === 'function') {
      let energySummary = null;
      try {
        if (typeof this.db.getEnergySummary === 'function') {
          energySummary = this.db.getEnergySummary(this.nodeId);
        }
      } catch {}

      this.nodeManager.broadcast('breaker_telemetry', {
        nodeId: this.nodeId,
        isOnline: isLive,
        timestamp: reading.timestamp || new Date().toISOString(),
        config,
        decoded,
        dps,
        source: reading.source,
        energySummary
      });

      this.nodeManager.broadcast('telemetry_update', {
        node_id: this.nodeId,
        nodeId: this.nodeId,
        name: deviceName,
        ip,
        rssi: -55,
        uptime_sec: uptimeSec,
        free_heap: 48120,
        channels,
        eventType: 'tuya_telemetry',
        timestamp: Date.now()
      });
    }
  }

  logSerial(direction, type, message, raw = null) {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');
    const entry = {
      id: ++this.serialCounter,
      time: timeStr,
      direction,
      type,
      message,
      raw
    };

    this.serialLogs.push(entry);
    if (this.serialLogs.length > 400) {
      this.serialLogs.shift();
    }

    if (this.nodeManager && typeof this.nodeManager.broadcast === 'function') {
      this.nodeManager.broadcast('breaker_serial_log', entry);
    }
    return entry;
  }

  getSerialLogs(limit = 100) {
    return this.serialLogs.slice(-Math.min(limit, 400));
  }

  clearSerialLogs() {
    this.serialLogs = [];
    this.logSerial('SYS', 'CLEAR', 'Serial Monitor buffer cleared by operator');
    return { success: true };
  }

  async executeSerialCommand(cmdStr) {
    if (!cmdStr || typeof cmdStr !== 'string') {
      return { success: false, error: 'Empty command' };
    }

    const trimmed = cmdStr.trim();
    this.logSerial('TX', 'COMMAND', `> ${trimmed}`);

    const parts = trimmed.split(/\s+/);
    const verb = parts[0].toLowerCase();

    try {
      if (verb === 'clear') {
        return this.clearSerialLogs();
      }

      if (verb === 'refresh' || verb === 'poll') {
        const res = await this.refresh();
        this.logSerial('RX', 'ACK', `< Poll completed. Device status: ${res.reading?.online ? 'ONLINE' : 'OFFLINE'}`);
        return { success: true, message: 'Polled', result: res };
      }

      if (verb === 'status' || verb === 'info') {
        const st = this.getStatus();
        this.logSerial('RX', 'ACK', `< Device: ${st.config?.device_name || 'Breaker'} | IP: ${st.config?.ip_address} | Status: ${st.reading?.online ? 'LIVE' : 'OFFLINE'}`);
        return { success: true, status: st };
      }

      if (verb === 'get') {
        const dp = parts[1];
        if (!dp) return { success: false, error: 'Usage: get <dpId>' };
        const val = this.lastReading?.dps?.[dp];
        this.logSerial('RX', 'ACK', `< DP ${dp} = ${JSON.stringify(val)}`);
        return { success: true, dp, value: val };
      }

      if (verb === 'set') {
        const dp = parts[1];
        let val = parts.slice(2).join(' ');
        if (!dp || val === undefined || val === '') {
          return { success: false, error: 'Usage: set <dpId> <value>' };
        }

        if (val.toLowerCase() === 'true' || val.toLowerCase() === 'on') val = true;
        else if (val.toLowerCase() === 'false' || val.toLowerCase() === 'off') val = false;
        else if (!isNaN(Number(val)) && !val.includes('.')) val = parseInt(val, 10);
        else if (!isNaN(Number(val))) val = parseFloat(val);

        if (dp === '108' || dp === '103') {
          const res = await this.toggleSwitch(Boolean(val));
          this.logSerial('RX', 'ACK', `< Contact switch (DP ${dp}) -> ${val ? 'ON' : 'OFF'}: ${JSON.stringify(res)}`);
          return res;
        }

        const res = await this.setDp(dp, val);
        this.logSerial('RX', 'ACK', `< Set DP ${dp} to ${JSON.stringify(val)} -> Result: ${JSON.stringify(res)}`);
        return res;
      }

      if (verb === 'raw') {
        const jsonStr = trimmed.slice(4).trim();
        const parsed = JSON.parse(jsonStr);
        if (parsed.dp !== undefined && parsed.value !== undefined) {
          const res = await this.setDp(String(parsed.dp), parsed.value);
          this.logSerial('RX', 'ACK', `< Raw set DP ${parsed.dp} -> ${JSON.stringify(res)}`);
          return res;
        }
        return { success: false, error: 'Raw format requires {"dp":"...", "value":...}' };
      }

      this.logSerial('ERR', 'SYNTAX', `Unknown command: '${trimmed}'. Supported: set <dp> <val>, get <dp>, refresh, status, clear`);
      return { success: false, error: `Unknown command '${verb}'` };
    } catch (err) {
      this.logSerial('ERR', 'EXCEPTION', `Error executing '${trimmed}': ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  // --- ACTIONS ---

  async toggleSwitch(targetState = null) {
    if (!this.client) this.initDevices();
    try {
      const currentState = Boolean(this.lastReading?.decoded?.switch_state);
      const nextState = (targetState === null || targetState === undefined) ? !currentState : Boolean(targetState);

      if (this.lastReading?.decoded?.child_lock && nextState === true) {
        const msg = 'Action blocked: Maintenance Lock (DP 40) is currently ACTIVE!';
        this.logSerial('ERR', 'LOCKED', msg);
        return { success: false, statusCode: 400, detail: msg, error: msg };
      }

      this.logSerial('TX', 'COMMAND', `> Breaker Contact Switch (DP 108) -> ${nextState ? 'CLOSED (ON)' : 'TRIPPED (OFF)'}`);
      try {
        await this.client.setDP('108', nextState);
      } catch {
        await this.client.setDP('103', nextState);
      }

      if (this.lastReading) {
        if (!this.lastReading.dps) this.lastReading.dps = {};
        this.lastReading.dps['108'] = nextState;
        this.lastReading.dps['103'] = nextState;
        if (this.lastReading.decoded) this.lastReading.decoded.switch_state = nextState;
        this.lastReading.timestamp = this._formatTimestamp();
      }

      this.logSerial('RX', 'ACK', `< Breaker Contact Response: state=${nextState}`);
      await this.poll();
      return { success: true, status: 'success', new_state: nextState };
    } catch (err) {
      this.logSerial('ERR', 'COMMAND_FAIL', `Failed to switch contact: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  async setDp(dp, value) {
    if (!this.client) this.initDevices();
    try {
      const dpKey = String(dp);
      this.logSerial('TX', 'COMMAND', `> Direct Socket setDP(DP ${dpKey}, ${JSON.stringify(value)})`);
      const res = await this.client.setDP(dpKey, value);

      if (this.lastReading && this.lastReading.dps) {
        this.lastReading.dps[dpKey] = value;
        this.lastReading.decoded = decodeDPS(this.lastReading.dps);
      }

      this.logSerial('RX', 'ACK', `< ACK DP ${dpKey} = ${JSON.stringify(value)}`);
      await this.poll();
      return { success: true, status: 'ok', ...res };
    } catch (err) {
      this.logSerial('ERR', 'COMMAND_FAIL', `Failed to set DP ${dp}: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  async refresh() {
    this.isPolling = false;
    await this.poll();
    return {
      success: Boolean(this.lastReading?.online),
      reading: this.lastReading
    };
  }

  async getHistory() {
    try {
      if (typeof this.db.getRecentEnergySamples === 'function') {
        const samples = this.db.getRecentEnergySamples(this.nodeId, 40);
        return { count: samples.length, samples };
      }
      return { count: 0, samples: [] };
    } catch {
      return { count: 0, samples: [] };
    }
  }

  updateReadingFromEdge(reading, config = null) {
    if (!reading) return;
    this.lastReading = reading;
    if (config) this.lastConfig = config;
    this.syncToFleet({ reading: this.lastReading, config: this.lastConfig || this.config });
  }

  getStatus() {
    let energySummary = null;
    try {
      if (typeof this.db.getEnergySummary === 'function') {
        energySummary = this.db.getEnergySummary(this.nodeId);
      }
    } catch {}

    return {
      nodeId: this.nodeId,
      macAddress: this.macAddress,
      transport: 'direct_tuya_v35',
      config: this.lastConfig,
      reading: this.lastReading,
      energySummary
    };
  }

  // --- MULTI-DEVICE MANAGEMENT ---

  initDevices() {
    try {
      const devices = this.db.getTuyaDevices();
      if (!devices || devices.length === 0) {
        const defaultDev = {
          id: 'd705ffaccaf4d0f1b1addg',
          name: 'Wi-Fi Smart Circuit Breaker (Main)',
          ip: '192.168.1.25',
          local_key: 'gp->j2_X[Bx=.ovC',
          protocol_version: 3.5,
          category: 'breaker',
          model: 'B-B1-M',
          mac: '30:48:7d:e8:5d:5c',
          is_active: 1
        };
        this.db.upsertTuyaDevice(defaultDev);
      }
      const active = this.db.getActiveTuyaDevice() || this.db.getTuyaDevices()[0];
      if (active) {
        this.activeDeviceId = active.id;
        this.applyDeviceConfig(active);
      }
    } catch (err) {
      console.error('[TuyaBridge] Error initializing devices from DB:', err.message);
    }
  }

  applyDeviceConfig(dev) {
    if (!dev) return;
    this.defaultIp = dev.ip;
    this.macAddress = dev.mac || this.macAddress || '30:48:7d:e8:5d:5c';
    this.nodeId = `NODE-${(dev.mac || dev.id).replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`;
    this.lastConfig = this._buildConfigPayload(dev);

    if (!this.client) {
      this.client = new TuyaClient({
        ip: dev.ip,
        deviceId: dev.id,
        localKey: dev.local_key,
        timeoutMs: 2500
      });
    } else {
      this.client.updateConfig({
        ip: dev.ip,
        deviceId: dev.id,
        localKey: dev.local_key
      });
    }
  }

  getDevices() {
    return {
      devices: this.db.getTuyaDevices(),
      activeDevice: this.db.getActiveTuyaDevice()
    };
  }

  async saveDevice(devData) {
    if (!devData.id || !devData.ip || !devData.local_key) {
      throw new Error('Device ID, IP address, and Local Key are required');
    }
    const saved = this.db.upsertTuyaDevice(devData);
    if (saved.is_active) {
      this.activeDeviceId = saved.id;
      this.applyDeviceConfig(saved);
      this.logSerial('SYS', 'CONFIG', `Active breaker configuration updated: ${saved.name} (IP: ${saved.ip})`);
      await this.refresh();
    }
    if (this.nodeManager && typeof this.nodeManager.broadcast === 'function') {
      this.nodeManager.broadcast('tuya_device_list_updated', this.getDevices());
    }
    return { success: true, device: saved };
  }

  async setActiveDevice(id) {
    const updated = this.db.setActiveTuyaDevice(id);
    if (!updated) throw new Error('Device not found');
    this.activeDeviceId = updated.id;
    this.applyDeviceConfig(updated);
    this.logSerial('SYS', 'DEVICE_SWITCH', `Switched active breaker to: ${updated.name} (IP: ${updated.ip})`);
    await this.refresh();
    if (this.nodeManager && typeof this.nodeManager.broadcast === 'function') {
      this.nodeManager.broadcast('tuya_device_list_updated', this.getDevices());
    }
    return { success: true, activeDevice: updated };
  }

  async deleteDevice(id) {
    const all = this.db.getTuyaDevices();
    if (all.length <= 1) {
      throw new Error('Cannot delete the only configured device');
    }
    this.db.deleteTuyaDevice(id);
    const newActive = this.db.getActiveTuyaDevice();
    if (newActive) {
      this.activeDeviceId = newActive.id;
      this.applyDeviceConfig(newActive);
      await this.refresh();
    }
    if (this.nodeManager && typeof this.nodeManager.broadcast === 'function') {
      this.nodeManager.broadcast('tuya_device_list_updated', this.getDevices());
    }
    return { success: true };
  }

  async testConnection(testData = {}) {
    try {
      const active = this.db.getActiveTuyaDevice() || {};
      const probe = new TuyaClient({
        ip: testData.ip || testData.ip_address || active.ip || this.defaultIp,
        deviceId: testData.id || testData.device_id || active.id,
        localKey: testData.local_key || testData.key || active.local_key,
        timeoutMs: 2500
      });
      return await probe.testConnection();
    } catch (err) {
      return { status: 'error', online: false, error: err.message };
    }
  }

  async scanLan() {
    try {
      return await TuyaClient.scanLan(2200);
    } catch (err) {
      return { status: 'error', devices: [], error: err.message };
    }
  }
}

module.exports = TuyaBreakerBridge;
