-- Least-privilege database accounts for the Protrack API. Run ONCE, by hand, as the
-- PostgreSQL superuser, AFTER the first deployment has created the tables. Review first;
-- nothing here runs automatically. It drops nothing and changes no data.
--
--   protrack_owner : owns the tables. Used only for migrations (MIGRATION_DATABASE_URL).
--   protrack_app   : what the running API uses (DATABASE_URL). Can read and write rows,
--                    cannot create, alter or drop tables, and cannot delete or change
--                    orders, payments, history or the audit log.
--
-- Set the passwords in Dokploy, never in this file or in Git:
--   psql ... -v app_password="'...'" -f db-roles.sql   (or set them afterwards with \password)

-- 1. Accounts (skip a line if the account already exists).
create role protrack_app login password :app_password;
-- The existing account that created the tables becomes the owner/migration account.
-- If it is not called "protrack", replace the name below.
-- alter role protrack rename to protrack_owner;   -- optional

-- 2. Nobody else may connect or create objects.
revoke all on database protrack from public;
grant connect on database protrack to protrack_app;
revoke create on schema public from public;
grant usage on schema public to protrack_app;

-- 3. Rows: read and add everywhere.
grant select, insert on all tables in schema public to protrack_app;
grant usage, select on all sequences in schema public to protrack_app;

-- 4. Update only where records really change state.
grant update on orders, bookings, customers, staff_users, staff_sessions, email_notifications,
  email_suppressions, admin_notifications, tracking_challenges, tracking_sessions, reference_counters,
  system_status, products, product_options, coupons, coupon_redemptions, payment_requests, rate_limits
  to protrack_app;

-- 5. Delete only short-lived security rows (cleanup) and notification read marks.
grant delete on rate_limits, staff_sessions, tracking_challenges, tracking_sessions, admin_notification_reads to protrack_app;

-- History tables (order_status_history, booking_status_history, payments, payment_callbacks,
-- order_items, internal_notes, email_delivery_events, product_price_history, activity_log)
-- get NO update or delete grant. Their triggers also refuse changes, so this is a second lock.

-- 6. Future tables created by migrations: nothing is granted automatically. After a
--    migration adds a table, grant what it needs here and re-run the relevant lines.

-- 7. Check:
--   set role protrack_app; delete from payments;        -- must fail: permission denied
--   set role protrack_app; drop table orders;           -- must fail: must be owner
--   reset role;
