import { initials } from '../lib/constants.js';

export default function TaskCard({ card, person, color, overdue, mine, draggable, onDragStart, onDragEnd, onClick }) {
  const t = card.task;
  return (
    <article
      className={`card ${overdue ? 'overdue' : ''} ${mine ? 'mine' : ''}`}
      style={{ borderLeftColor: color }}
      draggable={draggable}
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(card.id)); onDragStart(); }}
      onDragEnd={onDragEnd}
      onClick={onClick}
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}
    >
      <h3>{t.title}</h3>
      {t.description && <p className="card-desc">{t.description}</p>}
      <div className="card-meta">
        <span className={`badge prio-${t.priority.toLowerCase()}`}>{t.priority}</span>
        <span className="stage" title="Project stage">{t.project_stage}</span>
        <span className="avatar sm" title={person?.full_name || 'Unknown'}>{initials(person?.full_name)}</span>
      </div>
      <div className="card-foot">
        {t.end_date && <span className={overdue ? 'due late' : 'due'}>⏱ {overdue ? 'Late · ' : ''}{shortDate(t.end_date)}</span>}
        <span className="who">{person?.full_name}</span>
        {card.commentCount > 0 && <span className="comments" title="Comments">💬 {card.commentCount}</span>}
      </div>
    </article>
  );
}

const shortDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
