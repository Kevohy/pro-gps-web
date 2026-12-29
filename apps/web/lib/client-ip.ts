/*
 * The visitor's real address, for rate limits and the audit log.
 *
 * Visitors can send any header they like, so only ONE header is trusted: the one
 * the proxy directly in front of this site sets (and overwrites). Choose it with
 * CLIENT_IP_HEADER (run time, not secret):
 *   x-real-ip         default. Dokploy's Traefik sets it to the connecting address.
 *   cf-connecting-ip  ONLY when the server accepts traffic from Cloudflare alone
 *                     (origin lock); otherwise anyone can fake it.
 *   x-forwarded-for   the LAST address in the list (added by the nearest proxy).
 */
const HEADER = (process.env.CLIENT_IP_HEADER || "x-real-ip").toLowerCase();

export function clientIp(headers: Headers): string {
  const v = headers.get(HEADER);
  if (!v) return "";
  const ip = HEADER === "x-forwarded-for" ? v.split(",").at(-1)!.trim() : v.trim();
  return ip.slice(0, 64);
}
