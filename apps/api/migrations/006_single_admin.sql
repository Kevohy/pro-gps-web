-- Single administrator.
--
-- The console has ONE administrator (role super_admin). Older staff accounts with other
-- roles are kept, unchanged, so the history that names them stays complete; the API
-- never lets them sign in (auth.ts). Nothing is deleted or changed here.
--
-- The database also refuses a second active administrator, when the data allows it.
-- (If an older database already holds several, only the oldest can sign in, and the
-- extra ones should be deactivated by hand before this index can be added.)
do $$
begin
  if (select count(*) from staff_users where role = 'super_admin' and active) <= 1 then
    create unique index if not exists staff_users_one_admin on staff_users (role) where role = 'super_admin' and active;
  else
    raise notice 'More than one active super_admin: only the oldest can sign in. The one-admin index was not added.';
  end if;
end $$;
