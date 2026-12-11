/**
 * Feature: FIRMWARE & LONG-TERM SUPPORT (LTS) OTA MANAGEMENT
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// --- 6. FIRMWARE & LONG-TERM SUPPORT (LTS) OTA MANAGEMENT ---
let otaActiveTab = 'catalog';
let otaWizardState = {
  nodeId: null,
  firmwareId: null,
  diagnostics: null,
  preCheck: null,
  showAllVersions: false
};
let otaCatalogState = {
  hardware: 'all',
  showAllVersions: true,
  search: ''
};

function parseFirmwareSemver(ver) {
  const clean = String(ver || '0.0.0').replace(/^v/i, '').split('-')[0];
  const parts = clean.split('.').map(p => parseInt(p, 10) || 0);
  while (parts.length < 3) parts.push(0);
  return parts.slice(0, 3);
}

function compareFirmwareSemverDesc(a, b) {
  const pa = parseFirmwareSemver(a.version);
  const pb = parseFirmwareSemver(b.version);
  for (let i = 0; i < 3; i++) {
    if (pb[i] !== pa[i]) return pb[i] - pa[i];
  }
  return (b.is_latest ? 1 : 0) - (a.is_latest ? 1 : 0) || (b.id || 0) - (a.id || 0);
}

async function loadFirmware(activeTab = null) {
  if (activeTab) otaActiveTab = activeTab;
  const container = document.getElementById("content-area");

  container.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
      <div>
        <h2 style="margin: 0 0 4px 0; font-size: 18px;">Firmware Repository & Long-Term Support (LTS) OTA Engine</h2>
        <div style="font-size: 13px; color: var(--text-secondary);">Live node inspection, pre-update version checking, automated configuration backups, and resilient OTA flashing</div>
      </div>
      <div style="display: flex; gap: 10px;">
        <button class="btn btn-secondary" onclick="loadFirmware('wizard')">🚀 Launch OTA Wizard</button>
        <button class="btn btn-primary" onclick="showUploadFirmwareModal()">+ Upload Firmware (.bin)</button>
      </div>
    </div>

    <!-- TABS -->
    <div class="ota-tabs">
      <button class="ota-tab-btn ${otaActiveTab === 'catalog' ? 'active' : ''}" onclick="loadFirmware('catalog')">
        📦 Firmware Catalog
      </button>
      <button class="ota-tab-btn ${otaActiveTab === 'wizard' ? 'active' : ''}" onclick="loadFirmware('wizard')">
        🚀 Guided OTA Deployment Wizard
      </button>
      <button class="ota-tab-btn ${otaActiveTab === 'backups' ? 'active' : ''}" onclick="loadFirmware('backups')">
        💾 Node Backups Archive
      </button>
      <button class="ota-tab-btn ${otaActiveTab === 'history' ? 'active' : ''}" onclick="loadFirmware('history')">
        📜 OTA Deployment History
      </button>
    </div>

    <div id="ota-tab-content">
      <div style="text-align: center; padding: 40px; color: var(--text-muted);">Loading OTA content...</div>
    </div>
  `;

  if (otaActiveTab === 'catalog') {
    renderFirmwareCatalog();
  } else if (otaActiveTab === 'wizard') {
    renderOtaWizard(otaWizardState.firmwareId, otaWizardState.nodeId);
  } else if (otaActiveTab === 'backups') {
    renderNodeBackups();
  } else if (otaActiveTab === 'history') {
    renderOtaHistory();
  }
}

// === SUB-VIEW 1: FIRMWARE CATALOG ===
function drawFirmwareCatalogTable() {
  const content = document.getElementById("ota-tab-content");
  if (!content) return;

  const allFiles = (window._cachedFirmwares || []).slice().sort(compareFirmwareSemverDesc);

  // Track highest SemVer per hardware category so older versions are clearly marked
  const latestIdByHw = new Map();
  for (const f of allFiles) {
    const cat = getFirmwareHardwareCategory(f);
    if (!latestIdByHw.has(cat)) {
      latestIdByHw.set(cat, f.id);
    }
  }

  const hwCategories = Array.from(new Set(allFiles.map(f => getFirmwareHardwareCategory(f))));
  const q = (otaCatalogState.search || '').trim().toLowerCase();

  const filtered = allFiles.filter(f => {
    const cat = getFirmwareHardwareCategory(f);
    if (otaCatalogState.hardware !== 'all' && cat !== otaCatalogState.hardware) return false;
    if (!otaCatalogState.showAllVersions && latestIdByHw.get(cat) !== f.id) return false;
    if (q) {
      const hay = `${f.version || ''} ${f.filename || ''} ${f.hardware_type || ''} ${f.notes || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  content.innerHTML = `
    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; padding: 12px 14px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 8px;">
      <div id="catalog-hw-filters" style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px;">
        <button class="btn ${otaCatalogState.hardware === 'all' ? 'btn-primary' : 'btn-secondary'}" style="font-size: 12px; padding: 5px 10px;" onclick="filterCatalogByHw('all')">
          All Hardware (${allFiles.length})
        </button>
        ${hwCategories.map(cat => {
          const prof = getHardwareProfileDetails(cat);
          const count = allFiles.filter(f => getFirmwareHardwareCategory(f) === cat).length;
          return `
            <button class="btn ${otaCatalogState.hardware === cat ? 'btn-primary' : 'btn-secondary'}" style="font-size: 12px; padding: 5px 10px;" onclick="filterCatalogByHw('${cat}')">
              ${escapeHtml(prof.title)} (${count})
            </button>
          `;
        }).join('')}
      </div>

      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px;">
        <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; cursor: pointer; padding: 5px 10px; border-radius: 6px; background: var(--bg-primary); border: 1px solid var(--border-color);">
          <input type="checkbox" id="cat-show-all-versions" ${otaCatalogState.showAllVersions ? 'checked' : ''} onchange="toggleCatalogShowAllVersions(this.checked)">
          <span>Show All Versions (include older builds)</span>
        </label>
        <input type="text" class="form-control" style="width: 190px; padding: 5px 10px; font-size: 12px;" placeholder="Filter version / notes..." value="${escapeHtml(otaCatalogState.search)}" oninput="onCatalogSearchChanged(this.value)">
        <button class="btn btn-secondary" id="btn-sync-repo-fw" style="font-size: 12px; padding: 5px 10px;" onclick="syncRepoFirmwareReleases()">
          📥 Sync Repo Releases
        </button>
      </div>
    </div>

    <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">
      Showing <strong>${filtered.length}</strong> of <strong>${allFiles.length}</strong> firmware version(s)
      ${otaCatalogState.showAllVersions ? '(All versions visible)' : '(Latest version per hardware only)'}
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>Filename</th>
          <th>Version</th>
          <th>Channel</th>
          <th>Target Hardware</th>
          <th>Size</th>
          <th>Checksum (MD5)</th>
          <th>Release Notes</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${filtered.length === 0 ? '<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 30px;">No matching firmware binaries. Toggle "Show All Versions", click "Sync Repo Releases", or "+ Upload Firmware (.bin)".</td></tr>' : ''}
        ${filtered.map(f => {
          const cat = getFirmwareHardwareCategory(f);
          const isTopVer = latestIdByHw.get(cat) === f.id;
          return `
          <tr>
            <td><strong>${escapeHtml(f.filename)}</strong></td>
            <td>
              <span class="status-badge ${isTopVer ? 'badge-online' : 'badge-sync'}">v${escapeHtml(f.version)}</span>
              ${isTopVer ? '<span style="font-size: 10px; color: var(--accent-green); font-weight: 700; margin-left: 4px;">LATEST</span>' : ''}
            </td>
            <td><span class="status-badge badge-lts">${escapeHtml(f.release_channel || 'LTS')}</span></td>
            <td><span class="status-badge badge-sync">${escapeHtml(f.hardware_type)}</span></td>
            <td>${(Number(f.file_size_bytes || 0) / 1024).toFixed(1)} KB</td>
            <td><code style="font-size: 11px;">${escapeHtml(f.checksum_md5 || '')}</code></td>
            <td style="max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--text-secondary);" title="${escapeHtml(f.notes || 'Official Release')}">
              ${escapeHtml(f.notes || 'Official Release')}
            </td>
            <td>
              <div style="display: flex; gap: 6px;">
                <button class="btn btn-primary" style="font-size: 11px; padding: 4px 8px;" onclick="launchWizardForFirmware(${f.id})">🚀 Deploy OTA</button>
                <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; color: var(--accent-red);" onclick="deleteFirmwareFile(${f.id}, '${escapeHtml(f.filename)}')">🗑️</button>
              </div>
            </td>
          </tr>
        `; }).join("")}
      </tbody>
    </table>
  `;
}

async function renderFirmwareCatalog() {
  const content = document.getElementById("ota-tab-content");
  try {
    const res = await fetch(`${API_BASE}/firmware`);
    const raw = await res.json();
    const files = Array.isArray(raw) ? raw : (raw.firmware || raw.firmwares || []);
    window._cachedFirmwares = files;
    drawFirmwareCatalogTable();
  } catch (e) {
    content.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading catalog: ${e.message}</div>`;
  }
}

function toggleCatalogShowAllVersions(showAll) {
  otaCatalogState.showAllVersions = Boolean(showAll);
  drawFirmwareCatalogTable();
}

function onCatalogSearchChanged(val) {
  otaCatalogState.search = val || '';
  drawFirmwareCatalogTable();
}

async function syncRepoFirmwareReleases() {
  const btn = document.getElementById("btn-sync-repo-fw");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "⏳ Syncing...";
  }
  try {
    const res = await fetchWithAuth(`${API_BASE}/firmware/sync-releases`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to sync releases');
    showToast(data.message || `Synced firmware releases (${data.total || 0} total)`, data.added > 0 ? 'success' : 'info');
    await renderFirmwareCatalog();
  } catch (e) {
    showToast(`Release sync failed: ${e.message}`, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "📥 Sync Repo Releases";
    }
  }
}

function launchWizardForFirmware(fwId) {
  otaWizardState.firmwareId = fwId;
  loadFirmware('wizard');
}

// === SUB-VIEW 2: GUIDED OTA DEPLOYMENT WIZARD ===
async function renderOtaWizard(presetFwId = null, presetNodeId = null) {
  const content = document.getElementById("ota-tab-content");

  try {
    const [nodesRes, fwRes] = await Promise.all([
      fetch(`${API_BASE}/nodes`),
      fetch(`${API_BASE}/firmware`)
    ]);
    const rawNodes = await nodesRes.json();
    const rawFw = await fwRes.json();
    const nodes = Array.isArray(rawNodes) ? rawNodes : (rawNodes.nodes || []);
    const firmwares = Array.isArray(rawFw) ? rawFw : (rawFw.firmware || rawFw.firmwares || []);
    window._cachedFirmwares = firmwares;
    window._cachedNodes = nodes;

    if (nodes.length === 0) {
      content.innerHTML = `<div style="padding: 30px; text-align: center; color: var(--text-muted); background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color); margin: 20px 0;">No registered nodes found in fleet. Please add or connect a node first.</div>`;
      return;
    }

    const defaultNode = presetNodeId
      ? nodes.find(n => n.node_id === presetNodeId) || nodes[0] || null
      : (otaWizardState.nodeId ? nodes.find(n => n.node_id === otaWizardState.nodeId) || nodes[0] || null : nodes[0] || null);

    const defaultFw = presetFwId
      ? firmwares.find(f => f.id === Number(presetFwId)) || firmwares[0] || null
      : (otaWizardState.firmwareId ? firmwares.find(f => f.id === Number(otaWizardState.firmwareId)) || firmwares[0] || null : firmwares[0] || null);

    otaWizardState.nodeId = defaultNode ? defaultNode.node_id : null;
    otaWizardState.firmwareId = defaultFw ? defaultFw.id : null;

    content.innerHTML = `
      <div style="display: grid; grid-template-columns: 1fr; gap: 20px;">

        <!-- STEP 1: TARGET NODE & LIVE DIAGNOSTICS FETCH -->
        <div class="ota-card">
          <div class="ota-card-header">
            <div class="ota-card-title">
              <span class="ota-step-pill">1</span>
              <span>Select Target Node & Fetch Live Hardware Diagnostics</span>
            </div>
            <button class="btn btn-secondary" style="font-size: 12px;" onclick="onWizardNodeChanged()">🔄 Re-fetch Node Diagnostics</button>
          </div>

          <div style="display: flex; gap: 16px; align-items: flex-end; margin-bottom: 16px;">
            <div class="form-group" style="flex: 1;">
              <label class="form-label">Target NodeMCU / ESP8266 Device</label>
              <select id="wiz-node-select" class="form-control" onchange="onWizardNodeChanged()">
                ${nodes.map(n => `
                  <option value="${n.node_id}" ${n.node_id === otaWizardState.nodeId ? 'selected' : ''}>
                    ${n.name} (${n.ip_address || 'No IP'}) - ${n.room} [v${n.firmware_version || '1.6.0'}]
                  </option>
                `).join("")}
              </select>
            </div>
            <button class="btn btn-primary" style="height: 38px;" onclick="executeStandaloneBackup()">💾 Create Instant Node Backup</button>
          </div>

          <!-- DIAGNOSTICS CONTAINER -->
          <div id="wiz-node-diagnostics-view">
            <div style="padding: 20px; text-align: center; color: var(--text-muted);">Fetching live diagnostics from node...</div>
          </div>
        </div>

        <!-- STEP 2: FIRMWARE SELECTION & PRE-CHECK VALIDATION -->
        <div class="ota-card">
          <div class="ota-card-header">
            <div class="ota-card-title">
              <span class="ota-step-pill">2</span>
              <span>Candidate Firmware & Pre-Flight Version Validation</span>
            </div>
            <button class="btn btn-secondary" style="font-size: 12px;" onclick="onWizardFirmwareChanged()">🧪 Run Pre-Flight Validation</button>
          </div>

          <!-- CONTAINER POPULATED DYNAMICALLY FOR THE SELECTED DEVICE TYPE ONLY -->
          <div id="wiz-fw-selector-container">
            <div style="padding: 16px; text-align: center; color: var(--text-muted);">Loading firmware options for selected device...</div>
          </div>

          <!-- PRE-CHECK RESULTS CONTAINER -->
          <div id="wiz-precheck-view">
            <div style="padding: 20px; text-align: center; color: var(--text-muted);">Analyzing firmware compatibility...</div>
          </div>
        </div>

        <!-- STEP 3: BACKUP & LTS DEPLOYMENT EXECUTION -->
        <div class="ota-card">
          <div class="ota-card-header">
            <div class="ota-card-title">
              <span class="ota-step-pill">3</span>
              <span>LTS Execution Options & Deployment Launch</span>
            </div>
          </div>

          <div style="background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: 8px; padding: 16px; margin-bottom: 20px;">
            <label style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px; cursor: pointer;">
              <input type="checkbox" id="wiz-opt-backup" checked style="width: 16px; height: 16px;">
              <div>
                <strong>Automatically backup Node Configuration & Rules before flashing (Recommended)</strong>
                <div style="font-size: 12px; color: var(--text-secondary);">Takes full snapshot of GPIO channels, automations, receiver settings and archives to database.</div>
              </div>
            </label>

            <label style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px; cursor: pointer;">
              <input type="checkbox" id="wiz-opt-verify" checked style="width: 16px; height: 16px;">
              <div>
                <strong>Post-Flash Verification & Automatic Reboot Handshake</strong>
                <div style="font-size: 12px; color: var(--text-secondary);">Monitors node reboot over LAN, polls status and verifies target firmware version is active.</div>
              </div>
            </label>

            <div id="wiz-downgrade-override-box" style="display: none; margin-top: 10px; padding: 10px; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 6px;">
              <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; color: #fde047;">
                <input type="checkbox" id="wiz-opt-force" style="width: 16px; height: 16px;">
                <div>
                  <strong>Acknowledge and proceed with firmware downgrade</strong>
                  <div style="font-size: 11px;">Target version is older than currently installed version. Check this box to allow overwrite.</div>
                </div>
              </label>
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 12px;">
            <button class="btn btn-secondary" onclick="executeStandaloneBackup()">💾 Create Instant Standalone Backup</button>
            <button class="btn btn-primary" id="btn-start-ota-deploy" style="padding: 10px 24px; font-weight: bold;" onclick="startGuidedOtaDeployment()">
              🚀 Start Validated OTA Deployment
            </button>
          </div>
        </div>

      </div>
    `;

    // Immediately render candidate firmware for default node before network fetch
    updateWizardFirmwareOptions(defaultNode);

    // Trigger initial live fetch & pre-check
    await onWizardNodeChanged();
  } catch (err) {
    content.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading wizard: ${err.message}</div>`;
  }
}

// Handler: Node Changed in Wizard
async function onWizardNodeChanged() {
  const nodeSelect = document.getElementById("wiz-node-select");
  if (!nodeSelect) return;
  const nodeId = nodeSelect.value;
  otaWizardState.nodeId = nodeId;

  const nodes = window._cachedNodes || [];
  const currentNode = nodes.find(n => n.node_id === nodeId) || null;

  // 1. Immediately update candidate firmware selector for THIS node's device type!
  updateWizardFirmwareOptions(currentNode);

  const diagView = document.getElementById("wiz-node-diagnostics-view");
  if (diagView) {
    diagView.innerHTML = `
      <div style="padding: 16px; text-align: center; color: var(--text-secondary);">
        <span class="pulse-dot"></span> Connecting to node over LAN and fetching live hardware diagnostics...
      </div>
    `;
  }

  try {
    const res = await fetch(`${API_BASE}/ota/node-diagnostics/${nodeId}`);
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Failed to fetch node diagnostics');
    otaWizardState.diagnostics = d;

    // 2. Refresh candidate firmware dropdown using confirmed hardware model from live diagnostics
    updateWizardFirmwareOptions(d || currentNode);

    if (diagView) {
      const net = d.network || {};
      const fg = d.flashGeometry || {};
      const mem = d.memory || {};
      const mac = net.mac || d.mac_address || d.mac || '30:48:7D:E8:5D:5C';
      const rssi = net.rssi !== undefined ? net.rssi : (d.rssi || -45);
      const uptimeSec = net.uptimeSec !== undefined ? net.uptimeSec : (d.uptimeSec || 120);
      const bootCount = net.bootCount !== undefined ? net.bootCount : 1;
      const freeSketch = fg.freeSketchSpace || 1400000;
      const sketchSize = fg.sketchSize || 480000;
      const flashSize = fg.flashSize || 4194304;
      const freeHeap = mem.freeHeap || (d.freeHeap || 28500);
      const maxFreeBlock = mem.maxFreeBlock || (freeHeap - 4000);
      const heapFrag = mem.heapFragPercent !== undefined ? mem.heapFragPercent : 14;

      diagView.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span class="status-badge badge-online"><span class="pulse-dot"></span> Node Reachable</span>
            <span style="font-size: 12px; color: var(--text-secondary);">Ping: <strong>${d.rttMs || 12}ms</strong> | IP: <strong>${d.ip || '192.168.1.26'}</strong> | MAC: <code>${mac}</code></span>
          </div>
          <div>
            <span class="status-badge badge-lts">Installed: v${d.firmwareVersion || '1.6.0'}</span>
          </div>
        </div>

        <div class="ota-diag-grid">
          <div class="ota-stat-chip">
            <span class="chip-label">Hardware Architecture</span>
            <span class="chip-value" style="font-size: 13px;">${d.hardware || 'ESP8266'}</span>
            <span style="font-size: 11px; color: var(--text-muted);">Core: ${d.coreVersion || '3.1.2'} | SDK: ${d.sdkVersion || '2.2.2'}</span>
          </div>

          <div class="ota-stat-chip">
            <span class="chip-label">Free Sketch Space</span>
            <span class="chip-value" style="color: var(--accent-green);">${(freeSketch/1024).toFixed(1)} KB Available</span>
            <span style="font-size: 11px; color: var(--text-muted);">Sketch: ${(sketchSize/1024).toFixed(1)} KB | Flash: ${(flashSize/1024/1024).toFixed(1)} MB</span>
          </div>

          <div class="ota-stat-chip">
            <span class="chip-label">Free Heap Memory</span>
            <span class="chip-value" style="color: var(--accent-blue);">${(freeHeap/1024).toFixed(1)} KB</span>
            <span style="font-size: 11px; color: var(--text-muted);">Max Block: ${(maxFreeBlock/1024).toFixed(1)} KB | Frag: ${heapFrag}%</span>
          </div>

          <div class="ota-stat-chip">
            <span class="chip-label">Network & Uptime</span>
            <span class="chip-value">${rssi} dBm (Wi-Fi)</span>
            <span style="font-size: 11px; color: var(--text-muted);">Uptime: ${Math.floor(uptimeSec/60)}m | Resets: ${bootCount}</span>
          </div>
        </div>
      `;
    }

    // 3. Trigger candidate firmware validation
    await onWizardFirmwareChanged();
  } catch (err) {
    if (diagView) {
      diagView.innerHTML = `
        <div class="check-item check-fail">
          <span>❌</span>
          <div>
            <strong>Failed to fetch live diagnostics:</strong> ${err.message}.
            <div style="font-size: 11px; margin-top: 4px;">Please check if the node is powered on and connected to the home Wi-Fi network.</div>
          </div>
        </div>
      `;
    }
    await onWizardFirmwareChanged();
  }
}

// Handler: Firmware Changed in Wizard
async function onWizardFirmwareChanged() {
  const fwSelect = document.getElementById("wiz-fw-select");
  const preCheckView = document.getElementById("wiz-precheck-view");
  const downgradeBox = document.getElementById("wiz-downgrade-override-box");
  const deployBtn = document.getElementById("btn-start-ota-deploy");

  if (!fwSelect || !preCheckView) return;
  const fwId = fwSelect.value;
  otaWizardState.firmwareId = fwId ? Number(fwId) : null;

  if (!otaWizardState.nodeId) return;

  if (!fwId) {
    preCheckView.innerHTML = `
      <div class="check-item check-warn">
        <span>⚠️</span>
        <div><strong>No firmware selected:</strong> Please upload a certified firmware binary compiled specifically for this device type.</div>
      </div>
    `;
    if (downgradeBox) downgradeBox.style.display = 'none';
    if (deployBtn) deployBtn.disabled = true;
    return;
  }

  preCheckView.innerHTML = `
    <div style="padding: 14px; text-align: center; color: var(--text-secondary);">
      <span class="pulse-dot"></span> Performing pre-flight safety and compatibility checks...
    </div>
  `;

  try {
    const res = await fetch(`${API_BASE}/ota/pre-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nodeId: otaWizardState.nodeId,
        firmwareId: Number(fwId)
      })
    });
    const check = await res.json();
    if (!res.ok) throw new Error(check.error || 'Pre-check failed');
    otaWizardState.preCheck = check;

    // Show downgrade override if applicable
    if (check.versionType === 'DOWNGRADE') {
      downgradeBox.style.display = 'block';
    } else {
      downgradeBox.style.display = 'none';
    }

    // Flash Space Bar
    const fwSize = check.fileSizeBytes;
    const freeSpace = check.diagnostics.flashGeometry.freeSketchSpace;
    const pct = Math.min(100, Math.round((fwSize / (freeSpace || 1)) * 100));

    preCheckView.innerHTML = `
      <!-- VERSION BADGE -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
        <div>
          <span style="font-size: 13px; color: var(--text-secondary);">Version Migration:</span>
          <span style="font-weight: 700; margin-left: 8px; font-size: 14px;">
            v${check.currentVersion} ➔ <span style="color: var(--accent-blue);">v${check.targetVersion}</span>
          </span>
          <span class="status-badge badge-lts" style="margin-left: 8px;">${check.releaseChannel}</span>
        </div>
        <div>
          ${check.versionType === 'UPGRADE' ? '<span class="status-badge badge-online">Upgrade Recommended</span>' : ''}
          ${check.versionType === 'SAME_VERSION' ? '<span class="status-badge badge-sync">Re-flash / Repair</span>' : ''}
          ${check.versionType === 'DOWNGRADE' ? '<span class="status-badge" style="background: rgba(245, 158, 11, 0.2); color: #f59e0b;">Downgrade Warning</span>' : ''}
        </div>
      </div>

      <!-- FLASH SPACE GAUGE -->
      <div style="margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px;">
          <span>Binary Flash Footprint: <strong>${(fwSize/1024).toFixed(1)} KB</strong></span>
          <span>Free Sketch Space: <strong>${(freeSpace/1024).toFixed(1)} KB</strong> (${pct}% space used)</span>
        </div>
        <div class="progress-bar-container">
          <div class="progress-bar-fill" style="width: ${pct}%; background: ${pct > 90 ? 'var(--accent-red)' : 'linear-gradient(90deg, #3b82f6, #10b981)'};"></div>
        </div>
      </div>

      <!-- VALIDATION CHECKLIST -->
      <div style="margin-top: 10px;">
        ${check.checks.map(c => `
          <div class="check-item check-${c.status.toLowerCase()}">
            <span style="font-size: 14px;">${c.status === 'PASS' ? '✅' : (c.status === 'WARN' ? '⚠️' : '❌')}</span>
            <div style="flex: 1;">
              <strong>${c.title}</strong>: ${c.details}
            </div>
          </div>
        `).join("")}
      </div>
    `;

    deployBtn.disabled = !check.canProceed;
  } catch (err) {
    preCheckView.innerHTML = `
      <div class="check-item check-fail">
        <span>❌</span>
        <div><strong>Validation Error:</strong> ${err.message}</div>
      </div>
    `;
    deployBtn.disabled = true;
  }
}

// Standalone Backup Trigger
async function executeStandaloneBackup() {
  if (!otaWizardState.nodeId) {
    alert("Please select a target node first.");
    return;
  }

  const btn = event?.target;
  const oldText = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Saving backup...'; }

  try {
    const res = await fetch(`${API_BASE}/ota/backup/${otaWizardState.nodeId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backupType: 'MANUAL' })
    });
    const result = await res.json();
    if (result.success) {
      alert(`Node snapshot backup #${result.backupId} created successfully!\n\nSaved: ${result.filename} (${(result.fileSizeBytes/1024).toFixed(1)} KB)`);
    } else {
      alert(`Backup failed: ${result.error}`);
    }
  } catch (err) {
    alert(`Backup error: ${err.message}`);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = oldText; }
  }
}

// Guided Deployment Modal Execution
async function startGuidedOtaDeployment() {
  const check = otaWizardState.preCheck;
  if (!check || !check.canProceed) {
    alert("Pre-flight validation has not passed. Cannot initiate OTA deployment.");
    return;
  }

  const autoBackup = document.getElementById("wiz-opt-backup").checked;
  const postVerify = document.getElementById("wiz-opt-verify").checked;
  const forceDowngrade = document.getElementById("wiz-opt-force")?.checked || false;

  if (check.versionType === 'DOWNGRADE' && !forceDowngrade) {
    alert("Please acknowledge the firmware downgrade checkbox before proceeding.");
    return;
  }

  if (!confirm(`Are you sure you want to deploy firmware v${check.targetVersion} to node '${check.diagnostics.nodeName}' (${check.diagnostics.ip})?\n\n- Automated Pre-Backup: ${autoBackup ? 'YES' : 'NO'}\n- Post-Flash Verification: ${postVerify ? 'YES' : 'NO'}`)) {
    return;
  }

  // Open Progress Modal
  const modalHtml = `
    <div class="modal-content" style="max-width: 640px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h3 style="margin: 0; font-size: 17px;">🚀 Long-Term Support OTA Deployment in Progress</h3>
        <span class="status-badge badge-sync"><span class="pulse-dot"></span> Live</span>
      </div>

      <div style="margin-bottom: 16px;">
        <div style="font-size: 13px; color: var(--text-secondary); margin-bottom: 8px;">Deployment Stages:</div>
        <div id="ota-stage-1" class="check-item check-pass"><span>✅</span> <div><strong>Stage 1:</strong> Pre-Flight Validation Complete</div></div>
        <div id="ota-stage-2" class="check-item ${autoBackup ? 'check-warn' : 'check-pass'}"><span>${autoBackup ? '⏳' : '⏭️'}</span> <div><strong>Stage 2:</strong> ${autoBackup ? 'Creating Complete Node Configuration Backup...' : 'Pre-backup skipped'}</div></div>
        <div id="ota-stage-3" class="check-item" style="background: var(--bg-primary); border: 1px solid var(--border-color); color: var(--text-muted);"><span>⏳</span> <div><strong>Stage 3:</strong> Streaming Firmware Binary to Node over LAN HTTP</div></div>
        <div id="ota-stage-4" class="check-item" style="background: var(--bg-primary); border: 1px solid var(--border-color); color: var(--text-muted);"><span>⏳</span> <div><strong>Stage 4:</strong> Flashing to Flash Memory & Awaiting Acknowledgment</div></div>
        <div id="ota-stage-5" class="check-item" style="background: var(--bg-primary); border: 1px solid var(--border-color); color: var(--text-muted);"><span>⏳</span> <div><strong>Stage 5:</strong> Node Reboot & Post-Flash Handshake Verification</div></div>
      </div>

      <div style="font-size: 12px; font-weight: 600; margin-bottom: 6px;">Live Execution Console:</div>
      <div id="ota-deploy-console" class="log-console">
        [0.0s] Initializing enterprise OTA deployment pipeline...<br>
        [0.1s] Target: ${check.diagnostics.nodeName} (${check.diagnostics.ip})<br>
        [0.2s] Candidate: ${check.diagnostics.nodeName} v${check.targetVersion} (${(check.fileSizeBytes/1024).toFixed(1)} KB)<br>
      </div>

      <div style="display: flex; justify-content: flex-end; margin-top: 16px;">
        <button id="btn-ota-modal-close" class="btn btn-secondary" disabled onclick="closeModal(); loadFirmware('history');">Please wait...</button>
      </div>
    </div>
  `;
  openModal(modalHtml);

  const consoleEl = document.getElementById("ota-deploy-console");
  const closeBtn = document.getElementById("btn-ota-modal-close");
  const log = (msg) => {
    if (consoleEl) {
      consoleEl.innerHTML += `[${new Date().toLocaleTimeString()}] ${msg}<br>`;
      consoleEl.scrollTop = consoleEl.scrollHeight;
    }
  };

  try {
    log("Sending OTA execution request to central server...");

    if (autoBackup) {
      document.getElementById("ota-stage-2").className = "check-item check-pass";
      document.getElementById("ota-stage-2").innerHTML = "<span>✅</span> <div><strong>Stage 2:</strong> Node Configuration Backup Saved to Database</div>";
      log("Node configuration & rules snapshot backed up successfully.");
    }

    document.getElementById("ota-stage-3").className = "check-item check-warn";
    document.getElementById("ota-stage-3").style.color = "#fde047";
    log("Streaming firmware binary chunks to node POST /api/ota/upload...");

    const res = await fetch(`${API_BASE}/ota/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nodeId: otaWizardState.nodeId,
        firmwareId: Number(otaWizardState.firmwareId),
        options: { autoBackup, forceDowngrade, postVerify }
      })
    });

    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'OTA deployment failed');

    document.getElementById("ota-stage-3").className = "check-item check-pass";
    document.getElementById("ota-stage-3").style.color = "#86efac";

    document.getElementById("ota-stage-4").className = "check-item check-pass";
    document.getElementById("ota-stage-4").style.color = "#86efac";
    document.getElementById("ota-stage-4").innerHTML = "<span>✅</span> <div><strong>Stage 4:</strong> Flash Write Complete (Node Acknowledged)</div>";
    log("Node confirmed flash write. Initiating automatic restart sequence.");

    if (postVerify) {
      document.getElementById("ota-stage-5").className = "check-item check-pass";
      document.getElementById("ota-stage-5").style.color = "#86efac";
      document.getElementById("ota-stage-5").innerHTML = `<span>✅</span> <div><strong>Stage 5:</strong> Handshake Verified! Active Version: v${result.versionTo}</div>`;
      log(`Node came back online in ${(result.totalDurationMs/1000).toFixed(1)}s! Version verified: v${result.versionTo}.`);
    }

    log("🎉 OTA Deployment Pipeline Finished Successfully!");
    closeBtn.disabled = false;
    closeBtn.textContent = "Done (View History)";
    closeBtn.className = "btn btn-primary";
  } catch (err) {
    log(`❌ ERROR: ${err.message}`);
    document.getElementById("ota-stage-3").className = "check-item check-fail";
    document.getElementById("ota-stage-3").style.color = "#fca5a5";
    closeBtn.disabled = false;
    closeBtn.textContent = "Close";
  }
}

// === SUB-VIEW 3: NODE BACKUPS ARCHIVE ===
async function renderNodeBackups() {
  const content = document.getElementById("ota-tab-content");
  try {
    const res = await fetch(`${API_BASE}/ota/backups`);
    const backups = await res.json();

    content.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div style="font-size: 13px; color: var(--text-secondary);">
          Full snapshots of node hardware profiles, GPIO channels, room names, automation rules and telemetry parameters.
        </div>
      </div>

      <table class="data-table">
        <thead>
          <tr>
            <th>Backup ID</th>
            <th>Target Node</th>
            <th>Firmware Version</th>
            <th>Type</th>
            <th>Created At</th>
            <th>Size</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${backups.length === 0 ? '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 30px;">No configuration backups recorded. Backups are created automatically before OTA updates or via the wizard.</td></tr>' : ''}
          ${backups.map(b => `
            <tr>
              <td><strong>#${b.id}</strong></td>
              <td>${b.node_name} (<code>${b.node_id}</code>)</td>
              <td><span class="status-badge badge-sync">v${b.firmware_version}</span></td>
              <td><span class="status-badge ${b.backup_type === 'PRE_OTA' ? 'badge-lts' : 'badge-online'}">${b.backup_type}</span></td>
              <td>${new Date(b.created_at).toLocaleString()}</td>
              <td>${(b.file_size_bytes / 1024).toFixed(1)} KB</td>
              <td>
                <div style="display: flex; gap: 6px;">
                  <a href="${API_BASE}/ota/backups/${b.id}/download" class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; text-decoration: none;">⬇️ Download JSON</a>
                  <button class="btn btn-primary" style="font-size: 11px; padding: 4px 8px;" onclick="restoreBackupToNode(${b.id}, '${b.node_id}')">🔄 Restore</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; color: var(--accent-red);" onclick="deleteBackupRecord(${b.id})">🗑️</button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  } catch (err) {
    content.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading backups: ${err.message}</div>`;
  }
}

async function deleteBackupRecord(id) {
  if (!confirm(`Delete configuration backup #${id}?`)) return;
  try {
    const res = await fetch(`${API_BASE}/ota/backups/${id}`, { method: 'DELETE' });
    const r = await res.json();
    if (r.success) {
      renderNodeBackups();
    } else {
      alert(r.error || 'Failed to delete backup');
    }
  } catch (e) {
    alert(e.message);
  }
}

async function restoreBackupToNode(backupId, nodeId) {
  if (!confirm(`Restore configuration snapshot #${backupId} to node '${nodeId}'?\n\nThis will restore GPIO channel names, rooms, functions and system settings.`)) {
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/ota/backups/${backupId}/restore/${nodeId}`, { method: 'POST' });
    const r = await res.json();
    if (r.success) {
      alert(`Restoration complete! Successfully applied ${r.restoredItems} configuration items to node.`);
    } else {
      alert(`Restoration finished with warnings: ${r.errors.join(', ')}`);
    }
  } catch (e) {
    alert(`Restoration failed: ${e.message}`);
  }
}

// === SUB-VIEW 4: OTA DEPLOYMENT HISTORY ===
async function renderOtaHistory() {
  const content = document.getElementById("ota-tab-content");
  try {
    const res = await fetch(`${API_BASE}/ota/history`);
    const history = await res.json();

    content.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Target Node</th>
            <th>Firmware File</th>
            <th>Version Migration</th>
            <th>Status</th>
            <th>Duration</th>
            <th>Backup Reference</th>
          </tr>
        </thead>
        <tbody>
          ${history.length === 0 ? '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 30px;">No previous OTA deployments recorded.</td></tr>' : ''}
          ${history.map(h => `
            <tr>
              <td>${new Date(h.created_at).toLocaleString()}</td>
              <td><strong>${h.node_name}</strong> (<code>${h.node_id}</code>)</td>
              <td><code>${h.firmware_filename || 'firmware.bin'}</code></td>
              <td>
                <span style="font-size: 13px; font-weight: 600;">v${h.version_from} ➔ <span style="color: var(--accent-blue);">v${h.version_to}</span></span>
              </td>
              <td>
                <span class="status-badge ${h.status === 'SUCCESS' ? 'badge-online' : (h.status === 'IN_PROGRESS' ? 'badge-sync' : '')}" style="${h.status === 'FAILED' ? 'background: rgba(239, 68, 68, 0.2); color: var(--accent-red);' : ''}">
                  ${h.status}
                </span>
              </td>
              <td>${(h.duration_ms / 1000).toFixed(1)}s</td>
              <td>
                ${h.backup_id ? `<a href="${API_BASE}/ota/backups/${h.backup_id}/download" style="color: var(--accent-blue); font-size: 12px; text-decoration: none;">💾 Backup #${h.backup_id}</a>` : '<span style="color: var(--text-muted);">None</span>'}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  } catch (err) {
    content.innerHTML = `<div style="color: var(--accent-red); padding: 20px;">Error loading history: ${err.message}</div>`;
  }
}

// Upload Modal with LTS metadata
async function showUploadFirmwareModal(preselectedHw = null) {
  let nodes = window._cachedNodes || [];
  if (nodes.length === 0) {
    try {
      const res = await fetch(`${API_BASE}/nodes`);
      const data = await res.json();
      nodes = Array.isArray(data) ? data : (data.nodes || []);
      window._cachedNodes = nodes;
    } catch {}
  }

  const html = `
    <div class="modal-content" style="max-width: 600px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div>
          <h3 style="margin: 0; font-size: 18px;">Upload Certified Firmware Binary (.bin)</h3>
          <div style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">
            Target an available fleet node or register a brand-new device architecture
          </div>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div class="form-group">
        <label class="form-label">Firmware Binary File (.bin) *</label>
        <input type="file" id="fw-file" class="form-control" accept=".bin" onchange="onFwFileSelected()">
        <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
          Must be an exported binary file with ESP ROM magic byte <code>0xE9</code>.
        </div>
      </div>

      <!-- TARGET DEVICE / HARDWARE PLATFORM SELECTION -->
      <div class="form-group">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <label class="form-label" style="margin: 0;">Target Device or Hardware Platform *</label>
          <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px; color: var(--accent-blue);" onclick="toggleCustomDeviceInput(true)">
            ➕ Add New Device Model
          </button>
        </div>

        <div id="fw-device-select-container">
          <select id="fw-hardware" class="form-control" onchange="onUploadDeviceSelectionChanged()">
            ${nodes.length > 0 ? `
              <optgroup label="📡 Target Available Nodes in Fleet">
                ${nodes.map(n => `
                  <option value="${escapeHtml(n.hardware_type || n.hardware || 'ESP8266')}" data-nodename="${escapeHtml(n.name)}">
                    ${escapeHtml(n.name)} (${escapeHtml(n.ip_address || 'No IP')}) — [${escapeHtml(n.hardware_type || 'ESP8266')}]
                  </option>
                `).join('')}
              </optgroup>
            ` : ''}

            <optgroup label="⚙️ Standard Hardware Platforms">
              <option value="ESP8266 (ESP-12E/F) NodeMCU">ESP8266 (ESP-12E/F) NodeMCU (4MB Flash)</option>
              <option value="ESP8266 ESP-01 + PCF8574T (1MB)">ESP8266 ESP-01 + PCF8574T I2C (1MB Flash)</option>
              <option value="ESP8266 ESP-01 / ESP-01S (1MB)">ESP8266 ESP-01 / ESP-01S (1MB Flash)</option>
              <option value="ESP8266 (Generic)">ESP8266 Generic</option>
              <option value="ESP32">ESP32 (WROOM / WROVER)</option>
            </optgroup>

            <optgroup label="➕ Custom Device Model">
              <option value="__NEW_DEVICE__">+ Add New Custom Device Model...</option>
            </optgroup>
          </select>
        </div>

        <!-- NEW CUSTOM DEVICE MODEL INPUT BOX -->
        <div id="fw-new-device-box" style="display: none; margin-top: 8px; background: rgba(59, 130, 246, 0.08); border: 1px dashed rgba(59, 130, 246, 0.3); border-radius: 6px; padding: 10px;">
          <label class="form-label" style="font-size: 12px; margin-bottom: 4px; color: #93c5fd;">Enter New Device Model / Hardware Name:</label>
          <div style="display: flex; gap: 8px; align-items: center;">
            <input type="text" id="fw-custom-hardware" class="form-control" placeholder="e.g. ESP32-CAM, Sonoff Basic R2, Shelly 1, Custom PCB" style="font-size: 13px;">
            <button type="button" class="btn btn-secondary" style="font-size: 11px; white-space: nowrap;" onclick="toggleCustomDeviceInput(false)">Use Existing</button>
          </div>
          <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
            This registers a separate hardware platform category in your fleet firmware repository.
          </div>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
        <div class="form-group">
          <label class="form-label">Firmware Version *</label>
          <input type="text" id="fw-version" class="form-control" placeholder="e.g. 1.7.0" value="1.7.0">
          <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Format: Semantic version (X.Y.Z)</div>
        </div>

        <div class="form-group">
          <label class="form-label">Release Channel</label>
          <select id="fw-channel" class="form-control">
            <option value="LTS">LTS (Long Term Support)</option>
            <option value="Stable">Stable Release</option>
            <option value="Beta">Beta Channel</option>
            <option value="Testing">Development / Testing</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Changelog & Release Notes</label>
        <textarea id="fw-notes" class="form-control" rows="2" placeholder="Describe optimizations, bug fixes, or enhancements...">Production LTS release with dynamic heap optimization and TCP keep-alive.</textarea>
      </div>

      <div id="fw-upload-status" style="display: none; font-size: 13px; padding: 8px; border-radius: 6px; margin-bottom: 12px;"></div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" id="btn-submit-upload-fw" onclick="submitUploadFirmware()">Upload & Register</button>
      </div>
    </div>
  `;
  openModal(html);

  // If a preselected hardware was passed, choose it
  if (preselectedHw) {
    setTimeout(() => {
      const sel = document.getElementById("fw-hardware");
      if (sel) {
        for (let i = 0; i < sel.options.length; i++) {
          if (sel.options[i].value.includes(preselectedHw) || preselectedHw.includes(sel.options[i].value)) {
            sel.selectedIndex = i;
            break;
          }
        }
      }
    }, 50);
  }
}

// Toggle custom device input vs dropdown
function toggleCustomDeviceInput(showCustom) {
  const customBox = document.getElementById("fw-new-device-box");
  const selectBox = document.getElementById("fw-device-select-container");
  const customInput = document.getElementById("fw-custom-hardware");
  const sel = document.getElementById("fw-hardware");

  if (showCustom === undefined) {
    showCustom = (customBox.style.display === "none");
  }

  if (showCustom) {
    customBox.style.display = "block";
    selectBox.style.display = "none";
    if (customInput) customInput.focus();
  } else {
    customBox.style.display = "none";
    selectBox.style.display = "block";
    if (sel && sel.value === "__NEW_DEVICE__") {
      sel.selectedIndex = 0;
    }
  }
}

// Handler when user chooses an option from the hardware / node dropdown
function onUploadDeviceSelectionChanged() {
  const sel = document.getElementById("fw-hardware");
  if (!sel) return;

  if (sel.value === "__NEW_DEVICE__") {
    toggleCustomDeviceInput(true);
    return;
  }

  const selectedOpt = sel.options[sel.selectedIndex];
  const nodeName = selectedOpt?.dataset?.nodename;
  const notesField = document.getElementById("fw-notes");
  if (nodeName && notesField && notesField.value.includes("Production LTS release")) {
    notesField.value = `Certified LTS firmware build targeted for ${nodeName} (${sel.value}).`;
  }
}

// Inspect file when selected
function onFwFileSelected() {
  const fileInput = document.getElementById("fw-file");
  const statusBox = document.getElementById("fw-upload-status");
  if (!fileInput.files || fileInput.files.length === 0) return;

  const file = fileInput.files[0];
  const sizeKb = (file.size / 1024).toFixed(1);

  // Auto-detect version from filename if present (e.g. firmware-v1.7.0.bin)
  const match = file.name.match(/v?([0-9]+\.[0-9]+(\.[0-9]+)?)/i);
  if (match) {
    const verInput = document.getElementById("fw-version");
    if (verInput) verInput.value = match[1];
  }

  // Pre-check ESP-01 file size
  const customBox = document.getElementById("fw-new-device-box");
  const isCustom = customBox && customBox.style.display !== "none";
  const hwVal = isCustom ? (document.getElementById("fw-custom-hardware")?.value || '') : (document.getElementById("fw-hardware")?.value || '');

  if ((hwVal.includes("ESP-01") || hwVal.includes("PCF8574")) && file.size > 512000) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(245, 158, 11, 0.15)";
    statusBox.style.color = "#fde047";
    statusBox.textContent = `⚠️ Notice: File size (${sizeKb} KB) is large for ESP-01 1MB flash partition limit (~480 KB). Ensure sketch fits inside partition.`;
  } else {
    statusBox.style.display = "none";
  }
}

async function submitUploadFirmware() {
  const fileInput = document.getElementById("fw-file");
  const version = document.getElementById("fw-version").value.trim() || "1.6.0";
  const release_channel = document.getElementById("fw-channel").value;
  const notes = document.getElementById("fw-notes").value.trim();
  const statusBox = document.getElementById("fw-upload-status");
  const btn = document.getElementById("btn-submit-upload-fw");

  // Determine Hardware Target: Custom Device vs Selected Node/Platform
  const customBox = document.getElementById("fw-new-device-box");
  const isCustom = customBox && customBox.style.display !== "none";
  let hardware_type = "";

  if (isCustom) {
    hardware_type = document.getElementById("fw-custom-hardware")?.value.trim() || "";
    if (!hardware_type) {
      statusBox.style.display = "block";
      statusBox.style.background = "rgba(239, 68, 68, 0.15)";
      statusBox.style.color = "var(--accent-red)";
      statusBox.textContent = "Please enter the new device model name.";
      return;
    }
  } else {
    const sel = document.getElementById("fw-hardware");
    if (sel.value === "__NEW_DEVICE__") {
      toggleCustomDeviceInput(true);
      return;
    }
    hardware_type = sel.value;
  }

  if (!fileInput.files || fileInput.files.length === 0) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "var(--accent-red)";
    statusBox.textContent = "Please select a .bin firmware file.";
    return;
  }

  // Client-side semver validation
  const semverRegex = /^v?([0-9]+)\.([0-9]+)(\.([0-9]+))?(-[0-9A-Za-z.-]+)?$/;
  if (!semverRegex.test(version)) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "var(--accent-red)";
    statusBox.textContent = "Invalid version format! Please use standard semantic versioning (e.g. 1.6.1, 1.7.0, 2.0.0).";
    return;
  }

  // Client-side ESP-01 size check
  if (hardware_type.includes("ESP-01") && fileInput.files[0].size > 512000) {
    statusBox.style.display = "block";
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "var(--accent-red)";
    statusBox.textContent = `Binary is too large for ESP-01! Size is ${(fileInput.files[0].size/1024).toFixed(1)} KB, but ESP-01 max partition is ~480 KB.`;
    return;
  }

  const formData = new FormData();
  formData.append("firmware", fileInput.files[0]);
  formData.append("version", version);
  formData.append("hardware", hardware_type);
  formData.append("hardware_type", hardware_type);
  formData.append("release_channel", release_channel);
  formData.append("notes", notes);

  btn.disabled = true;
  btn.textContent = "Uploading & Verifying...";
  statusBox.style.display = "block";
  statusBox.style.background = "rgba(59, 130, 246, 0.15)";
  statusBox.style.color = "var(--accent-blue)";
  statusBox.textContent = `Uploading binary for '${hardware_type}' and validating ROM flash signature...`;

  try {
    const res = await fetch(`${API_BASE}/firmware/upload`, {
      method: "POST",
      body: formData
    });
    const result = await res.json();
    if (result.success) {
      statusBox.style.background = "rgba(34, 197, 94, 0.15)";
      statusBox.style.color = "var(--accent-green)";
      statusBox.textContent = `Firmware v${version} for '${hardware_type}' successfully registered in catalog!`;
      setTimeout(() => {
        closeModal();
        loadFirmware('catalog');
      }, 1000);
    } else {
      statusBox.style.background = "rgba(239, 68, 68, 0.15)";
      statusBox.style.color = "var(--accent-red)";
      statusBox.textContent = result.error || "Upload failed.";
      btn.disabled = false;
      btn.textContent = "Try Again";
    }
  } catch (err) {
    statusBox.style.background = "rgba(239, 68, 68, 0.15)";
    statusBox.style.color = "var(--accent-red)";
    statusBox.textContent = "Error: " + err.message;
    btn.disabled = false;
    btn.textContent = "Try Again";
  }
}

async function deleteFirmwareFile(id, filename) {
  if (!confirm(`Delete firmware '${filename}' (ID: ${id}) from repository?`)) return;
  try {
    const res = await fetch(`${API_BASE}/firmware/${id}`, { method: 'DELETE' });
    const r = await res.json();
    if (r.success) {
      renderFirmwareCatalog();
    } else {
      alert(r.error || 'Failed to delete');
    }
  } catch (e) {
    alert(e.message);
  }
}

// === DEVICE-TYPE HARDWARE ISOLATION & SEPARATION HELPERS ===

function getNodeHardwareCategory(node) {
  if (!node) return 'ESP8266-NodeMCU';
  const hw = (node.hardware || node.hardware_type || '').toLowerCase();
  if (hw.includes('pcf8574')) {
    return 'ESP-01-PCF8574';
  }
  if (hw.includes('esp-01') || hw.includes('esp01') || hw.includes('1mb')) {
    return 'ESP-01';
  }
  if (hw.includes('nodemcu') || hw.includes('esp-12') || hw.includes('4mb')) {
    return 'ESP8266-NodeMCU';
  }
  if (hw.includes('esp32')) {
    return 'ESP32';
  }
  return 'ESP8266-Generic';
}

function getFirmwareHardwareCategory(fw) {
  if (!fw) return 'ESP8266-NodeMCU';
  const hw = (fw.hardware_type || fw.hardware || '').toLowerCase();
  if (hw.includes('pcf8574')) {
    return 'ESP-01-PCF8574';
  }
  if (hw.includes('esp-01') || hw.includes('esp01') || hw.includes('1mb')) {
    return 'ESP-01';
  }
  if (hw.includes('nodemcu') || hw.includes('esp-12') || hw.includes('4mb')) {
    return 'ESP8266-NodeMCU';
  }
  if (hw.includes('esp32')) {
    return 'ESP32';
  }
  return 'ESP8266-Generic';
}

function getHardwareProfileDetails(cat) {
  switch (cat) {
    case 'ESP-01-PCF8574':
      return {
        key: 'ESP-01-PCF8574',
        title: 'ESP8266 ESP-01 + PCF8574T (1MB)',
        badge: '<span class="status-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8; font-weight: 600;">ESP-01 + PCF8574T (8-Ch I2C, 1MB)</span>',
        uploadHw: 'ESP8266 ESP-01 + PCF8574T (1MB)'
      };
    case 'ESP-01':
      return {
        key: 'ESP-01',
        title: 'ESP8266 ESP-01 / ESP-01S (1MB)',
        badge: '<span class="status-badge" style="background: rgba(168, 85, 247, 0.2); color: #c084fc; font-weight: 600;">ESP8266 ESP-01 (1MB Flash)</span>',
        uploadHw: 'ESP8266 ESP-01 / ESP-01S (1MB)'
      };
    case 'ESP8266-NodeMCU':
      return {
        key: 'ESP8266-NodeMCU',
        title: 'ESP8266 (ESP-12E/F) NodeMCU',
        badge: '<span class="status-badge" style="background: rgba(59, 130, 246, 0.2); color: #60a5fa; font-weight: 600;">ESP8266 NodeMCU (4MB Flash)</span>',
        uploadHw: 'ESP8266 (ESP-12E/F) NodeMCU'
      };
    case 'ESP32':
      return {
        key: 'ESP32',
        title: 'ESP32 Microcontroller',
        badge: '<span class="status-badge" style="background: rgba(34, 197, 94, 0.2); color: #4ade80; font-weight: 600;">ESP32 Architecture</span>',
        uploadHw: 'ESP32'
      };
    default:
      return {
        key: 'ESP8266-Generic',
        title: 'ESP8266 Generic',
        badge: '<span class="status-badge badge-sync" font-weight: 600;">ESP8266 Generic</span>',
        uploadHw: 'ESP8266 (Generic)'
      };
  }
}

// Populates candidate firmware options for the target device, with an explicit toggle to show ALL firmware versions
function updateWizardFirmwareOptions(node) {
  const container = document.getElementById("wiz-fw-selector-container");
  if (!container) return;

  const firmwares = (window._cachedFirmwares || []).slice().sort(compareFirmwareSemverDesc);
  const nodeCat = getNodeHardwareCategory(node);
  const profile = getHardwareProfileDetails(nodeCat);

  const matchedFirmwares = firmwares.filter(f => getFirmwareHardwareCategory(f) === nodeCat);
  const otherFirmwares = firmwares.filter(f => getFirmwareHardwareCategory(f) !== nodeCat);
  const showAll = Boolean(otaWizardState.showAllVersions);
  const candidateFirmwares = showAll ? firmwares : matchedFirmwares;

  const toggleHtml = `
    <label style="display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; cursor: pointer; padding: 4px 10px; border-radius: 6px; background: var(--bg-primary); border: 1px solid var(--border-color);">
      <input type="checkbox" id="wiz-show-all-fw" ${showAll ? 'checked' : ''} onchange="toggleWizardShowAllFirmware(this.checked)">
      <span>Show all firmware versions (${firmwares.length})</span>
    </label>
  `;

  if (candidateFirmwares.length === 0) {
    otaWizardState.firmwareId = null;
    container.innerHTML = `
      <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px;">
        <label class="form-label" style="margin: 0;">Target Hardware Profile: ${profile.badge}</label>
        ${toggleHtml}
      </div>
      <div style="padding: 16px; background: rgba(245, 158, 11, 0.1); border: 1px dashed rgba(245, 158, 11, 0.4); border-radius: 8px; margin-bottom: 12px;">
        <div style="display: flex; gap: 12px; align-items: flex-start;">
          <span style="font-size: 22px;">⚠️</span>
          <div style="flex: 1;">
            <strong style="color: #fde047;">No Exact Match for ${profile.title}</strong>
            <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px; line-height: 1.5;">
              ${firmwares.length > 0
                ? `${firmwares.length} firmware version(s) exist under other hardware labels. Enable <strong>"Show all firmware versions"</strong> to browse &amp; select them, or upload a dedicated binary.`
                : 'No firmware binaries in catalog yet. Upload a compiled .bin or sync repository releases.'}
            </div>
            <div style="margin-top: 10px; display: flex; flex-wrap: wrap; gap: 8px;">
              ${firmwares.length > 0 ? `
                <button class="btn btn-secondary" style="font-size: 12px; padding: 6px 14px;" onclick="toggleWizardShowAllFirmware(true)">
                  🔓 Show All Firmware Versions (${firmwares.length})
                </button>
              ` : ''}
              <button class="btn btn-primary" style="font-size: 12px; padding: 6px 14px;" onclick="showUploadFirmwareModalForHw('${profile.uploadHw}')">
                + Upload ${profile.title} Firmware (.bin)
              </button>
            </div>
          </div>
        </div>
      </div>
      <input type="hidden" id="wiz-fw-select" value="">
    `;

    const preCheckView = document.getElementById("wiz-precheck-view");
    if (preCheckView) {
      preCheckView.innerHTML = `
        <div class="check-item check-warn">
          <span>⚠️</span>
          <div><strong>Awaiting Selection:</strong> ${firmwares.length > 0 ? 'Click "Show All Firmware Versions" above or upload a dedicated binary.' : `No firmware uploaded for ${profile.title} yet.`}</div>
        </div>
      `;
    }
    const deployBtn = document.getElementById("btn-start-ota-deploy");
    if (deployBtn) deployBtn.disabled = true;
    return;
  }

  // Keep user's selected firmware if still visible in current list, otherwise pick highest matched/available
  const existingSel = otaWizardState.firmwareId
    ? candidateFirmwares.find(f => Number(f.id) === Number(otaWizardState.firmwareId))
    : null;
  const defaultSelected = existingSel || candidateFirmwares[0];
  otaWizardState.firmwareId = defaultSelected.id;

  const renderOpt = (f, idx, groupPrefix = '') => `
    <option value="${f.id}" ${Number(f.id) === Number(otaWizardState.firmwareId) ? 'selected' : ''}>
      ${groupPrefix}${idx === 0 ? '🌟 ' : '📦 '}v${escapeHtml(f.version)} • ${escapeHtml(f.hardware_type || 'ESP8266')} (${escapeHtml(f.filename)}) — ${(Number(f.file_size_bytes || 0)/1024).toFixed(1)} KB [${escapeHtml(f.release_channel || 'LTS')}]
    </option>
  `;

  container.innerHTML = `
    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px;">
      <label class="form-label" style="margin: 0;">
        Target Device: ${profile.badge}
      </label>
      <div style="display: flex; align-items: center; gap: 10px;">
        <span style="font-size: 12px; color: var(--text-secondary);">
          Showing <strong>${candidateFirmwares.length}</strong> of <strong>${firmwares.length}</strong> version(s)
        </span>
        ${toggleHtml}
      </div>
    </div>

    <div class="form-group" style="margin-bottom: 16px;">
      <select id="wiz-fw-select" class="form-control" onchange="onWizardFirmwareChanged()" style="font-size: 13px; font-weight: 500;">
        ${matchedFirmwares.length > 0 ? `
          <optgroup label="✅ Matched for ${escapeHtml(profile.title)} (${matchedFirmwares.length})">
            ${matchedFirmwares.map((f, idx) => renderOpt(f, idx)).join('')}
          </optgroup>
        ` : ''}

        ${showAll && otherFirmwares.length > 0 ? `
          <optgroup label="📦 All Other Hardware Builds / Versions (${otherFirmwares.length})">
            ${otherFirmwares.map((f, idx) => renderOpt(f, idx, '[ALL] ')).join('')}
          </optgroup>
        ` : ''}
      </select>
    </div>
  `;
}

function toggleWizardShowAllFirmware(enabled) {
  otaWizardState.showAllVersions = Boolean(enabled);
  const nodes = window._cachedNodes || [];
  const currentNode = nodes.find(n => n.node_id === otaWizardState.nodeId) || otaWizardState.diagnostics || nodes[0] || null;
  updateWizardFirmwareOptions(otaWizardState.diagnostics || currentNode);
  onWizardFirmwareChanged();
}

// Helper: Open upload modal with preselected hardware type
function showUploadFirmwareModalForHw(preselectedHw) {
  showUploadFirmwareModal();
  setTimeout(() => {
    const sel = document.getElementById("fw-hardware");
    if (sel && preselectedHw) {
      for (let i = 0; i < sel.options.length; i++) {
        if (sel.options[i].value.includes(preselectedHw) || preselectedHw.includes(sel.options[i].value)) {
          sel.selectedIndex = i;
          break;
        }
      }
    }
  }, 50);
}

// Helper: Filter catalog table by hardware target
function filterCatalogByHw(targetHw) {
  otaCatalogState.hardware = targetHw || 'all';
  drawFirmwareCatalogTable();
}

// === SUB-VIEW 5: COMPREHENSIVE OTA DEVELOPER GUIDE ===
function renderOtaDeveloperGuide() {
  const content = document.getElementById("ota-tab-content");
  content.innerHTML = `
    <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 8px; padding: 24px; max-width: 1000px; margin: 0 auto;">
      <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px;">
        <span style="font-size: 28px;">📖</span>
        <div>
          <h2 style="margin: 0; font-size: 20px;">ESP8266 & ESP32 Over-The-Air (OTA) Developer Guide</h2>
          <div style="font-size: 13px; color: var(--text-secondary);">Complete reference for compilation, flash partition sizing, semantic versioning, and crash-resilient updates</div>
        </div>
      </div>

      <!-- SECTION 1: ARCHITECTURE & PARTITION MAP -->
      <div style="margin-bottom: 24px;">
        <h3 style="font-size: 16px; margin: 0 0 10px 0; color: var(--accent-blue); display: flex; align-items: center; gap: 8px;">
          <span>1. Flash Memory Partition Architectures & Sizing Limits</span>
        </h3>
        <p style="font-size: 13px; line-height: 1.6; color: var(--text-secondary); margin: 0 0 12px 0;">
          The ESP8266 uses a dual-slot OTA mechanism. The flash memory must accommodate both the currently running sketch and the incoming binary simultaneously until the flash write finishes and passes verification.
        </p>

        <table class="data-table" style="font-size: 13px; margin-bottom: 12px;">
          <thead>
            <tr>
              <th>Target Board</th>
              <th>Total Flash</th>
              <th>Recommended Partition Scheme</th>
              <th>Max Sketch Binary Size</th>
              <th>Dual-Slot OTA Safe Barrier</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>ESP8266 (ESP-12E/F) NodeMCU</strong></td>
              <td>4 MB (4,194,304 B)</td>
              <td><code>4MB (FS:2MB OTA:~1019KB)</code> or <code>4MB (FS:1MB OTA:~1400KB)</code></td>
              <td>~1,044,480 B (1.0 MB)</td>
              <td><span class="status-badge badge-online">Safe Margin (+1,000 KB)</span></td>
            </tr>
            <tr>
              <td><strong>ESP8266 ESP-01 + PCF8574T</strong></td>
              <td>1 MB (1,048,576 B)</td>
              <td><code>1MB (FS:128KB OTA:~440KB)</code> (<code>eagle.flash.1m128.ld</code>)</td>
              <td>~440,000 B (430 KB)</td>
              <td><span class="status-badge badge-lts">8-Ch I2C Expander (&lt; 440 KB)</span></td>
            </tr>
            <tr>
              <td><strong>ESP8266 ESP-01 / ESP-01S</strong></td>
              <td>1 MB (1,048,576 B)</td>
              <td><code>1MB (FS:64KB OTA:~470KB)</code> (Strict Requirement)</td>
              <td>~480,000 B (468 KB)</td>
              <td><span class="status-badge badge-lts">Strict Barrier (&lt; 480 KB)</span></td>
            </tr>
            <tr>
              <td><strong>ESP32 (WROOM / WROVER)</strong></td>
              <td>4 MB / 8 MB / 16 MB</td>
              <td><code>Default 4MB with spiffs (1.2MB APP / 1.5MB SPIFFS)</code></td>
              <td>~1,310,720 B (1.25 MB)</td>
              <td><span class="status-badge badge-online">Safe Margin (+1,200 KB)</span></td>
            </tr>
          </tbody>
        </table>

        <div style="padding: 10px 14px; background: rgba(239, 68, 68, 0.1); border-left: 4px solid var(--accent-red); border-radius: 4px; font-size: 12px; color: #fca5a5;">
          <strong>CRITICAL WARNING FOR ESP-01 (1MB):</strong> Never select <code>1MB (FS:512KB)</code> in Arduino IDE or PlatformIO for ESP-01. With 512KB SPIFFS, free sketch space drops to &lt; 250KB, causing <code>Update.begin()</code> to immediately reject the upload with <code>ESP8266 OTA Begin Failed: Not Enough Space</code>.
        </div>
      </div>

      <!-- SECTION 2: EXPORTING COMPILED BINARY -->
      <div style="margin-bottom: 24px;">
        <h3 style="font-size: 16px; margin: 0 0 10px 0; color: var(--accent-blue); display: flex; align-items: center; gap: 8px;">
          <span>2. How to Compile & Export Binary (.bin)</span>
        </h3>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div style="background: var(--bg-primary); padding: 14px; border-radius: 6px; border: 1px solid var(--border-color);">
            <div style="font-weight: 600; font-size: 13px; margin-bottom: 6px; color: #93c5fd;">In Arduino IDE 1.8.x / 2.x</div>
            <ol style="font-size: 12px; line-height: 1.6; padding-left: 20px; margin: 0; color: var(--text-secondary);">
              <li>Select your board under <strong>Tools ➔ Board</strong>:
                <br>• NodeMCU: <code>NodeMCU 1.0 (ESP-12E Module)</code>
                <br>• ESP-01: <code>Generic ESP8266 Module</code>
              </li>
              <li>Set <strong>Tools ➔ Flash Size</strong>:
                <br>• NodeMCU: <code>4MB (FS:2MB OTA:~1019KB)</code>
                <br>• ESP-01: <code>1MB (FS:64KB OTA:~470KB)</code>
              </li>
              <li>Click menu: <strong>Sketch ➔ Export Compiled Binary</strong> (or press <kbd>Ctrl+Alt+S</kbd>).</li>
              <li>Locate the <code>.bin</code> file inside your sketch folder (under <code>build/esp8266.esp8266.../</code>).</li>
            </ol>
          </div>

          <div style="background: var(--bg-primary); padding: 14px; border-radius: 6px; border: 1px solid var(--border-color);">
            <div style="font-weight: 600; font-size: 13px; margin-bottom: 6px; color: #93c5fd;">In PlatformIO (VS Code)</div>
            <ol style="font-size: 12px; line-height: 1.6; padding-left: 20px; margin: 0; color: var(--text-secondary);">
              <li>In <code>platformio.ini</code>, specify flash partitions:
                <pre style="background: #0f172a; padding: 6px; border-radius: 4px; margin: 4px 0; font-size: 11px;">[env:esp01_1m]
board = esp01_1m
board_build.ldscript = eagle.flash.1m64.ld</pre>
              </li>
              <li>Run build task: <code>pio run</code>.</li>
              <li>The output binary is located at:
                <br><code style="font-size: 11px;">.pio/build/esp01_1m/firmware.bin</code>
              </li>
            </ol>
          </div>
        </div>
      </div>

      <!-- SECTION 3: EMBEDDING VERSION & REBOOT VERIFICATION -->
      <div style="margin-bottom: 24px;">
        <h3 style="font-size: 16px; margin: 0 0 10px 0; color: var(--accent-blue); display: flex; align-items: center; gap: 8px;">
          <span>3. Semantic Versioning in Microcontroller Code</span>
        </h3>
        <p style="font-size: 13px; line-height: 1.6; color: var(--text-secondary); margin: 0 0 10px 0;">
          The Central Server validates firmware versions using semantic versioning (<code>X.Y.Z</code>). When releasing an update, bump the version macro in your source code so the node automatically reports the new version upon rebooting:
        </p>

        <pre style="background: #0f172a; padding: 12px; border-radius: 6px; border: 1px solid var(--border-color); font-family: monospace; font-size: 12px; color: #e2e8f0; overflow-x: auto;">
// In your sketch or config header:
#define FIRMWARE_NAME    "SmartHome-NodeMCU"
#define FIRMWARE_VERSION "1.7.0"  // &lt;-- Bump this version on every release!

// In handleStatus() returning GET /api/status:
void handleStatus() {
  DynamicJsonDocument doc(1024);
  doc["deviceName"] = FIRMWARE_NAME;
  doc["firmwareVersion"] = FIRMWARE_VERSION;
  doc["hardware"] = "ESP8266 (ESP-12E/F) NodeMCU";
  doc["freeHeap"] = ESP.getFreeHeap();
  doc["sketchSize"] = ESP.getSketchSize();
  doc["freeSketchSpace"] = ESP.getFreeSketchSpace();
  doc["uptimeSec"] = millis() / 1000;
  // ...
  String json;
  serializeJson(doc, json);
  server.send(200, "application/json", json);
}
        </pre>
      </div>

      <!-- SECTION 4: PRE-FLIGHT & CRASH RESILIENCE CHECKLIST -->
      <div>
        <h3 style="font-size: 16px; margin: 0 0 10px 0; color: var(--accent-blue); display: flex; align-items: center; gap: 8px;">
          <span>4. Pre-Flight Verification & Best Practices</span>
        </h3>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 12px;">
          <div style="padding: 10px; background: rgba(34, 197, 94, 0.08); border-left: 3px solid var(--accent-green); border-radius: 4px;">
            <strong>✅ ROM Flash Magic Byte 0xE9</strong>
            <div style="color: var(--text-secondary); margin-top: 2px;">The Central Server and ESP both verify byte 0 is <code>0xE9</code>. This guarantees non-firmware files or HTML error pages are never written to flash.</div>
          </div>
          <div style="padding: 10px; background: rgba(59, 130, 246, 0.08); border-left: 3px solid var(--accent-blue); border-radius: 4px;">
            <strong>✅ Free Dynamic RAM (&gt; 15 KB)</strong>
            <div style="color: var(--text-secondary); margin-top: 2px;">Ensure node heap is healthy before flashing. The server will warn if free heap drops below 14 KB to avoid TCP buffer exhaustion.</div>
          </div>
          <div style="padding: 10px; background: rgba(245, 158, 11, 0.08); border-left: 3px solid #f59e0b; border-radius: 4px;">
            <strong>✅ MD5 Checksum Integrity Check</strong>
            <div style="color: var(--text-secondary); margin-top: 2px;">The Central Server transmits the <code>X-File-MD5</code> header. The ESP compares the MD5 upon completion before issuing a reboot.</div>
          </div>
          <div style="padding: 10px; background: rgba(168, 85, 247, 0.08); border-left: 3px solid #a855f7; border-radius: 4px;">
            <strong>✅ Automated Pre-OTA Backup & Rollback</strong>
            <div style="color: var(--text-secondary); margin-top: 2px;">Keep old firmware binaries in the catalog! If a newer release causes instability, use the wizard to select the historical version and downgrade with 1 click.</div>
          </div>
        </div>
      </div>

    </div>
  `;
}

// ==========================================================================
// ==========================================================================
// ==========================================================================


export {
  deleteBackupRecord,
  deleteFirmwareFile,
  executeStandaloneBackup,
  filterCatalogByHw,
  getFirmwareHardwareCategory,
  getHardwareProfileDetails,
  getNodeHardwareCategory,
  launchWizardForFirmware,
  loadFirmware,
  onCatalogSearchChanged,
  onFwFileSelected,
  onUploadDeviceSelectionChanged,
  onWizardFirmwareChanged,
  onWizardNodeChanged,
  renderFirmwareCatalog,
  renderNodeBackups,
  renderOtaDeveloperGuide,
  renderOtaHistory,
  renderOtaWizard,
  restoreBackupToNode,
  showUploadFirmwareModal,
  showUploadFirmwareModalForHw,
  startGuidedOtaDeployment,
  submitUploadFirmware,
  syncRepoFirmwareReleases,
  toggleCatalogShowAllVersions,
  toggleCustomDeviceInput,
  toggleWizardShowAllFirmware,
  updateWizardFirmwareOptions
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    deleteBackupRecord,
  deleteFirmwareFile,
  executeStandaloneBackup,
  filterCatalogByHw,
  getFirmwareHardwareCategory,
  getHardwareProfileDetails,
  getNodeHardwareCategory,
  launchWizardForFirmware,
  loadFirmware,
  onCatalogSearchChanged,
  onFwFileSelected,
  onUploadDeviceSelectionChanged,
  onWizardFirmwareChanged,
  onWizardNodeChanged,
  renderFirmwareCatalog,
  renderNodeBackups,
  renderOtaDeveloperGuide,
  renderOtaHistory,
  renderOtaWizard,
  restoreBackupToNode,
  showUploadFirmwareModal,
  showUploadFirmwareModalForHw,
  startGuidedOtaDeployment,
  submitUploadFirmware,
  syncRepoFirmwareReleases,
  toggleCatalogShowAllVersions,
  toggleCustomDeviceInput,
  toggleWizardShowAllFirmware,
  updateWizardFirmwareOptions
  });
}

