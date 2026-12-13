// Purpose: Shared Button with variants (primary/secondary/danger/outline) and loading/disabled states.
// Connects to: all pages/forms. Variant names map to Bootstrap button classes.
export default function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}) {
  const classes = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    danger: 'btn-danger',
    outline: 'btn-outline-primary',
    light: 'btn-light',
  };
  return (
    <button
      type={type}
      className={`btn ${classes[variant] || classes.primary} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
