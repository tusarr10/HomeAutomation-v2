const net = require('node:net');
const crypto = require('node:crypto');
const dgram = require('node:dgram');

const PREFIX_6699 = 0x00006699;
const SUFFIX_6699 = 0x00009966;

const CMD = {
  SESS_KEY_NEG_START: 3,
  SESS_KEY_NEG_RESP: 4,
  SESS_KEY_NEG_FINISH: 5,
  STATUS: 8,
  HEARTBEAT: 9,
  CONTROL_NEW: 13,
  DP_QUERY_NEW: 16,
  UPDATE_DPS: 18
};

const UDP_DISCOVERY_KEY = crypto.createHash('md5').update('yGAdlopoPVTUa&mn').digest();
const DEFAULT_UPDATE_DPS = [17, 26, 38, 40, 101, 102, 103, 107, 109, 110, 112, 114, 115, 126, 132];

/**
 * Native Node.js Tuya Protocol v3.5 LAN client (TCP 6668) + UDP discovery (6666/6667/7000).
 * Uses serialized short-lived TCP connections to avoid socket contention with relay-server.
 */
class TuyaClient {
  constructor({ ip, port = 6668, deviceId, localKey, timeoutMs = 2500 } = {}) {
    this.ip = ip || '';
    this.port = Number(port) || 6668;
    this.deviceId = deviceId || '';
    this.localKey = Buffer.from(localKey || '', 'utf8');
    this.timeoutMs = Number(timeoutMs) || 2500;
    this.seqNo = 1;
    this.cachedDPS = {};
    this._queue = Promise.resolve();
  }

  updateConfig({ ip, port, deviceId, localKey }) {
    const nextKey = Buffer.from(localKey || '', 'utf8');
    const nextPort = port !== undefined ? (Number(port) || 6668) : this.port;
    const changed =
      this.ip !== (ip || '') ||
      this.port !== nextPort ||
      this.deviceId !== (deviceId || '') ||
      !this.localKey.equals(nextKey);
    if (changed) {
      this.ip = ip || '';
      this.port = nextPort;
      this.deviceId = deviceId || '';
      this.localKey = nextKey;
      this.cachedDPS = {};
    }
  }

  _enqueue(fn) {
    const run = this._queue.then(fn, fn);
    this._queue = run.catch(() => {});
    return run;
  }

  _packMessage(cmd, payloadBuf, keyBuf) {
    this.seqNo = (this.seqNo + 1) >>> 0;
    const seq = this.seqNo;
    const iv = crypto.randomBytes(12);
    const totalPayloadLen = iv.length + payloadBuf.length + 16;

    const header = Buffer.alloc(18);
    header.writeUInt32BE(PREFIX_6699, 0);
    header.writeUInt16BE(0, 4);
    header.writeUInt32BE(seq, 6);
    header.writeUInt32BE(cmd, 10);
    header.writeUInt32BE(totalPayloadLen, 14);

    const aad = header.subarray(4, 18);
    const alg = `aes-${keyBuf.length * 8}-gcm`;
    const cipher = crypto.createCipheriv(alg, keyBuf, iv);
    cipher.setAAD(aad);
    const ciphertext = Buffer.concat([cipher.update(payloadBuf), cipher.final()]);
    const tag = cipher.getAuthTag();

    const suffix = Buffer.alloc(4);
    suffix.writeUInt32BE(SUFFIX_6699, 0);

    return Buffer.concat([header, iv, ciphertext, tag, suffix]);
  }

  _tryParseFrame(rxState, keyBuf) {
    if (rxState.buf.length < 18) return null;
    const prefix = rxState.buf.readUInt32BE(0);
    if (prefix !== PREFIX_6699) {
      throw new Error(`Invalid Tuya v3.5 prefix: 0x${prefix.toString(16).toUpperCase()}`);
    }
    const cmd = rxState.buf.readUInt32BE(10);
    const payloadLen = rxState.buf.readUInt32BE(14);
    const frameLen = 18 + payloadLen + 4;
    if (rxState.buf.length < frameLen) return null;

    const header = rxState.buf.subarray(0, 18);
    const body = rxState.buf.subarray(18, frameLen);
    rxState.buf = rxState.buf.subarray(frameLen);

    const suffix = body.readUInt32BE(payloadLen);
    if (suffix !== SUFFIX_6699) {
      throw new Error(`Invalid Tuya v3.5 suffix: 0x${suffix.toString(16).toUpperCase()}`);
    }
    if (payloadLen < 28) {
      throw new Error(`Payload too short: ${payloadLen}`);
    }

    const iv = body.subarray(0, 12);
    const ciphertext = body.subarray(12, payloadLen - 16);
    const tag = body.subarray(payloadLen - 16, payloadLen);
    const aad = header.subarray(4, 18);

    const alg = `aes-${keyBuf.length * 8}-gcm`;
    const decipher = crypto.createDecipheriv(alg, keyBuf, iv);
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    const retcode = plaintext.length >= 4 ? plaintext.readUInt32BE(0) : 0;
    const cleanPayload = plaintext.length >= 4 ? plaintext.subarray(4) : plaintext;
    return { cmd, retcode, payload: cleanPayload };
  }

  _mergeDpsFromPayload(payloadBuf) {
    const jsonIdx = payloadBuf.indexOf(0x7b); // '{'
    if (jsonIdx < 0) return null;
    try {
      const parsed = JSON.parse(payloadBuf.subarray(jsonIdx).toString('utf8'));
      const dps = (parsed && parsed.data && parsed.data.dps) || (parsed && parsed.dps) || null;
      if (dps && typeof dps === 'object') {
        Object.assign(this.cachedDPS, dps);
      }
      return dps;
    } catch {
      return null;
    }
  }

  async _withSession(handler) {
    if (!this.ip || !this.localKey || (this.localKey.length !== 16 && this.localKey.length !== 32)) {
      throw new Error('Invalid Tuya IP or localKey length');
    }

    const socket = new net.Socket();
    const rxState = { buf: Buffer.alloc(0) };
    const waiters = [];
    let closedErr = null;

    const failAll = (err) => {
      if (!closedErr) closedErr = err;
      while (waiters.length > 0) {
        const w = waiters.shift();
        clearTimeout(w.timer);
        w.reject(err);
      }
    };

    const nextRawFrame = (getKey, timeoutMs) => {
      return new Promise((resolve, reject) => {
        if (closedErr) return reject(closedErr);
        const tryConsume = () => {
          try {
            const frame = this._tryParseFrame(rxState, getKey());
            if (frame) {
              return resolve(frame);
            }
          } catch (err) {
            return reject(err);
          }
          return false;
        };

        if (tryConsume() !== false) return;

        const timer = setTimeout(() => {
          const idx = waiters.indexOf(entry);
          if (idx >= 0) waiters.splice(idx, 1);
          reject(new Error('Tuya socket read timeout'));
        }, timeoutMs);

        const entry = {
          getKey,
          timer,
          resolve: (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          reject: (err) => {
            clearTimeout(timer);
            reject(err);
          }
        };
        waiters.push(entry);
      });
    };

    socket.on('data', (chunk) => {
      rxState.buf = Buffer.concat([rxState.buf, chunk]);
      while (waiters.length > 0) {
        const w = waiters[0];
        try {
          const frame = this._tryParseFrame(rxState, w.getKey());
          if (!frame) break;
          waiters.shift();
          w.resolve(frame);
        } catch (err) {
          waiters.shift();
          w.reject(err);
        }
      }
    });

    socket.on('error', (err) => failAll(err));
    socket.on('close', () => failAll(new Error('Socket closed by device')));

    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          socket.destroy();
          reject(new Error(`Connect timeout to ${this.ip}:${this.port}`));
        }, this.timeoutMs);

        socket.connect(this.port, this.ip, () => {
          clearTimeout(timer);
          resolve();
        });
        socket.once('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
      });

      // Step 1: SESS_KEY_NEG_START
      const localNonce = crypto.randomBytes(16);
      const step1 = this._packMessage(CMD.SESS_KEY_NEG_START, localNonce, this.localKey);
      socket.write(step1);

      // Step 2: SESS_KEY_NEG_RESP
      const resp2 = await nextRawFrame(() => this.localKey, this.timeoutMs);
      if (resp2.cmd !== CMD.SESS_KEY_NEG_RESP || resp2.payload.length < 48) {
        throw new Error(`Invalid handshake resp: cmd=${resp2.cmd}, len=${resp2.payload.length}`);
      }
      const remoteNonce = resp2.payload.subarray(0, 16);
      const deviceHmac = resp2.payload.subarray(16, 48);
      const expectedHmac = crypto.createHmac('sha256', this.localKey).update(localNonce).digest();
      if (!crypto.timingSafeEqual(deviceHmac, expectedHmac)) {
        throw new Error('Tuya v3.5 handshake HMAC mismatch');
      }

      // Step 3: SESS_KEY_NEG_FINISH
      const clientHmac = crypto.createHmac('sha256', this.localKey).update(remoteNonce).digest();
      const step3 = this._packMessage(CMD.SESS_KEY_NEG_FINISH, clientHmac, this.localKey);
      socket.write(step3);

      // Step 4: Derive session key
      const xorNonce = Buffer.alloc(16);
      for (let i = 0; i < 16; i++) {
        xorNonce[i] = localNonce[i] ^ remoteNonce[i];
      }
      const alg = `aes-${this.localKey.length * 8}-gcm`;
      const skCipher = crypto.createCipheriv(alg, this.localKey, localNonce.subarray(0, 12));
      const skEncrypted = Buffer.concat([skCipher.update(xorNonce), skCipher.final()]);
      const sessionKey = skEncrypted.subarray(0, 16);

      const readExpected = async (expectedCmd, timeoutMs = this.timeoutMs) => {
        const deadline = Date.now() + timeoutMs;
        while (true) {
          const remaining = deadline - Date.now();
          if (remaining <= 0) throw new Error('Tuya response timeout');
          const frame = await nextRawFrame(() => sessionKey, remaining);
          if (frame.cmd === CMD.STATUS) {
            this._mergeDpsFromPayload(frame.payload);
          }
          if (expectedCmd === 0 || frame.cmd === expectedCmd) {
            return frame;
          }
        }
      };

      return await handler({ socket, sessionKey, readExpected });
    } finally {
      try { socket.destroy(); } catch {}
    }
  }

  async queryStatus(dpIds = DEFAULT_UPDATE_DPS) {
    return this._enqueue(async () => {
      return this._withSession(async ({ socket, sessionKey, readExpected }) => {
        const queryMsg = this._packMessage(CMD.DP_QUERY_NEW, Buffer.from('{}'), sessionKey);
        socket.write(queryMsg);

        const resp = await readExpected(CMD.DP_QUERY_NEW, this.timeoutMs);
        this._mergeDpsFromPayload(resp.payload);

        if (Array.isArray(dpIds) && dpIds.length > 0) {
          const refreshPayload = Buffer.from(JSON.stringify({ dpId: dpIds }));
          const refreshMsg = this._packMessage(CMD.UPDATE_DPS, refreshPayload, sessionKey);
          socket.write(refreshMsg);
          await readExpected(CMD.STATUS, 300).catch(() => null);
        }

        return { ...this.cachedDPS };
      });
    });
  }

  async setDP(dp, value) {
    return this._enqueue(async () => {
      return this._withSession(async ({ socket, sessionKey, readExpected }) => {
        const prefix = Buffer.concat([Buffer.from('3.5'), Buffer.alloc(12)]);
        const reqObj = {
          protocol: 5,
          t: Math.floor(Date.now() / 1000),
          data: {
            dps: {
              [String(dp)]: value
            }
          }
        };
        const fullPayload = Buffer.concat([prefix, Buffer.from(JSON.stringify(reqObj))]);
        const msg = this._packMessage(CMD.CONTROL_NEW, fullPayload, sessionKey);
        socket.write(msg);

        await readExpected(CMD.CONTROL_NEW, this.timeoutMs);
        this.cachedDPS[String(dp)] = value;
        return { success: true, dp: String(dp), value };
      });
    });
  }

  async testConnection() {
    const start = Date.now();
    try {
      const dps = await this.queryStatus();
      return {
        status: 'ok',
        online: true,
        ip: this.ip,
        device_id: this.deviceId,
        latency_ms: Date.now() - start,
        dps_count: Object.keys(dps).length,
        raw_dps: dps
      };
    } catch (err) {
      return {
        status: 'error',
        online: false,
        ip: this.ip,
        device_id: this.deviceId,
        latency_ms: Date.now() - start,
        error: err.message
      };
    }
  }

  static _decodeUdpBroadcast(msg) {
    if (!Buffer.isBuffer(msg) || msg.length < 20) return null;
    try {
      const prefix = msg.readUInt32BE(0);
      if (prefix === 0x000055aa) {
        const payloadLen = msg.readUInt32BE(12);
        const bodyEnd = 16 + payloadLen - 8; // exclude 4B CRC + 4B 0xAA55 suffix
        if (bodyEnd <= 16 || bodyEnd > msg.length) return null;
        const body = msg.subarray(16, bodyEnd);
        if (body[0] === 0x7b) {
          return JSON.parse(body.toString('utf8'));
        }
        const decipher = crypto.createDecipheriv('aes-128-ecb', UDP_DISCOVERY_KEY, null);
        const plain = Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
        const idx = plain.indexOf('{');
        return idx >= 0 ? JSON.parse(plain.slice(idx)) : null;
      }
      if (prefix === PREFIX_6699 && msg.length >= 46) {
        const payloadLen = msg.readUInt32BE(14);
        if (18 + payloadLen + 4 > msg.length || payloadLen < 28) return null;
        const header = msg.subarray(0, 18);
        const body = msg.subarray(18, 18 + payloadLen);
        const iv = body.subarray(0, 12);
        const ciphertext = body.subarray(12, payloadLen - 16);
        const tag = body.subarray(payloadLen - 16, payloadLen);
        const decipher = crypto.createDecipheriv('aes-128-gcm', UDP_DISCOVERY_KEY, iv);
        decipher.setAAD(header.subarray(4, 18));
        decipher.setAuthTag(tag);
        const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
        const clean = plain.length >= 4 ? plain.subarray(4).toString('utf8') : plain.toString('utf8');
        const idx = clean.indexOf('{');
        return idx >= 0 ? JSON.parse(clean.slice(idx)) : null;
      }
    } catch {
      return null;
    }
    return null;
  }

  static scanLan(timeoutMs = 2200) {
    return new Promise((resolve) => {
      const devicesMap = new Map();
      const ports = [6666, 6667, 7000];
      const sockets = [];

      const onMsg = (msg, rinfo) => {
        const parsed = TuyaClient._decodeUdpBroadcast(msg);
        if (!parsed) return;
        const devId = parsed.gwId || parsed.id;
        if (!devId) return;
        const ip = parsed.ip || rinfo.address;
        devicesMap.set(devId, {
          ip,
          device_id: devId,
          product_key: parsed.productKey || '',
          version: String(parsed.version || '3.5'),
          active: parsed.active
        });
      };

      for (const port of ports) {
        try {
          const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
          sock.on('error', () => {});
          sock.on('message', onMsg);
          sock.bind(port);
          sockets.push(sock);
        } catch {}
      }

      setTimeout(() => {
        for (const s of sockets) {
          try { s.close(); } catch {}
        }
        resolve({
          status: 'ok',
          devices: Array.from(devicesMap.values())
        });
      }, timeoutMs);
    });
  }
}

module.exports = { TuyaClient, CMD, DEFAULT_UPDATE_DPS };
