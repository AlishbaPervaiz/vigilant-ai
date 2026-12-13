// Purpose: Shared Axios instance for the NestJS API. Adds the JWT header, reads the base URL
// from VITE_API_BASE_URL, normalizes errors, and clears the session on any 401.
// Connects to: every other service file, AuthContext (token storage), HttpExceptionFilter (error shape).
import axios from 'axios';
import { TOKEN_STORAGE_KEY } from '../utils/constants';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1';

export const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthCall) {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('vigilant-unauthorized'));
    }
    return Promise.reject(error);
  },
);

/** Extract a human-readable message from the standard backend error shape. */
export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (data?.message) return Array.isArray(data.message) ? data.message.join('; ') : data.message;
  if (error?.response?.status === 502 || error?.response?.status === 503) {
    return 'The AI service is unavailable. Uploaded events are stored; analysis can be retried later.';
  }
  if (!error?.response) return 'Cannot reach the backend. Check that it is running on port 3000 and try again.';
  return fallback;
}

export default api;
