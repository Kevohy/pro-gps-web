# Website email (Amazon SES over SMTP)

The website sends through the same Amazon SES service as the existing system: `email-smtp.eu-north-1.amazonaws.com`, port 587, STARTTLS always required. SES only **sends**. The `info@protrackgps.co.ke` inbox stays with Hostinger, so do not change the domain's MX records.

- Code: `apps/web/lib/email.ts`
- Test command: `apps/web/scripts/test-email.mjs` (`email-test` inside the container)
- Production image: `Dockerfile` and `.dockerignore`

## How the settings are kept safe

- The server reads the settings from its environment **while it runs**. They are never used during the build, so they are not stored in the image.
- `.dockerignore` keeps every `.env` file out of the image, including one Dokploy may write next to the code before building.
- Only server code reads them. Nothing a browser downloads contains them.
- The connection must be encrypted with STARTTLS before the login is sent. If the server does not offer encryption, or its certificate is not trusted, nothing is sent. There is no setting to turn this off.
- Logs show only short error codes, never the username, password, or a visitor's message.

## Settings

| Name | Value | Secret? |
|---|---|---|
| `SMTP_HOST` | `email-smtp.eu-north-1.amazonaws.com` | No |
| `SMTP_PORT` | `587` (the only value accepted) | No |
| `SMTP_USERNAME` | SES SMTP username | **Yes** |
| `SMTP_PASSWORD` | SES SMTP password | **Yes** |
| `MAIL_FROM_NAME` | `Protrack GPS Website` | No |
| `MAIL_FROM_EMAIL` | A sender on a domain verified in SES, for example `no-reply@protrackgps.co.ke` | No |
| `MAIL_TO` | `info@protrackgps.co.ke` | No |

These are SES **SMTP credentials**, not AWS API access keys. When the website starts, it writes one line to its logs: `[email] Settings look right`, or what needs fixing (names only, never values). A missing or wrong setting never stops the website; only email stops working.

## Dokploy setup

1. **Application → General → Build Type:** choose **Dockerfile**. Dockerfile path `Dockerfile`, build context `.` (the repository root).
2. **Environment:** add the 7 settings above, one per line, for example `SMTP_PORT=587`. Type the values without quotes or spaces around them.
3. **Build-time arguments:** leave every SMTP and MAIL setting **out**. The only build-time values this site uses are the public `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` and `NEXT_PUBLIC_BING_SITE_VERIFICATION`.
4. **Domains:** point the domain to container port **3000**.
5. **Deploy**, then open **Logs** and look for `[email] Settings look right`.

After changing a setting, redeploy or restart the application so it reads the new value.

## Test email from the production container

Open the terminal for the running container in Dokploy, then run:

```sh
email-test --check
```

This checks the settings, connects, encrypts and logs in, without sending anything. Then send one real test email:

```sh
email-test
```

It prints `Accepted for delivery to info@protrackgps.co.ke`. Check that inbox, including the spam folder.

| Message | Meaning |
|---|---|
| `Email settings need fixing: ...` | A setting is missing or in the wrong format. The line names it. |
| `EAUTH 535` | Wrong SMTP username or password. |
| `554` | The sender (`MAIL_FROM_EMAIL`) or recipient is not verified in SES, or the SES account is in sandbox. |
| `ETIMEDOUT` or `ECONNECTION` | The server cannot reach port 587. Ask the hosting provider to allow outgoing port 587. |
| `EDNS` | The server cannot find `SMTP_HOST`. Check its spelling. |
| `ETLS` or `ESOCKET` | The encrypted connection failed, so nothing was sent. |

## Testing on this computer

Copy `apps/web/.env.example` to `apps/web/.env.local`, fill in the username and password, then run `npm run email:test` (add `-- --check` to send nothing). This needs Node 22.18 or newer. The `.env.local` file is only for this computer. It is ignored by Git and never goes into the production image.

## Before switching off the old system

Keep these, because the website depends on them:

- The verified identity `protrackgps.co.ke` in SES, region **eu-north-1**.
- The IAM user behind the SMTP username. Deleting it, or its access key, stops website email.
- The SES records in Cloudflare DNS: the DKIM CNAMEs, and the MX and TXT records on `mail.protrackgps.co.ke`.

Only switch the old system off after `email-test` **in the production container** has delivered a message to the inbox.

Safest: create separate SMTP credentials for the website (SES → SMTP settings → Create SMTP credentials), test them, and remove the old ones together with the old system.
