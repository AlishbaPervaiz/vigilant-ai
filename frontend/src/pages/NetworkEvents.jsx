// Purpose: Network Events page: CSV upload (writers), upload-batch history, filterable server-paged
// event table and an event-details modal with the stored feature vector.
// Connects to: eventService, analysisService (Analyze action), CSVUpload/EventFilters/EventTable, Modal.
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFetch } from "../hooks/useFetch.js";
import { useAuth } from "../hooks/useAuth.js";
import { ROLES, SUGGESTED_SEVERITY_BY_LABEL } from "../utils/constants.js";
// import { ROLES } from '../utils/constants.js';
import eventService from "../services/eventService.js";
import analysisService from "../services/analysisService.js";
import incidentService from "../services/incidentService.js";
import authService from "../services/authService.js";
import { apiErrorMessage } from "../services/api.js";
import { showToast } from "../utils/toast.js";
import Loader from "../components/common/Loader.jsx";
import Button from "../components/common/Button.jsx";
import Modal from "../components/common/Modal.jsx";
import StatusBadge from "../components/common/StatusBadge.jsx";
import CSVUpload from "../components/events/CSVUpload.jsx";
import EventFilters from "../components/events/EventFilters.jsx";
import EventTable from "../components/events/EventTable.jsx";
import IncidentForm from "../components/incidents/IncidentForm.jsx";
import { formatDateTime } from "../utils/formatDate.js";

const PAGE_SIZE = 20;

export default function NetworkEvents() {
  const { user } = useAuth();
  const canWrite = [ROLES.ADMIN, ROLES.ANALYST].includes(user?.role?.name);
  const [filters, setFilters] = useState({
    search: "",
    predictedLabel: "",
    protocol: "",
    destinationPort: "",
    dateFrom: "",
    dateTo: "",
  });
  const [page, setPage] = useState(1);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [analysingId, setAnalysingId] = useState(null);

  const navigate = useNavigate();
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [creatingIncident, setCreatingIncident] = useState(false);
  const assignable = useFetch(
    () => (canWrite ? authService.assignableUsers() : Promise.resolve([])),
    [canWrite],
  );
  const query = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      ...(filters.search ? { search: filters.search } : {}),
      ...(filters.predictedLabel
        ? { predictedLabel: filters.predictedLabel }
        : {}),
      ...(filters.protocol ? { protocol: filters.protocol } : {}),
      ...(filters.destinationPort
        ? { destinationPort: Number(filters.destinationPort) }
        : {}),
      ...(filters.dateFrom ? { dateFrom: filters.dateFrom } : {}),
      ...(filters.dateTo ? { dateTo: filters.dateTo } : {}),
    }),
    [filters, page],
  );

  const events = useFetch(() => eventService.listEvents(query), [query]);
  const batches = useFetch(
    () => eventService.listBatches({ page: 1, limit: 10 }),
    [],
  );

  const handleFilterChange = (next) => {
    setFilters(next);
    setPage(1);
  };

  const refreshAll = useCallback(() => {
    events.refetch().catch(() => undefined);
    batches.refetch().catch(() => undefined);
  }, [events, batches]);

  const handleAnalyse = async (batch) => {
    setAnalysingId(batch.id);
    try {
      const result = await analysisService.triggerAnalysis(batch.id);
      showToast(
        `Analysis complete for ${batch.fileName}: ${result.predictionsSaved} predictions saved.`,
        "success",
      );
    } catch (err) {
      showToast(
        apiErrorMessage(
          err,
          "Analysis failed. Events remain stored; try again when the AI service is up.",
        ),
        "error",
      );
    } finally {
      setAnalysingId(null);
      refreshAll();
    }
  };
  const closeEventModal = () => {
    setSelectedEvent(null);
    setShowIncidentForm(false);
  };

  const handleCreateIncident = async (form) => {
    if (!selectedEvent) return;
    setCreatingIncident(true);
    try {
      const incident = await incidentService.createIncident({
        ...form,
        eventId: selectedEvent.id,
        ...(selectedEvent.latestPrediction?.id
          ? { predictionId: selectedEvent.latestPrediction.id }
          : {}),
      });
      showToast(`Incident "${incident.title}" created.`, "success");
      closeEventModal();
      navigate(`/incidents/${incident.id}`);
    } catch (err) {
      showToast(
        apiErrorMessage(err, "Could not create the incident."),
        "error",
      );
    } finally {
      setCreatingIncident(false);
    }
  };
  const meta = events.data?.meta || { page: 1, total: 0, totalPages: 0 };

  return (
    <div className="vstack gap-4">
      {canWrite && (
        <section className="card">
          <div className="card-header fw-semibold">
            Upload network traffic CSV
          </div>
          <div className="card-body">
            <CSVUpload onUploaded={refreshAll} />
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-header fw-semibold">Upload batches</div>
        <div className="card-body">
          {batches.loading ? (
            <Loader inline label="Loading upload history..." />
          ) : batches.error ? (
            <div className="alert alert-danger mb-0" role="alert">
              {batches.error}
            </div>
          ) : !batches.data?.data?.length ? (
            <p className="text-muted mb-0">No uploads yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Rows (valid)</th>
                    <th>Rejected</th>
                    <th>Analysis</th>
                    <th>Uploaded</th>
                    {canWrite && <th className="text-end">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {batches.data.data.map((batch) => (
                    <tr key={batch.id}>
                      <td className="fw-semibold">{batch.fileName}</td>
                      <td>
                        {batch.validRows} / {batch.totalRows}
                      </td>
                      <td>{batch.rejectedRows}</td>
                      <td>
                        <StatusBadge
                          value={batch.analysisStatus}
                          kind="status"
                        />
                      </td>
                      <td>{formatDateTime(batch.uploadedAt)}</td>
                      {canWrite && (
                        <td className="text-end">
                          <Button
                            variant="outline"
                            loading={analysingId === batch.id}
                            disabled={batch.validRows === 0}
                            onClick={() => handleAnalyse(batch)}
                          >
                            Analyse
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
        <div className="card-header fw-semibold">Stored network events</div>
        <div className="card-body">
          <div className="mb-3">
            <EventFilters filters={filters} onChange={handleFilterChange} />
          </div>
          {events.error ? (
            <div className="alert alert-danger" role="alert">
              <div className="mb-2">{events.error}</div>
              <Button
                variant="outline"
                onClick={() => events.refetch().catch(() => undefined)}
              >
                Retry
              </Button>
            </div>
          ) : (
            <EventTable
              events={events.data?.data || []}
              loading={events.loading}
              onSelect={setSelectedEvent}
            />
          )}
          {meta.totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <span className="text-muted small">
                Page {meta.page} of {meta.totalPages} ({meta.total} events)
              </span>
              <div className="d-flex gap-2">
                <Button
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      <Modal
        open={Boolean(selectedEvent)}
        title="Network event details"
        onClose={closeEventModal}
        size="lg"
      >
        {selectedEvent && (
          <div>
            <dl className="row small">
              <dt className="col-sm-3">Source</dt>
              <dd className="col-sm-9">
                {selectedEvent.sourceIp || "-"}:
                {selectedEvent.sourcePort ?? "-"}
              </dd>
              <dt className="col-sm-3">Destination</dt>
              <dd className="col-sm-9">
                {selectedEvent.destinationIp || "-"}:
                {selectedEvent.destinationPort ?? "-"}
              </dd>
              <dt className="col-sm-3">Protocol</dt>
              <dd className="col-sm-9">{selectedEvent.protocol || "-"}</dd>
              <dt className="col-sm-3">Timestamp</dt>
              <dd className="col-sm-9">
                {formatDateTime(
                  selectedEvent.eventTimestamp || selectedEvent.createdAt,
                )}
              </dd>
              <dt className="col-sm-3">Original label</dt>
              <dd className="col-sm-9">{selectedEvent.originalLabel || "-"}</dd>
              <dt className="col-sm-3">Latest prediction</dt>
              <dd className="col-sm-9">
                {selectedEvent.latestPrediction ? (
                  <StatusBadge
                    value={selectedEvent.latestPrediction.predictedLabel}
                    kind="label"
                  />
                ) : (
                  "Not analysed"
                )}
              </dd>
            </dl>

            {canWrite && !showIncidentForm && (
              <div className="mb-3">
                <Button onClick={() => setShowIncidentForm(true)}>
                  Create incident from this event
                </Button>
              </div>
            )}
            {canWrite && showIncidentForm && (
              <div className="border rounded p-3 mb-3">
                <h6>Create incident</h6>
                <IncidentForm
                  key={selectedEvent.id}
                  initial={{
                    title: `Investigate ${selectedEvent.latestPrediction?.predictedLabel || "suspicious"} traffic from ${selectedEvent.sourceIp || "unknown source"}`,
                    description: `Event ${selectedEvent.sourceIp || "-"}:${selectedEvent.sourcePort ?? "-"} to ${selectedEvent.destinationIp || "-"}:${selectedEvent.destinationPort ?? "-"} (${selectedEvent.protocol || "-"}).`,
                    severity:
                      SUGGESTED_SEVERITY_BY_LABEL[
                        selectedEvent.latestPrediction?.predictedLabel
                      ] || "medium",
                  }}
                  assignees={assignable.data || []}
                  onSubmit={handleCreateIncident}
                  saving={creatingIncident}
                  submitLabel="Create incident"
                />
              </div>
            )}

            <h6>Stored model features</h6>
            <pre className="feature-box">
              {JSON.stringify(selectedEvent.features, null, 2)}
            </pre>
          </div>
        )}
      </Modal>
    </div>
  );
}
