/**
 * Central Reactive Application State Store
 */
import { eventBus } from './event-bus.js';

export const state = {
  authToken: (typeof localStorage !== 'undefined' ? localStorage.getItem('smarthome_token') : '') || '',
  currentUser: null,
  currentView: 'overview',
  ws: null,
  fleetData: {
    nodes: [],
    relays: [],
    sensors: [],
    rules: [],
    firmware: [],
    events: [],
    overview: {}
  },
  dashFleetRelays: [],
  dashFleetNodes: [],
  dashFleetHomes: [],
  cachedHomes: [],
  cachedRooms: [],
  cachedHomesList: [],
  cachedRoomsList: [],
  cachedRelaysList: [],
  activeViewingRoomId: null,
  capturedIrData: null,
  selectedFsNodeId: null,
  unreadNotifCount: 0,
};

export function getAuthToken() {
  return state.authToken;
}

export function setAuthToken(token) {
  state.authToken = token || '';
  if (typeof localStorage !== 'undefined') {
    if (token) {
      localStorage.setItem('smarthome_token', token);
    } else {
      localStorage.removeItem('smarthome_token');
    }
  }
  eventBus.emit('auth:token-changed', state.authToken);
}

export function getCurrentUser() {
  return state.currentUser;
}

export function setCurrentUser(user) {
  state.currentUser = user || null;
  eventBus.emit('auth:user-changed', state.currentUser);
}

export function getCurrentView() {
  return state.currentView;
}

export function setCurrentView(view) {
  state.currentView = view;
  eventBus.emit('view:changed', view);
}

export default state;
