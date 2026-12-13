// Purpose: Top bar with page title, mobile menu toggle, real backend notifications and the user menu.
// Connects to: MainLayout, reportService (notifications endpoints), useAuth (logout), styles/layout.css.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import reportService from '../../services/reportService.js';
import { formatDateTime } from '../../utils/formatDate.js';

const TITLES = {
  '/dashboard': 'Dashboard',
  '/events': 'Network Events',
  '/threat-analysis': 'Threat Analysis',
  '/incidents': 'Incidents',
  '/reports': 'Reports',
  '/audit-logs': 'Audit Logs',
  '/users': 'User Management',
};

export default function Topbar({ onToggleSidebar }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const rootRef = useRef(null);

  const title =
    TITLES[location.pathname] ||
    (location.pathname.startsWith('/incidents/') ? 'Incident Details' : 'Vigilant AI');

  const loadNotifications = useCallback(async () => {
    try {
      const result = await reportService.listNotifications({ page: 1, limit: 10 });
      setNotifications(result.data || []);
      setUnread(result.unreadCount || 0);
    } catch {
      // The bell simply stays empty if notifications cannot be loaded.
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, location.pathname]);

  useEffect(() => {
    const onClick = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setShowNotifications(false);
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const markRead = async (notification) => {
    if (!notification.isRead) {
      try {
        await reportService.markNotificationRead(notification.id);
        await loadNotifications();
      } catch {
        // ignore - list refresh will reconcile on next navigation
      }
    }
    if (notification.incidentId) {
      setShowNotifications(false);
      navigate(`/incidents/${notification.incidentId}`);
    }
  };

  const markAllRead = async () => {
    try {
      await reportService.markAllNotificationsRead();
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  return (
    <header className="topbar" ref={rootRef}>
      <button
        type="button"
        className="btn btn-outline-primary d-md-none"
        aria-label="Toggle navigation"
        onClick={onToggleSidebar}
      >
        ☰
      </button>
      <h1 className="topbar-title">{title}</h1>
      <div className="topbar-actions">
        <div className="dropdown-wrap">
          <button
            type="button"
            className="btn btn-light position-relative"
            aria-label="Notifications"
            onClick={() => {
              setShowNotifications((v) => !v);
              setShowUserMenu(false);
              loadNotifications();
            }}
          >
            🔔
            {unread > 0 && (
              <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                {unread}
              </span>
            )}
          </button>
          {showNotifications && (
            <div className="dropdown-panel dropdown-panel-wide">
              <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
                <strong>Notifications</strong>
                {unread > 0 && (
                  <button type="button" className="btn btn-sm btn-link" onClick={markAllRead}>
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-muted px-3 py-3 mb-0">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    className={`notification-item ${n.isRead ? '' : 'fw-semibold'}`}
                    onClick={() => markRead(n)}
                  >
                    <span className="d-block">{n.message}</span>
                    <small className="text-muted">{formatDateTime(n.createdAt)}</small>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
        <div className="dropdown-wrap">
          <button
            type="button"
            className="btn btn-light text-start"
            aria-label="User menu"
            onClick={() => {
              setShowUserMenu((v) => !v);
              setShowNotifications(false);
            }}
          >
            <span className="fw-semibold d-none d-sm-inline">{user?.fullName || user?.email}</span>{' '}
            <span className="badge bg-primary">{user?.role?.name}</span>
          </button>
          {showUserMenu && (
            <div className="dropdown-panel">
              <div className="px-3 py-2 border-bottom">
                <div className="fw-semibold">{user?.fullName}</div>
                <small className="text-muted">{user?.email}</small>
              </div>
              <button type="button" className="dropdown-item-btn" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
