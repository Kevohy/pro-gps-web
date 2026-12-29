# Deploying orders, bookings, tracking and admin (Dokploy)

The website now has three parts. Each runs as its own Dokploy service:

| Service | What it is | Image | Public? |
|---|---|---|---|
| **postgres** | The database: orders, bookings, payments, emails, staff, history | Dokploy PostgreSQL (version 16 or newer) | **No.** Internal network only |
| **api** | Orders, bookings, tracking, admin and the email worker | `apps/api/Dockerfile` | Optional: `api.protrackgps.co.ke` |
| **web** | The website and the admin console (`/admin`) | `Dockerfile` (repository root) | `protrackgps.co.ke` |

The browser only ever talks to the website. The website passes `/api/...` requests to the API over Dokploy's internal network, so the API does not need a public domain. Give it `api.protrackgps.co.ke` only if you want Amazon SES delivery reports (step 6), which arrive from the internet.

Nothing secret is used while building. Every secret is set under **Environment** and read when the container starts. Never put a secret under **Build-time arguments**.

> Nothing here has been deployed yet. Follow these steps only after the change is approved and merged.

## 1. Database

1. Dokploy → **Create service → Database → PostgreSQL**. Name it `protrack-db`.
2. Choose a strong password (Dokploy can generate one). Do **not** expose it publicly (no external port).
3. Turn on Dokploy's scheduled **backups** for it (daily, keep at least 14 days), and test one restore before going live.
4. Copy its **internal connection URL**. It looks like `postgres://USER:PASSWORD@protrack-db:5432/DATABASE`. This is a secret.

The API creates and updates the tables itself when it starts (migrations in `apps/api/migrations`, each applied once, safe with several containers).

## 2. API service

1. Dokploy → **Create service → Application**. Name it `protrack-api`. Source: this GitHub repository and branch.
2. **Build type:** Dockerfile. Dockerfile path `apps/api/Dockerfile`, build context `.` (the repository root). No build-time arguments.
3. **Environment** (runtime). Copy from `apps/api/.env.example`:

| Name | Value | Secret? |
|---|---|---|
| `DATABASE_URL` | The internal URL from step 1 | **Yes** |
| `TRACKING_SECRET` | 64 random characters, made once: `openssl rand -hex 32` | **Yes** |
| `PUBLIC_SITE_URL` | `https://protrackgps.co.ke` | No |
| `ADMIN_URL` | `https://protrackgps.co.ke/admin` | No |
| `ALLOWED_ORIGINS` | `https://protrackgps.co.ke` | No |
| `TRUST_PROXY` | `1` | No |
| `MAIL_TRANSPORT` | `smtp` | No |
| `SMTP_HOST` | `email-smtp.eu-north-1.amazonaws.com` | No |
| `SMTP_PORT` | `587` (the only value accepted) | No |
| `SMTP_USERNAME` | SES **SMTP** username (not an AWS access key) | **Yes** |
| `SMTP_PASSWORD` | SES **SMTP** password | **Yes** |
| `MAIL_FROM_NAME` | `Protrack GPS` | No |
| `MAIL_FROM_EMAIL` | `no-reply@protrackgps.co.ke` (on the SES-verified domain) | No |
| `ADMIN_NOTIFY_EMAIL` | `info@protrackgps.co.ke` (new order and booking alerts) | No |
| `MAIL_REPLY_TO` | `info@protrackgps.co.ke` | No |
| `SES_CONFIGURATION_SET` | Optional, see step 6 | No |
| `SES_SNS_TOPIC_ARN` | Optional, see step 6 | No |

4. **Network:** the container listens on port **4000**. The image has a health check on `/health` (it also checks the database).
5. **Deploy.** In **Logs** you should see:
   - `[migrate] Applied ...` (first time only), then
   - `[email] Settings look right (smtp)`, or the names of the settings that need fixing (never their values),
   - `[worker] Email worker started (smtp)` and `[api] Listening on port 4000`.

If the email settings are missing or wrong, the API still runs and still saves every order and booking; their emails wait in the queue and go out once the settings are fixed.

**One container or two.** By default one container runs the API and the email worker (`APP_ROLE=all`). To scale later, run a second copy of the same image with `APP_ROLE=worker` (turn its health check off: it has no web server) and set `APP_ROLE=api` on the first. Several workers never send the same email twice.

## 3. Website service

The existing website application, with these changes:

1. **Build-time arguments:** add `NEXT_PUBLIC_ORDERS_ENABLED=1`. This public on/off switch (not a secret) shows the checkout, tracking and admin pages. Without it they stay hidden in production. Keep the two site-verification codes. Nothing else goes here.
2. **Environment** (runtime): add `API_INTERNAL_URL=http://protrack-api:4000` (the API service name and port in Dokploy's network). Not a secret.
3. Redeploy. `/shop`, `/checkout`, `/track-order`, `/track-booking` and `/admin` now work. `/ADMIN` redirects to `/admin`.

## 4. Create the administrator

The console has **one administrator** with full access. There are no other staff accounts, no sign-up page and no way to invite anyone. In Dokploy, open the **API container's terminal** and run once:

```sh
node scripts/create-admin.ts --email you@protrackgps.co.ke --name "Your Name"
```

It asks for the password twice, hidden, so it never appears in the shell history or logs (or add `--generate` to have a strong one made and shown once). Then turn on the authenticator app, which production requires:

```sh
node scripts/staff-mfa.ts --email you@protrackgps.co.ke --enable
```

It shows a setup key once: add it to Google Authenticator or Microsoft Authenticator. Then sign in at `https://console.protrackgps.co.ke/admin`.

Once the administrator exists, the command refuses any other email: a second administrator cannot be created (the database refuses it too).

**Recovery (from the same terminal):**
- **Forgotten password:** run `create-admin.ts` again with the **same** email. It sets a new password and signs out every device.
- **Lost phone:** `node scripts/staff-mfa.ts --email you@protrackgps.co.ke --disable`, then `--enable` again and add the new key to the new phone.

After 5 wrong passwords the account is locked for 15 minutes. Password changes, active sessions, signing out other devices and the sign-in history are under **Settings → My Account and Security** in the console.

Staff accounts from before the single-admin console (other roles) are kept in the database for history but can never sign in.

## 5. Check it works

1. Open `https://protrackgps.co.ke/admin` and sign in.
2. **Communication → Infrastructure health:** settings complete, worker running, then press **Check SMTP now** (connects and logs in, sends nothing).
3. Ask for approval, then place one real order with your own email address. Within a minute:
   - the order appears in **Orders** and the bell, without refreshing;
   - `info@protrackgps.co.ke` receives "New Order Received – PT-ORD-…";
   - your inbox receives "Your Protrack GPS Order Has Been Received – PT-ORD-…";
   - **Communication → History** shows both as *Accepted by SES*.
4. Cancel that test order in the admin.

## 6. Amazon SES delivery reports (optional, recommended)

Without this, the admin shows emails as *Accepted by SES* (SES took them) but never *Delivered*, *Bounced* or *Complaint*. These are changes to live AWS resources: ask for approval first.

1. Give the API a public domain: `api.protrackgps.co.ke` → container port 4000 (HTTPS).
2. SES (region **eu-north-1**) → **Configuration sets → Create**, for example `protrack-website`.
3. In it, add an **event destination**: Amazon SNS, events *Delivery, Bounce, Complaint, Reject*, new topic `protrack-ses-events`.
4. SNS → that topic → **Create subscription**: protocol HTTPS, endpoint `https://api.protrackgps.co.ke/v1/webhooks/ses`. The API confirms the subscription by itself.
5. Set `SES_CONFIGURATION_SET=protrack-website` and `SES_SNS_TOPIC_ARN=<the topic ARN>` on the API service and redeploy. The API checks Amazon's signature on every report and ignores reports from any other topic.

Hard bounces and complaints add the address to a suppression list; the API never emails it again.

## 7. Amazon SES checklist

These were **not** checked from here (no AWS access). Check them in the AWS console before going live:

- [ ] Region is **eu-north-1** and `protrackgps.co.ke` is a **verified identity**.
- [ ] **DKIM**: the three CNAME records are in DNS and SES shows *Successful*.
- [ ] **SPF**: the custom MAIL FROM domain (`mail.protrackgps.co.ke`) has its MX and TXT records and shows *Successful*.
- [ ] **DMARC**: a TXT record at `_dmarc.protrackgps.co.ke` exists (start with `p=none` and a report address).
- [ ] **Production access**: the account is out of the **sandbox** (otherwise SES only sends to verified addresses).
- [ ] **Sending quota and rate** are enough (Account dashboard).
- [ ] **Bounce and complaint rates** are low (Account dashboard → Reputation).
- [ ] **Account-level suppression list** is on for bounces and complaints.
- [ ] Optional: a CloudWatch alarm on bounce rate above 5% and complaint rate above 0.1%.
- [ ] Separate SMTP credentials for the website (SES → SMTP settings → Create SMTP credentials).

Do **not** change the domain's **MX** records: the `info@protrackgps.co.ke` inbox stays with Hostinger. SES only sends.

## 8. Security settings (added with the security hardening)

Nothing here is switched on by itself. Each item is off or safe until you set it.

### New settings

| Service | Setting | Secret? | What it does |
|---|---|---|---|
| api | `ADMIN_ORIGINS` | no | `https://console.protrackgps.co.ke`. Admin requests are accepted only from this address. |
| web | `ADMIN_HOST` | no | `console.protrackgps.co.ke`. `/admin` then exists only on that address and returns 404 on the public site. Leave empty until the console address works. |
| api | `MFA_REQUIRED` | no | `1` or `true` (default in production when empty) means the administrator must use an authenticator app; `0` or `false` turns it off. Any other value stops the API from starting. Set it up **before** going live, or sign-in is refused. |
| api | `REAUTH_MINUTES` | no | How long after signing in money and price actions work without re-entering the password. Default 10. |
| api | `TURNSTILE_SECRET_KEY` | **yes** | Cloudflare Turnstile secret. Set together with the web site key, never one without the other. |
| api | `TURNSTILE_HOSTNAMES` | no | `protrackgps.co.ke` |
| web (build arg) | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | no | Turnstile site key (public by design). Adds Cloudflare's address to the CSP only when set. |
| api | `MIGRATION_DATABASE_URL` | **yes** | Optional. Owner account used only for migrations, so `DATABASE_URL` can use the limited `protrack_app` account (`apps/api/docs/db-roles.sql`). |
| api | `MPESA_ENV`, `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY` | **yes** (key, secret, passkey) | Online M-PESA. Leave all empty until Safaricom approves the paybill/till for production. Sandbox is refused in production. |
| api | `MPESA_CALLBACK_TOKEN` | **yes** | 32+ random characters (`openssl rand -hex 32`). Part of the callback address given to Safaricom. |
| api | `MPESA_CALLBACK_BASE` | no | `https://api.protrackgps.co.ke` |
| api | `MPESA_CALLBACK_IPS` | no | Optional: Safaricom's published callback IP addresses. |

### Cloudflare (needs your approval before any change)

- [ ] DNS for `protrackgps.co.ke`, `console.` and `api.` **proxied** (orange cloud), SSL mode **Full (strict)**.
- [ ] **Origin lock**: the server only accepts web traffic from Cloudflare (Cloudflare IP list in the firewall, or a Cloudflare Tunnel). Without this, anyone who finds the server's IP skips the WAF and Zero Trust.
- [ ] **Zero Trust Access** application on `console.protrackgps.co.ke`: the administrator's email only, one-time PIN or Google login. The admin's own password and authenticator stay as a second layer.
- [ ] Do **not** put Access on `api.protrackgps.co.ke/v1/payments/mpesa/callback/*` or `/v1/webhooks/ses` (Safaricom and Amazon must reach them).
- [ ] WAF managed rules on; rate-limit rules for `/api/orders`, `/api/bookings`, `/api/track/*`, `/api/admin/login` (for example 20 per minute per IP). Mobile networks in Kenya share IPs, so keep limits generous and prefer "challenge" over "block".
- [ ] Turnstile widget for `protrackgps.co.ke` (managed mode), then set the two Turnstile settings above.
- [ ] HSTS already includes subdomains with `preload`. Before submitting the domain to the preload list, confirm **every** subdomain (including mail and any old ones) works over HTTPS.

### Database accounts

After the first deployment, review and run `apps/api/docs/db-roles.sql` as the database superuser, then switch `DATABASE_URL` to `protrack_app` and set `MIGRATION_DATABASE_URL` to the owner account. The database stays on Dokploy's private network with no public port (rate limits are kept in PostgreSQL, so no Redis is needed), and no database admin web page is installed.

## Updating later

Push to the deployed branch and redeploy **api first, then web**. Migrations only ever add; they never delete data.

## Local development

```sh
# PostgreSQL 16+ on this computer, then:
cp apps/api/.env.example apps/api/.env.local   # set DATABASE_URL to a local *_dev database,
                                               # MAIL_TRANSPORT=dev-outbox, ADMIN_NOTIFY_EMAIL=...
npm run seed:dev -w @protrack/api              # the development administrator (see scripts/dev-seed.ts)
npm run dev -w @protrack/api                   # API on port 4000; emails go to apps/api/.mail-outbox
npm run dev                                    # website on port 3000
npm test -w @protrack/api                      # needs a local *_test database (TEST_DATABASE_URL)
```

The `dev-outbox` transport writes emails to a folder and is refused in production. To simulate an email outage, put a file named `FAIL` in that folder (containing `uncertain` to simulate a connection lost while sending).
