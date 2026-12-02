import { useEffect, useRef, useState } from 'react';
import { initials } from '../lib/constants.js';

export default function AssigneePicker({ people, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef();

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const shown = people.filter((p) => p.full_name.toLowerCase().includes(q.toLowerCase()));
  const employees = people.filter((p) => p.role !== 'admin');
  const allSelected = employees.length > 0 && employees.every((p) => value.includes(p.id));
  const toggle = (id) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  const selectedPeople = people.filter((p) => value.includes(p.id));

  return (
    <div className="picker" ref={ref}>
      <button type="button" className={`picker-btn ${value.length ? '' : 'placeholder'}`} onClick={() => setOpen(!open)}>
        <span>
          {value.length === 0 ? 'Select Assignees' : allSelected && value.length === employees.length ? `All employees (${value.length})` : selectedPeople.map((p) => p.full_name).join(', ')}
        </span>
        <span className="caret">▾</span>
      </button>
      {open && (
        <div className="picker-menu">
          <input placeholder="Search name…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <label className="picker-row all">
            <input type="checkbox" checked={allSelected} onChange={() => onChange(allSelected ? value.filter((id) => !employees.some((e) => e.id === id)) : [...new Set([...value, ...employees.map((p) => p.id)])])} />
            <b>Select all employees</b>
          </label>
          {shown.map((p) => (
            <label key={p.id} className="picker-row">
              <input type="checkbox" checked={value.includes(p.id)} onChange={() => toggle(p.id)} />
              <span className="avatar sm">{initials(p.full_name)}</span>
              {p.full_name}
              {p.role === 'admin' && <span className="muted small"> (admin)</span>}
            </label>
          ))}
          {shown.length === 0 && <div className="muted small pad">No one found</div>}
        </div>
      )}
    </div>
  );
}
