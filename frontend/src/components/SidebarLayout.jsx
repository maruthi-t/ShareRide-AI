// frontend/src/components/SidebarLayout.jsx
// Shared app shell for logged-in screens: left sidebar nav + a topbar
// with a real "back" button (browser history, not just a link to
// dashboard) so any inner page can return to wherever the user came
// from. Only links to routes that actually exist in App.jsx.

import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import NotificationBell from './NotificationBell.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { ADMIN_SECTIONS } from '../pages/admin/AdminSectionPage.jsx';

const PASSENGER_NAV = [
  { to: '/passenger/dashboard', icon: '🏠', label: 'Dashboard' },
  { to: '/passenger/rides', icon: '🚗', label: 'My Rides' },
  { to: '/passenger/scheduled', icon: '🗓️', label: 'Scheduled Rides' },
  { to: '/safety', icon: '🛟', label: 'Safety' },
  { to: '/report-issue', icon: '📋', label: 'Report Issue' },
  { to: '/profile', icon: '👤', label: 'Profile' },
];

const DRIVER_NAV = [
  { to: '/driver/dashboard', icon: '🏠', label: 'Dashboard' },
  { to: '/safety', icon: '🛟', label: 'Safety' },
  { to: '/report-issue', icon: '📋', label: 'Report Issue' },
  { to: '/profile', icon: '👤', label: 'Profile' },
];

// Every admin section is its own real vertical link (matching how
// Passenger/Driver nav already work), instead of horizontal tab
// buttons inside one mega-page.
const ADMIN_NAV = [
  ...ADMIN_SECTIONS.map((s) => ({ to: `/admin/${s.key}`, icon: s.icon, label: s.label })),
  { to: '/profile', icon: '👤', label: 'Profile' },
];

const NAV_BY_ROLE = {
  PASSENGER: PASSENGER_NAV,
  DRIVER: DRIVER_NAV,
  ADMIN: ADMIN_NAV,
};

export default function SidebarLayout({ title, subtitle, showBack, children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = NAV_BY_ROLE[user?.role] || PASSENGER_NAV;

  const initials = (user?.fullName || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="app-layout">
      <aside className="app-sidebar">
        <div className="app-sidebar-logo">
          <span className="marketing-logo-mark">SR</span>
          ShareRide-AI
        </div>

        <div className="app-sidebar-user">
          <div className="app-sidebar-avatar">{initials}</div>
          <div>
            <div className="app-sidebar-user-name">{user?.fullName}</div>
            <div className="app-sidebar-user-role">{user?.role?.toLowerCase()}</div>
          </div>
        </div>

        <nav className="app-sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`app-sidebar-link${location.pathname === item.to ? ' active' : ''}`}
            >
              <span className="icon">{item.icon}</span>
              <span className="label">{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="app-sidebar-footer">
          <button
            type="button"
            className="app-sidebar-link danger"
            style={{ width: '100%', background: 'none', border: 'none' }}
            onClick={logout}
          >
            <span className="icon">🚪</span>
            <span className="label">Logout</span>
          </button>
        </div>
      </aside>

      <main className="app-main">
        <div className="app-topbar">
          <div className="app-topbar-left">
            {showBack && (
              <button type="button" className="btn-back" onClick={() => navigate(-1)}>
                &larr; Back
              </button>
            )}
            <div className="app-topbar-title">
              {title && <h1>{title}</h1>}
              {subtitle && <p>{subtitle}</p>}
            </div>
          </div>
          <div className="app-topbar-right">
            <ThemeToggle />
            <NotificationBell />
            <LanguageSwitcher />
          </div>
        </div>

        {children}
      </main>
    </div>
  );
}