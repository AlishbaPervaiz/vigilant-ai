// Purpose: Incidents list page with search/status/severity filters, server pagination and create action.
// Connects to: incidentService, IncidentTable/IncidentForm, useAuth (write permission), navigate to details.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFetch } from '../hooks/useFetch.js';
import { useAuth } from '../hooks/useAuth.js';
import { ROLES, INCIDENT_STATUSES, INCIDENT_SEVERITIES } from '../utils/constants.js';
import incidentService from '../services/incidentService.js';
import authService from '../services/authService.js';
import { apiErrorMessage } from '../services/api.js';
import { showToast } from '../utils/toast.js';
import Loader from '../components/common/Loader.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import IncidentTable from '../components/incidents/IncidentTable.jsx';
import IncidentForm from '../components/incidents/IncidentForm.jsx';

const PAGE_SIZE = 20;

export default function Incidents() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canWrite = [ROLES.ADMIN, ROLES.ANALYST].includes(user?.role?.name);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);

  const query = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      ...(search ? { search } : {}),
      ...(status ? { status } : {}),
      ...(severity ? { severity } : {}),
    }),
    [page, search, status, severity],
  );
  const incidents = useFetch(() => incidentService.listIncidents(query), [query]);
  const assignable = useFetch(() => (canWrite ? authService.assignableUsers() : Promise.resolve([])), [canWrite]);

  const handleCreate = async (form) => {
    setCreating(true);
    try {
      const created = await incidentService.createIncident(form);
      showToast(`Incident "${created.title}" created.`, 'success');
      setShowCreate(false);
      navigate(`/incidents/${created.id}`);
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not create the incident.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  const meta = incidents.data?.meta || { page: 1, total: 0, totalPages: 0 };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h2 className="h5 mb-0">Incidents</h2>
        {canWrite && <Button onClick={() => setShowCreate(true)}>Create incident</Button>}
      </div>

      <section className="card mb-4">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-md-5">
              <label className="form-label" htmlFor="incident-search">Search</label>
              <input id="incident-search" className="form-control" placeholder="Title or description" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="incident-status-filter">Status</label>
              <select id="incident-status-filter" className="form-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                <option value="">All</option>
                {INCIDENT_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="incident-severity-filter">Severity</label>
              <select id="incident-severity-filter" className="form-select" value={severity} onChange={(e) => { setSeverity(e.target.value); setPage(1); }}>
                <option value="">All</option>
                {INCIDENT_SEVERITIES.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-body">
          {incidents.loading ? (
            <Loader inline label="Loading incidents..." />
          ) : incidents.error ? (
            <div className="alert alert-danger mb-0" role="alert">{incidents.error}</div>
          ) : (
            <IncidentTable incidents={incidents.data?.data || []} onSelect={(incident) => navigate(`/incidents/${incident.id}`)} />
          )}
          {meta.totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <span className="text-muted small">Page {meta.page} of {meta.totalPages} ({meta.total} incidents)</span>
              <div className="d-flex gap-2">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button variant="outline" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      </section>

      <Modal open={showCreate} title="Create incident" onClose={() => setShowCreate(false)}>
        <IncidentForm assignees={assignable.data || []} onSubmit={handleCreate} saving={creating} submitLabel="Create incident" />
      </Modal>
    </div>
  );
}
