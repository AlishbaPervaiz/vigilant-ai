// Purpose: Authenticated app shell: Sidebar + Topbar + routed page + scope-limit footer + toasts.
// Connects to: ProtectedLayout, AppRoutes, ToastContainer. Styling in styles/layout.css.
import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import ToastContainer from '../common/Toast.jsx';

export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />
      <div className="app-main">
        <Topbar onToggleSidebar={() => setSidebarOpen((v) => !v)} />
        <main className="container-fluid py-4">
          <Outlet />
        </main>
        <footer className="app-footer">
          Vigilant AI performs batch CSV analysis with human analyst review. It does not provide live
          network monitoring and does not automatically block IP addresses or devices.
        </footer>
      </div>
      <ToastContainer />
    </div>
  );
}
