/**
 * Shared Modal Dialog Utilities
 */
export function openModal(htmlContent) {
  let overlay = document.getElementById('global-modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'global-modal-overlay';
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = htmlContent;
  overlay.style.display = 'flex';
}

export function closeModal() {
  const overlay = document.getElementById('global-modal-overlay');
  if (overlay) overlay.style.display = 'none';
  const appModal = document.getElementById('app-modal-container');
  if (appModal) appModal.innerHTML = '';
}

export function closeAppModal() {
  closeModal();
}

if (typeof window !== 'undefined') {
  window.openModal = openModal;
  window.closeModal = closeModal;
  window.closeAppModal = closeAppModal;
}
