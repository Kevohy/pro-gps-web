-- Live admin notices fired once per statement, even when the statement changed
-- no rows. The email worker's queue check is an UPDATE that usually changes
-- nothing, so it announced a change, heard its own notice, checked again, and so
-- on: a busy loop that also refreshed every open admin screen many times a second.
--
-- Row-level triggers fire only when a row really changes. PostgreSQL folds
-- identical notices sent in one transaction into one, so a statement that
-- changes many rows still sends a single notice per table.

drop trigger if exists orders_notify on orders;
drop trigger if exists bookings_notify on bookings;
drop trigger if exists order_history_notify on order_status_history;
drop trigger if exists booking_history_notify on booking_status_history;
drop trigger if exists email_notify on email_notifications;
drop trigger if exists admin_notifications_notify on admin_notifications;
drop trigger if exists internal_notes_notify on internal_notes;

create trigger orders_notify after insert or update on orders for each row execute function notify_admin_change();
create trigger bookings_notify after insert or update on bookings for each row execute function notify_admin_change();
create trigger order_history_notify after insert on order_status_history for each row execute function notify_admin_change();
create trigger booking_history_notify after insert on booking_status_history for each row execute function notify_admin_change();
create trigger email_notify after insert or update on email_notifications for each row execute function notify_admin_change();
create trigger admin_notifications_notify after insert on admin_notifications for each row execute function notify_admin_change();
create trigger internal_notes_notify after insert on internal_notes for each row execute function notify_admin_change();
