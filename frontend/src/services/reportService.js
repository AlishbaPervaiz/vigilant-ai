// Purpose: Reports + notifications API calls used by Dashboard, Reports page and the Topbar bell.
// (Notifications endpoints are ADDED backend endpoints; they are grouped here to keep the
// spec's service list intact - see docs/api-documentation.md.)
// Connects to: Dashboard, Reports, Topbar.
import api from './api';

export const reportService = {
  getSummary: (params) => api.get('/reports/summary', { params }).then((r) => r.data),
  listNotifications: (params) => api.get('/notifications', { params }).then((r) => r.data),
  markNotificationRead: (id) => api.patch(`/notifications/${id}/read`, {}).then((r) => r.data),
  markAllNotificationsRead: () => api.patch('/notifications/read-all', {}).then((r) => r.data),
  listAuditLogs: (params) => api.get('/audit-logs', { params }).then((r) => r.data),
};

export default reportService;
