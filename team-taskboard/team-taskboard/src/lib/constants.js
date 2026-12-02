// Must match LOGIN_DOMAIN in netlify/lib/server.js
export const LOGIN_DOMAIN = 'users.taskboard.app';
export const loginEmail = (username) => `${username.trim().toLowerCase()}@${LOGIN_DOMAIN}`;

export const STATUSES = [
  { key: 'today', label: "Today's Task", color: '#8e44ad' },
  { key: 'open', label: 'Open', color: '#2f80ed' },
  { key: 'in_progress', label: 'In Progress', color: '#f7a21b' },
  { key: 'implemented', label: 'Implemented', color: '#00acc1' },
  { key: 'blocked', label: 'Blocked', color: '#e53935' },
  { key: 'completed', label: 'Completed', color: '#2fb344' },
];
export const STATUS = Object.fromEntries(STATUSES.map((s) => [s.key, s]));

export const PRIORITIES = ['High', 'Medium', 'Low'];

// Which columns a user may move a card into
export function allowedStatuses(profile, assignment) {
  if (!profile) return [];
  if (profile.role === 'admin') return STATUSES.map((s) => s.key);
  if (assignment.user_id !== profile.id) return [];
  if (assignment.status === 'completed') return [];
  return STATUSES.filter((s) => s.key !== 'completed').map((s) => s.key);
}

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

export const todayISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

export const fmtDate = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';

export const fmtDateTime = (ts) =>
  new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function randomPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  const arr = new Uint32Array(8);
  crypto.getRandomValues(arr);
  for (const n of arr) s += chars[n % chars.length];
  return s + '@' + (10 + (arr[0] % 90));
}
