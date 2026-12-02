import { useCallback, useEffect, useState } from 'react';
import { supabase, callFunction } from '../supabase.js';
import { useAuth } from '../App.jsx';
import { initials, randomPassword, fmtDate } from '../lib/constants.js';
import Modal from '../components/Modal.jsx';
import { useToast, Toasts } from '../components/Toast.jsx';

export default function Users() {
  const { profile } = useAuth();
  const [users, setUsers] = useState([]);
  const [modal, setModal] = useState(null); // {type:'create'} | {type:'edit', user} | {type:'reset', user}
  const [showDisabled, setShowDisabled] = useState(true);
  const { toasts, toast } = useToast();

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('*').order('role').order('full_name');
    if (error) toast(error.message, 'error');
    else setUsers(data);
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  async function toggleActive(u) {
    if (!confirm(u.active ? `Disable ${u.full_name}? They will not be able to log in.` : `Enable ${u.full_name} again?`)) return;
    try {
      await callFunction('users', { action: 'set_active', id: u.id, active: !u.active });
      toast(u.active ? 'User disabled' : 'User enabled');
      load();
    } catch (err) { toast(err.message, 'error'); }
  }

  const shown = users.filter((u) => showDisabled || u.active);

  return (
    <div className="page">
      <div className="board-toolbar">
        <div className="toolbar-left"><h1>Users</h1><span className="chip">{users.filter((u) => u.active).length} active</span></div>
        <div className="toolbar-right">
          <label className="check inline"><input type="checkbox" checked={showDisabled} onChange={(e) => setShowDisabled(e.target.checked)} /> Show disabled</label>
          <button className="btn primary" onClick={() => setModal({ type: 'create' })}>+ Create User</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="users">
          <thead>
            <tr><th>Name</th><th>Login ID</th><th>Email</th><th>Role</th><th>Status</th><th>Created</th><th /></tr>
          </thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u.id} className={u.active ? '' : 'disabled'}>
                <td data-label="Name"><span className="name-cell"><span className="avatar sm">{initials(u.full_name)}</span> {u.full_name}{u.id === profile.id && <span className="muted small"> (you)</span>}</span></td>
                <td data-label="Login ID">{u.username}</td>
                <td data-label="Email">{u.email || <span className="muted">-</span>}</td>
                <td data-label="Role"><span className={`role-pill ${u.role}`}>{u.role === 'admin' ? 'Admin' : 'Employee'}</span></td>
                <td data-label="Status">{u.active ? (u.must_change_password ? <span className="muted">Not logged in yet</span> : 'Active') : <b className="late-text">Disabled</b>}</td>
                <td data-label="Created">{fmtDate(u.created_at.slice(0, 10))}</td>
                <td className="row-actions">
                  <button className="btn outline small" onClick={() => setModal({ type: 'edit', user: u })}>Edit</button>
                  <button className="btn outline small" onClick={() => setModal({ type: 'reset', user: u })}>Reset password</button>
                  {u.id !== profile.id && (
                    <button className={`btn small ${u.active ? 'danger' : 'outline'}`} onClick={() => toggleActive(u)}>{u.active ? 'Disable' : 'Enable'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal?.type === 'create' && <CreateUser onClose={() => setModal(null)} onDone={(m) => { setModal(null); toast(m); load(); }} />}
      {modal?.type === 'edit' && <EditUser user={modal.user} self={modal.user.id === profile.id} onClose={() => setModal(null)} onDone={(m) => { setModal(null); toast(m); load(); }} />}
      {modal?.type === 'reset' && <ResetPassword user={modal.user} onClose={() => setModal(null)} onDone={(m) => { setModal(null); toast(m); load(); }} />}
      <Toasts toasts={toasts} />
    </div>
  );
}

function CreateUser({ onClose, onDone }) {
  const [f, setF] = useState({ full_name: '', username: '', email: '', password: randomPassword(), role: 'employee' });
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  function suggestId(name) {
    return name.trim().toLowerCase().split(/\s+/)[0]?.replace(/[^a-z0-9._-]/g, '') || '';
  }

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const r = await callFunction('users', { action: 'create', ...f, send_email: sendEmail });
      let msg = `User ${f.username} created.`;
      if (f.email && sendEmail) msg += r.emailSent ? ' Login details emailed.' : ' Email could not be sent, please share the login details yourself.';
      onDone(msg);
    } catch (err) {
      setError(err.message); setBusy(false);
    }
  }

  return (
    <Modal title="Create New User" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-scroll">
          <label>Full name</label>
          <input value={f.full_name} autoFocus required
            onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, full_name: v, username: x.username && x.username !== suggestId(x.full_name) ? x.username : suggestId(v) })); }} />
          <label>Login ID</label>
          <input value={f.username} onChange={set('username')} required autoCapitalize="none" placeholder="e.g. ravi" />
          <label>Email (login details will be sent here)</label>
          <input type="email" value={f.email} onChange={set('email')} placeholder="name@company.com" />
          <label>Password</label>
          <div className="pw-wrap">
            <input value={f.password} onChange={set('password')} required />
            <button type="button" className="link-btn" onClick={() => setF((x) => ({ ...x, password: randomPassword() }))}>New</button>
          </div>
          <label>Role</label>
          <select value={f.role} onChange={set('role')}>
            <option value="employee">Employee (sees tasks, moves own cards up to Implemented)</option>
            <option value="admin">Admin (full control)</option>
          </select>
          <label className="check"><input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} disabled={!f.email} /> Email the login details to this user</label>
          <p className="muted small">The user will be asked to choose their own password on first login.</p>
          {error && <div className="alert error">{error}</div>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn outline" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create'}</button>
        </div>
      </form>
    </Modal>
  );
}

function EditUser({ user, self, onClose, onDone }) {
  const [f, setF] = useState({ full_name: user.full_name, email: user.email || '', role: user.role });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await callFunction('users', { action: 'update', id: user.id, ...f });
      onDone('User updated');
    } catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <Modal title={`Edit ${user.username}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-scroll">
          <label>Full name</label>
          <input value={f.full_name} onChange={set('full_name')} required />
          <label>Email</label>
          <input type="email" value={f.email} onChange={set('email')} />
          <label>Role</label>
          <select value={f.role} onChange={set('role')} disabled={self}>
            <option value="employee">Employee</option>
            <option value="admin">Admin</option>
          </select>
          {error && <div className="alert error">{error}</div>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn outline" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onClose, onDone }) {
  const [pw, setPw] = useState(randomPassword());
  const [sendEmail, setSendEmail] = useState(Boolean(user.email));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const r = await callFunction('users', { action: 'reset_password', id: user.id, password: pw, send_email: sendEmail });
      onDone(`Password reset for ${user.username}.` + (sendEmail ? (r.emailSent ? ' New password emailed.' : ' Email could not be sent.') : ''));
    } catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <Modal title={`Reset password: ${user.full_name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-scroll">
          <label>New password</label>
          <div className="pw-wrap">
            <input value={pw} onChange={(e) => setPw(e.target.value)} required />
            <button type="button" className="link-btn" onClick={() => setPw(randomPassword())}>New</button>
          </div>
          <label className="check"><input type="checkbox" checked={sendEmail} disabled={!user.email} onChange={(e) => setSendEmail(e.target.checked)} /> Email the new password to {user.email || 'the user (no email saved)'}</label>
          <p className="muted small">Write it down or copy it before saving. They must change it at next login.</p>
          {error && <div className="alert error">{error}</div>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn outline" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Reset'}</button>
        </div>
      </form>
    </Modal>
  );
}
