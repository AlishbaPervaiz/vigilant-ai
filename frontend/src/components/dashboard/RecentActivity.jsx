// Purpose: Recent security activity list (latest audit actions + latest network events from reports).
// Connects to: Dashboard page. Purely presentational - data comes from the backend summary.
import { formatDateTime } from '../../utils/formatDate.js';

export default function RecentActivity({ audit = [], events = [] }) {
  if (!audit.length && !events.length) {
    return <p className="text-muted mb-0">No activity yet. Actions you take will be recorded here.</p>;
  }
  return (
    <div className="recent-activity">
      {audit.slice(0, 5).map((item) => (
        <div key={`audit-${item.id}`} className="recent-item">
          <div>
            <div className="fw-semibold">{item.action}</div>
            <small className="text-muted">
              {item.entityType}
              {item.actor ? ` by ${item.actor.fullName}` : ''}
            </small>
          </div>
          <small className="text-muted">{formatDateTime(item.createdAt)}</small>
        </div>
      ))}
      {events.slice(0, 5).map((item) => (
        <div key={`event-${item.id}`} className="recent-item">
          <div>
            <div className="fw-semibold">
              {item.sourceIp || '-'} → {item.destinationIp || '-'}
            </div>
            <small className="text-muted">
              {item.protocol || ''} {item.originalLabel ? `(${item.originalLabel})` : ''}
            </small>
          </div>
          <small className="text-muted">{formatDateTime(item.createdAt)}</small>
        </div>
      ))}
    </div>
  );
}
