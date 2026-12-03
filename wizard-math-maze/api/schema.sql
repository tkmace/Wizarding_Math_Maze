-- Account recovery: separate a profile's identity from the way in.
-- See docs/recovery.md for why. Run this against production BEFORE deploying
-- the code that uses it.
--
--   psql "$DATABASE_URL" -f api/schema.sql
--   psql "$DATABASE_URL" -f api/verify.sql     -- then check it landed
--
-- Idempotent: safe to run twice, safe to run against a database that has
-- already been migrated. Additive: the previous deployment keeps working while
-- and after this runs, because `profiles.token` is untouched.
--
-- Nothing here deletes or rewrites a child's data. The only UPDATE fills in a
-- new column on rows that do not have it yet.

begin;

-- 1. Identity -----------------------------------------------------------------
-- A profile becomes a thing with an id, rather than being named by the
-- credential used to reach it. gen_random_uuid() is built into Postgres 13+;
-- Neon is on 17.
alter table profiles add column if not exists id uuid;
update profiles set id = gen_random_uuid() where id is null;
alter table profiles alter column id set not null;
create unique index if not exists profiles_id_key on profiles (id);

-- 2. Credentials ---------------------------------------------------------------
-- One row per way into a profile. A passcode change or a recovery adds a row;
-- nothing ever has to rewrite a key. Two devices whose passcodes were typed
-- differently can be pointed at the same profile from here.
create table if not exists auth (
  token       text primary key,
  profile_id  uuid not null references profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists auth_profile_idx on auth (profile_id);

-- Every profile that exists today keeps working: its current token becomes its
-- first credential.
insert into auth (token, profile_id)
  select token, id from profiles
  on conflict (token) do nothing;

-- 3. The card ------------------------------------------------------------------
-- PBKDF2(phrase, "wmm:recovery:<name>"). One live card per profile: generating
-- new words replaces the row, which deliberately kills the card in the drawer.
create table if not exists recovery (
  rtoken      text primary key,
  profile_id  uuid not null unique references profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

commit;

-- `profiles.token` is deliberately left in place and still written by the API.
-- It is redundant with `auth` and is kept for exactly one release, so that
-- rolling back to the previous deployment still finds its rows. A follow-up
-- migration drops it:
--
--   alter table profiles drop column token;
