# Website email (Amazon SES over SMTP)

The website sends through the same Amazon SES service as Protrack Cloud: `email-smtp.eu-north-1.amazonaws.com`, port 587, STARTTLS required. SES only **sends**. The `info@protrackgps.co.ke` inbox stays with Hostinger, so do not change the domain's MX records.

Code: `apps/web/lib/email.ts`. Settings: environment variables listed in `apps/web/.env.example`.

## Setup

1. Copy `apps/web/.env.example` to `apps/web/.env.local`.
2. Fill in `SMTP_USERNAME`, `SMTP_PASSWORD` and `MAIL_FROM_EMAIL` with the values the existing system uses. These are SES **SMTP credentials**, not AWS API access keys.
3. Run `npm run email:test`, then check the inbox and the spam folder. Needs Node 22.18 or newer.
4. On the live server, put the same settings in Dokploy → Environment, and repeat a test from there. Some hosting providers block outgoing mail ports.

If a test fails, the code shown helps: `EAUTH 535` means a wrong username or password, `554` usually means the sender or recipient is not verified in SES, `ETIMEDOUT` means port 587 is blocked.

## Before switching off the old system

Keep these, because the website depends on them:

- The verified identity `protrackgps.co.ke` in SES, region **eu-north-1**.
- The IAM user behind the SMTP username. Deleting it, or its access key, stops website email.
- The SES records in Cloudflare DNS: the DKIM CNAMEs, and the MX and TXT records on `mail.protrackgps.co.ke`.

Only switch it off after a test email sent **from the live server** has arrived in the inbox.

Safest: create separate SMTP credentials for the website (SES → SMTP settings → Create SMTP credentials), test them, and then remove the old ones with the old system.
