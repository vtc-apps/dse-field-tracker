-- Checks the database rules end to end, then rolls everything back.
-- Run on a database that has the migration, at least one STL and an admin:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f test/database.sql
begin;
create function pg_temp.fails(q text, expected text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm not like expected then raise 'expected "%", got "%"', expected, sqlerrm; end if;
    return;
  end;
  raise 'should have failed: %', q;
end $$;

do $$
declare
  v_admin text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_stl text; v_other text; r jsonb; d uuid; s0 date := app_private.today() - 20; i int; dt date;
  a public.stls; b public.stls; v_log uuid;
  ok constant text := '{"product":20,"bcp":25,"pfd_pda":0,"selling":5}';
begin
  s0 := s0 - extract(dow from s0)::int + 1; -- a Monday, 2 to 4 weeks ago
  insert into public.stls (emp_code, name, branch) values ('TST901', 'Test A', 'T') returning * into a;
  insert into public.stls (emp_code, name, branch) values ('TST902', 'Test B', 'T') returning * into b;
  insert into app_private.sessions values (sha256(convert_to(v_admin, 'UTF8')), null, now() + interval '1 hour');

  -- login: any letter case works, wrong codes are refused, then locked out
  v_stl := public.app_login(null, a.id, ' tSt901 ') ->> 'token';
  v_other := public.app_login(null, b.id, 'TST902') ->> 'token';
  assert v_stl is not null and v_other is not null, 'stl login';
  for i in 1..8 loop r := public.app_login(null, b.id, 'nope'); assert r ->> 'error' like 'Incorrect%', r::text; end loop;
  assert public.app_login(null, b.id, 'TST902') ->> 'error' like 'Too many%', 'lockout';
  assert public.app_login('nobody', null, 'x') ? 'error', 'unknown user';
  assert public.login_directory()::text not like '%TST901%', 'directory must not leak codes';

  -- assign
  perform pg_temp.fails(format('select public.assign_dse(%L,''T1'',''Test Dse'',''9876543210'',''B'',%L,%L,%L)', v_stl, a.id, s0, s0), 'Only the admin%');
  perform pg_temp.fails(format('select public.assign_dse(%L,''T1'',''Test Dse'',''12345'',''B'',%L,%L,%L)', v_admin, a.id, s0, s0), '%mobile%');
  d := public.assign_dse(v_admin, 'tdse1', 'Test Dse', '9876543210', 'Batch', a.id, s0, s0);
  perform pg_temp.fails(format('select public.assign_dse(%L,''TDSE1'',''Test Dse'',''9876543210'',''B'',%L,%L,%L)', v_admin, a.id, s0, s0), '%already assigned%');
  assert jsonb_array_length(public.get_dashboard(v_other) -> 'dses') = 0, 'other STL must not see it';
  assert public.get_dashboard(v_stl)::text not like '%TST901%', 'dashboard must not leak codes';
  perform public.mark_seen(v_other, d);
  assert (select is_new from public.dses where id = d), 'only the owner can mark seen';
  perform public.mark_seen(v_stl, d);
  assert not (select is_new from public.dses where id = d), 'seen';

  -- rules
  perform pg_temp.fails(format('select public.save_day(%L,%L,%L,1,%L,''{}'','''')', v_other, d, s0, ok), '%not assigned to you%');
  perform pg_temp.fails(format('select public.save_day(%L,%L,%L,1,%L,''{}'','''')', v_stl, d, s0, '{"product":26,"bcp":1,"pfd_pda":1,"selling":1}'), 'Score all 4%');
  perform pg_temp.fails(format('select public.save_day(%L,%L,%L,1,null,''{}'','''')', v_stl, d, s0), 'Score all 4%');
  perform pg_temp.fails(format('select public.save_day(%L,%L,%L,2,%L,''{}'','''')', v_stl, d, s0, ok), 'Day 1 is the next%');
  perform pg_temp.fails(format('select public.save_day(%L,%L,%L,1,%L,''{}'','''')', v_stl, d, s0 + 30, ok), '%future%');
  perform pg_temp.fails('select public.get_dashboard(''bad'')', 'SESSION_EXPIRED');

  -- 12 days with two absences, which must not use up a training day
  perform public.save_day(v_stl, d, s0, 1, ok::jsonb, '{"1.1":true}', ' Good Pitch ');
  perform public.mark_stl_absent(v_stl, d, s0 + 1);
  perform pg_temp.fails(format('select public.save_day(%L,%L,%L,2,%L,''{}'','''')', v_stl, d, s0 + 1, ok), '%already logged%');
  perform public.mark_stl_absent(v_admin, d, s0 + 2);
  perform pg_temp.fails(format('select public.mark_stl_absent(%L,%L,%L)', v_stl, d, s0 + 6), 'Sundays are not%');
  dt := s0 + 3;
  for i in 2..12 loop
    if extract(dow from dt) = 0 then dt := dt + 1; end if;
    perform public.save_day(v_stl, d, dt, i, ok::jsonb, '{}', null);
    dt := dt + 1;
  end loop;
  perform pg_temp.fails(format('select public.mark_stl_absent(%L,%L,%L)', v_stl, d, dt), '%completed all 12%');

  r := public.get_dashboard(v_stl) -> 'dses' -> 0;
  assert r ->> 'status' = 'completed' and (r ->> 'total_score')::int = 600 and (r ->> 'days_done')::int = 12
     and (r ->> 'absent_count')::int = 2 and r ->> 'completed_at' is not null, r::text;
  assert jsonb_array_length(public.get_logs(v_stl, d)) = 14 and jsonb_array_length(public.get_logs(v_other, d)) = 0, 'logs';

  -- admin corrections
  select id into v_log from public.training_logs where dse_id = d and training_day = 1;
  perform pg_temp.fails(format('select public.edit_day(%L,%L,%L,%L,''{}'','''')', v_stl, v_log, s0, ok), 'Only the admin%');
  perform pg_temp.fails(format('select public.remove_absence(%L,%L)', v_admin, v_log), '%not found%');
  perform pg_temp.fails(format('select public.edit_day(%L,%L,%L,%L,''{}'','''')', v_admin, v_log, s0 + 4, ok), '%already logged%');
  perform public.edit_day(v_admin, v_log, s0, '{"product":25,"bcp":25,"pfd_pda":25,"selling":25}', '{}', 'fixed');
  assert (select total_score = 650 and status = 'completed' from public.dses where id = d), 'edit updates the total';
  assert (select edited_at is not null from public.training_logs where id = v_log), 'edit is stamped';
  select id into v_log from public.training_logs where dse_id = d and log_date = s0 + 1;
  perform public.remove_absence(v_admin, v_log);
  perform pg_temp.fails(format('select public.edit_day(%L,(select id from public.training_logs where dse_id=%L and training_day=2),%L,%L,''{}'','''')', v_admin, d, s0 - 1, ok), '%before the training start%');
  perform pg_temp.fails(format('select public.update_dse(%L,%L,''TDSE1'',''Test Dse'',''9876543210'',''B'',%L,%L,%L)', v_stl, d, b.id, s0, s0), 'Only the admin%');
  perform pg_temp.fails(format('select public.update_dse(%L,%L,''TDSE1'',''Test Dse'',''9876543210'',''B'',%L,%L,%L)', v_admin, d, b.id, s0, s0 + 1), '%first logged date%');
  perform public.update_dse(v_admin, d, 'tdse2', 'New Name', '9876543211', 'B2', b.id, s0, s0);
  assert (select emp_code = 'TDSE2' and stl_id = b.id and not is_new from public.dses where id = d), 'reassigned';
  assert jsonb_array_length(public.get_dashboard(v_stl) -> 'dses') = 0, 'old STL loses access';

  perform public.app_logout(v_stl);
  perform pg_temp.fails(format('select public.get_dashboard(%L)', v_stl), 'SESSION_EXPIRED');
end $$;

-- the public key can reach the functions but none of the tables
set local role anon;
select pg_temp.fails('select * from public.stls', 'permission denied%');
select pg_temp.fails('select * from public.dses', 'permission denied%');
select pg_temp.fails('insert into public.training_logs (dse_id) values (null)', 'permission denied%');
select pg_temp.fails('select * from app_private.admins', 'permission denied%');
select count(*) > 0 as directory_ok from (select public.login_directory()) t;
rollback;
