// Purpose: Role guard component: only the listed roles may see the element; others are sent to the dashboard.
// Backend guards remain the real enforcement - this only shapes navigation UX.
// Connects to: useAuth, AppRoutes (AuditLogs/UserManagement are Administrator-only).
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

export default function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role?.name)) return <Navigate to="/dashboard" replace />;
  return children;
}
