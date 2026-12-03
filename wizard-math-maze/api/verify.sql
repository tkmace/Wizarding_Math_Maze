-- Did the migration land? Read-only; says so in words.
--
--   psql "$DATABASE_URL" -f api/verify.sql
--
-- Every line should read OK. Anything else is a reason not to deploy yet.
-- Deliberately prints no names and no tokens, so the output is safe to paste
-- into a chat window.

select 'profiles have an id' as check,
       case when count(*) filter (where id is null) = 0
            then 'OK' else 'FAIL — ' || count(*) filter (where id is null) || ' without an id' end as result,
       count(*) as profiles
from profiles;

select 'every profile has a way in' as check,
       case when count(*) = 0
            then 'OK' else 'FAIL — ' || count(*) || ' profiles unreachable' end as result
from profiles p
where not exists (select 1 from auth a where a.profile_id = p.id);

select 'no credential points at nothing' as check,
       case when count(*) = 0
            then 'OK' else 'FAIL — ' || count(*) || ' orphaned auth rows' end as result
from auth a
where not exists (select 1 from profiles p where p.id = a.profile_id);

select 'old and new agree' as check,
       case when count(*) = 0
            then 'OK' else 'FAIL — ' || count(*) || ' profiles whose token is not in auth' end as result
from profiles p
where p.token is not null
  and not exists (select 1 from auth a where a.token = p.token and a.profile_id = p.id);

select 'cards' as check, 'INFO' as result,
       (select count(*) from recovery) as recovery_rows,
       (select count(*) from profiles) as profiles,
       (select count(*) from auth) as credentials;
