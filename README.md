# HomeCraft — Premium Home Repair Booking Platform

A production-ready booking website + admin dashboard for a premium home repair business, built with **React + TypeScript + Vite + Supabase + Tailwind**.

## Quick start

```bash
# 1. install dependencies
npm install

# 2. configure Supabase
#    edit .env and set:
#    VITE_SUPABASE_URL=...
#    VITE_SUPABASE_ANON_KEY=...

# 3. run dev server
npm run dev
```

Visit:

- **Public site:** http://localhost:5173
- **Admin login:** http://localhost:5173/admin

## Supabase setup

1. Create a Supabase project.
2. In **Authentication → Users**, create a user with email + password for your admin and copy its user id.
3. In the SQL editor, paste the guide's Full Setup SQL (the same as [`supabase/schema.sql`](./supabase/schema.sql)), replace `PASTE_YOUR_AUTH_USER_ID_HERE` with that user id, and run it — it creates all tables, policies, booking rules, and seed data, and makes the user an admin.
4. Sign in at `/admin` with the user's email and password.

## Architecture

- `src/lib/supabase.ts` — Supabase client (uses `import.meta.env.VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`).
- `src/lib/availability.ts` — slot generator using business hours, blocked dates, busy times from `get_booked_slots`, service duration, slot interval, and booking notice (on the business time zone).
- `src/hooks/usePublicData.ts` — loads services, hours, blocked dates, business settings for the public site.
- `src/hooks/useAdminAuth.ts` — Supabase Auth session handling + `admin_users.user_id` check (uses `maybeSingle()`, never auto-signs out on transient errors).
- `src/pages/PublicSite.tsx` — Navbar + Hero + Services + About + Booking + Footer.
- `src/pages/admin/AdminLayout.tsx` — protected dashboard shell with sidebar.
- `src/pages/admin/Admin*.tsx` — six dashboard pages: Overview, Appointments, Services, Business Hours, Blocked Dates, Settings.

## Booking insert rule

Public users **can insert** appointments but cannot read them (busy times come from the `get_booked_slots` function, without personal data). The database checks every request and refuses double bookings. The booking form uses:

```ts
const { error } = await supabase.from('appointments').insert(payload);
```

It does **not** chain `.select()` — the success confirmation is rendered from local form state.

## Admin auth flow

1. `supabase.auth.getSession()` on mount.
2. If no session → show login form.
3. If session → `supabase.auth.getUser()` then query `admin_users` where `user_id = user.id` with `.maybeSingle()`.
4. Loading state is always cleared in a `finally` block.
5. `onAuthStateChange` re-checks admin access on session changes — never auto-signs out.

## Troubleshooting

### Database setup is out of date

- The booking page says **Online booking needs a database update.** when your Supabase project was created with an earlier version of the setup SQL, before the booking rules (the busy-times function and the business time zone).
- The Full Setup SQL is for a new, empty project; on an existing project it stops at the first table that already exists.
- **Site not live yet:** create a new Supabase project, run the latest Full Setup SQL from the guide, and update the two environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- **Live site with real bookings:** don't delete anything; contact Profit Studio support at https://profitstudio.app/support for help updating the existing database.
