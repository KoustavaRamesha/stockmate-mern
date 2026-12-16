import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { IconBox, IconDashboard, IconHistory, IconLogout } from './Icons.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: IconDashboard, end: true },
  { to: '/products', label: 'Products', icon: IconBox },
  { to: '/history', label: 'Stock history', icon: IconHistory },
];

function initialsOf(name = '') {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  return initials || 'S';
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <IconBox size={20} />
          </span>
          <div>
            <span className="brand-name">StockMate</span>
            <span className="brand-tag">Shop inventory</span>
          </div>
        </div>

        <nav className="nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <Icon size={19} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">
              {initialsOf(user?.name)}
            </span>
            <div className="user-meta">
              <span className="user-name">{user?.name || 'Shop owner'}</span>
              <span className="user-email">{user?.email}</span>
            </div>
          </div>
          <button type="button" className="btn btn-ghost-dark btn-block" onClick={handleLogout}>
            <IconLogout size={17} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
