// Purpose: AI analysis API calls: trigger analysis for a batch and list prediction history.
// The frontend NEVER calls the Python service directly - only NestJS (see docs/architecture.md).
// Connects to: ThreatAnalysis page, NetworkEvents page (Analyze buttons).
import api from './api';

export const analysisService = {
  triggerAnalysis: (batchId) => api.post(`/analysis/${batchId}`, {}).then((r) => r.data),
  listPredictions: (params) => api.get('/predictions', { params }).then((r) => r.data),
};

export default analysisService;
