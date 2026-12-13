// Purpose: Incident API calls: CRUD, assignment, comments.
// Connects to: Incidents pages/components, ThreatAnalysis (create-from-prediction).
import api from './api';

export const incidentService = {
  listIncidents: (params) => api.get('/incidents', { params }).then((r) => r.data),
  getIncident: (id) => api.get(`/incidents/${id}`).then((r) => r.data),
  createIncident: (payload) => api.post('/incidents', payload).then((r) => r.data),
  updateIncident: (id, payload) => api.patch(`/incidents/${id}`, payload).then((r) => r.data),
  assignIncident: (id, payload) => api.post(`/incidents/${id}/assignments`, payload).then((r) => r.data),
  addComment: (id, payload) => api.post(`/incidents/${id}/comments`, payload).then((r) => r.data),
};

export default incidentService;
