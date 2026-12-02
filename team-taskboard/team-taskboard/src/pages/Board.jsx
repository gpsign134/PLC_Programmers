import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabase.js';
import { useAuth } from '../App.jsx';
import { STATUSES, PRIORITIES, allowedStatuses, todayISO } from '../lib/constants.js';
import TaskCard from '../components/TaskCard.jsx';
import TaskModal from '../components/TaskModal.jsx';
import CardDetail from '../components/CardDetail.jsx';
import { useToast, Toasts } from '../components/Toast.jsx';

export default function Board() {
  const { profile, isAdmin } = useAuth();
  const [cards, setCards] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [modal, setModal] = useState(null); // {mode:'create'} | {mode:'edit', task}
  const [detailId, setDetailId] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [overCol, setOverCol] = useState(null);
  const [filters, setFilters] = useState({ q: '', person: 'all', priority: 'all', overdue: false });
  const { toasts, toast } = useToast();
  const reloadTimer = useRef();

  const load = useCallback(async () => {
    const [a, p] = await Promise.all([
      supabase
        .from('task_assignments')
        .select('id, task_id, user_id, status, updated_at, task:tasks(*), comments(count)')
        .order('updated_at', { ascending: false }),
      supabase.from('profiles').select('id, username, full_name, role, active, email').order('full_name'),
    ]);
    if (a.error || p.error) {
      setLoadError((a.error || p.error).message);
    } else {
      setLoadError('');
      setCards(a.data.filter((c) => c.task).map((c) => ({ ...c, commentCount: c.comments?.[0]?.count ?? 0 })));
      setPeople(p.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const scheduleReload = () => {
      clearTimeout(reloadTimer.current);
      reloadTimer.current = setTimeout(load, 400);
    };
    const channel = supabase
      .channel('board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_assignments' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, scheduleReload)
      .subscribe();
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('focus', onFocus);
      clearTimeout(reloadTimer.current);
    };
  }, [load]);

  const peopleById = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);
  const today = todayISO();
  const isOverdue = (c) => c.status !== 'completed' && c.task.end_date && c.task.end_date < today;

  const visible = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return cards.filter((c) => {
      if (filters.person === 'me' && c.user_id !== profile.id) return false;
      if (!['all', 'me'].includes(filters.person) && c.user_id !== filters.person) return false;
      if (filters.priority !== 'all' && c.task.priority !== filters.priority) return false;
      if (filters.overdue && !isOverdue(c)) return false;
      if (q) {
        const who = peopleById[c.user_id]?.full_name || '';
        const hay = `${c.task.title} ${c.task.description} ${c.task.project_stage} ${who}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, filters, profile.id, peopleById, today]);

  const overdueCount = cards.filter(isOverdue).length;
  const myOpenCount = cards.filter((c) => c.user_id === profile.id && c.status !== 'completed').length;

  async function moveCard(card, status) {
    if (card.status === status) return;
    if (!allowedStatuses(profile, card).includes(status)) {
      toast(status === 'completed' ? 'Only an admin can mark a task as Completed.' : 'You can only move your own tasks.', 'error');
      return;
    }
    const prev = card.status;
    setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, status } : c)));
    const { error } = await supabase.from('task_assignments').update({ status }).eq('id', card.id);
    if (error) {
      setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, status: prev } : c)));
      toast(error.message, 'error');
    }
  }

  const detailCard = cards.find((c) => c.id === detailId);
  const stages = [...new Set(cards.map((c) => c.task.project_stage).filter(Boolean))];

  return (
    <div className="page board-page">
      <div className="board-toolbar">
        <div className="toolbar-left">
          <h1>Dashboard</h1>
          <div className="chips">
            <span className="chip">{myOpenCount} open for me</span>
            {overdueCount > 0 && (
              <button className={`chip danger ${filters.overdue ? 'on' : ''}`} onClick={() => setFilters((f) => ({ ...f, overdue: !f.overdue }))}>
                {overdueCount} overdue {filters.overdue ? '✕' : ''}
              </button>
            )}
          </div>
        </div>
        <div className="toolbar-right">
          <input className="search" placeholder="Search tasks…" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
          <select value={filters.person} onChange={(e) => setFilters((f) => ({ ...f, person: e.target.value }))}>
            <option value="all">Everyone</option>
            <option value="me">My tasks</option>
            {people.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
          <select value={filters.priority} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}>
            <option value="all">All priorities</option>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </select>
          {isAdmin && <button className="btn primary" onClick={() => setModal({ mode: 'create' })}>+ Create Task</button>}
        </div>
      </div>

      {loadError && <div className="alert error">Could not load tasks: {loadError}</div>}
      {loading ? (
        <div className="center-screen small"><div className="spinner" /></div>
      ) : (
        <>
        <nav className="col-jump" aria-label="Jump to column">
          {STATUSES.map((s) => (
            <button key={s.key} onClick={() => document.getElementById(`col-${s.key}`)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' })}>
              <span className="dot" style={{ background: s.color }} />{s.label} {visible.filter((c) => c.status === s.key).length}
            </button>
          ))}
        </nav>
        <div className="board">
          {STATUSES.map((s) => {
            const list = visible.filter((c) => c.status === s.key);
            const canDrop = dragging && dragging.status !== s.key && allowedStatuses(profile, dragging).includes(s.key);
            return (
              <section
                key={s.key}
                id={`col-${s.key}`}
                className={`column ${overCol === s.key && canDrop ? 'drop-ok' : ''} ${dragging && !canDrop && dragging.status !== s.key ? 'drop-no' : ''}`}
                onDragOver={(e) => { if (canDrop) { e.preventDefault(); setOverCol(s.key); } }}
                onDragLeave={() => setOverCol((c) => (c === s.key ? null : c))}
                onDrop={(e) => { e.preventDefault(); setOverCol(null); if (dragging) moveCard(dragging, s.key); setDragging(null); }}
              >
                <h2 className="column-head">
                  <span className="dot" style={{ background: s.color }} />
                  {s.label} <span className="count">({list.length})</span>
                </h2>
                <div className="column-body">
                  {list.map((c) => (
                    <TaskCard
                      key={c.id}
                      card={c}
                      person={peopleById[c.user_id]}
                      color={s.color}
                      overdue={isOverdue(c)}
                      mine={c.user_id === profile.id}
                      draggable={allowedStatuses(profile, c).length > 0}
                      onDragStart={() => setDragging(c)}
                      onDragEnd={() => { setDragging(null); setOverCol(null); }}
                      onClick={() => setDetailId(c.id)}
                    />
                  ))}
                  {list.length === 0 && <div className="empty">No tasks</div>}
                </div>
              </section>
            );
          })}
        </div>
        </>
      )}

      {modal && (
        <TaskModal
          mode={modal.mode}
          task={modal.task}
          people={people}
          stages={stages}
          existingAssignees={modal.task ? cards.filter((c) => c.task_id === modal.task.id).map((c) => c.user_id) : []}
          onClose={() => setModal(null)}
          onSaved={(msg) => { setModal(null); toast(msg); load(); }}
          onError={(msg) => toast(msg, 'error')}
        />
      )}

      {detailCard && (
        <CardDetail
          card={detailCard}
          siblings={cards.filter((c) => c.task_id === detailCard.task_id)}
          peopleById={peopleById}
          overdue={isOverdue(detailCard)}
          onClose={() => setDetailId(null)}
          onMove={(status) => moveCard(detailCard, status)}
          onEdit={() => { setDetailId(null); setModal({ mode: 'edit', task: detailCard.task }); }}
          onOpenSibling={(id) => setDetailId(id)}
          onChanged={(msg) => { if (msg) toast(msg); load(); }}
          onError={(msg) => toast(msg, 'error')}
        />
      )}

      <Toasts toasts={toasts} />
    </div>
  );
}
