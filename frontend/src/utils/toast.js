// Purpose: Tiny toast bus (ADDED utility). Any page can call showToast('Saved', 'success');
// ToastContainer (components/common/Toast.jsx, mounted in MainLayout) renders the messages.
// Connects to: Toast.jsx, pages that perform mutations.
let nextId = 1;

export function showToast(message, type = 'success') {
  const detail = { id: nextId++, message, type, at: Date.now() };
  window.dispatchEvent(new CustomEvent('vigilant-toast', { detail }));
}
