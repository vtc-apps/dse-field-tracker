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
  v_stl text; v_other text; r jsonb; d uuid; s0 date := app_private.today() - 20; i int;
  a public.stls; b public.stls;
  ok constant text := '{"product":20,"bcp":25,"pfd_pda":0,"selling":5}';
begin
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
  for i in 2..12 loop perform public.save_day(v_stl, d, s0 + i + 1, i, ok::jsonb, '{}', null); end loop;
  perform pg_temp.fails(format('select public.mark_stl_absent(%L,%L,%L)', v_stl, d, s0 + 19), '%completed all 12%');

  r := public.get_dashboard(v_stl) -> 'dses' -> 0;
  assert r ->> 'status' = 'completed' and (r ->> 'total_score')::int = 600 and (r ->> 'days_done')::int = 12
     and (r ->> 'absent_count')::int = 2 and r ->> 'completed_at' is not null, r::text;
  assert jsonb_array_length(public.get_logs(v_stl, d)) = 14 and jsonb_array_length(public.get_logs(v_other, d)) = 0, 'logs';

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
