// Purpose: Auth + user-management API calls (the backend has no separate userService file in the spec,
// so Administrator user endpoints live here and are documented as such in docs/api-documentation.md).
// Connects to: AuthContext, Login/Register pages, UserManagement page.
import api from './api';

export const authService = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/users/me').then((r) => r.data),
  listUsers: (params) => api.get('/users', { params }).then((r) => r.data),
  createUser: (payload) => api.post('/users', payload).then((r) => r.data),
  updateUser: (id, payload) => api.patch(`/users/${id}`, payload).then((r) => r.data),
  changeRole: (id, payload) => api.patch(`/users/${id}/role`, payload).then((r) => r.data),
  setUserStatus: (id, isActive) => api.patch(`/users/${id}/status`, { isActive }).then((r) => r.data),
  assignableUsers: () => api.get('/users/assignable').then((r) => r.data),
};

export default authService;
