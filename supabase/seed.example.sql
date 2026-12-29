-- Copy to supabase/seed.local.sql (git-ignored), fill in, and run it once in
-- the Supabase SQL editor. Employee codes are STL passwords, so the real list
-- must never be committed.
insert into public.stls (emp_code, name, branch, designation, project) values
  ('STE0000', 'Example Name', 'Example Branch', 'Sales Team Leader', 'P&G')
on conflict (emp_code) do update
  set name = excluded.name, branch = excluded.branch, designation = excluded.designation;

insert into app_private.admins (username, password_hash)
values ('admin', extensions.crypt('CHANGE_ME', extensions.gen_salt('bf', 10)))
on conflict (username) do update set password_hash = excluded.password_hash;
