// Purpose: Route guard component: unauthenticated users go to /login (with return path),
// authenticated users see the protected element. Used inside AppRoutes.
// Connects to: useAuth, react-router <Navigate>. (ProtectedLayout does the same at layout level.)
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Loader from '../components/common/Loader.jsx';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader label="Checking your session..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
