// Purpose: Incidents list table with status/severity badges and current assignee.
// Connects to: Incidents page (fetching/pagination), formatDate, StatusBadge.
import StatusBadge from '../common/StatusBadge.jsx';
import { formatDateTime } from '../../utils/formatDate.js';

export default function IncidentTable({ incidents = [], loading = false, onSelect }) {
  if (loading) return <p className="text-muted py-3">Loading incidents...</p>;
  if (!incidents.length) {
    return (
      <div className="alert alert-info mb-0" role="status">
        No incidents match the current filters.
      </div>
    );
  }
  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead>
          <tr>
            <th>Title</th>
            <th>Severity</th>
            <th>Status</th>
            <th>Assignee</th>
            <th>Created</th>
            <th className="text-end">Details</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr key={incident.id}>
              <td className="fw-semibold">{incident.title}</td>
              <td><StatusBadge value={incident.severity} kind="severity" /></td>
              <td><StatusBadge value={incident.status} kind="status" /></td>
              <td>{incident.currentAssignee?.assignee?.fullName || 'Unassigned'}</td>
              <td>{formatDateTime(incident.createdAt)}</td>
              <td className="text-end">
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onSelect?.(incident)}>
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
