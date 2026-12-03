-- "Dos lenguas, un juego" — schema, RLS and the public view.
-- Run this in the Supabase SQL editor once, then `npm run seed`.

-- ---------------------------------------------------------------- tables

create table if not exists cards (
  id           text primary key,
  level        smallint not null check (level between 1 and 3),
  kind         text not null check (kind in ('game','clue')),
  word         text,
  show_word    boolean not null default true,
  youtube_id   text,
  start_s      numeric(7,2),
  end_s        numeric(7,2),
  answer       smallint check (answer between 1 and 9),
  illustration text,
  notes        text,
  updated_at   timestamptz not null default now()
);

create table if not exists admins (
  email text primary key
);

-- For a project created before the column existed. Harmless on a fresh one.
alter table cards add column if not exists illustration text;

-- search_path is pinned: a mutable one lets a role with a schema of its own
-- shadow now() for this function.
create or replace function touch_updated_at() returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists cards_touch_updated_at on cards;
create trigger cards_touch_updated_at
  before update on cards
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------- who is an admin

-- Wrapped in a function so the policies below read the same way and the email
-- comparison is case-insensitive: an admin typing "Ana@..." at the login screen
-- must not silently lose write access.
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ---------------------------------------------------------------- RLS

alter table cards  enable row level security;
alter table admins enable row level security;

-- Families read cards without logging in. They never read `answer`, because
-- they never query this table: /c/[id] reads the view below.
drop policy if exists cards_read_public on cards;
create policy cards_read_public on cards
  for select using (true);

drop policy if exists cards_write_admin on cards;
create policy cards_write_admin on cards
  for update using (is_admin()) with check (is_admin());

drop policy if exists cards_insert_admin on cards;
create policy cards_insert_admin on cards
  for insert with check (is_admin());

-- No delete policy at all: the 39 ids are printed on paper and on the QR codes.
-- Deleting a row would break a card that is already in a family's hands.

drop policy if exists admins_read_self on admins;
create policy admins_read_self on admins
  for select using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- ---------------------------------------------------------------- the public view

-- The whole card except `answer`. The public route reads only this, so the
-- digit that opens the chest cannot leak through a forgotten select *.
create or replace view cards_public
with (security_invoker = true) as
  select id, level, kind, word, show_word, youtube_id, start_s, end_s, updated_at
  from cards;

revoke all on cards from anon, authenticated;

-- Column-level grant, not `grant select on cards`: Postgres has no per-column
-- RLS, so the only way to keep `answer` away from an anonymous visitor is to
-- never grant it. `cards_public` runs with security_invoker, so anon needs the
-- columns of the underlying table — these ones, and not that one. An attempt to
-- select `answer` as anon fails on privileges, whatever table or view it goes
-- through; scripts/test-rls.ts proves it.
grant select (id, level, kind, word, show_word, youtube_id, start_s, end_s, updated_at)
  on cards to anon;

-- A signed-in admin does read `answer`: it is their reference while they
-- configure a clue card, and /admin shows it. Still filtered by RLS.
grant  select on cards to authenticated;
grant  update, insert on cards to authenticated;      -- still gated by is_admin()
grant  select on cards_public to anon, authenticated;

-- is_admin() is SECURITY DEFINER so a policy can read `admins` while the table
-- itself stays closed. Only the write policies on `cards` call it, and those
-- only run for a signed-in user, so anon has no reason to reach it over
-- /rest/v1/rpc. authenticated keeps EXECUTE: the policies are evaluated as that
-- role and would fail without it.
revoke execute on function is_admin() from anon, public;
grant  execute on function is_admin() to authenticated;

-- ---------------------------------------------------------------- first admin

-- insert into admins (email) values ('tu-correo@icesi.edu.co');
