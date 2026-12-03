/**
 * Transparent Fetch Interceptor & Authenticated HTTP Client
 */
import { state, setAuthToken, setCurrentUser } from '../core/state.js';
import { showToast } from '../shared/toast.js';
import { closeModal } from '../shared/modal.js';
import { eventBus } from '../core/event-bus.js';

let isInterceptorInstalled = false;

export function setupFetchInterceptor() {
  if (isInterceptorInstalled || typeof window === 'undefined') return;
  const nativeFetch = window.fetch;

  window.fetch = async function(resource, init = {}) {
    init = init || {};
    const urlStr = typeof resource === 'string' ? resource : (resource && resource.url ? resource.url : '');
    const token = state.authToken;

    if (token && (urlStr.includes('/api/') || urlStr.startsWith('/api'))) {
      if (!init.headers) {
        init.headers = { 'Authorization': `Bearer ${token}` };
      } else if (typeof Headers !== 'undefined' && init.headers instanceof Headers) {
        if (!init.headers.has('Authorization')) {
          init.headers.set('Authorization', `Bearer ${token}`);
        }
      } else if (Array.isArray(init.headers)) {
        if (!init.headers.some(([k]) => k.toLowerCase() === 'authorization')) {
          init.headers.push(['Authorization', `Bearer ${token}`]);
        }
      } else {
        if (!init.headers['Authorization'] && !init.headers['authorization']) {
          init.headers['Authorization'] = `Bearer ${token}`;
        }
      }
    }

    let res = await nativeFetch(resource, init);

    if (res.status === 401 && !urlStr.includes('/auth/login')) {
      if (state.authToken || state.currentUser) {
        setAuthToken('');
        setCurrentUser(null);
        if (state.ws) {
          try { state.ws.close(); } catch {}
          state.ws = null;
        }
        closeModal();
        if (typeof window.updateTopbarUserBadge === 'function') window.updateTopbarUserBadge();
        if (typeof window.showLoginScreen === 'function') window.showLoginScreen();
        eventBus.emit('auth:unauthorized');
        showToast({ title: 'Session Expired', message: 'Please sign in to continue.', severity: 'WARNING' });
      }
    }

    return res;
  };
  isInterceptorInstalled = true;
}

export async function fetchWithAuth(url, options = {}) {
  return window.fetch(url, options);
}
