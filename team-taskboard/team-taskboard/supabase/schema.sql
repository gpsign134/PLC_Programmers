-- =====================================================================
--  Team Task Board - database setup
--  Paste this whole file into Supabase > SQL Editor > New query > Run.
--  It is safe to run more than once.
-- =====================================================================

-- ---------- Tables ----------------------------------------------------

create table if not exists public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  username             text not null unique,
  full_name            text not null,
  email                text,
  role                 text not null default 'employee' check (role in ('admin','employee')),
  active               boolean not null default true,
  must_change_password boolean not null default true,
  created_at           timestamptz not null default now()
);

create table if not exists public.tasks (
  id            bigint generated always as identity primary key,
  title         text not null,
  description   text default '',
  project_stage text default '',
  priority      text not null default 'Medium' check (priority in ('High','Medium','Low')),
  start_date    date,
  end_date      date,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- One row per (task, employee). Each row is one card on the board with its own status.
create table if not exists public.task_assignments (
  id          bigint generated always as identity primary key,
  task_id     bigint not null references public.tasks(id) on delete cascade,
  user_id     uuid   not null references public.profiles(id) on delete cascade,
  status      text   not null default 'today'
              check (status in ('today','open','in_progress','implemented','blocked','completed')),
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  unique (task_id, user_id)
);

create table if not exists public.comments (
  id             bigint generated always as identity primary key,
  assignment_id  bigint not null references public.task_assignments(id) on delete cascade,
  user_id        uuid references public.profiles(id) on delete set null,
  body           text not null check (length(trim(body)) > 0),
  created_at     timestamptz not null default now()
);

create table if not exists public.status_history (
  id             bigint generated always as identity primary key,
  assignment_id  bigint not null references public.task_assignments(id) on delete cascade,
  changed_by     uuid references public.profiles(id) on delete set null,
  from_status    text,
  to_status      text not null,
  created_at     timestamptz not null default now()
);

create index if not exists idx_assign_task on public.task_assignments(task_id);
create index if not exists idx_assign_user on public.task_assignments(user_id);
create index if not exists idx_comments_assign on public.comments(assignment_id);
create index if not exists idx_history_assign on public.status_history(assignment_id);

-- ---------- Helper functions ------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

-- Called by the app after a user changes their own password.
create or replace function public.mark_password_changed()
returns void
language sql security definer set search_path = public
as $$
  update public.profiles set must_change_password = false where id = auth.uid();
$$;

-- ---------- Business rules (triggers) ---------------------------------

-- Employees may only change the STATUS of their OWN card, never to or from Completed.
create or replace function public.guard_assignment_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if public.is_admin() then
    new.updated_at := now();
    return new;
  end if;

  if old.user_id <> auth.uid() then
    raise exception 'You can only move your own tasks.';
  end if;
  if new.task_id <> old.task_id or new.user_id <> old.user_id then
    raise exception 'You can only change the status.';
  end if;
  if new.status = 'completed' then
    raise exception 'Only an admin can mark a task as Completed.';
  end if;
  if old.status = 'completed' then
    raise exception 'This task is already completed. Ask an admin to reopen it.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_assignment_update on public.task_assignments;
create trigger trg_guard_assignment_update
  before update on public.task_assignments
  for each row execute function public.guard_assignment_update();

-- Record every status change in the history table.
create or replace function public.log_status_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.status_history(assignment_id, changed_by, from_status, to_status)
    values (new.id, auth.uid(), null, new.status);
  elsif new.status is distinct from old.status then
    insert into public.status_history(assignment_id, changed_by, from_status, to_status)
    values (new.id, auth.uid(), old.status, new.status);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_log_status on public.task_assignments;
create trigger trg_log_status
  after insert or update on public.task_assignments
  for each row execute function public.log_status_change();

create or replace function public.touch_task()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_touch_task on public.tasks;
create trigger trg_touch_task
  before update on public.tasks
  for each row execute function public.touch_task();

-- ---------- Row Level Security ----------------------------------------

alter table public.profiles         enable row level security;
alter table public.tasks            enable row level security;
alter table public.task_assignments enable row level security;
alter table public.comments         enable row level security;
alter table public.status_history   enable row level security;

-- profiles: everyone logged in can see the team list; changes go through the
-- server function (service key), so no insert/update/delete policies here.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (public.is_active_user());

-- tasks: everyone sees, only admins write
drop policy if exists tasks_select on public.tasks;
drop policy if exists tasks_admin_write on public.tasks;
create policy tasks_select on public.tasks
  for select to authenticated using (public.is_active_user());
create policy tasks_admin_write on public.tasks
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- task_assignments (cards): everyone sees; admins do anything;
-- employees update their own card (trigger above enforces the rest)
drop policy if exists assign_select on public.task_assignments;
drop policy if exists assign_admin_insert on public.task_assignments;
drop policy if exists assign_admin_delete on public.task_assignments;
drop policy if exists assign_update on public.task_assignments;
create policy assign_select on public.task_assignments
  for select to authenticated using (public.is_active_user());
create policy assign_admin_insert on public.task_assignments
  for insert to authenticated with check (public.is_admin());
create policy assign_admin_delete on public.task_assignments
  for delete to authenticated using (public.is_admin());
create policy assign_update on public.task_assignments
  for update to authenticated
  using (public.is_admin() or (user_id = auth.uid() and public.is_active_user()))
  with check (public.is_admin() or (user_id = auth.uid() and status <> 'completed'));

-- comments: everyone sees and can add their own; admins or the author can delete
drop policy if exists comments_select on public.comments;
drop policy if exists comments_insert on public.comments;
drop policy if exists comments_delete on public.comments;
create policy comments_select on public.comments
  for select to authenticated using (public.is_active_user());
create policy comments_insert on public.comments
  for insert to authenticated with check (user_id = auth.uid() and public.is_active_user());
create policy comments_delete on public.comments
  for delete to authenticated using (public.is_admin() or user_id = auth.uid());

-- history: read only (written by trigger)
drop policy if exists history_select on public.status_history;
create policy history_select on public.status_history
  for select to authenticated using (public.is_active_user());

-- ---------- Grants ----------------------------------------------------
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.tasks, public.task_assignments, public.comments to authenticated;
grant select on public.status_history to authenticated;
grant execute on function public.is_admin(), public.is_active_user(), public.mark_password_changed() to authenticated;

-- ---------- Live updates (board refreshes by itself) -----------------
do $$
begin
  begin alter publication supabase_realtime add table public.task_assignments; exception when others then null; end;
  begin alter publication supabase_realtime add table public.tasks; exception when others then null; end;
  begin alter publication supabase_realtime add table public.comments; exception when others then null; end;
end $$;
