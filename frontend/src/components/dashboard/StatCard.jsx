// Purpose: Single dashboard statistic card. All values come from GET /reports/summary (no hard-coding).
// Connects to: Dashboard page, Reports page. Styling in styles/dashboard.css.
export default function StatCard({ title, value, subtitle = '', icon = '●' }) {
  return (
    <div className="card stat-card h-100">
      <div className="card-body d-flex align-items-center gap-3">
        <div className="stat-icon" aria-hidden="true">{icon}</div>
        <div>
          <div className="stat-value">{value ?? 0}</div>
          <div className="text-muted small fw-semibold">{title}</div>
          {subtitle && <div className="text-muted small">{subtitle}</div>}
        </div>
      </div>
    </div>
  );
}
