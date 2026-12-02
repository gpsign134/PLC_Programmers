// Sends the "new task assigned" email (with a motivational quote) to each assignee.
import {
  adminClient, wrap, requireAdmin, HttpError, sendMail, emailLayout,
  escapeHtml, siteUrl, randomQuote, mailConfigured,
} from '../lib/server.js';

const fmt = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
const PRIORITY_COLOR = { High: '#e53935', Medium: '#f2b200', Low: '#43a047' };

export const handler = wrap(async (event, { task_id, user_ids }) => {
  const sb = adminClient();
  const admin = await requireAdmin(event, sb);
  if (!task_id || !Array.isArray(user_ids) || user_ids.length === 0) throw new HttpError(400, 'Missing task or assignees');
  if (!mailConfigured()) return { sent: 0, skipped: user_ids.length, reason: 'Email is not set up yet' };

  const { data: task, error } = await sb.from('tasks').select('*').eq('id', task_id).single();
  if (error || !task) throw new HttpError(404, 'Task not found');

  const { data: people } = await sb.from('profiles').select('id, full_name, email').in('id', user_ids);
  const { data: all } = await sb.from('task_assignments').select('user_id').eq('task_id', task_id);
  const { data: names } = await sb.from('profiles').select('id, full_name').in('id', (all || []).map((a) => a.user_id));
  const team = (names || []).map((n) => n.full_name).join(', ');
  const url = siteUrl(event);

  let sent = 0;
  for (const p of people || []) {
    if (!p.email) continue;
    const [quote, author] = randomQuote();
    const ok = await sendMail({
      to: p.email,
      subject: `New task assigned: ${task.title}`,
      text: [
        `Hello ${p.full_name},`, '',
        `${admin.full_name} has assigned you a new task.`, '',
        `Task: ${task.title}`,
        `Description: ${task.description || '-'}`,
        `Project stage: ${task.project_stage || '-'}`,
        `Priority: ${task.priority}`,
        `Start date: ${fmt(task.start_date)}`,
        `Deadline: ${fmt(task.end_date)}`,
        `Assigned to: ${team}`, '',
        `"${quote}" - ${author}`, '',
        `Open the board: ${url}`,
      ].join('\n'),
      html: emailLayout('New task assigned to you', `
        <p>Hello <b>${escapeHtml(p.full_name)}</b>,</p>
        <p><b>${escapeHtml(admin.full_name)}</b> has assigned you a new task.</p>
        <div style="border-left:4px solid #f7a21b;background:#fff7ec;border-radius:8px;padding:14px 16px;margin:14px 0">
          <div style="font-size:18px;font-weight:bold;margin-bottom:6px">${escapeHtml(task.title)}</div>
          <div style="white-space:pre-wrap;color:#444">${escapeHtml(task.description || '')}</div>
        </div>
        <table cellpadding="6" style="font-size:14px">
          <tr><td style="color:#777">Priority</td><td><span style="background:${PRIORITY_COLOR[task.priority] || '#999'};color:#fff;border-radius:10px;padding:2px 10px">${escapeHtml(task.priority)}</span></td></tr>
          <tr><td style="color:#777">Project stage</td><td>${escapeHtml(task.project_stage || '-')}</td></tr>
          <tr><td style="color:#777">Start date</td><td>${fmt(task.start_date)}</td></tr>
          <tr><td style="color:#777">Deadline</td><td><b>${fmt(task.end_date)}</b></td></tr>
          <tr><td style="color:#777">Assigned to</td><td>${escapeHtml(team)}</td></tr>
        </table>
        <div style="margin:22px 0;padding:16px 18px;background:#fffaf2;border-radius:10px;text-align:center;font-style:italic;color:#5a4a2a">
          “${escapeHtml(quote)}”<br><span style="font-style:normal;color:#999;font-size:13px">— ${escapeHtml(author)}</span>
        </div>
        <p style="text-align:center"><a href="${escapeHtml(url)}" style="background:#f7a21b;color:#fff;text-decoration:none;padding:12px 26px;border-radius:8px;font-weight:bold">Open Task Board</a></p>
        <p style="color:#777;font-size:13px">If you face any difficulty, add a comment on the task card so the admin can help.</p>`),
    });
    if (ok) sent++;
  }
  return { sent };
});
