// Purpose: Presentational incident detail view: fields, linked event/prediction, assignment history.
// Connects to: IncidentDetailsPage (fetching/mutations), StatusBadge, formatDate helpers.
import StatusBadge from '../common/StatusBadge.jsx';
import { formatDateTime, formatConfidence } from '../../utils/formatDate.js';

export default function IncidentDetails({ incident }) {
  if (!incident) return null;
  const event = incident.event;
  const prediction = incident.prediction;
  return (
    <div>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h2 className="h4 mb-0 me-2">{incident.title}</h2>
        <StatusBadge value={incident.severity} kind="severity" />
        <StatusBadge value={incident.status} kind="status" />
      </div>
      {incident.description && <p>{incident.description}</p>}
      <dl className="row small">
        <dt className="col-sm-3">Created by</dt>
        <dd className="col-sm-9">{incident.creator?.fullName || '-'} ({incident.creator?.email || '-'})</dd>
        <dt className="col-sm-3">Created</dt>
        <dd className="col-sm-9">{formatDateTime(incident.createdAt)}</dd>
        <dt className="col-sm-3">Current assignee</dt>
        <dd className="col-sm-9">{incident.currentAssignee?.assignee?.fullName || 'Unassigned'}</dd>
        <dt className="col-sm-3">Resolved at</dt>
        <dd className="col-sm-9">{formatDateTime(incident.resolvedAt)}</dd>
      </dl>

      <h3 className="h6 mt-4">Linked network event</h3>
      {event ? (
        <p className="small mb-0">
          {event.sourceIp || '-'}:{event.sourcePort ?? '-'} → {event.destinationIp || '-'}:{event.destinationPort ?? '-'} ({event.protocol || '-'}) ·
          Original label: {event.originalLabel || '-'} · {formatDateTime(event.eventTimestamp || event.createdAt)}
        </p>
      ) : (
        <p className="text-muted small">No network event linked.</p>
      )}

      <h3 className="h6 mt-3">Linked prediction</h3>
      {prediction ? (
        <p className="small mb-0">
          <StatusBadge value={prediction.predictedLabel} kind="label" />{' '}
          Confidence: {formatConfidence(prediction.confidence)} · Model: {prediction.modelName} {prediction.modelVersion}
        </p>
      ) : (
        <p className="text-muted small">No prediction linked.</p>
      )}

      <h3 className="h6 mt-4">Assignment history</h3>
      {incident.assignments?.length ? (
        <ul className="list-group small">
          {incident.assignments.map((a) => (
            <li key={a.id} className="list-group-item d-flex justify-content-between">
              <span>
                Assigned to <strong>{a.assignee?.fullName || a.assigneeId}</strong> by {a.assigner?.fullName || a.assignedBy}
                {a.note ? ` - ${a.note}` : ''}
              </span>
              <span className="text-muted">{formatDateTime(a.assignedAt)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted small">No assignments yet.</p>
      )}
    </div>
  );
}
