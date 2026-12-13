// Purpose: Threat Analysis page: trigger batch analysis, review prediction history,
// and create an incident from a prediction. Shows the required human-review notice.
// Connects to: analysisService, incidentService, eventService (batches), IncidentForm, StatusBadge.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFetch } from '../hooks/useFetch.js';
import { useAuth } from '../hooks/useAuth.js';
import { ROLES, THREAT_LABELS, SUGGESTED_SEVERITY_BY_LABEL } from '../utils/constants.js';
import analysisService from '../services/analysisService.js';
import incidentService from '../services/incidentService.js';
import eventService from '../services/eventService.js';
import authService from '../services/authService.js';
import { apiErrorMessage } from '../services/api.js';
import { showToast } from '../utils/toast.js';
import Loader from '../components/common/Loader.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import IncidentForm from '../components/incidents/IncidentForm.jsx';
import { formatDateTime, formatConfidence } from '../utils/formatDate.js';

const PAGE_SIZE = 20;

export default function ThreatAnalysis() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canWrite = [ROLES.ADMIN, ROLES.ANALYST].includes(user?.role?.name);
  const [labelFilter, setLabelFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [analysingId, setAnalysingId] = useState(null);
  const [selectedPrediction, setSelectedPrediction] = useState(null);
  const [creating, setCreating] = useState(false);

  const batches = useFetch(() => eventService.listBatches({ page: 1, limit: 20 }), []);
  const assignable = useFetch(() => (canWrite ? authService.assignableUsers() : Promise.resolve([])), [canWrite]);
  const predictionsQuery = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      ...(labelFilter ? { predictedLabel: labelFilter } : {}),
      ...(search ? { search } : {}),
    }),
    [page, labelFilter, search],
  );
  const predictions = useFetch(() => analysisService.listPredictions(predictionsQuery), [predictionsQuery]);

  const refresh = () => {
    batches.refetch().catch(() => undefined);
    predictions.refetch().catch(() => undefined);
  };

  const handleAnalyse = async (batch) => {
    setAnalysingId(batch.id);
    try {
      const result = await analysisService.triggerAnalysis(batch.id);
      showToast(`Analysis complete: ${result.predictionsSaved} predictions saved for ${batch.fileName}.`, 'success');
    } catch (err) {
      showToast(apiErrorMessage(err, 'Analysis failed. Stored events were kept; retry when the AI service is available.'), 'error');
    } finally {
      setAnalysingId(null);
      refresh();
    }
  };

  const handleCreateIncident = async (form) => {
    if (!selectedPrediction) return;
    setCreating(true);
    try {
      const incident = await incidentService.createIncident({
        ...form,
        eventId: selectedPrediction.eventId,
        predictionId: selectedPrediction.id,
      });
      showToast(`Incident "${incident.title}" created.`, 'success');
      setSelectedPrediction(null);
      navigate(`/incidents/${incident.id}`);
    } catch (err) {
      showToast(apiErrorMessage(err, 'Could not create the incident.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  const meta = predictions.data?.meta || { page: 1, total: 0, totalPages: 0 };

  return (
    <div className="vstack gap-4">
      <div className="alert alert-warning mb-0" role="note">
        <strong>Human review required:</strong> AI output is decision support only. The confidence shown is the
        model&apos;s own confidence score, not a guaranteed probability of malicious activity. Always review the
        underlying network event before acting.
      </div>

      <section className="card">
        <div className="card-header fw-semibold">Upload batches - run analysis</div>
        <div className="card-body">
          {batches.loading ? (
            <Loader inline label="Loading batches..." />
          ) : batches.error ? (
            <div className="alert alert-danger mb-0" role="alert">{batches.error}</div>
          ) : !batches.data?.data?.length ? (
            <p className="text-muted mb-0">No uploads yet. Upload a CSV on the Network Events page first.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead><tr><th>File</th><th>Valid rows</th><th>Status</th><th>Uploaded</th>{canWrite && <th className="text-end">Action</th>}</tr></thead>
                <tbody>
                  {batches.data.data.map((batch) => (
                    <tr key={batch.id}>
                      <td className="fw-semibold">{batch.fileName}</td>
                      <td>{batch.validRows}</td>
                      <td><StatusBadge value={batch.analysisStatus} kind="status" /></td>
                      <td>{formatDateTime(batch.uploadedAt)}</td>
                      {canWrite && (
                        <td className="text-end">
                          <Button variant="outline" loading={analysingId === batch.id} disabled={batch.validRows === 0} onClick={() => handleAnalyse(batch)}>
                            Run analysis
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header fw-semibold">Prediction history</div>
        <div className="card-body">
          <div className="row g-2 mb-3">
            <div className="col-md-4">
              <label className="form-label" htmlFor="pred-search">Search</label>
              <input id="pred-search" className="form-control" placeholder="Label, source or destination IP" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="pred-label">Predicted label</label>
              <select id="pred-label" className="form-select" value={labelFilter} onChange={(e) => { setLabelFilter(e.target.value); setPage(1); }}>
                <option value="">All</option>
                {THREAT_LABELS.map((label) => <option key={label} value={label}>{label}</option>)}
              </select>
            </div>
          </div>

          {predictions.loading ? (
            <Loader inline label="Loading predictions..." />
          ) : predictions.error ? (
            <div className="alert alert-danger" role="alert">{predictions.error}</div>
          ) : !predictions.data?.data?.length ? (
            <div className="alert alert-info mb-0" role="status">No predictions yet. Run analysis on a batch above.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead><tr><th>Predicted</th><th>Model confidence</th><th>Event</th><th>Model</th><th>Created</th>{canWrite && <th className="text-end">Action</th>}</tr></thead>
                <tbody>
                  {predictions.data.data.map((prediction) => (
                    <tr key={prediction.id}>
                      <td><StatusBadge value={prediction.predictedLabel} kind="label" /></td>
                      <td>{formatConfidence(prediction.confidence)}</td>
                      <td className="small">
                        {prediction.event ? `${prediction.event.sourceIp || '-'} → ${prediction.event.destinationIp || '-'}:${prediction.event.destinationPort ?? '-'}` : prediction.eventId}
                      </td>
                      <td className="small">{prediction.modelName}<br /><span className="text-muted">{prediction.modelVersion}</span></td>
                      <td>{formatDateTime(prediction.createdAt)}</td>
                      {canWrite && (
                        <td className="text-end">
                          <Button variant="outline" onClick={() => setSelectedPrediction(prediction)}>Create incident</Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {meta.totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <span className="text-muted small">Page {meta.page} of {meta.totalPages} ({meta.total} predictions)</span>
              <div className="d-flex gap-2">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button variant="outline" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      </section>

      <Modal open={Boolean(selectedPrediction)} title="Create incident from prediction" onClose={() => setSelectedPrediction(null)}>
        {selectedPrediction && (
          <>
            <p className="small">
              Prediction: <StatusBadge value={selectedPrediction.predictedLabel} kind="label" />{' '}
              (model confidence {formatConfidence(selectedPrediction.confidence)}). Suggested severity below is an
              application rule - change it if your review disagrees.
            </p>
            <IncidentForm
              key={selectedPrediction.id}
              initial={{
                title: `Investigate ${selectedPrediction.predictedLabel} traffic`,
                severity: SUGGESTED_SEVERITY_BY_LABEL[selectedPrediction.predictedLabel] || 'medium',
              }}
              assignees={assignable.data || []}
              onSubmit={handleCreateIncident}
              saving={creating}
              submitLabel="Create incident"
            />
          </>
        )}
      </Modal>
    </div>
  );
}
