// Purpose: Route table. Public: /login, /register. Authenticated (ProtectedLayout shell):
// /dashboard, /events, /threat-analysis, /incidents, /incidents/:id, /reports.
// Administrator-only (RoleRoute): /audit-logs, /users. Catch-all: NotFound.
// Connects to: App.jsx, all pages, ProtectedLayout, RoleRoute.
import { Navigate, Route, Routes } from 'react-router-dom';
import Login from '../pages/auth/Login.jsx';
import Register from '../pages/auth/Register.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import NetworkEvents from '../pages/NetworkEvents.jsx';
import ThreatAnalysis from '../pages/ThreatAnalysis.jsx';
import Incidents from '../pages/Incidents.jsx';
import IncidentDetailsPage from '../pages/IncidentDetailsPage.jsx';
import UserManagement from '../pages/UserManagement.jsx';
import AuditLogs from '../pages/AuditLogs.jsx';
import Reports from '../pages/Reports.jsx';
import NotFound from '../pages/NotFound.jsx';
import ProtectedLayout from '../components/layout/ProtectedLayout.jsx';
import RoleRoute from './RoleRoute.jsx';
import { ROLES } from '../utils/constants.js';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/events" element={<NetworkEvents />} />
        <Route path="/threat-analysis" element={<ThreatAnalysis />} />
        <Route path="/incidents" element={<Incidents />} />
        <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
        <Route path="/reports" element={<Reports />} />
        <Route
          path="/audit-logs"
          element={
            <RoleRoute roles={[ROLES.ADMIN]}>
              <AuditLogs />
            </RoleRoute>
          }
        />
        <Route
          path="/users"
          element={
            <RoleRoute roles={[ROLES.ADMIN]}>
              <UserManagement />
            </RoleRoute>
          }
        />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
