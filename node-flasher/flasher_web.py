"""
SmartHome Node Flasher - Web Interface & REST/WebSocket API
Allows flashing and serial monitoring directly from any web browser (Chrome, Edge, etc.)
"""

import os
import sys
import json
import asyncio
import threading
from pathlib import Path
from typing import List, Dict, Any, Optional

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel

from flasher_backend import (
    list_com_ports,
    find_workspace_binaries,
    get_available_packages,
    detect_chip,
    reset_device,
    FlasherRunner,
    BOARD_PROFILES,
    BoardProfile,
    FirmwarePackage,
    PortInfo,
    ChipInfo,
)
from serial_monitor import SerialMonitor

app = FastAPI(title="SmartHome Node Flasher Web")

runner = FlasherRunner()

# Embedded Clean Modern HTML Dashboard
HTML_PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SmartHome Node Flasher Studio</title>
  <style>
    :root {
      --bg: #0f141c;
      --card: #1b222d;
      --card-border: #2c3645;
      --text: #e6edf3;
      --text-dim: #8b949e;
      --accent: #2563eb;
      --accent-hover: #1d4ed8;
      --green: #238636;
      --green-hover: #2ea44f;
      --red: #da3633;
      --cyan: #38bdf8;
      --terminal-bg: #0a0d12;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { background: var(--bg); color: var(--text); padding: 16px; min-height: 100vh; }
    .container { max-width: 1200px; margin: 0 auto; }
    header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 1px solid var(--card-border); }
    h1 { font-size: 1.4rem; color: var(--cyan); display: flex; align-items: center; gap: 8px; }
    .subtitle { font-size: 0.85rem; color: var(--text-dim); }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
    .card { background: var(--card); border: 1px solid var(--card-border); border-radius: 8px; padding: 16px; margin-bottom: 16px; }
    .card-title { font-size: 1rem; font-weight: 600; color: var(--cyan); margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .form-group { margin-bottom: 12px; }
    label { display: block; font-size: 0.82rem; font-weight: 500; color: var(--text-dim); margin-bottom: 4px; }
    select, input[type="text"], input[type="number"] { width: 100%; background: #121820; border: 1px solid var(--card-border); color: var(--text); padding: 8px 10px; border-radius: 6px; font-size: 0.9rem; outline: none; }
    select:focus, input:focus { border-color: var(--accent); }
    .row { display: flex; gap: 8px; align-items: center; }
    .btn { background: #2c3645; color: var(--text); border: none; padding: 8px 14px; border-radius: 6px; font-size: 0.88rem; font-weight: 600; cursor: pointer; transition: background 0.15s; white-space: nowrap; }
    .btn:hover { background: #3b4759; }
    .btn-green { background: var(--green); color: white; }
    .btn-green:hover { background: var(--green-hover); }
    .btn-red { background: var(--red); color: white; }
    .btn-accent { background: var(--accent); color: white; }
    .btn-accent:hover { background: var(--accent-hover); }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .badge { background: #121820; border: 1px solid var(--card-border); padding: 8px; border-radius: 6px; font-size: 0.8rem; line-height: 1.4; color: var(--text); margin-top: 6px; }
    .terminal { background: var(--terminal-bg); border: 1px solid var(--card-border); border-radius: 6px; padding: 10px; font-family: "Consolas", monospace; font-size: 0.82rem; color: #5af78e; height: 320px; overflow-y: auto; white-space: pre-wrap; word-break: break-all; }
    .progress-bar-container { background: #121820; border-radius: 6px; height: 12px; overflow: hidden; margin-top: 8px; border: 1px solid var(--card-border); }
    .progress-bar { background: var(--cyan); height: 100%; width: 0%; transition: width 0.2s; }
    .status-text { font-size: 0.85rem; font-weight: 600; margin-top: 6px; color: var(--cyan); }
    .checkbox-row { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; cursor: pointer; }
    .checkbox-row input { cursor: pointer; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <h1>⚡ SmartHome Node Flasher Studio</h1>
        <div class="subtitle">ESP8266 & ESP32 Over-the-COM Programmer and Real-Time Terminal</div>
      </div>
      <div class="row">
        <button class="btn" onclick="fetchPorts()">🔄 Refresh Ports</button>
      </div>
    </header>

    <div class="grid">
      <!-- LEFT COLUMN: FLASHER CONTROLS -->
      <div>
        <!-- Connection Card -->
        <div class="card">
          <div class="card-title">
            <span>🔌 Serial Port & Chip Target</span>
            <button class="btn" style="padding: 4px 10px; font-size: 0.8rem;" onclick="detectChip()">🔍 Probe Chip</button>
          </div>
          <div class="form-group">
            <label>Serial COM Port</label>
            <div class="row">
              <select id="portSelect" onchange="onPortChanged()"></select>
            </div>
            <div id="chipInfoBadge" class="badge">Select port and click 'Probe Chip' to inspect target SoC.</div>
          </div>
          <div class="form-group">
            <label>Target Hardware Profile</label>
            <select id="profileSelect" onchange="applyProfile()"></select>
          </div>
        </div>

        <!-- Firmware Files Card -->
        <div class="card">
          <div class="card-title">📦 Firmware & Filesystem</div>
          <div class="form-group">
            <label>Firmware Binary (.bin)</label>
            <div class="row">
              <select id="fwSelect" onchange="document.getElementById('fwCustom').value = this.value"></select>
              <input type="text" id="fwOffset" value="0x00000" style="width: 100px;" title="Offset">
            </div>
            <input type="text" id="fwCustom" placeholder="Or custom path..." style="margin-top: 4px;">
          </div>

          <div class="form-group">
            <label class="checkbox-row">
              <input type="checkbox" id="fsEnable" checked onchange="toggleFs()">
              <span>Include LittleFS Filesystem (.bin)</span>
            </label>
            <div class="row" style="margin-top: 4px;">
              <select id="fsSelect" onchange="document.getElementById('fsCustom').value = this.value"></select>
              <input type="text" id="fsOffset" value="0x200000" style="width: 100px;" title="Offset">
            </div>
            <input type="text" id="fsCustom" placeholder="Or custom LittleFS path..." style="margin-top: 4px;">
          </div>

          <div class="row" style="margin-top: 10px;">
            <div style="flex: 1;">
              <label>Baud Rate</label>
              <select id="baudSelect">
                <option value="921600" selected>921600 (High-Speed)</option>
                <option value="460800">460800</option>
                <option value="230400">230400</option>
                <option value="115200">115200 (Safe)</option>
              </select>
            </div>
            <div style="flex: 1;">
              <label>Flash Mode</label>
              <select id="modeSelect">
                <option value="dio" selected>dio (NodeMCU)</option>
                <option value="dout">dout (ESP-01)</option>
                <option value="qio">qio</option>
                <option value="keep">keep</option>
              </select>
            </div>
          </div>

          <div class="form-group" style="margin-top: 10px;">
            <label class="checkbox-row">
              <input type="checkbox" id="eraseAll">
              <span>Erase entire flash before writing</span>
            </label>
          </div>
        </div>

        <!-- Flasher Actions -->
        <div class="card">
          <div class="row" style="margin-bottom: 8px;">
            <button id="btnFlash" class="btn btn-green" style="flex: 2; padding: 10px;" onclick="startFlash()">⚡ FLASH NODE</button>
            <button id="btnErase" class="btn btn-red" onclick="startErase()">🧹 Erase</button>
            <button class="btn" onclick="resetChip()">🔄 Reset RTS</button>
          </div>
          <div class="progress-bar-container">
            <div id="progBar" class="progress-bar"></div>
          </div>
          <div id="statusText" class="status-text">Status: Ready</div>
        </div>
      </div>

      <!-- RIGHT COLUMN: TERMINALS -->
      <div>
        <!-- Flasher Console -->
        <div class="card">
          <div class="card-title">
            <span>📋 Flasher Process Log</span>
            <button class="btn" style="padding: 2px 8px; font-size: 0.75rem;" onclick="clearFlasherLog()">Clear</button>
          </div>
          <div id="flasherLog" class="terminal" style="height: 220px; color: #abb2bf;">Waiting for action...\n</div>
        </div>

        <!-- Serial Monitor -->
        <div class="card">
          <div class="card-title">
            <span>📟 Interactive Serial Terminal</span>
            <div class="row">
              <select id="monBaud" style="width: 100px; padding: 4px 6px;">
                <option value="115200" selected>115200</option>
                <option value="74880">74880</option>
                <option value="9600">9600</option>
                <option value="230400">230400</option>
              </select>
              <button id="btnMonConnect" class="btn btn-green" style="padding: 4px 10px; font-size: 0.8rem;" onclick="toggleSerialMonitor()">Connect</button>
              <button class="btn" style="padding: 4px 8px; font-size: 0.75rem;" onclick="clearSerialLog()">Clear</button>
            </div>
          </div>
          <div id="serialTerminal" class="terminal" style="height: 230px;">Serial Monitor disconnected.\n</div>
          <div class="row" style="margin-top: 8px;">
            <input type="text" id="serialInput" placeholder="Send command to Node (e.g. STATUS, HELP)..." onkeydown="if(event.key==='Enter') sendSerialText()">
            <button class="btn btn-accent" onclick="sendSerialText()">Send</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    let profilesData = {};
    let binariesData = { firmware: [], filesystem: [] };
    let activeWs = null;

    async function init() {
      await fetchProfiles();
      await fetchBinaries();
      await fetchPorts();
    }

    async function fetchProfiles() {
      const res = await fetch('/api/profiles');
      profilesData = await res.json();
      const sel = document.getElementById('profileSelect');
      sel.innerHTML = '';
      for (const [id, prof] of Object.entries(profilesData)) {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = prof.name;
        sel.appendChild(opt);
      }
      applyProfile();
    }

    async function fetchBinaries() {
      const res = await fetch('/api/binaries');
      binariesData = await res.json();
      const fwSel = document.getElementById('fwSelect');
      const fsSel = document.getElementById('fsSelect');
      fwSel.innerHTML = '<option value="">-- Discovered Firmwares --</option>';
      fsSel.innerHTML = '<option value="">-- Discovered LittleFS --</option>';

      binariesData.firmware.forEach(f => {
        const opt = document.createElement('option');
        opt.value = f.path;
        opt.textContent = f.name + ' (' + f.size + ')';
        fwSel.appendChild(opt);
      });

      binariesData.filesystem.forEach(f => {
        const opt = document.createElement('option');
        opt.value = f.path;
        opt.textContent = f.name + ' (' + f.size + ')';
        fsSel.appendChild(opt);
      });

      if (binariesData.firmware.length > 0) {
        fwSel.selectedIndex = 1;
        document.getElementById('fwCustom').value = binariesData.firmware[0].path;
      }
      if (binariesData.filesystem.length > 0) {
        fsSel.selectedIndex = 1;
        document.getElementById('fsCustom').value = binariesData.filesystem[0].path;
      }
    }

    async function fetchPorts() {
      const res = await fetch('/api/ports');
      const ports = await res.json();
      const sel = document.getElementById('portSelect');
      sel.innerHTML = '';
      if (ports.length === 0) {
        sel.innerHTML = '<option value="">No COM Ports Detected</option>';
        return;
      }
      ports.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.device;
        opt.textContent = p.display_name;
        sel.appendChild(opt);
      });
      onPortChanged();
    }

    function onPortChanged() {
      const port = document.getElementById('portSelect').value;
      document.getElementById('chipInfoBadge').textContent = 'Port: ' + port + ' (Click Probe Chip)';
    }

    function applyProfile() {
      const profId = document.getElementById('profileSelect').value;
      const prof = profilesData[profId];
      if (!prof) return;

      document.getElementById('baudSelect').value = String(prof.default_baud);
      document.getElementById('modeSelect').value = prof.flash_mode;
      document.getElementById('fwOffset').value = prof.default_fw_offset;
      document.getElementById('fsOffset').value = prof.default_fs_offset || '0x200000';
      document.getElementById('fsEnable').checked = prof.has_filesystem;
      toggleFs();

      // Auto match bin if pattern exists
      if (prof.recommended_bin_pattern) {
        const reg = new RegExp(prof.recommended_bin_pattern, 'i');
        const match = binariesData.firmware.find(f => reg.test(f.name));
        if (match) {
          document.getElementById('fwCustom').value = match.path;
          document.getElementById('fwSelect').value = match.path;
        }
      }
    }

    function toggleFs() {
      const enabled = document.getElementById('fsEnable').checked;
      document.getElementById('fsSelect').disabled = !enabled;
      document.getElementById('fsOffset').disabled = !enabled;
      document.getElementById('fsCustom').disabled = !enabled;
    }

    async function detectChip() {
      const port = document.getElementById('portSelect').value;
      if (!port) return alert('Select a port.');
      document.getElementById('chipInfoBadge').textContent = 'Probing chip on ' + port + '...';
      try {
        const res = await fetch('/api/detect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ port })
        });
        const data = await res.json();
        if (data.success) {
          document.getElementById('chipInfoBadge').innerHTML =
            '<strong>✅ Chip:</strong> ' + data.chip_type + ' | <strong>Flash:</strong> ' + data.flash_size + '<br>' +
            '<strong>MAC:</strong> ' + data.mac + ' | <strong>Features:</strong> ' + data.features;
          appendFlasherLog('\\n[CHIP PROBE SUCCEEDED]\\n' + data.raw_output + '\\n');
        } else {
          document.getElementById('chipInfoBadge').innerHTML = '❌ ' + data.error;
          appendFlasherLog('\\n[CHIP PROBE FAILED]\\n' + data.error + '\\n');
        }
      } catch (e) {
        document.getElementById('chipInfoBadge').textContent = 'Error: ' + e;
      }
    }

    async function resetChip() {
      const port = document.getElementById('portSelect').value;
      if (!port) return alert('Select a port.');
      await fetch('/api/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ port })
      });
      appendFlasherLog('\\n[RESET] Hard reset triggered on ' + port + ' via RTS\\n');
    }

    async function startFlash() {
      const port = document.getElementById('portSelect').value;
      if (!port) return alert('Select a port.');

      const fwPath = document.getElementById('fwCustom').value.trim();
      const fwOffset = document.getElementById('fwOffset').value.trim();
      const fsEnabled = document.getElementById('fsEnable').checked;
      const fsPath = document.getElementById('fsCustom').value.trim();
      const fsOffset = document.getElementById('fsOffset').value.trim();

      const pairs = [];
      if (fwPath) pairs.push({ offset: fwOffset, path: fwPath });
      if (fsEnabled && fsPath) pairs.push({ offset: fsOffset, path: fsPath });

      if (pairs.length === 0) return alert('Please specify at least one binary file.');

      if (activeWs) {
        toggleSerialMonitor(); // close serial before flashing
      }

      setFlashingUi(true);
      clearFlasherLog();
      updateProgress(0, 'Starting Flasher...');

      // Connect to WebSocket stream for progress
      const wsUrl = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/flash';
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        ws.send(JSON.stringify({
          port,
          baud: parseInt(document.getElementById('baudSelect').value),
          flash_mode: document.getElementById('modeSelect').value,
          erase_all: document.getElementById('eraseAll').checked,
          pairs
        }));
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'log') {
          appendFlasherLog(msg.text);
        } else if (msg.type === 'progress') {
          updateProgress(msg.percent, msg.status);
        } else if (msg.type === 'done') {
          setFlashingUi(false);
          updateProgress(msg.success ? 100 : 0, msg.success ? 'Flashing Succeeded!' : 'Flashing Failed');
          ws.close();
        }
      };

      ws.onerror = (e) => {
        setFlashingUi(false);
        updateProgress(0, 'Flasher WebSocket Error');
      };
    }

    async function startErase() {
      const port = document.getElementById('portSelect').value;
      if (!port) return alert('Select a port.');
      if (!confirm('Erase ALL flash memory on ' + port + '?')) return;

      setFlashingUi(true);
      clearFlasherLog();
      updateProgress(0, 'Starting Erase...');

      const wsUrl = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/erase';
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        ws.send(JSON.stringify({ port, baud: parseInt(document.getElementById('baudSelect').value) }));
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'log') appendFlasherLog(msg.text);
        else if (msg.type === 'progress') updateProgress(msg.percent, msg.status);
        else if (msg.type === 'done') {
          setFlashingUi(false);
          updateProgress(msg.success ? 100 : 0, msg.success ? 'Erase Succeeded!' : 'Erase Failed');
          ws.close();
        }
      };
    }

    function setFlashingUi(busy) {
      document.getElementById('btnFlash').disabled = busy;
      document.getElementById('btnErase').disabled = busy;
    }

    function updateProgress(pct, status) {
      document.getElementById('progBar').style.width = pct + '%';
      document.getElementById('statusText').textContent = 'Status: ' + status;
    }

    function appendFlasherLog(txt) {
      const el = document.getElementById('flasherLog');
      el.textContent += txt;
      el.scrollTop = el.scrollHeight;
    }

    function clearFlasherLog() {
      document.getElementById('flasherLog').textContent = '';
    }

    // ------------------ SERIAL MONITOR ------------------
    function toggleSerialMonitor() {
      const btn = document.getElementById('btnMonConnect');
      if (activeWs) {
        activeWs.close();
        activeWs = null;
        btn.textContent = 'Connect';
        btn.className = 'btn btn-green';
        appendSerialText('\\n--- Disconnected ---\\n');
        return;
      }

      const port = document.getElementById('portSelect').value;
      const baud = document.getElementById('monBaud').value;
      if (!port) return alert('Select a port.');

      const wsUrl = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/serial?port=' + port + '&baud=' + baud;
      activeWs = new WebSocket(wsUrl);

      activeWs.onopen = () => {
        btn.textContent = 'Disconnect';
        btn.className = 'btn btn-red';
        appendSerialText('\\n--- Connected to ' + port + ' @ ' + baud + ' ---\\n');
      };

      activeWs.onmessage = (event) => {
        appendSerialText(event.data);
      };

      activeWs.onclose = () => {
        activeWs = null;
        btn.textContent = 'Connect';
        btn.className = 'btn btn-green';
      };
    }

    function sendSerialText() {
      const inp = document.getElementById('serialInput');
      const val = inp.value;
      if (!val || !activeWs) return;
      activeWs.send(val + '\\r\\n');
      appendSerialText('>> ' + val + '\\n');
      inp.value = '';
    }

    function appendSerialText(txt) {
      const el = document.getElementById('serialTerminal');
      el.textContent += txt;
      el.scrollTop = el.scrollHeight;
    }

    function clearSerialLog() {
      document.getElementById('serialTerminal').textContent = '';
    }

    window.onload = init;
  </script>
</body>
</html>
"""


@app.get("/", response_class=HTMLResponse)
async def get_index():
    return HTML_PAGE


@app.get("/api/ports")
async def get_ports():
    ports = list_com_ports()
    return [
        {
            "device": p.device,
            "description": p.description,
            "hwid": p.hwid,
            "is_usb": p.is_usb,
            "display_name": p.display_name(),
        }
        for p in ports
    ]


@app.get("/api/packages")
async def get_packages_api():
    pkgs = get_available_packages()
    return [
        {
            "id": p.id,
            "title": p.title,
            "hardware_tag": p.hardware_tag,
            "description": p.description,
            "fw_path": p.fw_path,
            "fw_offset": p.fw_offset,
            "fw_size_str": p.fw_size_str,
            "fs_path": p.fs_path,
            "fs_offset": p.fs_offset,
            "fs_size_str": p.fs_size_str,
            "has_filesystem": p.has_filesystem,
            "flash_mode": p.flash_mode,
            "flash_freq": p.flash_freq,
            "default_baud": p.default_baud,
        }
        for p in pkgs
    ]


@app.get("/api/profiles")
async def get_profiles():
    return {
        pid: {
            "id": p.id,
            "name": p.name,
            "chip_family": p.chip_family,
            "default_baud": p.default_baud,
            "flash_mode": p.flash_mode,
            "flash_freq": p.flash_freq,
            "default_fw_offset": p.default_fw_offset,
            "default_fs_offset": p.default_fs_offset,
            "has_filesystem": p.has_filesystem,
            "description": p.description,
            "recommended_bin_pattern": p.recommended_bin_pattern,
        }
        for pid, p in BOARD_PROFILES.items()
    }


@app.get("/api/binaries")
async def get_binaries():
    bins = find_workspace_binaries()
    res = {"firmware": [], "filesystem": []}
    for category in ["firmware", "filesystem"]:
        for p in bins[category]:
            size_kb = f"{p.stat().st_size / 1024:.1f} KB"
            res[category].append(
                {
                    "name": p.name,
                    "path": str(p),
                    "size": size_kb,
                }
            )
    return res


class DetectRequest(BaseModel):
    port: str
    baud: int = 115200


@app.post("/api/detect")
async def detect_endpoint(req: DetectRequest):
    loop = asyncio.get_event_loop()
    info = await loop.run_in_executor(None, detect_chip, req.port, req.baud)
    return {
        "success": info.success,
        "chip_type": info.chip_type,
        "mac": info.mac,
        "crystal": info.crystal,
        "features": info.features,
        "flash_size": info.flash_size,
        "raw_output": info.raw_output,
        "error": info.error,
    }


class ResetRequest(BaseModel):
    port: str


@app.post("/api/reset")
async def reset_endpoint(req: ResetRequest):
    loop = asyncio.get_event_loop()
    ok = await loop.run_in_executor(None, reset_device, req.port)
    return {"success": ok}


@app.websocket("/ws/flash")
async def websocket_flash(websocket: WebSocket):
    await websocket.accept()
    loop = asyncio.get_event_loop()

    try:
        raw_config = await websocket.receive_text()
        cfg = json.loads(raw_config)
        port = cfg.get("port")
        baud = int(cfg.get("baud", 921600))
        flash_mode = cfg.get("flash_mode", "dio")
        erase_all = bool(cfg.get("erase_all", False))
        pairs = [(p["offset"], p["path"]) for p in cfg.get("pairs", [])]

        def log_cb(line: str):
            asyncio.run_coroutine_threadsafe(
                websocket.send_text(json.dumps({"type": "log", "text": line})),
                loop,
            )

        def progress_cb(pct: float, status: str):
            asyncio.run_coroutine_threadsafe(
                websocket.send_text(json.dumps({"type": "progress", "percent": pct, "status": status})),
                loop,
            )

        ok = await loop.run_in_executor(
            None,
            runner.flash,
            port,
            baud,
            flash_mode,
            "40m",
            pairs,
            erase_all,
            log_cb,
            progress_cb,
        )

        await websocket.send_text(json.dumps({"type": "done", "success": ok}))

    except WebSocketDisconnect:
        runner.abort()
    except Exception as e:
        try:
            await websocket.send_text(json.dumps({"type": "done", "success": False, "error": str(e)}))
        except Exception:
            pass


@app.websocket("/ws/erase")
async def websocket_erase(websocket: WebSocket):
    await websocket.accept()
    loop = asyncio.get_event_loop()

    try:
        raw_config = await websocket.receive_text()
        cfg = json.loads(raw_config)
        port = cfg.get("port")
        baud = int(cfg.get("baud", 460800))

        def log_cb(line: str):
            asyncio.run_coroutine_threadsafe(
                websocket.send_text(json.dumps({"type": "log", "text": line})),
                loop,
            )

        def progress_cb(pct: float, status: str):
            asyncio.run_coroutine_threadsafe(
                websocket.send_text(json.dumps({"type": "progress", "percent": pct, "status": status})),
                loop,
            )

        ok = await loop.run_in_executor(None, runner.erase_chip, port, baud, log_cb, progress_cb)
        await websocket.send_text(json.dumps({"type": "done", "success": ok}))

    except WebSocketDisconnect:
        runner.abort()
    except Exception as e:
        try:
            await websocket.send_text(json.dumps({"type": "done", "success": False, "error": str(e)}))
        except Exception:
            pass


@app.websocket("/ws/serial")
async def websocket_serial(websocket: WebSocket, port: str = Query(...), baud: int = Query(115200)):
    await websocket.accept()
    loop = asyncio.get_event_loop()

    queue_in = asyncio.Queue()

    def on_serial_data(text: str):
        asyncio.run_coroutine_threadsafe(queue_in.put(text), loop)

    mon = SerialMonitor(on_data=on_serial_data)
    ok = mon.connect(port, baud)
    if not ok:
        await websocket.send_text(f"Error: Unable to connect to {port}")
        await websocket.close()
        return

    async def forward_to_ws():
        try:
            while True:
                data = await queue_in.get()
                await websocket.send_text(data)
        except Exception:
            pass

    forward_task = asyncio.create_task(forward_to_ws())

    try:
        while True:
            text_from_client = await websocket.receive_text()
            mon.write(text_from_client, newline="")
    except WebSocketDisconnect:
        pass
    finally:
        forward_task.cancel()
        mon.disconnect()


def run_web(host: str = "127.0.0.1", port: int = 8088):
    print(f"Starting SmartHome Node Flasher Web Server at http://{host}:{port}")
    uvicorn.run(app, host=host, port=port, log_level="info")


if __name__ == "__main__":
    run_web()
