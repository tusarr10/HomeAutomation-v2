/**
 * SmartHome Management Platform - Main Application Entry Point
 * Modular Architecture (Clean ES Modules)
 */

// Core
import { API_BASE } from './core/config.js';
import { state } from './core/state.js';
import { eventBus } from './core/event-bus.js';
import { setupFetchInterceptor, fetchWithAuth } from './api/http-client.js';
import { initAppLifecycle, toggleMobileSidebar, switchView, setupNavigation, loadCurrentView } from './core/lifecycle.js';

// Shared
import { escapeHtml, formatBytes, formatUptime, formatPinBadge, timeAgo } from './shared/formatters.js';
import { $, $$, setElementText, setElementHtml, setElementDisplay } from './shared/dom.js';
import { openModal, closeModal, closeAppModal } from './shared/modal.js';
import { showToast, checkUnreadNotifications, setNotificationBadges, updateNotificationBadges } from './shared/toast.js';

// Services
import * as AuthService from './services/auth.service.js';
import * as WsService from './services/websocket.service.js';
import * as RealtimeService from './services/realtime.service.js';

// Features
import * as Dashboard from './features/dashboard/dashboard.js';
import * as Devices from './features/devices/devices.js';
import * as Relays from './features/relays/relays.js';
import * as RoomsHomes from './features/rooms-homes/rooms-homes.js';
import { bindHomeControlGlobals } from './features/rooms-homes/home-control.js';
import { bindScenesGlobals } from './features/scenes/scenes.js';
import { bindTasksGlobals } from './features/tasks/tasks.js';
import * as Sensors from './features/sensors/sensors.js';
import * as Automation from './features/automation/automation.js';
import * as Firmware from './features/firmware/firmware.js';
import * as Telemetry from './features/telemetry/telemetry.js';
import * as Events from './features/events/events.js';
import * as Notifications from './features/notifications/notifications.js';
import * as Network from './features/network/network.js';
import * as Users from './features/users/users.js';
import * as Littlefs from './features/littlefs/littlefs.js';
import * as ConfigSync from './features/config-sync/config-sync.js';
import * as Commands from './features/commands/commands.js';
import * as Database from './features/database/database.js';
import * as Settings from './features/settings/settings.js';
import * as Logs from './features/logs/logs.js';
import * as Breaker from './features/breaker/breaker.js';
import * as Solar from './features/solar/solar.js';
import * as SystemApi from './features/system-api/system-api.js';

// Compatibility Layer
import { bindLegacyGlobals } from './compatibility/legacy-globals.js';

// Setup transparent fetch interceptor
setupFetchInterceptor();

// Bind legacy window globals
bindLegacyGlobals();
bindHomeControlGlobals();
bindScenesGlobals();
bindTasksGlobals();

// Initialize application on DOM ready
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAppLifecycle);
  } else {
    initAppLifecycle();
  }
}

export {
  API_BASE,
  state,
  eventBus,
  fetchWithAuth,
  showToast,
  openModal,
  closeModal,
  switchView,
  loadCurrentView,
  initAppLifecycle
};
