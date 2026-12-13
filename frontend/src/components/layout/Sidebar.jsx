// Purpose: Dark navy sidebar navigation. Role-aware: hides Audit Logs / User Management from non-admins.
// Connects to: MainLayout, useAuth, AppRoutes paths. Styling in styles/layout.css.
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { ROLES } from '../../utils/constants.js';

const ALL_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: '▦' },
  { to: '/events', label: 'Network Events', icon: '≋' },
  { to: '/threat-analysis', label: 'Threat Analysis', icon: '◎' },
  { to: '/incidents', label: 'Incidents', icon: '⚑' },
  { to: '/reports', label: 'Reports', icon: '▤' },
  { to: '/audit-logs', label: 'Audit Logs', icon: '≡', adminOnly: true },
  { to: '/users', label: 'User Management', icon: '☷', adminOnly: true },
];

export default function Sidebar({ open = false, onNavigate }) {
  const { user } = useAuth();
  const isAdmin = user?.role?.name === ROLES.ADMIN;
  const links = ALL_LINKS.filter((link) => !link.adminOnly || isAdmin);

  return (
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`} aria-label="Primary">
      <div className="sidebar-brand">
        <img src="/images/logo.svg" alt="" width="34" height="34" />
        <div>
          <div className="sidebar-title">VIGILANT AI</div>
          <div className="sidebar-subtitle">Security Operations</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={onNavigate}
          >
            <span className="sidebar-icon" aria-hidden="true">{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        Batch CSV analysis with human review. No live monitoring or automatic blocking.
      </div>
    </aside>
  );
}
