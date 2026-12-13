// Purpose: Network-event API calls: CSV upload (with progress), event listing, upload-batch history.
// Connects to: CSVUpload component, NetworkEvents page, ThreatAnalysis page (batches).
import api from './api';

export const eventService = {
  uploadCsv: (file, onProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    return api
      .post('/network-events/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (onProgress && event.total) {
            onProgress(Math.round((event.loaded * 100) / event.total));
          }
        },
      })
      .then((r) => r.data);
  },
  listEvents: (params) => api.get('/network-events', { params }).then((r) => r.data),
  listBatches: (params) => api.get('/network-events/batches', { params }).then((r) => r.data),
  getBatch: (id) => api.get(`/network-events/batches/${id}`).then((r) => r.data),
};

export default eventService;
