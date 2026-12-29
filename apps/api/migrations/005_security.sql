-- Security hardening. Only adds tables, columns and rules; no data is removed.

------------------------------------------------------------------------------
-- Catalogue integrity
------------------------------------------------------------------------------

-- Stock: NULL = not tracked (made or ordered to demand). A number is reduced in
-- the same transaction as the order, only if enough is left, so it never goes below 0.
alter table products add column if not exists stock integer check (stock >= 0);

-- Options can only add to a price: a negative option would be an unapproved discount.
alter table product_options add constraint product_options_delta_not_negative check (price_delta >= 0);

-- Every price change, who made it and why. Permanent.
create table product_price_history (
  id              bigint generated always as identity primary key,
  product_slug    text not null references products(slug),
  old_price       integer not null,
  new_price       integer not null check (new_price >= 0),
  reason          text not null,
  changed_by      uuid not null references staff_users(id),
  created_at      timestamptz not null default now()
);
create trigger product_price_history_append_only before update or delete on product_price_history
  for each row execute function forbid_history_change();

-- Order lines are a snapshot of the price at the time of the order. Later price
-- changes never alter them.
create trigger order_items_snapshot before update or delete on order_items
  for each row execute function forbid_history_change();

------------------------------------------------------------------------------
-- Promo codes (none exist until an administrator creates one)
------------------------------------------------------------------------------

create table coupons (
  code              text primary key check (code = upper(code) and code ~ '^[A-Z0-9-]{3,30}$'),
  description       text not null,
  kind              text not null check (kind in ('percent','fixed')),
  value             integer not null check (value > 0),          -- percent 1-100, or KSh
  max_discount      integer check (max_discount > 0),           -- cap in KSh
  min_subtotal      integer not null default 0 check (min_subtotal >= 0),
  eligible_products text[],                                       -- NULL = every product
  starts_at         timestamptz not null default now(),
  ends_at           timestamptz,
  max_uses          integer check (max_uses > 0),                -- NULL = unlimited
  per_customer_limit integer check (per_customer_limit > 0),     -- NULL = unlimited
  uses              integer not null default 0 check (uses >= 0),
  -- A code that can make an order free must say so explicitly.
  allow_free        boolean not null default false,
  active            boolean not null default true,
  created_by        uuid not null references staff_users(id),
  created_at        timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100),
  check (ends_at is null or ends_at > starts_at),
  check (max_uses is null or uses <= max_uses)
);

create table coupon_redemptions (
  id              bigint generated always as identity primary key,
  coupon_code     text not null references coupons(code),
  order_id        uuid not null unique references orders(id),
  customer_id     uuid not null references customers(id),
  amount          integer not null check (amount > 0),
  released_at     timestamptz,                                    -- order cancelled: the use is given back
  created_at      timestamptz not null default now()
);
create index coupon_redemptions_customer on coupon_redemptions (coupon_code, customer_id) where released_at is null;

alter table orders add column if not exists coupon_code text references coupons(code);
-- An order can never be refunded more than was paid.
alter table orders add constraint orders_refund_within_paid check (amount_refunded <= amount_paid);
-- Money received beyond the total (from a verified provider payment) is kept, flagged, never hidden.
alter table orders add column if not exists amount_overpaid integer not null default 0 check (amount_overpaid >= 0);

------------------------------------------------------------------------------
-- Payments: verified sources only
------------------------------------------------------------------------------

alter table payments add column if not exists source text not null default 'staff' check (source in ('staff','mpesa'));
alter table payments add column if not exists currency text not null default 'KES' check (currency = 'KES');
alter table payments alter column recorded_by drop not null;
alter table payments add constraint payments_recorded_by_staff check ((source = 'staff') = (recorded_by is not null));

-- M-PESA payment requests (STK push) created by the server, with the amount taken
-- from the order. A callback is only accepted for a request we created.
create table payment_requests (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references orders(id),
  provider            text not null check (provider in ('mpesa')),
  checkout_request_id text unique,
  merchant_request_id text,
  amount              integer not null check (amount > 0),
  phone               text not null,
  status              text not null default 'pending' check (status in ('pending','paid','failed','cancelled','unverified')),
  result_code         text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index payment_requests_order on payment_requests (order_id);

-- Every provider notification received, once. A repeat is acknowledged and ignored.
create table payment_callbacks (
  id              bigint generated always as identity primary key,
  provider        text not null,
  event_id        text not null,
  outcome         text not null,
  detail          text,
  created_at      timestamptz not null default now(),
  unique (provider, event_id)
);
create trigger payment_callbacks_append_only before update or delete on payment_callbacks
  for each row execute function forbid_history_change();

------------------------------------------------------------------------------
-- Staff sign-in: multi-factor and recent sign-in for sensitive actions
------------------------------------------------------------------------------

alter table staff_users add column if not exists totp_secret_enc text;      -- encrypted; never shown
alter table staff_users add column if not exists totp_last_step bigint;     -- stops a code being used twice
alter table staff_sessions add column if not exists authenticated_at timestamptz not null default now();

------------------------------------------------------------------------------
-- Shared rate limits (work across several API containers)
------------------------------------------------------------------------------

create table rate_limits (
  key             text primary key,
  window_start    timestamptz not null,
  count           integer not null
);

------------------------------------------------------------------------------
-- Audit log: request id and outcome
------------------------------------------------------------------------------

alter table activity_log add column if not exists request_id text;
alter table activity_log add column if not exists outcome text not null default 'success' check (outcome in ('success','failure','denied'));
create index if not exists activity_action on activity_log (action, created_at desc);
