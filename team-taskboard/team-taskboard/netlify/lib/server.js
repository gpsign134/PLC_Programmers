// Shared helpers for the Netlify server functions.
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';

// Usernames are turned into a hidden login email for Supabase Auth.
// Must match LOGIN_DOMAIN in src/lib/constants.js
export const LOGIN_DOMAIN = 'users.taskboard.app';
export const loginEmail = (username) => `${username.trim().toLowerCase()}@${LOGIN_DOMAIN}`;

export function adminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new HttpError(500, 'Server is not configured: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in Netlify.');
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export function wrap(fn) {
  return async (event) => {
    try {
      if (event.httpMethod !== 'POST') return json(405, { error: 'Use POST' });
      const body = event.body ? JSON.parse(event.body) : {};
      const result = await fn(event, body);
      return json(200, result ?? { ok: true });
    } catch (err) {
      console.error(err);
      return json(err.status || 500, { error: err.message || 'Something went wrong' });
    }
  };
}

// Make sure the caller is a logged-in, active admin. Returns their profile.
export async function requireAdmin(event, sb) {
  const auth = event.headers.authorization || event.headers.Authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Not logged in');
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) throw new HttpError(401, 'Session expired, please log in again');
  const { data: profile } = await sb.from('profiles').select('*').eq('id', data.user.id).single();
  if (!profile || profile.role !== 'admin' || !profile.active) throw new HttpError(403, 'Only an admin can do this');
  return profile;
}

export const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

export function validatePassword(pw) {
  if (!pw || pw.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
}

// ------------------------------------------------------------------ email

export function mailConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transporter;
function getTransport() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: Number(process.env.SMTP_PORT || 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

// Returns true if sent, false if email is not configured or failed (never throws).
export async function sendMail({ to, subject, html, text }) {
  if (!to) return false;
  if (!mailConfigured()) {
    console.warn('Email skipped: SMTP_USER / SMTP_PASS not set');
    return false;
  }
  try {
    const fromName = process.env.MAIL_FROM_NAME || 'Team Task Board';
    await getTransport().sendMail({
      from: `"${fromName}" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text,
    });
    return true;
  } catch (err) {
    console.error('Email failed', err);
    return false;
  }
}

export function siteUrl(event) {
  // Netlify sets URL automatically; fall back to the request origin.
  return process.env.SITE_URL || process.env.URL || (event.headers.origin ?? '');
}

export const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function emailLayout(title, inner) {
  return `<!doctype html><html><body style="margin:0;background:#fff7ec;font-family:Arial,Helvetica,sans-serif;color:#1f1f1f">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0"><tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #ffe0b2">
      <tr><td style="background:#f7a21b;color:#fff;padding:18px 24px;font-size:20px;font-weight:bold">${escapeHtml(title)}</td></tr>
      <tr><td style="padding:24px;font-size:15px;line-height:1.55">${inner}</td></tr>
      <tr><td style="padding:14px 24px;background:#fafafa;color:#888;font-size:12px">This is an automatic message from the Team Task Board.</td></tr>
    </table>
  </td></tr></table></body></html>`;
}

export const QUOTES = [
  ['The secret of getting ahead is getting started.', 'Mark Twain'],
  ['Quality is not an act, it is a habit.', 'Aristotle'],
  ['It always seems impossible until it is done.', 'Nelson Mandela'],
  ['Great things are done by a series of small things brought together.', 'Vincent van Gogh'],
  ['Alone we can do so little; together we can do so much.', 'Helen Keller'],
  ['Do what you can, with what you have, where you are.', 'Theodore Roosevelt'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['The future depends on what you do today.', 'Mahatma Gandhi'],
  ['Success is the sum of small efforts, repeated day in and day out.', 'Robert Collier'],
  ['Excellence is doing ordinary things extraordinarily well.', 'John W. Gardner'],
  ['Talent wins games, but teamwork and intelligence win championships.', 'Michael Jordan'],
  ['You don’t have to be great to start, but you have to start to be great.', 'Zig Ziglar'],
  ['Focus on being productive instead of busy.', 'Tim Ferriss'],
  ['Done is better than perfect.', 'Sheryl Sandberg'],
  ['Small daily improvements over time lead to stunning results.', 'Robin Sharma'],
  ['Arise, awake, and stop not till the goal is reached.', 'Swami Vivekananda'],
  ['Dream is not that which you see while sleeping, it is something that does not let you sleep.', 'A. P. J. Abdul Kalam'],
  ['If you want to shine like a sun, first burn like a sun.', 'A. P. J. Abdul Kalam'],
  ['Coming together is a beginning, staying together is progress, and working together is success.', 'Henry Ford'],
  ['The only way to do great work is to love what you do.', 'Steve Jobs'],
  ['Problems are not stop signs, they are guidelines.', 'Robert H. Schuller'],
  ['Discipline is the bridge between goals and accomplishment.', 'Jim Rohn'],
  ['Believe you can and you’re halfway there.', 'Theodore Roosevelt'],
  ['Every accomplishment starts with the decision to try.', 'John F. Kennedy'],
];

export const randomQuote = () => QUOTES[Math.floor(Math.random() * QUOTES.length)];
