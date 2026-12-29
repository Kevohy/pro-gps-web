import type { NextRequest } from "next/server";
import { ordersEnabled } from "@/lib/orders/flag";

/*
 * Same-origin bridge from the website to the Protrack API (apps/api).
 * The browser only ever talks to protrackgps.co.ke/api/..., so admin and tracking
 * cookies stay first-party (HttpOnly, SameSite=Strict) and no cross-site access is
 * opened. The API repeats every check itself: origin, session, roles and input.
 *
 * API_INTERNAL_URL is read at run time (for example http://protrack-api:4000 inside
 * Dokploy's network). It is not a secret.
 */

export const dynamic = "force-dynamic";

const API = (process.env.API_INTERNAL_URL || "http://127.0.0.1:4000").replace(/\/+$/, "");
const ALLOWED = /^(orders|bookings|track|admin)(\/|$)/;
const FORWARD_REQUEST = ["content-type", "cookie", "origin", "x-requested-with", "user-agent", "accept", "last-event-id"];
const FORWARD_RESPONSE = ["content-type", "cache-control", "retry-after", "x-request-id"];
// When the admin has its own address, admin calls are only bridged from that address.
const ADMIN_HOST = (process.env.ADMIN_HOST ?? "").toLowerCase();

function clientIp(req: NextRequest) {
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
}

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const notFound = () => Response.json({ error: "not_found", message: "Not found" }, { status: 404 });
  if (!ordersEnabled) return notFound();
  const path = (await ctx.params).path.map(encodeURIComponent).join("/");
  if (!ALLOWED.test(path)) return notFound();
  if (ADMIN_HOST) {
    const host = (req.headers.get("host") ?? "").toLowerCase().replace(/:\d+$/, "");
    if (path.startsWith("admin") !== (host === ADMIN_HOST)) return notFound();
  }

  const headers = new Headers();
  for (const h of FORWARD_REQUEST) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  const ip = clientIp(req);
  if (ip) headers.set("x-real-ip", ip);

  let upstream: Response;
  try {
    upstream = await fetch(`${API}/v1/${path}${req.nextUrl.search}`, {
      method: req.method,
      headers,
      body: req.method === "POST" ? await req.text() : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: req.signal,
    });
  } catch {
    return Response.json(
      { error: "unavailable", message: "We could not reach our system. Nothing was saved. Please try again in a moment." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const out = new Headers({ "Cache-Control": "no-store" });
  for (const h of FORWARD_RESPONSE) {
    const v = upstream.headers.get(h);
    if (v) out.set(h, v);
  }
  for (const c of upstream.headers.getSetCookie()) out.append("set-cookie", c);
  if ((upstream.headers.get("content-type") ?? "").includes("text/event-stream")) out.set("X-Accel-Buffering", "no");
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export const GET = forward;
export const POST = forward;
