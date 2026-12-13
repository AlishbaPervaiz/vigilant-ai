// Purpose: Paginated network-events table with a details action (server-side paging handled by the page).
// Connects to: NetworkEvents page, StatusBadge, formatDate helpers.
import StatusBadge from '../common/StatusBadge.jsx';
import { formatDateTime } from '../../utils/formatDate.js';

export default function EventTable({ events = [], loading = false, onSelect }) {
  if (loading) return <p className="text-muted py-3">Loading events...</p>;
  if (!events.length) {
    return (
      <div className="alert alert-info mb-0" role="status">
        No network events match the current filters. Upload a CSV to get started.
      </div>
    );
  }
  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Source</th>
            <th>Destination</th>
            <th>Protocol</th>
            <th>Original label</th>
            <th>Latest prediction</th>
            <th className="text-end">Details</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id}>
              <td>{formatDateTime(event.eventTimestamp || event.createdAt)}</td>
              <td>{event.sourceIp || '-'}{event.sourcePort ? `:${event.sourcePort}` : ''}</td>
              <td>{event.destinationIp || '-'}{event.destinationPort ? `:${event.destinationPort}` : ''}</td>
              <td>{event.protocol || '-'}</td>
              <td>{event.originalLabel || '-'}</td>
              <td>
                {event.latestPrediction ? (
                  <StatusBadge value={event.latestPrediction.predictedLabel} kind="label" />
                ) : (
                  <span className="text-muted">Not analysed</span>
                )}
              </td>
              <td className="text-end">
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onSelect?.(event)}>
                  View
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
