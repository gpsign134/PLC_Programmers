import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabase.js';
import { useAuth } from '../App.jsx';

export default function ChangePassword({ forced = false }) {
  const { profile, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (pw.length < 6) return setMsg({ type: 'error', text: 'Use at least 6 characters.' });
    if (pw !== pw2) return setMsg({ type: 'error', text: 'The two passwords do not match.' });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) {
      setBusy(false);
      return setMsg({ type: 'error', text: error.message });
    }
    await supabase.rpc('mark_password_changed');
    await refreshProfile();
    setBusy(false);
    if (!forced) {
      setMsg({ type: 'success', text: 'Password changed.' });
      setPw(''); setPw2('');
      setTimeout(() => navigate('/'), 900);
    }
  }

  return (
    <div className={forced ? 'center-screen login-bg' : 'page center-page'}>
      <form className="auth-card" onSubmit={submit}>
        <h2>{forced ? `Welcome, ${profile.full_name}` : 'Change password'}</h2>
        {forced && <p className="muted">Please set your own password before you continue.</p>}
        <label>New password</label>
        <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
        <label>Type it again</label>
        <input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
        {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
        <button className="btn primary full" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
        {forced && <button type="button" className="btn ghost full" onClick={signOut}>Log out</button>}
      </form>
    </div>
  );
}
