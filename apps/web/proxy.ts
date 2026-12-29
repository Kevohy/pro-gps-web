import { NextResponse, type NextRequest } from "next/server";
import { clientIp as trustedIp } from "./lib/client-ip";

/**
 * First line of defence, before any page renders:
 * 1. Only GET and HEAD requests, except JSON POSTs to /api/ (orders, bookings,
 *    tracking codes, admin actions), which are size-limited and rate-limited harder.
 *    The API checks origin, session and input again on the server.
 * 2. Known hacking probes (WordPress admin, .env, .git, PHP files...) get a plain 404.
 * 3. URLs that look like SQL injection, XSS or path traversal get a 400.
 * 4. Per-IP rate limit to slow down floods and scrapers.
 * Network-level DDoS protection comes from Cloudflare (see SECURITY.md).
 */

const ALLOWED_METHODS = new Set(["GET", "HEAD"]);
const MAX_API_BODY = 32 * 1024;
// POSTs per IP per minute (orders, bookings, codes, sign-in and admin actions).
const MAX_POSTS = 40;
const posts = new Map<string, { count: number; start: number }>();
const MAX_URL_LENGTH = 2048;

const PROBE_PATHS =
  /(^|\/)(wp-admin|wp-login\.php|wp-config|xmlrpc\.php|wp-includes|\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.htaccess|\.htpasswd|\.ds_store|phpmyadmin|pma|adminer|cgi-bin|server-status|actuator|vendor\/phpunit|boaform|hnap1|owa|autodiscover)(\/|$|\.)|\.(php\d?|asp|aspx|jsp|cgi|pl|sql|bak|old|swp|ini|log)$/i;

const ATTACK_PATTERNS = [
  /union(\s|\+|\/\*.*\*\/)+(all(\s|\+)+)?select/i,
  /select(\s|\+)+.+(\s|\+)+from(\s|\+)/i,
  /(sleep|benchmark|pg_sleep|waitfor(\s|\+)+delay)\s*\(/i,
  /information_schema|xp_cmdshell|load_file\s*\(|into(\s|\+)+outfile/i,
  /('|%27)(\s|\+)*(or|and)(\s|\+)+('|%27)?\d+('|%27)?(\s|\+)*=(\s|\+)*('|%27)?\d+/i,
  /(;|%3b)(\s|\+)*(drop|delete|insert|update|truncate)(\s|\+)+/i,
  /<\s*script|javascript:|vbscript:|on(error|load|mouseover|focus)\s*=/i,
  /\.\.(\/|\\)|%2e%2e(%2f|%5c|\/)|\/etc\/passwd|\/proc\/self|%00|\x00/i,
];

// Rate limit: requests per IP per window. Generous enough for normal browsing
// (each page view also prefetches links), strict enough to slow floods.
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 300;
const hits = new Map<string, { count: number; start: number }>();

function clientIp(req: NextRequest) {
  return trustedIp(req.headers) || "unknown";
}

function rateLimited(ip: string, store = hits, max = MAX_REQUESTS) {
  const now = Date.now();
  const entry = store.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    store.set(ip, { count: 1, start: now });
    if (store.size > 20_000) {
      for (const [key, value] of store)
        if (now - value.start > WINDOW_MS) store.delete(key);
    }
    return false;
  }
  entry.count += 1;
  return entry.count > max;
}

function block(
  status: number,
  message: string,
  extra: Record<string, string> = {},
) {
  return new NextResponse(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...extra,
    },
  });
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Leave Next.js development tooling alone.
  if (
    process.env.NODE_ENV !== "production" &&
    pathname.startsWith("/__nextjs")
  ) {
    return NextResponse.next();
  }

  // Typed or old links: /ADMIN, /Admin ... go to /admin.
  if (/^\/admin(\/|$)/i.test(pathname) && !pathname.startsWith("/admin")) {
    const url = req.nextUrl.clone();
    url.pathname = "/admin" + pathname.slice(6);
    return NextResponse.redirect(url, 308);
  }

  // Admin lives only on its own address (ADMIN_HOST, e.g. console.protrackgps.co.ke), which
  // Cloudflare Zero Trust protects. On the public site /admin does not exist, and the
  // console address serves nothing but the admin. Unset (local development): no split.
  const adminHost = (process.env.ADMIN_HOST ?? "").toLowerCase();
  if (adminHost) {
    const host = (req.headers.get("host") ?? "").toLowerCase().replace(/:\d+$/, "");
    const adminPath = /^\/(admin|api\/admin)(\/|$)/.test(pathname);
    if (host === adminHost) {
      if (pathname === "/") {
        const url = req.nextUrl.clone();
        url.pathname = "/admin";
        return NextResponse.redirect(url, 307);
      }
      // Besides the admin, only robots.txt and the site's own public images and fonts (logo, icons).
      const asset = /^\/[\w\-/.]+\.(svg|png|jpe?g|webp|avif|ico|gif|woff2?|webmanifest)$/i.test(pathname);
      if (!adminPath && !asset && pathname !== "/robots.txt") return block(404, "Not found");
    } else if (adminPath) {
      return block(404, "Not found");
    }
  }

  const apiPost = req.method === "POST" && pathname.startsWith("/api/");
  if (apiPost) {
    if (!(req.headers.get("content-type") ?? "").startsWith("application/json"))
      return block(415, "Unsupported media type");
    // No length means an empty body, unless it is streamed (chunked): refuse that.
    const length = req.headers.get("content-length");
    if (length === null ? req.headers.has("transfer-encoding") : Number(length) > MAX_API_BODY)
      return block(413, "Request too large");
    if (rateLimited(clientIp(req), posts, MAX_POSTS))
      return block(429, "Too many requests. Please wait a minute and try again.", { "Retry-After": "60" });
  } else if (!ALLOWED_METHODS.has(req.method)) {
    return block(405, "Method not allowed", { Allow: "GET, HEAD" });
  }

  if (req.url.length > MAX_URL_LENGTH) return block(414, "URL too long");

  if (PROBE_PATHS.test(pathname)) return block(404, "Not found");

  let target = pathname + search;
  try {
    target = decodeURIComponent(target);
  } catch {
    return block(400, "Bad request");
  }
  if (ATTACK_PATTERNS.some((re) => re.test(target)))
    return block(400, "Bad request");

  if (rateLimited(clientIp(req))) {
    return block(
      429,
      "Too many requests. Please wait a minute and try again.",
      { "Retry-After": "60" },
    );
  }

  const res = NextResponse.next();
  // Pages with personal or staff data are never stored by browsers or shared caches.
  if (/^\/(admin|api|track-order|track-booking|order-confirmation|checkout|booking)(\/|$)/.test(pathname)) {
    res.headers.set("Cache-Control", "private, no-store, max-age=0");
  }
  return res;
}

export const config = {
  // Skip built assets and images, which are cached and cheap to serve.
  // Next.js internals (/_next/: build files, images, dev live-reload) are not checked.
  matcher: ["/((?!_next/|images/|icons/|favicon.ico).*)"],
};
