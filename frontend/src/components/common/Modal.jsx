// Purpose: Reusable Bootstrap-style modal (open state, backdrop click and X button close it).
// Connects to: ConfirmDialog, event details, incident forms. Rendering only - no data fetching.
export default function Modal({ open, title, onClose, children, footer = null, size = '' }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop-custom" role="presentation" onMouseDown={onClose}>
      <div
        className={`modal-custom ${size === 'lg' ? 'modal-lg-custom' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0">{title}</h5>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>
        {children}
        {footer && <div className="d-flex justify-content-end gap-2 mt-3">{footer}</div>}
      </div>
    </div>
  );
}
