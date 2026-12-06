/**
 * Core Application Lifecycle & Router
 */
import { state } from './state.js';
import { checkCurrentUser, showLoginScreen, hideLoginScreen } from '../services/auth.service.js';
import { initWebSocket } from '../services/websocket.service.js';
import { checkUnreadNotifications } from '../shared/toast.js';
import { fetchWithAuth } from '../api/http-client.js';
import { API_BASE } from './config.js';

// Feature Loaders
import { loadOverview, updateOverviewTelemetrySilently } from '../features/dashboard/dashboard.js';
import { loadNodes } from '../features/devices/devices.js';
import { loadRelays } from '../features/relays/relays.js';
import { loadRoomsAndHomes } from '../features/rooms-homes/rooms-homes.js';
import { loadSensors } from '../features/sensors/sensors.js';
import { loadBreakerView, updateBreakerDom } from '../features/breaker/breaker.js';
import { loadAutomation } from '../features/automation/automation.js';
import { loadFirmware } from '../features/firmware/firmware.js';
import { loadTelemetry } from '../features/telemetry/telemetry.js';
import { loadEvents } from '../features/events/events.js';
import { loadNotifications } from '../features/notifications/notifications.js';
import { loadNetwork } from '../features/network/network.js';
import { loadLittlefs } from '../features/littlefs/littlefs.js';
import { loadConfigSync } from '../features/config-sync/config-sync.js';
import { loadCommands } from '../features/commands/commands.js';
import { loadUsers } from '../features/users/users.js';
import { loadDatabase } from '../features/database/database.js';
import { loadSettings } from '../features/settings/settings.js';
import { loadLogs } from '../features/logs/logs.js';
import { loadSystemApiHub } from '../features/system-api/system-api.js';

function toggleMobileSidebar(force) {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar) return;
  const shouldOpen = force !== undefined ? force : !sidebar.classList.contains('mobile-open');
  if (shouldOpen) {
    sidebar.classList.add('mobile-open');
    if (backdrop) backdrop.classList.add('active');
  } else {
    sidebar.classList.remove('mobile-open');
    if (backdrop) backdrop.classList.remove('active');
  }
}

window.addEventListener('resize', () => {
  if (window.innerWidth > 992) {
    toggleMobileSidebar(false);
  }
});

/** Extract the display title from a sidebar nav item without picking trailing status/count badges. */
function getNavItemTitle(item) {
  const titleEl = item.querySelector("span:not(.nav-icon):not(.status-badge)") || item.querySelector("span:last-child");
  return titleEl ? titleEl.textContent : "";
}

function switchView(view) {
  if (!currentUser) {
    showLoginScreen();
    return;
  }
  // Auto close mobile drawer when user navigates
  toggleMobileSidebar(false);
  const item = document.querySelector(`.nav-item[data-view="${view}"]`);
  if (item) {
    document.querySelectorAll(".nav-item").forEach(i => i.classList.remove("active"));
    item.classList.add("active");
    currentView = view;
    document.getElementById("view-title").textContent = getNavItemTitle(item);
    loadCurrentView();
  }
}

function setupNavigation() {
  document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", e => {
      e.preventDefault();
      // Auto close mobile drawer when any navigation item is tapped
      toggleMobileSidebar(false);
      if (!currentUser) {
        showLoginScreen();
        return;
      }
      document.querySelectorAll(".nav-item").forEach(i => i.classList.remove("active"));
      item.classList.add("active");
      currentView = item.dataset.view;
      document.getElementById("view-title").textContent = getNavItemTitle(item);
      loadCurrentView();
    });
  });
}

function loadCurrentView() {
  if (!currentUser) {
    showLoginScreen();
    return;
  }
  const container = document.getElementById("content-area");
  if (!container.firstElementChild) {
    container.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--text-secondary);"><span class="pulse-dot"></span> Loading ${currentView}...</div>`;
  }

  switch (currentView) {
    case "overview": loadOverview(); break;
    case "nodes": loadNodes(); break;
    case "relays": loadRelays(); break;
    case "rooms-homes": loadRoomsAndHomes(); break;
    case "sensors": loadSensors(); break;
    case "breaker": loadBreakerView(); break;
    case "automation": loadAutomation(); break;
    case "firmware": loadFirmware(); break;
    case "telemetry": loadTelemetry(); break;
    case "events": loadEvents(); break;
    case "notifications": loadNotifications(); break;
    case "network": loadNetwork(); break;
    case "littlefs": loadLittlefs(); break;
    case "config-sync": loadConfigSync(); break;
    case "commands": loadCommands(); break;
    case "users": loadUsers(); break;
    case "database": loadDatabase(); break;
    case "settings": loadSettings(); break;
    case "logs": loadLogs(); break;
    case "system-api":
    case "system": loadSystemApiHub(); break;
    default: loadOverview();
  }
}

function initAppLifecycle() {
  setupNavigation();
  const netEl = document.getElementById('topbar-net-ip');
  if (netEl && typeof window !== 'undefined' && window.location.hostname) {
    netEl.textContent = window.location.hostname;
  }

  checkCurrentUser().then(isAuthenticated => {
    if (isAuthenticated) {
      hideLoginScreen();
      initWebSocket();
      checkUnreadNotifications();
      loadCurrentView();
    } else {
      showLoginScreen();
    }
  });

  setInterval(() => {
    if (state.currentUser && typeof window.refreshActiveMetrics === 'function') {
      window.refreshActiveMetrics();
    }
  }, 10000);

  setInterval(() => {
    if (state.currentUser) {
      checkUnreadNotifications();
    }
  }, 25000);

  // Adaptive poller for live breaker & overview telemetry
  let pollerTicks = 0;
  setInterval(() => {
    if (!state.currentUser) return;
    pollerTicks++;
    const isWsOpen = state.ws && state.ws.readyState === WebSocket.OPEN;
    // When WebSocket is active, poll every 10s (every 5 ticks of 2s timer).
    // When WS is disconnected, poll every 2s (every tick) as fallback.
    if (isWsOpen && (pollerTicks % 5 !== 0)) {
      return;
    }
    if (state.currentView === "overview") {
      if (typeof updateOverviewTelemetrySilently === 'function') {
        updateOverviewTelemetrySilently();
      }
    } else if (state.currentView === "breaker") {
      fetchWithAuth(`${API_BASE}/breaker/status`)
        .then(r => r.json())
        .then(d => {
          if (d && d.success && typeof updateBreakerDom === 'function') {
            updateBreakerDom(d);
          }
        })
        .catch(() => {});
    }
  }, 2000);
}


export {
  toggleMobileSidebar,
  switchView,
  setupNavigation,
  loadCurrentView,
  initAppLifecycle
};

if (typeof window !== 'undefined') {
  Object.assign(window, {
    toggleMobileSidebar,
  switchView,
  setupNavigation,
  loadCurrentView,
  initAppLifecycle
  });
}

