-- DSE 12-Day OJT Tracker: tables, login sessions and API functions.
--
-- Access model: the website only holds the public (publishable) key, so the
-- tables are closed to it. Every read and write goes through the functions at
-- the bottom, and each one checks the session token issued by app_login().

create schema if not exists app_private;
revoke all on schema app_private from public;

-- ---------------------------------------------------------------- tables

create table public.stls (
  id uuid primary key default gen_random_uuid(),
  emp_code text not null unique,
  name text not null,
  branch text not null,
  designation text,
  project text default 'P&G'
);

create table public.dses (
  id uuid primary key default gen_random_uuid(),
  emp_code text not null unique check (emp_code = upper(emp_code)),
  name text not null,
  mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  section text not null,
  stl_id uuid not null references public.stls (id),
  date_of_joining date not null,
  training_start_date date not null check (training_start_date >= date_of_joining),
  is_new boolean not null default true,
  assigned_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active', 'completed')),
  total_score int not null default 0 check (total_score between 0 and 1200),
  completed_at timestamptz
);
create index dses_stl_id_idx on public.dses (stl_id);

create table public.training_logs (
  id uuid primary key default gen_random_uuid(),
  dse_id uuid not null references public.dses (id) on delete cascade,
  log_date date not null,
  training_day int check (training_day between 1 and 12),
  status text not null check (status in ('present', 'stl_absent')),
  score_total int not null default 0 check (score_total between 0 and 100),
  score_breakdown jsonb not null default '{}',
  checklist_status jsonb not null default '{}',
  remarks text,
  day_end_saved_at timestamptz,
  unique (dse_id, log_date),
  unique (dse_id, training_day),
  -- An STL-absent date never uses up one of the 12 training days.
  check ((status = 'present') = (training_day is not null))
);

alter table public.stls enable row level security;
alter table public.dses enable row level security;
alter table public.training_logs enable row level security;
-- No policies on purpose: see the access model above.
revoke all on public.stls, public.dses, public.training_logs from anon, authenticated;

create table app_private.admins (
  username text primary key check (username = lower(username)),
  password_hash text not null
);
create table app_private.sessions (
  token_hash bytea primary key,
  stl_id uuid references public.stls (id) on delete cascade, -- null = admin
  expires_at timestamptz not null
);
create table app_private.login_failures (
  account text not null,
  failed_at timestamptz not null default now()
);
create index login_failures_idx on app_private.login_failures (account, failed_at);
alter table app_private.admins enable row level security;
alter table app_private.sessions enable row level security;
alter table app_private.login_failures enable row level security;

-- ---------------------------------------------------------------- helpers

create function app_private.today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

create function app_private.require_session(p_token text)
returns app_private.sessions
language plpgsql stable set search_path = '' as $$
declare s app_private.sessions;
begin
  select * into s from app_private.sessions
  where token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8')) and expires_at > now();
  if not found then raise exception 'SESSION_EXPIRED'; end if;
  return s;
end $$;

-- Locks and returns a DSE the session may act on (admin: any, STL: own only).
create function app_private.lock_dse(p_session app_private.sessions, p_dse_id uuid)
returns public.dses
language plpgsql set search_path = '' as $$
declare d public.dses;
begin
  select * into d from public.dses
  where id = p_dse_id and (p_session.stl_id is null or stl_id = p_session.stl_id)
  for update;
  if not found then raise exception 'This DSE is not assigned to you.'; end if;
  return d;
end $$;

create function app_private.check_log_date(p_dse public.dses, p_date date)
returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_dse.status = 'completed' then raise exception 'This DSE has already completed all 12 days.'; end if;
  if p_date is null then raise exception 'Choose a date.'; end if;
  if p_date > app_private.today() then raise exception 'You cannot log a future date.'; end if;
  if p_date < p_dse.training_start_date then raise exception 'That date is before the training start date.'; end if;
  if exists (select 1 from public.training_logs where dse_id = p_dse.id and log_date = p_date) then
    raise exception 'That date is already logged and locked.';
  end if;
end $$;

-- Tells open screens to refetch. The payload is empty, so the public channel
-- carries no data.
create function app_private.notify_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', 'ojt-changes', false);
  return null;
end $$;
create trigger dses_changed after insert or update or delete on public.dses
  for each statement execute function app_private.notify_change();
create trigger training_logs_changed after insert or update or delete on public.training_logs
  for each statement execute function app_private.notify_change();

-- ---------------------------------------------------------------- login

-- Public: names for the login selector. Never returns employee codes.
create function public.login_directory() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'name', s.name, 'branch', s.branch,
    'new_count', (select count(*) from public.dses d where d.stl_id = s.id and d.is_new)
  ) order by s.name), '[]')
  from public.stls s
$$;

-- Failures are returned, not raised, so that the failure record is kept.
create function public.app_login(p_username text, p_stl_id uuid, p_password text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_account text := coalesce(p_stl_id::text, lower(trim(p_username)), '');
  v_stl public.stls;
  v_ok boolean := false;
  v_token text;
begin
  if p_stl_id is null and not exists (select 1 from app_private.admins where username = v_account) then
    return jsonb_build_object('error', 'Incorrect username or password.');
  end if;

  perform pg_advisory_xact_lock(hashtext(v_account));
  delete from app_private.login_failures where failed_at < now() - interval '15 minutes';
  if (select count(*) from app_private.login_failures where account = v_account) >= 8 then
    return jsonb_build_object('error', 'Too many wrong attempts. Try again in 15 minutes.');
  end if;

  if p_stl_id is null then
    select password_hash = extensions.crypt(coalesce(p_password, ''), password_hash) into v_ok
    from app_private.admins where username = v_account;
  else
    select * into v_stl from public.stls where id = p_stl_id;
    v_ok := found and upper(trim(p_password)) = upper(v_stl.emp_code);
  end if;

  if v_ok is not true then
    insert into app_private.login_failures (account) values (v_account);
    return jsonb_build_object('error', case when p_stl_id is null
      then 'Incorrect username or password.'
      else 'Incorrect password. Use your STL employee code.' end);
  end if;

  delete from app_private.login_failures where account = v_account;
  delete from app_private.sessions where expires_at < now();
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into app_private.sessions values
    (sha256(convert_to(v_token, 'UTF8')), p_stl_id, now() + interval '7 days');
  return jsonb_build_object(
    'token', v_token,
    'role', case when p_stl_id is null then 'admin' else 'stl' end,
    'name', coalesce(v_stl.name, 'Admin'),
    'branch', v_stl.branch);
end $$;

create function public.app_logout(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from app_private.sessions where token_hash = sha256(convert_to(p_token, 'UTF8'))
$$;

-- ---------------------------------------------------------------- reads

create function public.get_dashboard(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s app_private.sessions := app_private.require_session(p_token);
begin
  return jsonb_build_object(
    'stls', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'branch', t.branch, 'designation', t.designation
      ) order by t.name), '[]')
      from public.stls t where s.stl_id is null or t.id = s.stl_id),
    'dses', (
      select coalesce(jsonb_agg(to_jsonb(d) || jsonb_build_object(
        'days_done', l.days_done, 'absent_count', l.absent_count,
        'last_log_date', l.last_log_date, 'last_present_date', l.last_present_date
      ) order by d.assigned_at desc), '[]')
      from public.dses d
      cross join lateral (
        select count(*) filter (where status = 'present') as days_done,
               count(*) filter (where status = 'stl_absent') as absent_count,
               max(log_date) as last_log_date,
               max(log_date) filter (where status = 'present') as last_present_date
        from public.training_logs where dse_id = d.id
      ) l
      where s.stl_id is null or d.stl_id = s.stl_id));
end $$;

create function public.get_logs(p_token text, p_dse_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s app_private.sessions := app_private.require_session(p_token);
begin
  return (
    select coalesce(jsonb_agg(to_jsonb(l) order by l.log_date), '[]')
    from public.training_logs l join public.dses d on d.id = l.dse_id
    where d.id = p_dse_id and (s.stl_id is null or d.stl_id = s.stl_id));
end $$;

-- ---------------------------------------------------------------- writes

create function public.assign_dse(
  p_token text, p_emp_code text, p_name text, p_mobile text, p_section text,
  p_stl_id uuid, p_date_of_joining date, p_training_start_date date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  s app_private.sessions := app_private.require_session(p_token);
  v_code text := upper(trim(p_emp_code));
  v_id uuid;
begin
  if s.stl_id is not null then raise exception 'Only the admin can assign a DSE.'; end if;
  if coalesce(v_code, '') !~ '^[A-Z0-9/-]{2,20}$' then raise exception 'Enter a valid employee code.'; end if;
  if coalesce(length(trim(p_name)), 0) not between 2 and 80 then raise exception 'Enter the full name.'; end if;
  if coalesce(p_mobile, '') !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number.'; end if;
  if coalesce(length(trim(p_section)), 0) not between 1 and 60 then raise exception 'Enter a section or batch.'; end if;
  if not exists (select 1 from public.stls where id = p_stl_id) then raise exception 'Choose an STL.'; end if;
  if p_date_of_joining is null or p_training_start_date is null then raise exception 'Enter both dates.'; end if;
  if p_training_start_date < p_date_of_joining then
    raise exception 'Training cannot start before the date of joining.';
  end if;
  insert into public.dses (emp_code, name, mobile, section, stl_id, date_of_joining, training_start_date)
  values (v_code, trim(p_name), p_mobile, trim(p_section), p_stl_id, p_date_of_joining, p_training_start_date)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Employee code % is already assigned.', v_code;
end $$;

create function public.mark_seen(p_token text, p_dse_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s app_private.sessions := app_private.require_session(p_token);
begin
  update public.dses set is_new = false where id = p_dse_id and stl_id = s.stl_id and is_new;
end $$;

create function public.mark_stl_absent(p_token text, p_dse_id uuid, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.dses := app_private.lock_dse(app_private.require_session(p_token), p_dse_id);
begin
  perform app_private.check_log_date(d, p_date);
  insert into public.training_logs (dse_id, log_date, status, day_end_saved_at)
  values (d.id, p_date, 'stl_absent', now());
end $$;

create function public.save_day(
  p_token text, p_dse_id uuid, p_date date, p_day int,
  p_scores jsonb, p_checklist jsonb, p_remarks text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s app_private.sessions := app_private.require_session(p_token);
  d public.dses;
  v_next int;
  v_last date;
  v_total int;
begin
  if s.stl_id is null then raise exception 'Only the assigned STL can score a training day.'; end if;
  d := app_private.lock_dse(s, p_dse_id);
  perform app_private.check_log_date(d, p_date);

  select count(*) + 1, max(log_date) into v_next, v_last
  from public.training_logs where dse_id = d.id and status = 'present';
  if p_day is distinct from v_next then
    raise exception 'Day % is the next pending day. Refresh and try again.', v_next;
  end if;
  if p_date <= v_last then
    raise exception 'Day % must be dated after Day %.', v_next, v_next - 1;
  end if;

  if (select count(*) from jsonb_each(p_scores) e
      where e.key in ('product', 'bcp', 'pfd_pda', 'selling')
        and e.value::text ~ '^([0-9]|1[0-9]|2[0-5])$') is distinct from 4
     or (select count(*) from jsonb_object_keys(p_scores)) <> 4 then
    raise exception 'Score all 4 categories from 0 to 25.';
  end if;
  if jsonb_typeof(p_checklist) is distinct from 'object' or length(p_checklist::text) > 4000 then
    raise exception 'The checklist is not valid.';
  end if;
  if length(p_remarks) > 2000 then raise exception 'Keep remarks under 2000 characters.'; end if;
  select sum(value::int) into v_total from jsonb_each_text(p_scores);

  insert into public.training_logs
    (dse_id, log_date, training_day, status, score_total, score_breakdown, checklist_status, remarks, day_end_saved_at)
  values (d.id, p_date, v_next, 'present', v_total, p_scores, p_checklist, nullif(trim(p_remarks), ''), now());

  update public.dses set
    is_new = false,
    total_score = (select sum(score_total) from public.training_logs where dse_id = d.id),
    status = case when v_next = 12 then 'completed' else 'active' end,
    completed_at = case when v_next = 12 then now() end
  where id = d.id;
end $$;

-- ---------------------------------------------------------------- grants

revoke execute on all functions in schema app_private from public;
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in
      ('login_directory', 'app_login', 'app_logout', 'get_dashboard', 'get_logs',
       'assign_dse', 'mark_seen', 'mark_stl_absent', 'save_day')
  loop
    execute format('revoke execute on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
