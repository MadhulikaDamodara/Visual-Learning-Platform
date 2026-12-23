import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, Menu, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout, backendAvailable } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const doLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <a href="#main" className="skip-link">Skip to content</a>
      <Link to="/" className="brand">
        Visual<span>Learn</span>
      </Link>
      <button
        type="button"
        className="nav-toggle icon-btn"
        aria-expanded={open}
        aria-controls="primary-nav"
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      <nav
        id="primary-nav"
        className={`nav-links${open ? ' is-open' : ''}`}
        aria-label="Primary"
        onClick={(e) => { if (e.target.closest('a, button')) setOpen(false); }}
      >
        <NavLink to="/dsa" className="nav-link">DSA Lessons</NavLink>
        <NavLink to="/playground" className="nav-link">Playground</NavLink>
        <NavLink to="/exercises" className="nav-link">Exercises</NavLink>
        <NavLink to="/dashboard" className="nav-link">Dashboard</NavLink>
        <div className="nav-auth">
          {user ? (
            <>
              <NavLink to="/profile" className="nav-link nav-user"><User size={16} aria-hidden="true" /> {user.display_name}</NavLink>
              <button type="button" className="btn btn-ghost btn-sm" onClick={doLogout}><LogOut size={16} aria-hidden="true" /> Log out</button>
            </>
          ) : backendAvailable ? (
            <>
              <NavLink to="/login" className="nav-link">Log in</NavLink>
              <Link to="/register" className="btn btn-primary btn-sm">Sign up</Link>
            </>
          ) : (
            <span className="muted small" title="The API server is not running">
              <LayoutDashboard size={14} aria-hidden="true" /> Offline mode
            </span>
          )}
        </div>
      </nav>
    </header>
  );
}
