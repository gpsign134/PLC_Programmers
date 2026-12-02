import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase.js';
import { useAuth } from '../App.jsx';
import { STATUS, STATUSES, allowedStatuses, fmtDate, fmtDateTime, initials } from '../lib/constants.js';
import Modal from './Modal.jsx';

export default function CardDetail({ card, siblings, peopleById, overdue, onClose, onMove, onEdit, onOpenSibling, onChanged, onError }) {
  const { profile, isAdmin } = useAuth();
  const t = card.task;
  const person = peopleById[card.user_id];
  const allowed = allowedStatuses(profile, card);
  const [comments, setComments] = useState([]);
  const [history, setHistory] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('comments');

  const loadExtra = useCallback(async () => {
    const [c, h] = await Promise.all([
      supabase.from('comments').select('*').eq('assignment_id', card.id).order('created_at'),
      supabase.from('status_history').select('*').eq('assignment_id', card.id).order('created_at', { ascending: false }),
    ]);
    if (!c.error) setComments(c.data);
    if (!h.error) setHistory(h.data);
  }, [card.id]);

  useEffect(() => { loadExtra(); }, [loadExtra, card.status, card.commentCount]);

  async function addComment(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('comments').insert({ assignment_id: card.id, user_id: profile.id, body: text.trim() });
    setBusy(false);
    if (error) return onError(error.message);
    setText('');
    loadExtra();
    onChanged();
  }

  async function deleteComment(id) {
    if (!confirm('Delete this comment?')) return;
    const { error } = await supabase.from('comments').delete().eq('id', id);
    if (error) return onError(error.message);
    loadExtra();
    onChanged();
  }

  async function removePerson() {
    const last = siblings.length === 1;
    if (!confirm(last
      ? `${person?.full_name} is the only person on this task. Removing them deletes the whole task. Continue?`
      : `Remove ${person?.full_name} from this task? Their card and its comments will be deleted.`)) return;
    const q = last ? supabase.from('tasks').delete().eq('id', t.id) : supabase.from('task_assignments').delete().eq('id', card.id);
    const { error } = await q;
    if (error) return onError(error.message);
    onClose();
    onChanged(last ? 'Task deleted' : 'Person removed from task');
  }

  async function deleteTask() {
    if (!confirm(`Delete "${t.title}" for everyone (${siblings.length} card${siblings.length > 1 ? 's' : ''})? This cannot be undone.`)) return;
    const { error } = await supabase.from('tasks').delete().eq('id', t.id);
    if (error) return onError(error.message);
    onClose();
    onChanged('Task deleted');
  }

  const name = (id) => peopleById[id]?.full_name || 'Someone';

  return (
    <Modal title={t.title} onClose={onClose} wide>
      <div className="modal-scroll detail">
        <div className="detail-grid">
          <div>
            <div className="detail-badges">
              <span className={`badge prio-${t.priority.toLowerCase()}`}>{t.priority}</span>
              {t.project_stage && <span className="badge stage-badge">{t.project_stage}</span>}
              {overdue && <span className="badge late">Overdue</span>}
            </div>
            {t.description ? <p className="detail-desc">{t.description}</p> : <p className="muted">No description.</p>}
            <dl className="facts">
              <dt>Start</dt><dd>{fmtDate(t.start_date) || '-'}</dd>
              <dt>Deadline</dt><dd className={overdue ? 'late-text' : ''}>{fmtDate(t.end_date) || '-'}</dd>
              <dt>This card</dt><dd><span className="avatar sm">{initials(person?.full_name)}</span> {person?.full_name}</dd>
              {siblings.length > 1 && (
                <>
                  <dt>Also on task</dt>
                  <dd className="siblings">
                    {siblings.filter((s) => s.id !== card.id).map((s) => (
                      <button key={s.id} className="sib" onClick={() => onOpenSibling(s.id)} title="Open their card">
                        {name(s.user_id)} <span className="dot" style={{ background: STATUS[s.status].color }} /> {STATUS[s.status].label}
                      </button>
                    ))}
                  </dd>
                </>
              )}
            </dl>
          </div>

          <div className="status-box">
            <label>Status</label>
            {allowed.length ? (
              <select value={card.status} onChange={(e) => onMove(e.target.value)}>
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key} disabled={!allowed.includes(s.key)}>
                    {s.label}{!allowed.includes(s.key) ? ' (admin only)' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div className="status-static"><span className="dot" style={{ background: STATUS[card.status].color }} /> {STATUS[card.status].label}</div>
            )}
            {!isAdmin && card.user_id === profile.id && card.status === 'implemented' && (
              <p className="muted small">Waiting for an admin to check and mark it Completed.</p>
            )}
            {!isAdmin && card.user_id !== profile.id && <p className="muted small">Only {person?.full_name} or an admin can move this card.</p>}

            {isAdmin && (
              <div className="admin-actions">
                <button className="btn outline small" onClick={onEdit}>✎ Edit task</button>
                <button className="btn outline small" onClick={removePerson}>Remove {person?.full_name?.split(' ')[0]}</button>
                <button className="btn danger small" onClick={deleteTask}>Delete task</button>
              </div>
            )}
          </div>
        </div>

        <div className="detail-tabs">
          <button className={tab === 'comments' ? 'on' : ''} onClick={() => setTab('comments')}>Comments ({comments.length})</button>
          <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>History</button>
        </div>

        {tab === 'comments' ? (
          <div className="comments-box">
            {comments.length === 0 && <p className="muted">No comments yet. Facing a difficulty? Write it here so the admin can help.</p>}
            {comments.map((c) => (
              <div key={c.id} className={`comment ${c.user_id === profile.id ? 'own' : ''}`}>
                <span className="avatar sm">{initials(name(c.user_id))}</span>
                <div className="comment-body">
                  <div className="comment-head">
                    <b>{name(c.user_id)}</b> <span className="muted small">{fmtDateTime(c.created_at)}</span>
                    {(isAdmin || c.user_id === profile.id) && <button className="link-btn small" onClick={() => deleteComment(c.id)}>Delete</button>}
                  </div>
                  <div className="comment-text">{c.body}</div>
                </div>
              </div>
            ))}
            <form className="comment-form" onSubmit={addComment}>
              <textarea rows={2} placeholder="Write a comment or a difficulty you are facing…" value={text} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) addComment(e); }} />
              <button className="btn primary" disabled={busy || !text.trim()}>Send</button>
            </form>
          </div>
        ) : (
          <ul className="history">
            {history.map((h) => (
              <li key={h.id}>
                <span className="muted small">{fmtDateTime(h.created_at)}</span>{' '}
                <b>{name(h.changed_by)}</b>{' '}
                {h.from_status
                  ? <>moved it from <b>{STATUS[h.from_status]?.label}</b> to <b>{STATUS[h.to_status]?.label}</b></>
                  : <>assigned it ({STATUS[h.to_status]?.label})</>}
              </li>
            ))}
            {history.length === 0 && <li className="muted">No history yet.</li>}
          </ul>
        )}
      </div>
    </Modal>
  );
}
