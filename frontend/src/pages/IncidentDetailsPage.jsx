// Purpose: Incident detail page: details, status/severity updates, analyst assignment and comments.
// Connects to: incidentService, IncidentDetails/CommentSection, ConfirmDialog, useParams.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useFetch } from '../hooks/useFetch.js';
import { useAuth } from '../hooks/useAuth.js';
import { ROLES, INCIDENT_STATUSES, INCIDENT_SEVERITIES } from '../utils/constants.js';
import incidentService from '../services/incidentService.js';
import authService from '../services/authService.js';
import { apiErrorMessage } from '../services/api.js';
import { showToast } from '../utils/toast.js';
import Loader from '../components/common/Loader.jsx';
import Button from '../components/common/Button.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import IncidentDetails from '../components/incidents/IncidentDetails.jsx';
import CommentSection from '../components/incidents/CommentSection.jsx';

export default function IncidentDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const canWrite = [ROLES.ADMIN, ROLES.ANALYST].includes(user?.role?.name);

  const incident = useFetch(() => incidentService.getIncident(id), [id]);
  const assignable = useFetch(() => (canWrite ? authService.assignableUsers() : Promise.resolve([])), [canWrite]);

  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState(null);

  if (incident.loading) return <Loader label="Loading incident..." />;
  if (incident.error || !incident.data) {
    return (
      <div className="alert alert-danger" role="alert">
        {incident.error || 'Incident not found.'}{' '}
        <Link to="/incidents">Back to incidents</Link>
      </div>
    );
  }

  const data = incident.data;
  const currentStatus = status || data.status;
  const currentSeverity = severity || data.severity;

  const applyUpdate = async (payload, successMessage) => {
    setSaving(true);
    try {
      await incidentService.updateIncident(id, payload);
      showToast(successMessage, 'success');
      setStatus('');
      setSeverity('');
      await incident.refetch();
    } catch (err) {
      showToast(apiErrorMessage(err, 'Update failed.'), 'error');
    } finally {
      setSaving(false);
      setConfirmStatus(null);
    }
  };

  const handleStatusSave = () => {
    if (currentStatus === data.status && currentSeverity === data.severity) {
      showToast('Nothing changed.', 'error');
      return;
    }
    if (currentStatus !== data.status && (currentStatus === 'closed' || currentStatus === 'resolved')) {
      setConfirmStatus(currentStatus);
      return;
    }
    applyUpdate(
      {
        ...(currentStatus !== data.status ? { status: currentStatus } : {}),
        ...(currentSeverity !== data.severity ? { severity: currentSeverity } : {}),
      },
      'Incident updated.',
    );
  };

  const handleAssign = async (event) => {
    event.preventDefault();
    if (!assigneeId) {
      showToast('Choose an analyst to assign this incident to.', 'error');
      return;
    }
    setAssigning(true);
    try {
      await incidentService.assignIncident(id, { assigneeId, ...(note.trim() ? { note: note.trim() } : {}) });
      showToast('Incident assigned.', 'success');
      setAssigneeId('');
      setNote('');
      await incident.refetch();
    } catch (err) {
      showToast(apiErrorMessage(err, 'Assignment failed.'), 'error');
    } finally {
      setAssigning(false);
    }
  };

  const handleAddComment = async (body) => {
    setCommenting(true);
    try {
      await incidentService.addComment(id, { body });
      showToast('Comment added.', 'success');
      await incident.refetch();
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not add the comment.'), 'error');
      throw err;
    } finally {
      setCommenting(false);
    }
  };

  return (
    <div className="vstack gap-4">
      <div>
        <Link to="/incidents" className="small">← Back to incidents</Link>
      </div>

      <section className="card">
        <div className="card-body">
          <IncidentDetails incident={data} />
        </div>
      </section>

      {canWrite && (
        <section className="card">
          <div className="card-header fw-semibold">Update incident</div>
          <div className="card-body">
            <div className="row g-2 align-items-end">
              <div className="col-md-4">
                <label className="form-label" htmlFor="detail-status">Status</label>
                <select id="detail-status" className="form-select" value={currentStatus} onChange={(e) => setStatus(e.target.value)}>
                  {INCIDENT_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
                <div className="form-text">Workflow: open → investigating → resolved → closed (reopened allowed from resolved/closed).</div>
              </div>
              <div className="col-md-4">
                <label className="form-label" htmlFor="detail-severity">Severity</label>
                <select id="detail-severity" className="form-select" value={currentSeverity} onChange={(e) => setSeverity(e.target.value)}>
                  {INCIDENT_SEVERITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div className="col-md-4">
                <Button onClick={handleStatusSave} loading={saving}>Save changes</Button>
              </div>
            </div>
          </div>
        </section>
      )}

      {canWrite && (
        <section className="card">
          <div className="card-header fw-semibold">Assign analyst</div>
          <div className="card-body">
            <form onSubmit={handleAssign}>
              <div className="row g-2 align-items-end">
                <div className="col-md-5">
                  <label className="form-label" htmlFor="assign-to">Assignee</label>
                  <select id="assign-to" className="form-select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                    <option value="">Choose analyst or administrator</option>
                    {(assignable.data || []).map((person) => (
                      <option key={person.id} value={person.id}>{person.fullName} ({person.role?.name})</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="assign-note">Note (optional)</label>
                  <input id="assign-note" className="form-control" value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
                <div className="col-md-3">
                  <Button type="submit" loading={assigning}>Assign</Button>
                </div>
              </div>
            </form>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-body">
          <CommentSection comments={data.comments || []} onAdd={handleAddComment} saving={commenting} canComment={canWrite} />
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(confirmStatus)}
        title={confirmStatus === 'closed' ? 'Close this incident?' : 'Resolve this incident?'}
        message={
          confirmStatus === 'closed'
            ? 'Closing marks the investigation as finished. It can be reopened later by an analyst or administrator.'
            : 'Resolving records this incident as handled. You can still close or reopen it afterwards.'
        }
        confirmLabel={confirmStatus === 'closed' ? 'Close incident' : 'Resolve incident'}
        danger={confirmStatus === 'closed'}
        loading={saving}
        onCancel={() => setConfirmStatus(null)}
        onConfirm={() =>
          applyUpdate(
            {
              ...(currentStatus !== data.status ? { status: currentStatus } : {}),
              ...(currentSeverity !== data.severity ? { severity: currentSeverity } : {}),
            },
            'Incident updated.',
          )
        }
      />
    </div>
  );
}
