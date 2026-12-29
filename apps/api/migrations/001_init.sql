-- Protrack GPS orders, bookings and transactional email.
-- Every amount is whole Kenyan shillings (integer). Every timestamp is UTC (timestamptz);
-- pages show them in Africa/Nairobi time.

create extension if not exists pgcrypto;

-- History tables are append-only. This trigger blocks UPDATE and DELETE on them.
create or replace function forbid_history_change() returns trigger language plpgsql as $$
begin
  raise exception 'History records are permanent and cannot be changed (table %)', tg_table_name
    using errcode = 'P0001';
end $$;

------------------------------------------------------------------------------
-- Staff, sessions and permissions
------------------------------------------------------------------------------

create table staff_users (
  id              uuid primary key default gen_random_uuid(),
  email           text not null,
  name            text not null,
  role            text not null check (role in ('super_admin','sales_admin','finance','support','technician')),
  password_hash   text not null,
  active          boolean not null default true,
  failed_logins   integer not null default 0,
  locked_until    timestamptz,
  last_login_at   timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index staff_users_email_key on staff_users (lower(email));

create table staff_sessions (
  token_hash      text primary key,               -- SHA-256 of the cookie token; the token itself is never stored
  staff_id        uuid not null references staff_users(id) on delete cascade,
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  expires_at      timestamptz not null,
  revoked_at      timestamptz,
  ip              text,
  user_agent      text
);
create index staff_sessions_staff on staff_sessions (staff_id);

------------------------------------------------------------------------------
-- Catalogue (server-side prices: the browser never decides an amount)
------------------------------------------------------------------------------

create table products (
  slug            text primary key,
  name            text not null,
  sku             text not null unique,
  price           integer not null check (price >= 0),
  category        text not null,
  install_included boolean not null default false,
  active          boolean not null default true,
  max_qty         integer not null default 10 check (max_qty > 0),
  updated_at      timestamptz not null default now()
);

create table product_options (
  product_slug    text not null references products(slug) on delete cascade,
  option_id       text not null,
  label           text not null,
  price_delta     integer not null default 0,
  active          boolean not null default true,
  primary key (product_slug, option_id)
);

------------------------------------------------------------------------------
-- Customers
------------------------------------------------------------------------------

create table customers (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  email           text not null,
  phone           text not null,
  county          text,
  town            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
-- One customer record per email address.
create unique index customers_email_key on customers (lower(email));
create index customers_phone on customers (phone);

------------------------------------------------------------------------------
-- References: PT-ORD-2026-000001, PT-BKG-2026-000001
------------------------------------------------------------------------------

create table reference_counters (
  kind            text not null check (kind in ('ORD','BKG')),
  year            integer not null,
  last_value      integer not null default 0,
  primary key (kind, year)
);

create or replace function next_reference(p_kind text, p_year integer) returns text language plpgsql as $$
declare v integer;
begin
  insert into reference_counters (kind, year, last_value) values (p_kind, p_year, 1)
  on conflict (kind, year) do update set last_value = reference_counters.last_value + 1
  returning last_value into v;
  return 'PT-' || p_kind || '-' || p_year || '-' || lpad(v::text, 6, '0');
end $$;

------------------------------------------------------------------------------
-- Orders
------------------------------------------------------------------------------

create table orders (
  id                  uuid primary key default gen_random_uuid(),
  reference           text not null unique,
  idempotency_key     text not null unique,
  request_hash        text not null,              -- same key with a different request is refused
  customer_id         uuid not null references customers(id),
  customer_name       text not null,
  customer_email      text not null,
  customer_phone      text not null,
  county              text not null,
  town                text not null,
  location            text not null,
  source              text not null default 'website',
  status              text not null default 'received' check (status in (
                        'received','awaiting_confirmation','confirmed','processing','ready_for_dispatch',
                        'dispatched','delivered','installation_scheduled','installation_completed',
                        'completed','cancelled','returned')),
  payment_method      text not null check (payment_method in ('mpesa','card','cash_on_installation')),
  payment_status      text not null default 'unpaid' check (payment_status in (
                        'unpaid','pending','paid','partially_paid','failed','refunded','partially_refunded')),
  amount_paid         integer not null default 0 check (amount_paid >= 0),
  amount_refunded     integer not null default 0 check (amount_refunded >= 0),
  fulfilment          text not null check (fulfilment in ('delivery','collection')),
  delivery_method     text not null check (delivery_method in ('delivery','collection','technician_visit')),
  delivery_status     text not null check (delivery_status in ('not_started','ready','dispatched','delivered','collected','not_required')),
  install_choice      text not null check (install_choice in ('technician','later','none')),
  install_required    boolean not null,
  installation_status text not null check (installation_status in (
                        'not_required','to_schedule','scheduled','technician_assigned','in_progress','completed')),
  subtotal            integer not null check (subtotal >= 0),
  delivery_fee        integer not null default 0 check (delivery_fee >= 0),
  installation_fee    integer not null default 0 check (installation_fee >= 0),
  discount            integer not null default 0 check (discount >= 0),
  total               integer not null check (total >= 0),
  currency            text not null default 'KES',
  customer_notes      text,
  assigned_staff_id   uuid references staff_users(id),
  -- Lets the browser that placed the order show its confirmation page without a code.
  confirmation_token_hash text,
  confirmation_expires_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (total = subtotal + delivery_fee + installation_fee - discount)
);
create index orders_created on orders (created_at desc);
create index orders_customer on orders (customer_id);
create index orders_status on orders (status);

create table order_items (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references orders(id) on delete restrict,
  product_slug    text not null references products(slug),
  option_id       text,
  name            text not null,
  sku             text not null,
  option_label    text,
  qty             integer not null check (qty > 0),
  unit_price      integer not null check (unit_price >= 0),
  line_total      integer not null,
  check (line_total = qty * unit_price)
);
create index order_items_order on order_items (order_id);

-- Every change to an order's status, payment, delivery or installation.
create table order_status_history (
  id              bigint generated always as identity primary key,
  order_id        uuid not null references orders(id) on delete restrict,
  field           text not null check (field in ('order','payment','delivery','installation','event')),
  from_status     text,
  to_status       text,
  action          text not null,                  -- short description, e.g. "Order confirmed"
  customer_message text,                          -- what the customer sees; null = not shown to the customer
  actor_type      text not null check (actor_type in ('customer','staff','system')),
  actor_id        uuid,
  actor_name      text not null,
  created_at      timestamptz not null default now()
);
create index order_history_order on order_status_history (order_id, id);
create trigger order_status_history_append_only before update or delete on order_status_history
  for each row execute function forbid_history_change();

------------------------------------------------------------------------------
-- Payments (staff-recorded with evidence; never from the browser)
------------------------------------------------------------------------------

create table payments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references orders(id) on delete restrict,
  kind            text not null check (kind in ('payment','refund')),
  method          text not null,
  amount          integer not null check (amount > 0),
  evidence_reference text not null,               -- M-PESA code, bank or card reference
  note            text,
  recorded_by     uuid not null references staff_users(id),
  created_at      timestamptz not null default now()
);
create index payments_order on payments (order_id);
create unique index payments_evidence_key on payments (kind, lower(evidence_reference));
create trigger payments_append_only before update or delete on payments
  for each row execute function forbid_history_change();

------------------------------------------------------------------------------
-- Bookings (installation appointments)
------------------------------------------------------------------------------

create table bookings (
  id                  uuid primary key default gen_random_uuid(),
  reference           text not null unique,
  idempotency_key     text unique,                -- null for bookings staff create from an order
  request_hash        text,
  customer_id         uuid not null references customers(id),
  customer_name       text not null,
  customer_email      text not null,
  customer_phone      text not null,
  order_id            uuid references orders(id),
  service             text not null,              -- product slug or service name
  service_label       text not null,
  vehicle_type        text not null,
  vehicle_make        text not null,
  vehicle_model       text not null,
  vehicle_year        text,
  vehicle_reg         text,
  county              text not null,
  town                text not null,
  location            text not null,
  place               text not null,
  preferred_date      date not null,
  preferred_slot      text not null check (preferred_slot in ('morning','midday','afternoon')),
  confirmed_date      date,
  confirmed_slot      text check (confirmed_slot in ('morning','midday','afternoon')),
  technician_id       uuid references staff_users(id),
  status              text not null default 'requested' check (status in (
                        'requested','awaiting_confirmation','confirmed','technician_assigned','rescheduled',
                        'in_progress','completed','cancelled','no_show')),
  instructions        text,
  confirmation_token_hash text,
  confirmation_expires_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check ((confirmed_date is null) = (confirmed_slot is null))
);
create index bookings_created on bookings (created_at desc);
create index bookings_customer on bookings (customer_id);
create index bookings_order on bookings (order_id);
-- One technician, one appointment per slot. Enforced by the database, not only the page.
create unique index bookings_technician_slot on bookings (technician_id, confirmed_date, confirmed_slot)
  where technician_id is not null and status in ('confirmed','technician_assigned','rescheduled','in_progress');

create table booking_status_history (
  id              bigint generated always as identity primary key,
  booking_id      uuid not null references bookings(id) on delete restrict,
  field           text not null check (field in ('booking','appointment','technician','event')),
  from_status     text,
  to_status       text,
  action          text not null,
  customer_message text,
  actor_type      text not null check (actor_type in ('customer','staff','system')),
  actor_id        uuid,
  actor_name      text not null,
  created_at      timestamptz not null default now()
);
create index booking_history_booking on booking_status_history (booking_id, id);
create trigger booking_status_history_append_only before update or delete on booking_status_history
  for each row execute function forbid_history_change();

------------------------------------------------------------------------------
-- Private staff notes (never returned to customers)
------------------------------------------------------------------------------

create table internal_notes (
  id              bigint generated always as identity primary key,
  entity_type     text not null check (entity_type in ('order','booking','customer')),
  entity_id       uuid not null,
  body            text not null,
  staff_id        uuid not null references staff_users(id),
  staff_name      text not null,
  created_at      timestamptz not null default now()
);
create index internal_notes_entity on internal_notes (entity_type, entity_id, id);
create trigger internal_notes_append_only before update or delete on internal_notes
  for each row execute function forbid_history_change();

------------------------------------------------------------------------------
-- Transactional email outbox
------------------------------------------------------------------------------

create table email_notifications (
  id                  uuid primary key default gen_random_uuid(),
  dedupe_key          text not null unique,       -- one job per event and recipient
  category            text not null,              -- template id, e.g. order_received
  audience            text not null check (audience in ('customer','admin')),
  recipient           text not null,
  subject             text not null,
  order_id            uuid references orders(id),
  booking_id          uuid references bookings(id),
  payload             jsonb not null default '{}'::jsonb,
  status              text not null default 'queued' check (status in (
                        'queued','processing','accepted','delivered','failed','retrying','bounced','complaint','suppressed')),
  attempts            integer not null default 0,
  max_attempts        integer not null default 6,
  next_attempt_at     timestamptz not null default now(),
  locked_by           text,
  lease_until         timestamptz,
  send_started_at     timestamptz,                -- set just before SMTP; tells a crash before from a crash during
  last_error_code     text,
  provider_message_id text,
  accepted_at         timestamptz,
  delivered_at        timestamptz,
  resend_of           uuid references email_notifications(id),
  created_by          text not null default 'system',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index email_due on email_notifications (next_attempt_at) where status in ('queued','retrying');
create index email_processing on email_notifications (lease_until) where status = 'processing';
create index email_created on email_notifications (created_at desc);
create index email_order on email_notifications (order_id);
create index email_booking on email_notifications (booking_id);
create index email_provider_id on email_notifications (provider_message_id);

create table email_delivery_events (
  id              bigint generated always as identity primary key,
  notification_id uuid not null references email_notifications(id),
  event           text not null,                  -- queued, attempt, accepted, failed, retry_scheduled, delivery, bounce, complaint, suppressed, resend, outcome_unknown
  detail          text,
  smtp_code       text,
  created_at      timestamptz not null default now()
);
create index email_events_notification on email_delivery_events (notification_id, id);
create trigger email_delivery_events_append_only before update or delete on email_delivery_events
  for each row execute function forbid_history_change();

------------------------------------------------------------------------------
-- Customer tracking: email codes and short sessions
------------------------------------------------------------------------------

create table tracking_challenges (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('order','booking')),
  entity_id       uuid,                           -- null when the details did not match (decoy)
  reference       text not null,
  email           text not null,
  code_hash       text not null,
  attempts        integer not null default 0,
  max_attempts    integer not null default 5,
  expires_at      timestamptz not null,
  consumed_at     timestamptz,
  ip_hash         text not null,
  created_at      timestamptz not null default now()
);
create index tracking_challenges_ref on tracking_challenges (upper(reference), created_at desc);
create index tracking_challenges_ip on tracking_challenges (ip_hash, created_at desc);

create table tracking_sessions (
  token_hash      text primary key,
  kind            text not null check (kind in ('order','booking')),
  entity_id       uuid not null,
  expires_at      timestamptz not null,
  created_at      timestamptz not null default now()
);

------------------------------------------------------------------------------
-- Admin notifications (the bell) and the activity log
------------------------------------------------------------------------------

create table admin_notifications (
  id              uuid primary key default gen_random_uuid(),
  type            text not null,
  title           text not null,
  lines           jsonb not null default '[]'::jsonb,
  href            text not null,
  order_id        uuid references orders(id),
  booking_id      uuid references bookings(id),
  dedupe_key      text unique,
  created_at      timestamptz not null default now()
);
create index admin_notifications_created on admin_notifications (created_at desc);

create table admin_notification_reads (
  notification_id uuid not null references admin_notifications(id) on delete cascade,
  staff_id        uuid not null references staff_users(id) on delete cascade,
  read_at         timestamptz not null default now(),
  primary key (notification_id, staff_id)
);

create table activity_log (
  id              bigint generated always as identity primary key,
  actor_type      text not null check (actor_type in ('customer','staff','system')),
  actor_id        uuid,
  actor_name      text not null,
  action          text not null,
  entity_type     text,
  entity_id       uuid,
  entity_ref      text,
  detail          jsonb,
  ip              text,
  created_at      timestamptz not null default now()
);
create index activity_created on activity_log (created_at desc);
create index activity_entity on activity_log (entity_type, entity_id);
create trigger activity_log_append_only before update or delete on activity_log
  for each row execute function forbid_history_change();

------------------------------------------------------------------------------
-- Health facts for the email infrastructure page (no secrets)
------------------------------------------------------------------------------

create table system_status (
  key             text primary key,
  value           jsonb not null,
  updated_at      timestamptz not null default now()
);

-- Live admin updates: every change fires a lightweight notice (ids only, never personal data).
create or replace function notify_admin_change() returns trigger language plpgsql as $$
begin
  perform pg_notify('admin_events', json_build_object('table', tg_table_name, 'op', tg_op)::text);
  return null;
end $$;

create trigger orders_notify after insert or update on orders for each statement execute function notify_admin_change();
create trigger bookings_notify after insert or update on bookings for each statement execute function notify_admin_change();
create trigger order_history_notify after insert on order_status_history for each statement execute function notify_admin_change();
create trigger booking_history_notify after insert on booking_status_history for each statement execute function notify_admin_change();
create trigger email_notify after insert or update on email_notifications for each statement execute function notify_admin_change();
create trigger admin_notifications_notify after insert on admin_notifications for each statement execute function notify_admin_change();
create trigger internal_notes_notify after insert on internal_notes for each statement execute function notify_admin_change();
