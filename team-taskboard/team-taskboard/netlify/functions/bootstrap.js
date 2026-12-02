// One-time setup: creates the two default admin accounts if there are no admins yet.
// Called from the "First-time setup" link on the login page.
import { adminClient, wrap, loginEmail } from '../lib/server.js';

export const DEFAULT_ADMINS = [
  { username: 'admin1', full_name: 'Admin One', password: 'Admin@123' },
  { username: 'admin2', full_name: 'Admin Two', password: 'Admin@123' },
];

export const handler = wrap(async () => {
  const sb = adminClient();

  const { count, error: countErr } = await sb
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin');
  if (countErr) {
    throw new Error('Database is not ready. Did you run supabase/schema.sql in the Supabase SQL Editor? (' + countErr.message + ')');
  }
  if (count > 0) return { alreadyDone: true, message: 'Setup was already done. Log in with your admin account.' };

  const created = [];
  for (const a of DEFAULT_ADMINS) {
    const { data, error } = await sb.auth.admin.createUser({
      email: loginEmail(a.username),
      password: a.password,
      email_confirm: true,
      user_metadata: { username: a.username },
    });
    if (error) throw new Error(`Could not create ${a.username}: ${error.message}`);
    const { error: pErr } = await sb.from('profiles').insert({
      id: data.user.id,
      username: a.username,
      full_name: a.full_name,
      role: 'admin',
      must_change_password: true,
    });
    if (pErr) throw new Error(`Could not save ${a.username}: ${pErr.message}`);
    created.push(a.username);
  }
  return {
    created,
    message: 'Created admin1 and admin2. The password for both is Admin@123. You will be asked to change it after logging in.',
  };
});
