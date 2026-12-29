-- Addresses that hard-bounced or complained, from Amazon SES events.
-- New emails to them are marked "suppressed" instead of being sent again.
create table email_suppressions (
  email           text primary key,               -- lower-case
  reason          text not null check (reason in ('bounce','complaint')),
  source_notification uuid references email_notifications(id),
  created_at      timestamptz not null default now()
);
