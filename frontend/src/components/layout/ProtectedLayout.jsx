// Purpose: Guards every authenticated route: shows a loader while the session restores,
// redirects anonymous users to /login, otherwise renders MainLayout (which renders the page).
// Connects to: AppRoutes, useAuth, MainLayout.
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import Loader from '../common/Loader.jsx';
import MainLayout from './MainLayout.jsx';

export default function ProtectedLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loader label="Restoring your session..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // MainLayout renders the nested <Outlet/>, so the matched page appears inside the shell.
  return <MainLayout />;
}
