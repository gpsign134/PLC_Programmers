import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../App.jsx';
import { initials } from '../lib/constants.js';

export default function Header() {
  const { profile, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <header className="topbar">
      <div className="brand"><span className="brand-mark">✓</span> <span className="brand-text">Team Task Board</span></div>
      <nav className="tabs">
        <NavLink to="/" end>Dashboard</NavLink>
        {isAdmin && <NavLink to="/users">Users</NavLink>}
      </nav>
      <div className="user-menu">
        <button className="avatar-btn" onClick={() => setOpen(!open)} title={profile.full_name}>
          <span className="avatar">{initials(profile.full_name)}</span>
          <span className="user-name">{profile.full_name}</span>
          <span className={`role-pill ${profile.role}`}>{isAdmin ? 'Admin' : 'Employee'}</span>
        </button>
        {open && (
          <div className="dropdown" onMouseLeave={() => setOpen(false)}>
            <div className="dropdown-head">{profile.full_name}<br /><span className="muted">@{profile.username}</span></div>
            <NavLink to="/password" onClick={() => setOpen(false)}>Change password</NavLink>
            <button onClick={signOut}>Log out</button>
          </div>
        )}
      </div>
    </header>
  );
}
