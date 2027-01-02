# VTC E-GURUKUL (DSE Field Tracker)

12-day on-field OJT tracker for new DSEs in the VTC Tradewings P&G distribution team. The admin assigns DSEs to STLs. Each STL scores 12 training days, and a day the STL is absent carries forward instead of being used up.

**Live app:** https://vtc-apps.github.io/dse-field-tracker/

Built with React, Vite, Tailwind CSS and Supabase.

## Run it

```bash
npm install
npm run dev      # demo mode, unless .env.local has your Supabase keys
npm test         # training rules
npm run build    # static site in dist/, connected to Supabase
```

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`), never a secret key |

`.env.production` already holds the live project's values, so `npm run build` needs no setup. To develop against Supabase, copy `.env.example` to `.env.local`.

If the values are missing, the app runs in **demo mode**: a yellow banner shows, the people are made up, and data stays in that browser. A failed connection never switches to demo mode; it shows an error.

## Deploy

- **GitHub Pages (current host):** every push to `main` builds and publishes the app. Under Settings > Pages, set Source to "GitHub Actions".
- **Coolify or any Docker host:** use the Dockerfile, port 80.

## Logins

- **Admin:** username `admin`.
- **STL:** pick your name, then enter your employee code in any letter case.

Passwords are not in this repository. After 8 wrong attempts an account is locked for 15 minutes. A login lasts 7 days.

To change the admin password, run this in the Supabase SQL editor:

```sql
update app_private.admins
set password_hash = extensions.crypt('NEW_PASSWORD', extensions.gen_salt('bf', 10))
where username = 'admin';
```

## Database

| Table | Holds |
| --- | --- |
| `stls` | STL name, branch and employee code |
| `dses` | DSE details, assigned STL, status and total score |
| `training_logs` | One row per DSE per date: a scored day or an STL absence |

The website only has the public key, so the tables are closed to it (row level security is on, with no policies). It calls the functions in `supabase/migrations`, and each function checks the login first. Supabase's security advisor lists those functions as warnings; that is expected.

To set up another project: run the migrations in order, then copy `supabase/seed.example.sql` to `supabase/seed.local.sql` (git-ignored), fill it in and run it. `test/database.sql` checks the database rules and rolls back.

## Training rules

- An absent date is saved with `training_day = NULL`. The pending day moves to the next active date.
- Projected completion is the 12th training date, plus one per absent day. Dates with nothing logged also push it out.
- Sundays are not training days and cannot be logged. To count them again, run `create or replace function app_private.skip_sundays() returns boolean language sql immutable set search_path = '' as $$ select false $$;` in the Supabase SQL editor. Nothing else needs to change.
- Dates are in India time.
- Each day has 4 scores of 0 to 25. Day End Save locks the day for the STL, and Day 12 completes the DSE out of 1200.
- The admin can edit a DSE's details, move them to another STL, correct a saved day (stamped `edited_at`) and remove an absence marked by mistake.
- A DSE is flagged after 2 STL absences or when the average is below 50%.
- The categories are in `src/lib/training.js` and the syllabus is in `src/data/syllabus.js`.

## Hindi and English

The button at the top switches the whole app and is remembered on that device. English is the default. Interface Hindi is in `src/lib/hi.js`, and the 12 days are in `src/data/syllabus.hi.js`, which must keep the same items in the same order as `syllabus.js` because ticks are saved by position (`npm test` checks this). The CSV report is always in English.
