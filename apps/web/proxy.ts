import { NextResponse, type NextRequest } from "next/server";

/**
 * First line of defence, before any page renders:
 * 1. Only GET and HEAD requests (the site has no forms yet).
 * 2. Known hacking probes (WordPress admin, .env, .git, PHP files...) get a plain 404.
 * 3. URLs that look like SQL injection, XSS or path traversal get a 400.
 * 4. Per-IP rate limit to slow down floods and scrapers.
 * Network-level DDoS protection comes from Cloudflare (see SECURITY.md).
 */

const ALLOWED_METHODS = new Set(["GET", "HEAD"]);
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
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

function rateLimited(ip: string) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(ip, { count: 1, start: now });
    if (hits.size > 20_000) {
      for (const [key, value] of hits)
        if (now - value.start > WINDOW_MS) hits.delete(key);
    }
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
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

  if (!ALLOWED_METHODS.has(req.method)) {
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

  return NextResponse.next();
}

export const config = {
  // Skip built assets and images, which are cached and cheap to serve.
  matcher: ["/((?!_next/static|_next/image|images/|icons/|favicon.ico).*)"],
};
