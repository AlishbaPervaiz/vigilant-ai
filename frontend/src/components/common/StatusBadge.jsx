// Purpose: Consistent colored badges for incident statuses, severities and threat labels.
// Connects to: IncidentTable, EventTable, ThreatAnalysis, Reports. Colors are shared here only.
const STATUS_CLASSES = {
  open: 'bg-primary',
  investigating: 'bg-warning text-dark',
  resolved: 'bg-success',
  closed: 'bg-secondary',
  reopened: 'bg-info text-dark',
  pending: 'bg-secondary',
  running: 'bg-warning text-dark',
  completed: 'bg-success',
  failed: 'bg-danger',
};

const SEVERITY_CLASSES = {
  low: 'bg-success',
  medium: 'bg-warning text-dark',
  high: 'bg-orange',
  critical: 'bg-danger',
};

const LABEL_CLASSES = {
  BENIGN: 'bg-success',
  Botnet: 'bg-danger',
  DoS: 'bg-danger',
  Infiltration: 'bg-warning text-dark',
  PortScan: 'bg-primary',
};

export default function StatusBadge({ value, kind = 'status', label }) {
  if (value === null || value === undefined || value === '') {
    return <span className="badge bg-secondary">-</span>;
  }
  const map = kind === 'severity' ? SEVERITY_CLASSES : kind === 'label' ? LABEL_CLASSES : STATUS_CLASSES;
  const cls = map[value] || 'bg-secondary';
  const text = label || String(value).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return <span className={`badge ${cls}`}>{text}</span>;
}
