import { useState } from 'react';
import { supabase, callFunction } from '../supabase.js';
import { loginEmail } from '../lib/constants.js';
import { useAuth } from '../App.jsx';

export default function Login() {
  const { authError, setAuthError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [setupMsg, setSetupMsg] = useState('');
  const [showPw, setShowPw] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setAuthError(''); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(username), password });
    setBusy(false);
    if (error) {
      setError(/banned/i.test(error.message) ? 'Your account is disabled. Please contact your admin.' : 'Wrong login ID or password.');
    }
  }

  async function firstSetup(e) {
    e.preventDefault();
    setSetupMsg('Setting up…');
    try {
      const r = await callFunction('bootstrap');
      setSetupMsg(r.message);
    } catch (err) {
      setSetupMsg('Setup failed: ' + err.message);
    }
  }

  return (
    <div className="center-screen login-bg">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand big"><span className="brand-mark">✓</span> Team Task Board</div>
        <p className="muted">Log in with the ID and password from your admin.</p>

        <label>Login ID</label>
        <input autoFocus autoCapitalize="none" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. ravi" required />

        <label>Password</label>
        <div className="pw-wrap">
          <input type={showPw ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="button" className="link-btn" onClick={() => setShowPw(!showPw)}>{showPw ? 'Hide' : 'Show'}</button>
        </div>

        {(error || authError) && <div className="alert error">{error || authError}</div>}

        <button className="btn primary full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>

        <div className="setup-link">
          <a href="#" onClick={firstSetup}>First-time setup (create default admins)</a>
          {setupMsg && <div className="alert info">{setupMsg}</div>}
        </div>
      </form>
    </div>
  );
}
