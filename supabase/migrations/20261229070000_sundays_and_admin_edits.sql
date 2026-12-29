-- Sundays are not training days, and the admin can correct DSEs and saved days.

-- The one switch for the Sunday rule. To count Sundays again, run this function
-- again with "select false".
create function app_private.skip_sundays() returns boolean
language sql immutable set search_path = '' as $$ select true $$;

alter table public.training_logs add column edited_at timestamptz; -- set by admin edits

-- ---------------------------------------------------------------- helpers

-- Rules for any logged date. p_log_id is the row being moved, if there is one.
create function app_private.check_date(p_dse public.dses, p_date date, p_log_id uuid)
returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_date is null then raise exception 'Choose a date.'; end if;
  if p_date > app_private.today() then raise exception 'You cannot log a future date.'; end if;
  if p_date < p_dse.training_start_date then raise exception 'That date is before the training start date.'; end if;
  if app_private.skip_sundays() and extract(dow from p_date) = 0 then
    raise exception 'Sundays are not training days. Choose another date.';
  end if;
  if exists (select 1 from public.training_logs
             where dse_id = p_dse.id and log_date = p_date and id is distinct from p_log_id) then
    raise exception 'That date is already logged and locked.';
  end if;
end $$;

create or replace function app_private.check_log_date(p_dse public.dses, p_date date)
returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_dse.status = 'completed' then raise exception 'This DSE has already completed all 12 days.'; end if;
  perform app_private.check_date(p_dse, p_date, null);
end $$;

-- Checks a day's entries and returns the total score.
create function app_private.check_day(p_scores jsonb, p_checklist jsonb, p_remarks text)
returns int
language plpgsql immutable set search_path = '' as $$
begin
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
  return (select sum(value::int) from jsonb_each_text(p_scores));
end $$;

create function app_private.check_dse(
  p_code text, p_name text, p_mobile text, p_section text, p_stl_id uuid, p_doj date, p_start date
) returns void
language plpgsql stable set search_path = '' as $$
begin
  if coalesce(p_code, '') !~ '^[A-Z0-9/-]{2,20}$' then raise exception 'Enter a valid employee code.'; end if;
  if coalesce(length(trim(p_name)), 0) not between 2 and 80 then raise exception 'Enter the full name.'; end if;
  if coalesce(p_mobile, '') !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number.'; end if;
  if coalesce(length(trim(p_section)), 0) not between 1 and 60 then raise exception 'Enter a section or batch.'; end if;
  if not exists (select 1 from public.stls where id = p_stl_id) then raise exception 'Choose an STL.'; end if;
  if p_doj is null or p_start is null then raise exception 'Enter both dates.'; end if;
  if p_start < p_doj then raise exception 'Training cannot start before the date of joining.'; end if;
end $$;

create function app_private.require_admin(p_token text) returns void
language plpgsql stable set search_path = '' as $$
begin
  if (app_private.require_session(p_token)).stl_id is not null then
    raise exception 'Only the admin can do this.';
  end if;
end $$;

-- ---------------------------------------------------------------- updated functions

create or replace function public.get_dashboard(p_token text) returns jsonb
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
        'last_log_date', l.last_log_date, 'last_present_date', l.last_present_date,
        'skip_sundays', app_private.skip_sundays()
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

create or replace function public.assign_dse(
  p_token text, p_emp_code text, p_name text, p_mobile text, p_section text,
  p_stl_id uuid, p_date_of_joining date, p_training_start_date date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(p_emp_code));
  v_id uuid;
begin
  perform app_private.require_admin(p_token);
  perform app_private.check_dse(v_code, p_name, p_mobile, p_section, p_stl_id, p_date_of_joining, p_training_start_date);
  insert into public.dses (emp_code, name, mobile, section, stl_id, date_of_joining, training_start_date)
  values (v_code, trim(p_name), p_mobile, trim(p_section), p_stl_id, p_date_of_joining, p_training_start_date)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Employee code % is already assigned.', v_code;
end $$;

create or replace function public.save_day(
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
  v_total := app_private.check_day(p_scores, p_checklist, p_remarks);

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

-- ---------------------------------------------------------------- admin edits

create function public.update_dse(
  p_token text, p_dse_id uuid, p_emp_code text, p_name text, p_mobile text, p_section text,
  p_stl_id uuid, p_date_of_joining date, p_training_start_date date
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(p_emp_code));
  d public.dses;
begin
  perform app_private.require_admin(p_token);
  d := app_private.lock_dse(app_private.require_session(p_token), p_dse_id);
  perform app_private.check_dse(v_code, p_name, p_mobile, p_section, p_stl_id, p_date_of_joining, p_training_start_date);
  if p_training_start_date > (select min(log_date) from public.training_logs where dse_id = d.id) then
    raise exception 'Training cannot start after the first logged date.';
  end if;
  update public.dses set
    emp_code = v_code, name = trim(p_name), mobile = p_mobile, section = trim(p_section), stl_id = p_stl_id,
    date_of_joining = p_date_of_joining, training_start_date = p_training_start_date,
    -- A new STL gets the same alert as for a new assignment.
    is_new = case when stl_id <> p_stl_id then status = 'active' else is_new end,
    assigned_at = case when stl_id <> p_stl_id then now() else assigned_at end
  where id = d.id;
exception when unique_violation then
  raise exception 'Employee code % is already assigned.', v_code;
end $$;

create function public.edit_day(
  p_token text, p_log_id uuid, p_date date, p_scores jsonb, p_checklist jsonb, p_remarks text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  l public.training_logs;
  d public.dses;
  v_total int;
begin
  perform app_private.require_admin(p_token);
  select * into l from public.training_logs where id = p_log_id and status = 'present';
  if not found then raise exception 'This day was not found. Refresh and try again.'; end if;
  d := app_private.lock_dse(app_private.require_session(p_token), l.dse_id);
  if p_date is distinct from l.log_date then
    perform app_private.check_date(d, p_date, l.id);
    if exists (select 1 from public.training_logs where dse_id = d.id and
               (training_day < l.training_day and log_date >= p_date or training_day > l.training_day and log_date <= p_date)) then
      raise exception 'Day % must stay between the days before and after it.', l.training_day;
    end if;
  end if;
  v_total := app_private.check_day(p_scores, p_checklist, p_remarks);
  update public.training_logs set
    log_date = p_date, score_total = v_total, score_breakdown = p_scores, checklist_status = p_checklist,
    remarks = nullif(trim(p_remarks), ''), edited_at = now()
  where id = l.id;
  update public.dses set total_score = (select sum(score_total) from public.training_logs where dse_id = d.id)
  where id = d.id;
end $$;

-- Undoes an absence marked by mistake. Scored days can never be removed.
create function public.remove_absence(p_token text, p_log_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_admin(p_token);
  delete from public.training_logs where id = p_log_id and status = 'stl_absent';
  if not found then raise exception 'This absence was not found. Refresh and try again.'; end if;
end $$;

revoke execute on all functions in schema app_private from public;
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in ('update_dse', 'edit_day', 'remove_absence')
  loop
    execute format('revoke execute on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
