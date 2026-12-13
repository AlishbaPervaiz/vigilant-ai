// Purpose: Reports page - database-driven summary with optional date range and print-to-PDF via the browser.
// Connects to: reportService.getSummary (same endpoint as the Dashboard), StatCard/charts.
import { useMemo, useState } from 'react';
import { useFetch } from '../hooks/useFetch.js';
import reportService from '../services/reportService.js';
import Loader from '../components/common/Loader.jsx';
import Button from '../components/common/Button.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import ThreatChart from '../components/dashboard/ThreatChart.jsx';
import IncidentChart from '../components/dashboard/IncidentChart.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { formatDateTime } from '../utils/formatDate.js';

export default function Reports() {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const query = useMemo(
    () => ({ ...(dateFrom ? { dateFrom } : {}), ...(dateTo ? { dateTo } : {}) }),
    [dateFrom, dateTo],
  );
  const summary = useFetch(() => reportService.getSummary(query), [query]);

  if (summary.loading) return <Loader label="Loading report..." />;

  return (
    <div className="vstack gap-4">
      <section className="card print-hide">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label" htmlFor="report-from">From</label>
              <input id="report-from" type="date" className="form-control" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="report-to">To</label>
              <input id="report-to" type="date" className="form-control" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
            <div className="col-md-3">
              <Button variant="outline" onClick={() => { setDateFrom(''); setDateTo(''); }}>Clear dates</Button>
            </div>
            <div className="col-md-3 text-md-end">
              <Button variant="secondary" onClick={() => window.print()}>Print / save as PDF</Button>
            </div>
          </div>
        </div>
      </section>

      {summary.error ? (
        <div className="alert alert-danger" role="alert">
          <div className="mb-2">{summary.error}</div>
          <Button variant="outline" onClick={() => summary.refetch().catch(() => undefined)}>Retry</Button>
        </div>
      ) : (
        <>
          <div className="row g-3">
            <div className="col-12 col-sm-6 col-xl-3"><StatCard title="Network events" value={summary.data?.totals?.networkEvents} /></div>
            <div className="col-12 col-sm-6 col-xl-3"><StatCard title="Predictions" value={summary.data?.totals?.predictions} /></div>
            <div className="col-12 col-sm-6 col-xl-3"><StatCard title="Threat detections" value={summary.data?.totals?.threatDetections} subtitle="Non-BENIGN predictions" /></div>
            <div className="col-12 col-sm-6 col-xl-3"><StatCard title="Incidents (total)" value={summary.data?.totals?.totalIncidents} /></div>
          </div>

          <div className="row g-3">
            <div className="col-12 col-xl-6">
              <div className="card h-100">
                <div className="card-header fw-semibold">Threat categories</div>
                <div className="card-body"><ThreatChart data={summary.data?.threatCategories || []} /></div>
              </div>
            </div>
            <div className="col-12 col-xl-6">
              <div className="card h-100">
                <div className="card-header fw-semibold">Incidents by status</div>
                <div className="card-body"><IncidentChart data={summary.data?.incidentsByStatus || []} /></div>
              </div>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-12 col-lg-4">
              <div className="card h-100">
                <div className="card-header fw-semibold">Incidents by severity</div>
                <div className="card-body">
                  {(summary.data?.incidentsBySeverity || []).length === 0 ? (
                    <p className="text-muted mb-0">No incidents in this period.</p>
                  ) : (
                    summary.data.incidentsBySeverity.map((row) => (
                      <div key={row.severity} className="d-flex justify-content-between py-1">
                        <StatusBadge value={row.severity} kind="severity" />
                        <span className="fw-semibold">{row.count}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            <div className="col-12 col-lg-4">
              <div className="card h-100">
                <div className="card-header fw-semibold">Original labels in uploads</div>
                <div className="card-body">
                  {(summary.data?.originalLabelCounts || []).length === 0 ? (
                    <p className="text-muted mb-0">No events in this period.</p>
                  ) : (
                    summary.data.originalLabelCounts.map((row) => (
                      <div key={row.label} className="d-flex justify-content-between py-1">
                        <StatusBadge value={row.label} kind="label" />
                        <span className="fw-semibold">{row.count}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            <div className="col-12 col-lg-4">
              <div className="card h-100">
                <div className="card-header fw-semibold">Recent upload batches</div>
                <div className="card-body">
                  {(summary.data?.recentBatches || []).length === 0 ? (
                    <p className="text-muted mb-0">No uploads yet.</p>
                  ) : (
                    summary.data.recentBatches.map((batch) => (
                      <div key={batch.id} className="py-1 border-bottom">
                        <div className="fw-semibold small">{batch.fileName}</div>
                        <small className="text-muted">
                          {batch.validRows} valid rows · <StatusBadge value={batch.analysisStatus} kind="status" /> · {formatDateTime(batch.uploadedAt)}
                        </small>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
