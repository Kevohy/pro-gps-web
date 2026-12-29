/*
 * Browser client for the Protrack API, reached through this site's /api/... bridge.
 * Nothing is stored in the browser except HttpOnly cookies the server sets;
 * the database is the only source of truth.
 */

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: string; message: string };

export async function api<T = unknown>(path: string, init: { method?: "GET" | "POST"; body?: unknown; signal?: AbortSignal } = {}): Promise<ApiResult<T>> {
  const method = init.method ?? (init.body === undefined ? "GET" : "POST");
  try {
    const r = await fetch(`/api/${path.replace(/^\/+/, "")}`, {
      method,
      headers: method === "POST" ? { "content-type": "application/json", "x-requested-with": "protrack" } : { "x-requested-with": "protrack" },
      body: method === "POST" ? JSON.stringify(init.body ?? {}) : undefined,
      credentials: "same-origin",
      cache: "no-store",
      signal: init.signal,
    });
    const json = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    const data = json ?? {};
    if (init.signal?.aborted) return { ok: false, status: 0, error: "aborted", message: "" };
    if (!r.ok)
      return {
        ok: false,
        status: r.status,
        error: String(data.error ?? "error"),
        message: String(data.message ?? (r.status === 429 ? "Too many requests. Please wait a minute and try again." : "Something went wrong. Please try again.")),
      };
    // A success without a JSON object (a proxy page, a cut-off body) is not data.
    if (!json || typeof json !== "object")
      return { ok: false, status: r.status, error: "bad_response", message: "Something went wrong. Please try again." };
    return { ok: true, status: r.status, data: json as T };
  } catch (e) {
    if ((e as Error).name === "AbortError") return { ok: false, status: 0, error: "aborted", message: "" };
    return { ok: false, status: 0, error: "network", message: "We could not reach our system. Check your connection and try again. Nothing was saved." };
  }
}

/** A random key for one checkout or booking attempt: repeating the request never creates a second record. */
export function requestKey() {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
