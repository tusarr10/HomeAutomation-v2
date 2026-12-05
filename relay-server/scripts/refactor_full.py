import os
import re

base_js = 'relay-server/web/js'
os.makedirs(base_js, exist_ok=True)

with open('relay-server/web/assets/app.js', 'r', encoding='utf-8', errors='ignore') as f:
    text = f.read()

print(f'Read {len(text)} characters from assets/app.js')

def get_chunk(s_kw, e_kw):
    s_idx = text.find(s_kw)
    if s_idx == -1:
        raise ValueError(f'Start marker not found: {s_kw}')
    # Always snap to the beginning of the line
    line_start = text.rfind('\n', 0, s_idx)
    if line_start != -1:
        s_idx = line_start + 1

    if e_kw is not None:
        e_idx = text.find(e_kw, s_idx)
        if e_idx == -1:
            raise ValueError(f'End marker not found: {e_kw}')
        line_start_end = text.rfind('\n', 0, e_idx)
        if line_start_end != -1:
            e_idx = line_start_end + 1
        return text[s_idx:e_idx].strip()
    else:
        return text[s_idx:].strip()

def extract_funcs_from_text(chunk_text):
    return sorted(list(set(re.findall(r'^(?:async\s+)?function\s+([a-zA-Z0-9_$]+)\s*\(', chunk_text, re.MULTILINE))))

def make_export_block(funcs):
    if not funcs:
        return ''
    f_list = ',\n  '.join(funcs)
    return f'''
export {{
  {f_list}
}};

if (typeof window !== 'undefined') {{
  Object.assign(window, {{
    {f_list}
  }});
}}
'''

# 1. core/lifecycle.js
nav1_code = get_chunk('function toggleMobileSidebar(force)', '// --- HELPER UTILITIES ---')
nav2_code = get_chunk('function setupNavigation()', '// --- WEBSOCKET REALTIME ENGINE ---')

lifecycle_content = f'''/**
 * Core Application Lifecycle & Router
 */
import {{ state }} from './state.js';
import {{ checkCurrentUser, showLoginScreen, hideLoginScreen }} from '../services/auth.service.js';
import {{ initWebSocket }} from '../services/websocket.service.js';
import {{ checkUnreadNotifications }} from '../shared/toast.js';
import {{ fetchWithAuth }} from '../api/http-client.js';
import {{ API_BASE }} from './config.js';

// Feature Loaders
import {{ loadOverview, updateOverviewTelemetrySilently }} from '../features/dashboard/dashboard.js';
import {{ loadNodes }} from '../features/devices/devices.js';
import {{ loadRelays }} from '../features/relays/relays.js';
import {{ loadRoomsAndHomes }} from '../features/rooms-homes/rooms-homes.js';
import {{ loadSensors }} from '../features/sensors/sensors.js';
import {{ loadBreakerView, updateBreakerDom }} from '../features/breaker/breaker.js';
import {{ loadAutomation }} from '../features/automation/automation.js';
import {{ loadFirmware }} from '../features/firmware/firmware.js';
import {{ loadTelemetry }} from '../features/telemetry/telemetry.js';
import {{ loadEvents }} from '../features/events/events.js';
import {{ loadNotifications }} from '../features/notifications/notifications.js';
import {{ loadNetwork }} from '../features/network/network.js';
import {{ loadLittlefs }} from '../features/littlefs/littlefs.js';
import {{ loadConfigSync }} from '../features/config-sync/config-sync.js';
import {{ loadCommands }} from '../features/commands/commands.js';
import {{ loadUsers }} from '../features/users/users.js';
import {{ loadDatabase }} from '../features/database/database.js';
import {{ loadSettings }} from '../features/settings/settings.js';
import {{ loadLogs }} from '../features/logs/logs.js';
import {{ loadSystemApiHub }} from '../features/system-api/system-api.js';

{nav1_code}

{nav2_code}

function initAppLifecycle() {{
  setupNavigation();
  const netEl = document.getElementById('topbar-net-ip');
  if (netEl && typeof window !== 'undefined' && window.location.hostname) {{
    netEl.textContent = window.location.hostname;
  }}

  checkCurrentUser().then(isAuthenticated => {{
    if (isAuthenticated) {{
      hideLoginScreen();
      initWebSocket();
      checkUnreadNotifications();
      loadCurrentView();
    }} else {{
      showLoginScreen();
    }}
  }});

  setInterval(() => {{
    if (state.currentUser && typeof window.refreshActiveMetrics === 'function') {{
      window.refreshActiveMetrics();
    }}
  }}, 10000);

  setInterval(() => {{
    if (state.currentUser) {{
      checkUnreadNotifications();
    }}
  }}, 25000);

  // Adaptive poller for live breaker & overview telemetry
  let pollerTicks = 0;
  setInterval(() => {{
    if (!state.currentUser) return;
    pollerTicks++;
    const isWsOpen = state.ws && state.ws.readyState === WebSocket.OPEN;
    // When WebSocket is active, poll every 10s (every 5 ticks of 2s timer).
    // When WS is disconnected, poll every 2s (every tick) as fallback.
    if (isWsOpen && (pollerTicks % 5 !== 0)) {{
      return;
    }}
    if (state.currentView === "overview") {{
      if (typeof updateOverviewTelemetrySilently === 'function') {{
        updateOverviewTelemetrySilently();
      }}
    }} else if (state.currentView === "breaker") {{
      fetchWithAuth(`${{API_BASE}}/breaker/status`)
        .then(r => r.json())
        .then(d => {{
          if (d && d.success && typeof updateBreakerDom === 'function') {{
            updateBreakerDom(d);
          }}
        }})
        .catch(() => {{}});
    }}
  }}, 2000);
}}

{make_export_block(['toggleMobileSidebar', 'switchView', 'setupNavigation', 'loadCurrentView', 'initAppLifecycle'])}
'''
with open(os.path.join(base_js, 'core', 'lifecycle.js'), 'w', encoding='utf-8') as f:
    f.write(lifecycle_content)
print('Wrote core/lifecycle.js')

# 2. services/auth.service.js
auth_code = get_chunk('async function checkCurrentUser()', 'function toggleMobileSidebar(force)')
auth_funcs = extract_funcs_from_text(auth_code)
auth_content = f'''/**
 * Authentication Service & User Session Management
 */
import {{ state, setAuthToken, setCurrentUser }} from '../core/state.js';
import {{ API_BASE }} from '../core/config.js';
import {{ fetchWithAuth }} from '../api/http-client.js';
import {{ showToast, checkUnreadNotifications }} from '../shared/toast.js';
import {{ openModal, closeModal }} from '../shared/modal.js';
import {{ escapeHtml }} from '../shared/formatters.js';

{auth_code}

{make_export_block(auth_funcs)}
'''
with open(os.path.join(base_js, 'services', 'auth.service.js'), 'w', encoding='utf-8') as f:
    f.write(auth_content)
print('Wrote services/auth.service.js')

# 3. services/websocket.service.js
ws_code = get_chunk('// --- WEBSOCKET REALTIME ENGINE ---', '// --- MODAL UTILITIES ---')
ws_funcs = extract_funcs_from_text(ws_code)
ws_content = f'''/**
 * WebSocket Realtime Engine & Live Event Dispatcher
 */
import {{ state }} from '../core/state.js';
import {{ API_BASE }} from '../core/config.js';
import {{ showToast, updateNotificationBadges }} from '../shared/toast.js';

{ws_code}

{make_export_block(ws_funcs)}
'''
with open(os.path.join(base_js, 'services', 'websocket.service.js'), 'w', encoding='utf-8') as f:
    f.write(ws_content)
print('Wrote services/websocket.service.js')

# 4. services/realtime.service.js
realtime_code = get_chunk('function handleRealtimeIrEvent', '// --- 1. OVERVIEW / RELAY SERVER DASHBOARD')
realtime_funcs = extract_funcs_from_text(realtime_code)
realtime_content = f'''/**
 * Realtime IR & Telemetry Listeners
 */
import {{ state }} from '../core/state.js';
import {{ showToast }} from '../shared/toast.js';
import {{ escapeHtml }} from '../shared/formatters.js';

{realtime_code}

{make_export_block(realtime_funcs)}
'''
with open(os.path.join(base_js, 'services', 'realtime.service.js'), 'w', encoding='utf-8') as f:
    f.write(realtime_content)
print('Wrote services/realtime.service.js')

# 5. Features
features_config = [
    ('dashboard', 'dashboard', '// --- 1. OVERVIEW / RELAY SERVER DASHBOARD', '// --- 2. HOME-CENTRIC NODE MANAGEMENT'),
    ('devices', 'devices', '// --- 2. HOME-CENTRIC NODE MANAGEMENT', 'VIEW ②: RELAYS & I/O'),
    ('relays', 'relays', 'VIEW ②: RELAYS & I/O', 'VIEW ③ & ④: ROOMS & HOMES MANAGEMENT'),
    ('rooms-homes', 'rooms-homes', 'VIEW ③ & ④: ROOMS & HOMES MANAGEMENT', 'VIEW ⑤ & ⑥: AUTOMATION & RULE EDITOR'),
    ('sensors', 'sensors', '// --- 4. SENSORS & TELEMETRY MODULE ---', '// --- 5. AUTOMATION UTILITIES ---'),
    ('telemetry', 'telemetry', '// --- 7. TELEMETRY (FIXED & LIVE STREAMING) ---', '// --- 8. EVENTS ---'),
    ('events', 'events', '// --- 8. EVENTS ---', '// --- 9. NOTIFICATIONS ---'),
    ('notifications', 'notifications', '// --- 9. NOTIFICATIONS ---', '// --- 10. NETWORK ---'),
    ('network', 'network', '// --- 10. NETWORK ---', '11. RBAC & USER ADMINISTRATION CONSOLE'),
    ('users', 'users', '11. RBAC & USER ADMINISTRATION CONSOLE', '12. LITTLEFS FILESYSTEM MANAGER VIEW'),
    ('littlefs', 'littlefs', '12. LITTLEFS FILESYSTEM MANAGER VIEW', '13. DEVICE CONFIGURATION & SYNCHRONIZATION ENGINE VIEW'),
    ('config-sync', 'config-sync', '13. DEVICE CONFIGURATION & SYNCHRONIZATION ENGINE VIEW', '14. DEVICE COMMAND CENTER & ACKNOWLEDGEMENT TRACKER VIEW'),
    ('commands', 'commands', '14. DEVICE COMMAND CENTER & ACKNOWLEDGEMENT TRACKER VIEW', '// --- 12. DATABASE ---'),
    ('database', 'database', '// --- 12. DATABASE ---', '// --- 13. SETTINGS & AUTO-SYNC POLLER ---'),
    ('settings', 'settings', '// --- 13. SETTINGS & AUTO-SYNC POLLER ---', '// --- 14. LOGS & AUDIT TRAIL ---'),
    ('logs', 'logs', '// --- 14. LOGS & AUDIT TRAIL ---', '// === DEVICE-TYPE HARDWARE ISOLATION & SEPARATION HELPERS ==='),
    ('breaker', 'breaker', '// === SMART CIRCUIT BREAKER (TUYA LAN INTEGRATION) ===', '// 19. SYSTEM ARCHITECTURE & DEVELOPER API TESTING HUB'),
    ('system-api', 'system-api', '// 19. SYSTEM ARCHITECTURE & DEVELOPER API TESTING HUB', None),
]

SHARED_STATE_VARS = [
    'dashFleetRelays',
    'dashFleetNodes',
    'dashFleetHomes',
    'cachedHomes',
    'cachedRooms',
    'cachedHomesList',
    'cachedRoomsList',
    'cachedRelaysList',
    'activeViewingRoomId',
    'capturedIrData',
    'selectedFsNodeId',
]

def bind_shared_state_vars(chunk_text):
    for v in SHARED_STATE_VARS:
        chunk_text = re.sub(
            rf'^let\s+{v}\s*=[^\n]*;',
            f'// Shared via core/state.js & window.{v}',
            chunk_text,
            flags=re.MULTILINE
        )
    return chunk_text

for dir_name, file_name, s_kw, e_kw in features_config:
    f_chunk = bind_shared_state_vars(get_chunk(s_kw, e_kw))
    f_funcs = extract_funcs_from_text(f_chunk)
    file_path = os.path.join(base_js, 'features', dir_name, f'{file_name}.js')
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(f'''/**
 * Feature: {dir_name.upper()}
 */
import {{ state }} from '../../core/state.js';
import {{ API_BASE }} from '../../core/config.js';
import {{ fetchWithAuth }} from '../../api/http-client.js';
import {{ showToast }} from '../../shared/toast.js';
import {{ openModal, closeModal, closeAppModal }} from '../../shared/modal.js';
import {{ escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo }} from '../../shared/formatters.js';

{f_chunk}

{make_export_block(f_funcs)}
''')
    print(f'Wrote features/{dir_name}/{file_name}.js ({len(f_funcs)} functions)')

# Automation (combines parts 1 & 2)
auto_chunk1 = get_chunk('VIEW ⑤ & ⑥: AUTOMATION & RULE EDITOR', '// --- 4. SENSORS & TELEMETRY MODULE ---')
auto_chunk2 = get_chunk('// --- 5. AUTOMATION UTILITIES ---', '// --- 6. FIRMWARE & LONG-TERM SUPPORT (LTS) OTA MANAGEMENT ---')
auto_chunk = f'{auto_chunk1}\n\n{auto_chunk2}'
auto_funcs = extract_funcs_from_text(auto_chunk)
with open(os.path.join(base_js, 'features', 'automation', 'automation.js'), 'w', encoding='utf-8') as f:
    f.write(f'''/**
 * Feature: AUTOMATION & RULE ENGINE
 */
import {{ state }} from '../../core/state.js';
import {{ API_BASE }} from '../../core/config.js';
import {{ fetchWithAuth }} from '../../api/http-client.js';
import {{ showToast }} from '../../shared/toast.js';
import {{ openModal, closeModal, closeAppModal }} from '../../shared/modal.js';
import {{ escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo }} from '../../shared/formatters.js';

{auto_chunk}

{make_export_block(auto_funcs)}
''')
print(f'Wrote features/automation/automation.js ({len(auto_funcs)} functions)')

# Firmware (combines parts 1 & 2)
fw_chunk1 = get_chunk('// --- 6. FIRMWARE & LONG-TERM SUPPORT (LTS) OTA MANAGEMENT ---', '// --- 7. TELEMETRY (FIXED & LIVE STREAMING) ---')
fw_chunk2 = get_chunk('// === DEVICE-TYPE HARDWARE ISOLATION & SEPARATION HELPERS ===', '// === SMART CIRCUIT BREAKER (TUYA LAN INTEGRATION) ===')
fw_chunk = f'{fw_chunk1}\n\n{fw_chunk2}'
fw_funcs = extract_funcs_from_text(fw_chunk)
with open(os.path.join(base_js, 'features', 'firmware', 'firmware.js'), 'w', encoding='utf-8') as f:
    f.write(f'''/**
 * Feature: FIRMWARE & LONG-TERM SUPPORT (LTS) OTA MANAGEMENT
 */
import {{ state }} from '../../core/state.js';
import {{ API_BASE }} from '../../core/config.js';
import {{ fetchWithAuth }} from '../../api/http-client.js';
import {{ showToast }} from '../../shared/toast.js';
import {{ openModal, closeModal, closeAppModal }} from '../../shared/modal.js';
import {{ escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo }} from '../../shared/formatters.js';

{fw_chunk}

{make_export_block(fw_funcs)}
''')
print(f'Wrote features/firmware/firmware.js ({len(fw_funcs)} functions)')

print('All updated modules extracted successfully.')
