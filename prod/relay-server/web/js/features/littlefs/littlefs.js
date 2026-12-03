/**
 * Feature: LITTLEFS
 */
import { state } from '../../core/state.js';
import { API_BASE } from '../../core/config.js';
import { fetchWithAuth } from '../../api/http-client.js';
import { showToast } from '../../shared/toast.js';
import { openModal, closeModal, closeAppModal } from '../../shared/modal.js';
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from '../../shared/formatters.js';

// 12. LITTLEFS FILESYSTEM MANAGER VIEW
// ==============================================================================
// Shared via core/state.js & window.selectedFsNodeId
let currentFsData = null;

async function loadLittlefs() {
  const container = document.getElementById("content-area");
  container.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading LittleFS filesystem manager...</div>`;

  try {
    const nodesRes = await fetchWithAuth(`${API_BASE}/nodes`);
    const nodes = await nodesRes.json();

    if (!Array.isArray(nodes) || nodes.length === 0) {
      container.innerHTML = `<div class="metric-card"><h3>No Devices Found</h3><p style="color:var(--text-muted); margin-top:8px;">No IoT nodes registered in fleet.</p></div>`;
      return;
    }

    if (!selectedFsNodeId || !nodes.find(n => n.node_id === selectedFsNodeId)) {
      const onlineNode = nodes.find(n => n.is_online) || nodes[0];
      selectedFsNodeId = onlineNode.node_id;
    }

    const nodeOptions = nodes.map(n => `
      <option value="${n.node_id}" ${n.node_id === selectedFsNodeId ? 'selected' : ''}>
        ${escapeHtml(n.name)} (${n.ip || 'Offline'}) - ${n.is_online ? '🟢 Online' : '🔴 Offline'}
      </option>
    `).join('');

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Top Toolbar & Node Selector -->
        <div class="metric-card" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <label style="font-weight: 600; font-size: 14px;">Target Device:</label>
            <select id="littlefs-node-select" class="input-field" onchange="handleLittlefsNodeChange(this.value)" style="min-width: 280px;">
              ${nodeOptions}
            </select>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="btn btn-primary" onclick="refreshLittlefsList()">🔄 Refresh Files</button>
            <button class="btn btn-secondary" id="btn-fs-live-sync" onclick="triggerLittlefsLiveSync()">⚡ Live Sync</button>
            <button class="btn btn-secondary" onclick="openUploadFsModal()">📤 Upload File</button>
            <button class="btn btn-secondary" onclick="triggerLittlefsBackup()">💾 Backup Partition</button>
            <button class="btn btn-secondary" onclick="openFsBackupsHistoryModal()">📜 Backups History</button>
          </div>
        </div>

        <!-- Filesystem Storage Metrics & Files Container -->
        <div id="littlefs-details-container">
          <div style="text-align: center; padding: 30px; color: var(--text-secondary);">Querying node LittleFS partition...</div>
        </div>
      </div>
    `;

    await refreshLittlefsList();
  } catch (err) {
    container.innerHTML = `<div class="metric-card" style="color:var(--accent-red);">Failed to initialize LittleFS Manager: ${escapeHtml(err.message)}</div>`;
  }
}

function handleLittlefsNodeChange(val) {
  selectedFsNodeId = val;
  refreshLittlefsList();
}

function switchToFirstSupportedFsNode() {
  const sel = document.getElementById('littlefs-node-select');
  if (sel) {
    for (let i = 0; i < sel.options.length; i++) {
      if (sel.options[i].value !== selectedFsNodeId) {
        sel.selectedIndex = i;
        handleLittlefsNodeChange(sel.options[i].value);
        break;
      }
    }
  }
}

async function triggerLittlefsLiveSync() {
  if (!selectedFsNodeId) return;
  const btn = document.getElementById('btn-fs-live-sync');
  const oldText = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '⚡ Syncing LittleFS...'; }
  showToast({ title: 'LittleFS Live Sync', message: 'Reconciling LittleFS filesystem and config files with central server...', severity: 'INFO' });

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs/sync`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Live Sync Completed', message: `Synchronized ${data.filesCount || 0} LittleFS files and configuration records`, severity: 'SUCCESS' });
      await refreshLittlefsList();
    } else {
      showToast({ title: 'Live Sync Notice', message: data.error || 'Live sync encountered an issue', severity: data.unsupported ? 'WARNING' : 'ERROR' });
      if (data.unsupported) {
        await refreshLittlefsList();
      }
    }
  } catch (err) {
    showToast({ title: 'Sync Error', message: err.message, severity: 'ERROR' });
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = oldText; }
  }
}

async function viewFsFile(filePath) {
  openModal(`
    <div class="modal-card" style="max-width: 680px; width: 92vw;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-color); padding-bottom: 12px; margin-bottom: 14px;">
        <h3 style="font-size: 15px; margin: 0; color: var(--text-primary);">📄 File Inspector: <code style="color: var(--accent-blue);">${escapeHtml(filePath)}</code></h3>
        <button class="modal-close-btn" style="background:none; border:none; color:var(--text-muted); font-size:24px; cursor:pointer; line-height:1; padding:0 4px;" onclick="closeModal()">&times;</button>
      </div>
      <div id="fs-file-viewer-body" style="padding: 4px 0 16px 0;">
        <div style="text-align:center; padding: 30px; color: var(--text-secondary);">Loading file content from LittleFS...</div>
      </div>
    </div>
  `);

  const bodyEl = document.getElementById('fs-file-viewer-body');
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs/file-content?path=${encodeURIComponent(filePath)}`);
    const data = await res.json();
    if (!data.success) {
      bodyEl.innerHTML = `<div style="color:var(--accent-red); padding:10px;">Failed to read file: ${escapeHtml(data.error)}</div>`;
      return;
    }

    const isSmall = (data.size < 5120); // Strict < 5 KB heap-safe boundary
    const isJson = filePath.toLowerCase().endsWith('.json');
    const isEditable = isSmall && data.isText;

    let displayContent = data.content || '';
    if (isJson) {
      try {
        displayContent = JSON.stringify(JSON.parse(displayContent), null, 2);
      } catch {}
    }

    bodyEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:12px; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span>Size: <strong>${(data.size / 1024).toFixed(2)} KB</strong> (${data.size} bytes)</span>
          <span>Type: <code>${escapeHtml(data.contentType || 'text/plain')}</code></span>
        </div>
        <div>
          ${isEditable ? 
            `<span class="status-badge badge-online" style="font-size:11px; padding:2px 8px;">✏️ Editable (&lt; 5 KB Heap-Safe)</span>` : 
            `<span class="status-badge badge-sync" style="font-size:11px; padding:2px 8px;">🔒 Read-Only Protected (${(data.size/1024).toFixed(1)} KB)</span>`
          }
        </div>
      </div>

      ${isEditable ? `
        <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; font-size: 12px; color: #a7f3d0; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <strong>🟢 Node Heap Safe:</strong> File is strictly under 5 KB (${(data.size / 1024).toFixed(2)} KB). Completely safe for ESP8266 RAM/heap budget (~23 KB).
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-secondary" style="font-size:11px; padding:2px 8px;" onclick="toggleEditorTheme()" title="Toggle Light/Dark Editor Background">🌓 Theme</button>
            ${isJson ? `<button type="button" class="btn btn-secondary" style="font-size:11px; padding:2px 8px;" onclick="formatEditorJson()">✨ Prettify JSON</button>` : ''}
          </div>
        </div>
      ` : `
        <div style="background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; font-size: 12px; color: #f59e0b; display:flex; justify-content:space-between; align-items:center;">
          <div>
            ⚠️ <strong>Heap Safety Protection:</strong> Direct browser editing is disabled for files larger than 5 KB to prevent microcontroller RAM/heap exhaustion (ESP8266 free heap is ~23–38 KB). To replace this large web bundle file, use the <strong>Upload File</strong> button.
          </div>
          <button type="button" class="btn btn-secondary" style="font-size:11px; padding:2px 8px;" onclick="toggleEditorTheme()" title="Toggle Light/Dark Editor Background">🌓 Theme</button>
        </div>
      `}

      <textarea id="fs-editor-textarea" ${isEditable ? '' : 'readonly'} onkeydown="handleEditorKeyDown(event)" class="code-editor-textarea" style="width:100%; height:370px; font-family:'Consolas','Fira Code','Monaco',monospace; font-size:13.5px; line-height:1.6; background-color:#0b1120 !important; color:#f8fafc !important; -webkit-text-fill-color:#f8fafc !important; caret-color:#38bdf8 !important; border:1px solid rgba(56,189,248,0.4) !important; padding:12px; border-radius:6px; resize:vertical; tab-size:2;">${escapeHtml(displayContent)}</textarea>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:14px;">
        <div>
          <a href="${API_BASE}/nodes/${selectedFsNodeId}/fs/download?path=${encodeURIComponent(filePath)}" class="btn btn-secondary" style="font-size:12px; text-decoration:none;">💾 Download File</a>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-secondary" onclick="closeModal()">Close</button>
          ${isEditable ? `<button id="btn-save-fs-file" class="btn btn-primary" onclick="saveFsEditedFile('${escapeHtml(filePath)}')">💾 Save Changes to LittleFS</button>` : ''}
        </div>
      </div>
    `;
  } catch (err) {
    bodyEl.innerHTML = `<div style="color:var(--accent-red); padding:10px;">Error: ${escapeHtml(err.message)}</div>`;
  }
}

function handleEditorKeyDown(e) {
  if (e.key === 'Tab') {
    e.preventDefault();
    const ta = e.target;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    ta.value = ta.value.substring(0, start) + "  " + ta.value.substring(end);
    ta.selectionStart = ta.selectionEnd = start + 2;
  }
}

function formatEditorJson() {
  const ta = document.getElementById('fs-editor-textarea');
  if (!ta) return;
  try {
    const parsed = JSON.parse(ta.value);
    ta.value = JSON.stringify(parsed, null, 2);
    showToast({ title: 'JSON Formatted', message: 'Syntax verified and indented', severity: 'INFO' });
  } catch (err) {
    alert('Invalid JSON syntax: ' + err.message);
  }
}

function toggleEditorTheme() {
  const ta = document.getElementById('fs-editor-textarea') || document.getElementById('config-json-textarea');
  if (!ta) return;
  const isLight = ta.classList.toggle('theme-light');
  if (isLight) {
    ta.style.setProperty('background-color', '#ffffff', 'important');
    ta.style.setProperty('color', '#0f172a', 'important');
    ta.style.setProperty('-webkit-text-fill-color', '#0f172a', 'important');
    ta.style.setProperty('border-color', '#94a3b8', 'important');
    ta.style.setProperty('caret-color', '#0f172a', 'important');
  } else {
    ta.style.setProperty('background-color', '#0b1120', 'important');
    ta.style.setProperty('color', '#f8fafc', 'important');
    ta.style.setProperty('-webkit-text-fill-color', '#f8fafc', 'important');
    ta.style.setProperty('border-color', 'rgba(56, 189, 248, 0.4)', 'important');
    ta.style.setProperty('caret-color', '#38bdf8', 'important');
  }
}

async function saveFsEditedFile(filePath) {
  const ta = document.getElementById('fs-editor-textarea');
  const btn = document.getElementById('btn-save-fs-file');
  if (!ta) return;

  const content = ta.value;

  if (filePath.toLowerCase().endsWith('.json')) {
    try {
      JSON.parse(content);
    } catch (err) {
      alert('Cannot save invalid JSON: ' + err.message);
      return;
    }
  }

  const oldText = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '💾 Saving to LittleFS...'; }

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs/save-content`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: filePath, content })
    });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Saved to LittleFS', message: `Successfully saved '${filePath}' (${data.size} bytes)`, severity: 'SUCCESS' });
      closeModal();
      refreshLittlefsList();
    } else {
      alert('Save failed: ' + data.error);
    }
  } catch (err) {
    alert('Save error: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = oldText; }
  }
}

async function refreshLittlefsList() {
  const detailsEl = document.getElementById('littlefs-details-container');
  if (!detailsEl || !selectedFsNodeId) return;

  detailsEl.innerHTML = `<div style="text-align: center; padding: 30px; color: var(--text-secondary);">Reading filesystem structure from node...</div>`;

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs`);
    const data = await res.json();

    if (!data.success) {
      if (data.unsupported) {
        detailsEl.innerHTML = `
          <div class="metric-card" style="border-left: 4px solid var(--accent-amber); padding: 24px;">
            <div style="display: flex; align-items: flex-start; gap: 14px;">
              <span style="font-size: 30px;">⚠️</span>
              <div style="flex: 1;">
                <h3 style="color: var(--accent-amber); margin: 0 0 8px 0; font-size: 16px;">LittleFS Partition Not Supported on This Device</h3>
                <p style="color: var(--text-secondary); margin: 0 0 12px 0; font-size: 13.5px; line-height: 1.5;">
                  ${escapeHtml(data.error || 'This device uses a minimal partition scheme without a LittleFS web file manager.')}
                </p>
                <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--border-color); border-radius: 6px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: var(--text-muted);">
                  <strong>Hardware Note:</strong> Microcontrollers with 1MB flash (e.g. ESP8266 ESP-01 / ESP-01S) allocate flash exclusively to the application sketch and OTA buffer. LittleFS file browsing and asset hosting are available on devices with 4MB+ flash (such as ESP-12E/F NodeMCU or ESP32).
                </div>
                <button class="btn btn-primary" onclick="switchToFirstSupportedFsNode()">
                  🔄 Switch to NodeMCU (4MB) with LittleFS
                </button>
              </div>
            </div>
          </div>
        `;
        return;
      }

      detailsEl.innerHTML = `
        <div class="metric-card" style="border-left: 4px solid var(--accent-red); padding: 24px;">
          <div style="display: flex; align-items: flex-start; gap: 14px;">
            <span style="font-size: 32px;">🔴</span>
            <div style="flex: 1;">
              <h3 style="color: var(--accent-red); margin: 0 0 8px 0; font-size: 16px;">Node Offline — Filesystem Explorer Unavailable</h3>
              <p style="color: var(--text-secondary); margin: 0 0 12px 0; font-size: 13.5px; line-height: 1.5;">
                ${escapeHtml(data.error || 'The target microcontroller is currently offline or unreachable. LittleFS filesystem explorer cannot be loaded until the node reconnects.')}
              </p>
              <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--border-color); border-radius: 6px; padding: 12px; font-size: 12.5px; color: var(--text-muted);">
                <strong>Status:</strong> The device is disconnected from the local network. Power on the microcontroller to inspect, upload, or download LittleFS files.
              </div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    currentFsData = data;
    const totalKb = (data.totalBytes / 1024).toFixed(1);
    const usedKb = (data.usedBytes / 1024).toFixed(1);
    const freeKb = (data.freeBytes / 1024).toFixed(1);
    const usedPercent = data.usedPercent || 0;

    let barColor = 'var(--accent-green)';
    if (usedPercent > 80) barColor = 'var(--accent-red)';
    else if (usedPercent > 60) barColor = 'var(--accent-amber)';

    detailsEl.innerHTML = `
      <!-- Storage Metrics Cards -->
      <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-bottom: 20px;">
        <div class="metric-card">
          <div class="metric-label">Total LittleFS Capacity</div>
          <div class="metric-value">${totalKb} KB</div>
          <div class="metric-sub">${data.totalBytes} bytes allocated</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Used Space</div>
          <div class="metric-value" style="color:${barColor}">${usedKb} KB</div>
          <div class="metric-sub">${usedPercent}% of filesystem capacity</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Available Free Space</div>
          <div class="metric-value">${freeKb} KB</div>
          <div class="metric-sub">${data.files.length} active files stored</div>
        </div>
      </div>

      <!-- Capacity Gauge -->
      <div class="metric-card" style="margin-bottom: 20px; padding: 14px 20px;">
        <div style="display: flex; justify-content: space-between; font-size: 12.5px; color: var(--text-secondary); margin-bottom: 6px;">
          <span>Partition Utilization</span>
          <span>${usedKb} KB / ${totalKb} KB (${usedPercent}%)</span>
        </div>
        <div style="height: 10px; background: rgba(255,255,255,0.06); border-radius: 6px; overflow: hidden;">
          <div style="height: 100%; width: ${usedPercent}%; background: ${barColor}; border-radius: 6px; transition: width 0.3s ease;"></div>
        </div>
      </div>

      <!-- Files Table -->
      <div class="metric-card" style="padding: 0; overflow-x: auto;">
        <div style="padding: 16px 20px; border-bottom: 1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
          <h3 style="font-size: 15px;">Filesystem Files (${data.files.length})</h3>
          <span style="font-size: 12px; color: var(--text-muted);">Root: /</span>
        </div>
        <table class="table" style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
              <th style="padding: 12px 18px;">File Name & Path</th>
              <th style="padding: 12px 18px;">File Size</th>
              <th style="padding: 12px 18px; text-align: right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${data.files.length === 0 ? '<tr><td colspan="3" style="text-align: center; color: var(--text-muted); padding: 30px;">LittleFS filesystem is empty.</td></tr>' : ''}
            ${data.files.map(f => `
              <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px 18px;">
                  <span style="margin-right: 8px;">📄</span>
                  <strong>${escapeHtml(f.path)}</strong>
                </td>
                <td style="padding: 12px 18px; font-size: 13px; color: var(--text-secondary);">
                  ${(f.size / 1024).toFixed(2)} KB (${f.size} B)
                </td>
                <td style="padding: 12px 18px; text-align: right;">
                  <div style="display: inline-flex; gap: 6px;">
                    <button class="btn btn-secondary" style="padding: 4px 10px; font-size: 12px;" onclick="viewFsFile('${escapeHtml(f.path)}')">👁️ View</button>
                    <a href="${API_BASE}/nodes/${selectedFsNodeId}/fs/download?path=${encodeURIComponent(f.path)}" download="${escapeHtml(f.name)}" class="btn btn-secondary" style="padding: 4px 10px; font-size: 12px; text-decoration: none;">Download</a>
                    <button class="btn btn-secondary" style="padding: 4px 10px; font-size: 12px;" onclick="openRenameFsModal('${escapeHtml(f.path)}')">Rename</button>
                    <button class="btn btn-danger" style="padding: 4px 10px; font-size: 12px;" onclick="deleteFsFile('${escapeHtml(f.path)}')">Delete</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    detailsEl.innerHTML = `<div class="metric-card" style="color:var(--accent-red);">Error: ${escapeHtml(err.message)}</div>`;
  }
}

function openUploadFsModal() {
  openModal(`
    <div class="modal-card" style="max-width: 440px;">
      <div class="modal-header">
        <h3>Upload File to LittleFS</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleFsUploadSubmit(event)" style="padding: 16px 0;">
        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Target Directory</label>
          <input type="text" id="fs-upload-dir" value="/" class="input-field" style="width:100%;">
        </div>
        <div style="margin-bottom: 16px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Choose File</label>
          <input type="file" id="fs-upload-file" required class="input-field" style="width:100%;">
        </div>
        <div id="fs-upload-status" style="display:none; font-size:12.5px; margin-bottom:12px;"></div>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" id="fs-upload-btn" class="btn btn-primary">Upload</button>
        </div>
      </form>
    </div>
  `);
}

async function handleFsUploadSubmit(e) {
  e.preventDefault();
  const fileInput = document.getElementById('fs-upload-file');
  const dir = document.getElementById('fs-upload-dir').value.trim();
  const statusEl = document.getElementById('fs-upload-status');
  const btn = document.getElementById('fs-upload-btn');

  if (!fileInput.files || fileInput.files.length === 0) return;
  const file = fileInput.files[0];

  const formData = new FormData();
  formData.append('file', file);
  formData.append('dir', dir);

  btn.disabled = true;
  statusEl.style.display = 'block';
  statusEl.style.color = 'var(--text-secondary)';
  statusEl.textContent = 'Streaming file to node LittleFS...';

  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast({ title: 'Uploaded to LittleFS', message: `Successfully uploaded '${data.path}'`, severity: 'SUCCESS' });
      refreshLittlefsList();
    } else {
      statusEl.style.color = 'var(--accent-red)';
      statusEl.textContent = 'Upload failed: ' + data.error;
      btn.disabled = false;
    }
  } catch (err) {
    statusEl.style.color = 'var(--accent-red)';
    statusEl.textContent = 'Network error: ' + err.message;
    btn.disabled = false;
  }
}

function openRenameFsModal(oldPath) {
  openModal(`
    <div class="modal-card" style="max-width: 420px;">
      <div class="modal-header">
        <h3>Rename File</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleFsRenameSubmit(event, '${escapeHtml(oldPath)}')" style="padding: 16px 0;">
        <div style="margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Current Path</label>
          <input type="text" value="${escapeHtml(oldPath)}" disabled class="input-field" style="width:100%;">
        </div>
        <div style="margin-bottom: 16px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">New Path</label>
          <input type="text" id="fs-rename-new" value="${escapeHtml(oldPath)}" required class="input-field" style="width:100%;">
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Rename</button>
        </div>
      </form>
    </div>
  `);
}

async function handleFsRenameSubmit(e, oldPath) {
  e.preventDefault();
  const newPath = document.getElementById('fs-rename-new').value.trim();
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs/rename`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPath, newPath })
    });
    const data = await res.json();
    if (data.success) {
      closeModal();
      showToast({ title: 'File Renamed', message: `Renamed to '${newPath}'`, severity: 'SUCCESS' });
      refreshLittlefsList();
    } else {
      alert('Rename failed: ' + data.error);
    }
  } catch (err) {
    alert('Server error: ' + err.message);
  }
}

async function deleteFsFile(filePath) {
  if (!confirm(`Are you sure you want to permanently delete '${filePath}' from LittleFS?`)) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: filePath })
    });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Deleted from LittleFS', message: `Deleted '${filePath}'`, severity: 'WARNING' });
      refreshLittlefsList();
    } else {
      alert('Delete failed: ' + data.error);
    }
  } catch (err) {
    alert('Server error: ' + err.message);
  }
}

async function triggerLittlefsBackup() {
  if (!confirm('Create a complete LittleFS backup archive on the master server?')) return;
  showToast({ title: 'Creating Backup', message: 'Downloading files & calculating SHA-256 manifest...', severity: 'INFO' });
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs/backup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backupType: 'MANUAL' })
    });
    const data = await res.json();
    if (data.success) {
      showToast({ title: 'Backup Complete', message: `Archived ${data.fileCount} files (${(data.totalBytes/1024).toFixed(1)} KB)`, severity: 'SUCCESS' });
    } else {
      alert('Backup failed: ' + data.error);
    }
  } catch (err) {
    alert('Backup error: ' + err.message);
  }
}

async function openFsBackupsHistoryModal() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/nodes/${selectedFsNodeId}/fs/backups`);
    const data = await res.json();
    const backups = data.backups || [];

    const rows = backups.map(b => `
      <tr style="border-bottom: 1px solid var(--border-color);">
        <td style="padding: 10px 12px; font-size:12px;">${new Date(b.created_at).toLocaleString()}</td>
        <td style="padding: 10px 12px;"><span class="status-badge badge-sync">${b.backup_type}</span></td>
        <td style="padding: 10px 12px;">${b.file_count} files</td>
        <td style="padding: 10px 12px; font-size:12px;">${(b.total_bytes / 1024).toFixed(1)} KB</td>
        <td style="padding: 10px 12px; font-family:monospace; font-size:11px;">${(b.sha256_checksum || '').substring(0, 10)}...</td>
      </tr>
    `).join('');

    openModal(`
      <div class="modal-card" style="max-width: 600px;">
        <div class="modal-header">
          <h3>LittleFS Backup Archives</h3>
          <button class="modal-close-btn" onclick="closeModal()">&times;</button>
        </div>
        <div style="padding: 14px 0;">
          <table class="table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
                <th style="padding: 8px 12px;">Timestamp</th>
                <th style="padding: 8px 12px;">Type</th>
                <th style="padding: 8px 12px;">Files</th>
                <th style="padding: 8px 12px;">Size</th>
                <th style="padding: 8px 12px;">Checksum</th>
              </tr>
            </thead>
            <tbody>
              ${backups.length === 0 ? '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No LittleFS backups created yet.</td></tr>' : rows}
            </tbody>
          </table>
        </div>
      </div>
    `);
  } catch (err) {
    alert('Error fetching backups: ' + err.message);
  }
}

// ==============================================================================


export {
  deleteFsFile,
  formatEditorJson,
  handleEditorKeyDown,
  handleFsRenameSubmit,
  handleFsUploadSubmit,
  handleLittlefsNodeChange,
  loadLittlefs,
  openFsBackupsHistoryModal,
  openRenameFsModal,
  openUploadFsModal,
  refreshLittlefsList,
  saveFsEditedFile,
  switchToFirstSupportedFsNode,
  toggleEditorTheme,
  triggerLittlefsBackup,
  triggerLittlefsLiveSync,
  viewFsFile
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    deleteFsFile,
  formatEditorJson,
  handleEditorKeyDown,
  handleFsRenameSubmit,
  handleFsUploadSubmit,
  handleLittlefsNodeChange,
  loadLittlefs,
  openFsBackupsHistoryModal,
  openRenameFsModal,
  openUploadFsModal,
  refreshLittlefsList,
  saveFsEditedFile,
  switchToFirstSupportedFsNode,
  toggleEditorTheme,
  triggerLittlefsBackup,
  triggerLittlefsLiveSync,
  viewFsFile
  });
}

