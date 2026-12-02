// Admin-only user management: create, update, reset password, enable/disable.
import {
  adminClient, wrap, requireAdmin, HttpError, loginEmail, USERNAME_RE,
  validatePassword, sendMail, emailLayout, escapeHtml, siteUrl,
} from '../lib/server.js';

export const handler = wrap(async (event, body) => {
  const sb = adminClient();
  const me = await requireAdmin(event, sb);

  switch (body.action) {
    case 'create':
      return createUser(sb, event, body);
    case 'update':
      return updateUser(sb, me, body);
    case 'reset_password':
      return resetPassword(sb, event, body);
    case 'set_active':
      return setActive(sb, me, body);
    default:
      throw new HttpError(400, 'Unknown action');
  }
});

async function createUser(sb, event, { username, full_name, email, password, role, send_email = true }) {
  username = (username || '').trim().toLowerCase();
  full_name = (full_name || '').trim();
  email = (email || '').trim();
  role = role === 'admin' ? 'admin' : 'employee';
  if (!USERNAME_RE.test(username)) throw new HttpError(400, 'Login ID must be 3-30 characters: letters, numbers, dot, dash or underscore');
  if (!full_name) throw new HttpError(400, 'Full name is required');
  if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Email address looks wrong');
  validatePassword(password);

  const { data: existing } = await sb.from('profiles').select('id').eq('username', username).maybeSingle();
  if (existing) throw new HttpError(400, `Login ID "${username}" is already taken`);

  const { data, error } = await sb.auth.admin.createUser({
    email: loginEmail(username),
    password,
    email_confirm: true,
    user_metadata: { username },
  });
  if (error) throw new HttpError(400, error.message);

  const { error: pErr } = await sb.from('profiles').insert({
    id: data.user.id, username, full_name, email: email || null, role, must_change_password: true,
  });
  if (pErr) {
    await sb.auth.admin.deleteUser(data.user.id);
    throw new HttpError(400, pErr.message);
  }

  let emailSent = false;
  if (email && send_email) {
    const url = siteUrl(event);
    emailSent = await sendMail({
      to: email,
      subject: 'Your Team Task Board account is ready',
      text: `Hello ${full_name},\n\nAn account has been created for you on the Team Task Board.\n\nWebsite: ${url}\nLogin ID: ${username}\nPassword: ${password}\n\nYou will be asked to set your own password the first time you log in.`,
      html: emailLayout('Welcome to the Team Task Board', `
        <p>Hello <b>${escapeHtml(full_name)}</b>,</p>
        <p>An account has been created for you. Use these details to log in:</p>
        <table cellpadding="8" style="background:#fff7ec;border-radius:10px;border:1px solid #ffe0b2;margin:12px 0">
          <tr><td style="color:#777">Website</td><td><a href="${escapeHtml(url)}" style="color:#e08a00">${escapeHtml(url)}</a></td></tr>
          <tr><td style="color:#777">Login ID</td><td><b>${escapeHtml(username)}</b></td></tr>
          <tr><td style="color:#777">Password</td><td><b>${escapeHtml(password)}</b></td></tr>
          <tr><td style="color:#777">Role</td><td>${role === 'admin' ? 'Admin' : 'Employee'}</td></tr>
        </table>
        <p>You will be asked to choose your own password the first time you log in.</p>
        <p style="text-align:center;margin-top:22px"><a href="${escapeHtml(url)}" style="background:#f7a21b;color:#fff;text-decoration:none;padding:12px 26px;border-radius:8px;font-weight:bold">Open Task Board</a></p>`),
    });
  }
  return { ok: true, id: data.user.id, emailSent };
}

async function updateUser(sb, me, { id, full_name, email, role }) {
  if (!id) throw new HttpError(400, 'Missing user');
  const patch = {};
  if (full_name !== undefined) {
    if (!full_name.trim()) throw new HttpError(400, 'Full name is required');
    patch.full_name = full_name.trim();
  }
  if (email !== undefined) {
    email = email.trim();
    if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Email address looks wrong');
    patch.email = email || null;
  }
  if (role !== undefined) {
    if (!['admin', 'employee'].includes(role)) throw new HttpError(400, 'Bad role');
    if (id === me.id && role !== 'admin') throw new HttpError(400, 'You cannot remove your own admin role');
    patch.role = role;
  }
  const { error } = await sb.from('profiles').update(patch).eq('id', id);
  if (error) throw new HttpError(400, error.message);
  return { ok: true };
}

async function resetPassword(sb, event, { id, password, send_email = true }) {
  if (!id) throw new HttpError(400, 'Missing user');
  validatePassword(password);
  const { error } = await sb.auth.admin.updateUserById(id, { password });
  if (error) throw new HttpError(400, error.message);
  await sb.from('profiles').update({ must_change_password: true }).eq('id', id);

  const { data: p } = await sb.from('profiles').select('*').eq('id', id).single();
  let emailSent = false;
  if (p?.email && send_email) {
    const url = siteUrl(event);
    emailSent = await sendMail({
      to: p.email,
      subject: 'Your Team Task Board password was reset',
      text: `Hello ${p.full_name},\n\nYour password was reset by an admin.\nLogin ID: ${p.username}\nNew password: ${password}\nWebsite: ${url}`,
      html: emailLayout('Password reset', `
        <p>Hello <b>${escapeHtml(p.full_name)}</b>,</p>
        <p>An admin has reset your password.</p>
        <p>Login ID: <b>${escapeHtml(p.username)}</b><br>New password: <b>${escapeHtml(password)}</b></p>
        <p>You will be asked to choose a new password when you log in at <a href="${escapeHtml(url)}">${escapeHtml(url)}</a>.</p>`),
    });
  }
  return { ok: true, emailSent };
}

async function setActive(sb, me, { id, active }) {
  if (!id) throw new HttpError(400, 'Missing user');
  if (id === me.id && !active) throw new HttpError(400, 'You cannot disable your own account');
  const { error } = await sb.from('profiles').update({ active: !!active }).eq('id', id);
  if (error) throw new HttpError(400, error.message);
  // Block / unblock the login itself
  await sb.auth.admin.updateUserById(id, { ban_duration: active ? 'none' : '876000h' });
  return { ok: true };
}
