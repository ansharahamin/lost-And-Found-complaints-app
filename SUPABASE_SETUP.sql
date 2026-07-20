-- ============================================================
-- Lost & Found upgrade — run this in Supabase SQL Editor
-- (Dashboard → SQL Editor → New query → paste → Run)
-- ============================================================

-- 1) Add new columns to your existing "Post App Table"
alter table "Post App Table"
  add column if not exists type text default 'lost' check (type in ('lost','found')),
  add column if not exists status text default 'pending' check (status in ('pending','handed_in')),
  add column if not exists location text;

-- 2) Let the admin update ANY row (to mark handed_in / edit status)
--    Replace the email below with your real admin email
--    (must match ADMIN_EMAIL in js/app.js)
create policy "Admin can update any item"
on "Post App Table" for update
using (auth.jwt() ->> 'email' = 'youradmin@gmail.com');

-- 3) Let the admin delete ANY row (not just their own)
create policy "Admin can delete any item"
on "Post App Table" for delete
using (auth.jwt() ->> 'email' = 'youradmin@gmail.com');

-- Note: your existing "own post" update/delete policies stay as they are.
-- Postgres OR's multiple permissive policies together automatically,
-- so owners can still edit/delete their own items, and admin can act on all.
