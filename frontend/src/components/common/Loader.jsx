// Purpose: Loading indicator for async operations (full-page or inline).
// Connects to: pages using useFetch, ProtectedRoute while the session is restored.
export default function Loader({ label = 'Loading...', inline = false }) {
  if (inline) {
    return (
      <span className="d-inline-flex align-items-center gap-2" role="status" aria-live="polite">
        <span className="spinner-border spinner-border-sm" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <div className="text-center py-5" role="status" aria-live="polite">
      <div className="spinner-border text-primary" aria-hidden="true" />
      <div className="mt-2 text-muted">{label}</div>
    </div>
  );
}
