import { useState } from 'react';
import { supabase, callFunction } from '../supabase.js';
import { useAuth } from '../App.jsx';
import { PRIORITIES } from '../lib/constants.js';
import Modal from './Modal.jsx';
import AssigneePicker from './AssigneePicker.jsx';

export default function TaskModal({ mode, task, people, stages, existingAssignees, onClose, onSaved, onError }) {
  const { profile } = useAuth();
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    project_stage: task?.project_stage || '',
    priority: task?.priority || '',
    start_date: task?.start_date || '',
    end_date: task?.end_date || '',
  });
  const [assignees, setAssignees] = useState(existingAssignees || []);
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const candidates = people.filter((p) => p.active);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!form.title.trim()) return setError('Task name is required.');
    if (!form.priority) return setError('Please select a priority.');
    if (form.start_date && form.end_date && form.end_date < form.start_date) return setError('End date cannot be before the start date.');
    if (assignees.length === 0) return setError('Select at least one assignee.');

    const removed = (existingAssignees || []).filter((id) => !assignees.includes(id));
    if (removed.length && !confirm(`Remove ${removed.length} person(s) from this task? Their card and comments will be deleted.`)) return;

    setBusy(true);
    const row = {
      title: form.title.trim(),
      description: form.description.trim(),
      project_stage: form.project_stage.trim(),
      priority: form.priority,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
    };

    try {
      let taskId = task?.id;
      if (mode === 'create') {
        const { data, error } = await supabase.from('tasks').insert({ ...row, created_by: profile.id }).select().single();
        if (error) throw error;
        taskId = data.id;
      } else {
        const { error } = await supabase.from('tasks').update(row).eq('id', taskId);
        if (error) throw error;
      }

      const added = assignees.filter((id) => !(existingAssignees || []).includes(id));
      if (added.length) {
        const { error } = await supabase.from('task_assignments').insert(added.map((user_id) => ({ task_id: taskId, user_id, status: 'today' })));
        if (error) throw error;
      }
      if (removed.length) {
        const { error } = await supabase.from('task_assignments').delete().eq('task_id', taskId).in('user_id', removed);
        if (error) throw error;
      }

      let msg = mode === 'create' ? 'Task created' : 'Task updated';
      if (added.length && sendEmail) {
        try {
          const r = await callFunction('notify-assignment', { task_id: taskId, user_ids: added });
          if (r.reason) msg += ` (no email sent: ${r.reason})`;
          else msg += ` and email sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'}`;
        } catch (err) {
          msg += ` (email failed: ${err.message})`;
        }
      }
      onSaved(msg);
    } catch (err) {
      setBusy(false);
      setError(err.message);
      onError?.(err.message);
    }
  }

  return (
    <Modal title={mode === 'create' ? 'Create New Task' : 'Edit Task'} onClose={onClose}>
      <form onSubmit={submit} className="task-form">
        <div className="modal-scroll">
          <input placeholder="Task Name" value={form.title} onChange={set('title')} autoFocus />
          <textarea placeholder="Task Description" rows={4} value={form.description} onChange={set('description')} />
          <input placeholder="Project Stage (e.g. Design, Assembly, Testing)" list="stage-list" value={form.project_stage} onChange={set('project_stage')} />
          <datalist id="stage-list">{stages.map((s) => <option key={s} value={s} />)}</datalist>
          <select value={form.priority} onChange={set('priority')} className={form.priority ? '' : 'placeholder'}>
            <option value="" disabled>Select Task Priority</option>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </select>
          <label>Planned Start Date</label>
          <input type="date" value={form.start_date} onChange={set('start_date')} />
          <label>Planned End Date (deadline)</label>
          <input type="date" value={form.end_date} min={form.start_date || undefined} onChange={set('end_date')} />
          <AssigneePicker people={candidates} value={assignees} onChange={setAssignees} />
          <label className="check">
            <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
            Email the {mode === 'create' ? '' : 'new '}assignees about this task
          </label>
          {error && <div className="alert error">{error}</div>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn outline" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : mode === 'create' ? 'Create' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
