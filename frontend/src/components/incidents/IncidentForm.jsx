// Purpose: Create/edit incident form with client validation. Parent pages submit to the API.
// Connects to: Incidents page (create), ThreatAnalysis (create-from-prediction), IncidentDetailsPage (edit).
import { useState } from 'react';
import { INCIDENT_SEVERITIES } from '../../utils/constants.js';
import Button from '../common/Button.jsx';

export default function IncidentForm({ initial = {}, assignees = [], onSubmit, saving = false, submitLabel = 'Create incident' }) {
  const [title, setTitle] = useState(initial.title || '');
  const [description, setDescription] = useState(initial.description || '');
  const [severity, setSeverity] = useState(initial.severity || 'medium');
  const [assigneeId, setAssigneeId] = useState(initial.assigneeId || '');
  const [error, setError] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (title.trim().length < 3) {
      setError('Title must be at least 3 characters long.');
      return;
    }
    if (!INCIDENT_SEVERITIES.includes(severity)) {
      setError('Please choose a valid severity.');
      return;
    }
    setError(null);
    onSubmit?.({
      title: title.trim(),
      description: description.trim() || undefined,
      severity,
      ...(assigneeId ? { assigneeId } : {}),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="mb-3">
        <label className="form-label" htmlFor="incident-title">Title</label>
        <input id="incident-title" className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>
      <div className="mb-3">
        <label className="form-label" htmlFor="incident-description">Description</label>
        <textarea id="incident-description" className="form-control" rows="3" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="row g-2">
        <div className="col-md-6 mb-3">
          <label className="form-label" htmlFor="incident-severity">Severity</label>
          <select id="incident-severity" className="form-select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            {INCIDENT_SEVERITIES.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>
        <div className="col-md-6 mb-3">
          <label className="form-label" htmlFor="incident-assignee">Assign to (optional)</label>
          <select id="incident-assignee" className="form-select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Unassigned</option>
            {assignees.map((person) => (
              <option key={person.id} value={person.id}>
                {person.fullName} ({person.role?.name})
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="d-flex justify-content-end">
        <Button type="submit" loading={saving}>{submitLabel}</Button>
      </div>
    </form>
  );
}
