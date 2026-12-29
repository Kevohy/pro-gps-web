# Security

## Built into the website

| Protection | Where | What it stops |
|---|---|---|
| Content Security Policy | `apps/web/lib/security-headers.ts` | Scripts injected from other sites (XSS), plugins, being embedded in frames |
| HSTS (2 years, preload) | same | Insecure HTTP connections and downgrade attacks |
| X-Frame-Options, frame-ancestors | same | Clickjacking (your pages inside someone else's site) |
| nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP | same | MIME sniffing, leaking URLs, camera/mic/location access |
| Method filter (GET/HEAD only) | `apps/web/proxy.ts` | POST/PUT/DELETE probing (returns 405) |
| Probe blocker | same | `/wp-admin`, `/wp-login.php`, `/.env`, `/.git`, `.php`, `.sql` scans (returns 404) |
| Attack pattern filter | same | SQL injection, XSS and path traversal in URLs (returns 400) |
| Rate limit (300 requests/min per IP) | same | Floods and aggressive scrapers (returns 429) |
| `security.txt` | `apps/web/public/.well-known/security.txt` | Gives researchers a way to report problems |
| Dependency audit | `npm audit` | Known vulnerable libraries (0 found, 2 Dec 2026) |

There is no database, login or form on the site yet, so SQL injection has nothing to reach. When we add bookings, shop or accounts (NestJS API):
- Use Drizzle's query builder or parameterised queries only, never string-built SQL.
- Validate every input with zod on the server.
- Add CSRF protection and secure, HttpOnly, SameSite cookies for logins.
- Switch the CSP to nonces for logged-in pages.

## Cloudflare (do this when the site goes live)

1. DNS: `protrackgps.co.ke` and `www` records **Proxied** (orange cloud). This hides the server IP and turns on automatic DDoS protection.
2. SSL/TLS: mode **Full (strict)**, **Always Use HTTPS** on, minimum TLS **1.2**, **HSTS** on.
3. Security → WAF: turn on the **Cloudflare Free Managed Ruleset**.
4. Security → Bots: **Bot Fight Mode** on.
5. Security → WAF → Rate limiting rules: 100 requests per 10 seconds per IP → Block for 1 minute.
6. If under attack: Security → Settings → **I'm Under Attack Mode**.

## Server (Hetzner + Dokploy)

1. Hetzner Cloud Firewall: allow **80 and 443 only from Cloudflare IP ranges** (cloudflare.com/ips), and **22 (SSH) only from your own IP**. Block everything else.
2. SSH: key login only, disable password login and root login.
3. Turn on automatic security updates (`unattended-upgrades`).
4. Keep Dokploy, Docker and Node updated; run `npm audit` before each deploy.
5. Never commit `.env` files (already ignored by git).
