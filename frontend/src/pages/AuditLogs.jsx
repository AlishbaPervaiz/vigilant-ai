// Purpose: Administrator-only audit log viewer (filterable, paginated). Backend records exclude secrets.
// Connects to: reportService.listAuditLogs, formatDate. Route is RoleRoute-guarded (Administrator).
import { useMemo, useState } from 'react';
import { useFetch } from '../hooks/useFetch.js';
import reportService from '../services/reportService.js';
import Loader from '../components/common/Loader.jsx';
import Button from '../components/common/Button.jsx';
import { formatDateTime } from '../utils/formatDate.js';

const PAGE_SIZE = 20;

export default function AuditLogs() {
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const query = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      ...(action ? { action } : {}),
      ...(entityType ? { entityType } : {}),
      ...(dateFrom ? { dateFrom } : {}),
      ...(dateTo ? { dateTo } : {}),
    }),
    [page, action, entityType, dateFrom, dateTo],
  );
  const logs = useFetch(() => reportService.listAuditLogs(query), [query]);
  const meta = logs.data?.meta || { page: 1, total: 0, totalPages: 0 };

  return (
    <div>
      <section className="card mb-4">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-md-3">
              <label className="form-label" htmlFor="audit-action">Action contains</label>
              <input id="audit-action" className="form-control" placeholder="e.g. incident.created" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} />
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="audit-entity">Entity type</label>
              <input id="audit-entity" className="form-control" placeholder="user, incident, upload_batch..." value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} />
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="audit-from">From</label>
              <input id="audit-from" type="date" className="form-control" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="audit-to">To</label>
              <input id="audit-to" type="date" className="form-control" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-body">
          {logs.loading ? (
            <Loader inline label="Loading audit logs..." />
          ) : logs.error ? (
            <div className="alert alert-danger mb-0" role="alert">{logs.error}</div>
          ) : !logs.data?.data?.length ? (
            <p className="text-muted mb-0">No audit records match these filters.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>IP</th></tr></thead>
                <tbody>
                  {logs.data.data.map((log) => (
                    <tr key={log.id}>
                      <td>{formatDateTime(log.createdAt)}</td>
                      <td>{log.actor?.fullName || log.actor?.email || 'System'}</td>
                      <td className="fw-semibold">{log.action}</td>
                      <td className="small">{log.entityType}{log.entityId ? ` · ${log.entityId}` : ''}</td>
                      <td>{log.ipAddress || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {meta.totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <span className="text-muted small">Page {meta.page} of {meta.totalPages} ({meta.total} records)</span>
              <div className="d-flex gap-2">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button variant="outline" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
