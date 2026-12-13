// Purpose: Toast notifications. Listens for 'vigilant-toast' events from utils/toast.js.
// Connects to: MainLayout (mounted once), showToast() calls from pages after mutations.
import { useEffect, useState } from 'react';

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handler = (event) => {
      const toast = event.detail;
      setToasts((prev) => [...prev.slice(-3), toast]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 4500);
    };
    window.addEventListener('vigilant-toast', handler);
    return () => window.removeEventListener('vigilant-toast', handler);
  }, []);

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`alert ${toast.type === 'error' ? 'alert-danger' : 'alert-success'} shadow-sm mb-2`} role="alert">
          {toast.message}
        </div>
      ))}
    </div>
  );
}
