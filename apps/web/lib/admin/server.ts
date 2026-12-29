import "server-only";
import { cookies } from "next/headers";

const API = (process.env.API_INTERNAL_URL || "http://127.0.0.1:4000").replace(/\/+$/, "");
// Production uses the stricter "__Host-" cookie (HTTPS, this host only); local development cannot.
const NAMES = ["__Host-pt_admin", "pt_admin"];

/** Asks the API whether this browser is signed in as the administrator. Server-side only. */
export async function currentStaff(): Promise<{ id: string; name: string; email: string } | null> {
  const jar = await cookies();
  const name = NAMES.find((n) => jar.get(n)?.value);
  const token = name ? jar.get(name)!.value : undefined;
  if (!name || !token || token.length > 100) return null;
  try {
    const r = await fetch(`${API}/v1/admin/me`, { headers: { cookie: `${name}=${token}` }, cache: "no-store", signal: AbortSignal.timeout(5000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
