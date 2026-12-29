-- Guarantees the one-active-administrator rule in the database.
--
-- 006 skipped the unique index when several active super_admin accounts existed, but was
-- still recorded as applied, so the index could stay missing for good. This migration
-- either creates the index or STOPS with an error that names the accounts. A failed
-- migration is rolled back and not recorded, so it runs again on the next start: once
-- the extra accounts are deactivated by hand, it succeeds.
--
-- Nothing is deleted, deactivated or changed here.
do $$
declare
  n int;
  admins text;
begin
  select count(*), string_agg(email, ', ' order by created_at, id)
    into n, admins
    from staff_users where role = 'super_admin' and active;

  if n > 1 then
    raise exception using errcode = 'P0001', message = format(
      'Single administrator: %s active super_admin accounts found (%s). Only one is allowed. '
      || 'Keep one (the oldest is the one that can sign in) and deactivate each other one in the database: '
      || 'update staff_users set active = false where email = ''<email>''; '
      || 'Nothing is deleted. Then restart the API (or run node src/migrate-cli.ts) and this migration completes.',
      n, admins);
  end if;

  create unique index if not exists staff_users_one_admin on staff_users (role) where role = 'super_admin' and active;
end $$;
