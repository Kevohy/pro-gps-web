import type pg from "pg";
import { pool } from "./db.ts";

/*
 * Live admin updates. One LISTEN connection per process receives PostgreSQL
 * notifications (sent by triggers on every change, from any process) and fans
 * them out to the open admin event streams. Notices carry table names only.
 */

type Listener = (table: string) => void;
const listeners = new Set<Listener>();
let client: pg.PoolClient | undefined;
let connecting: Promise<void> | undefined;

async function connect() {
  const c = await pool.connect();
  c.on("notification", (n) => {
    let table = "";
    try { table = JSON.parse(n.payload ?? "{}").table ?? ""; } catch { /* ignore */ }
    for (const l of listeners) l(table);
  });
  c.on("error", () => {
    client = undefined;
    connecting = undefined;
    c.release(true);
    setTimeout(() => void ensure().catch(() => {}), 2000);
  });
  await c.query("listen admin_events");
  client = c;
}

function ensure() {
  if (client) return Promise.resolve();
  connecting ??= connect().catch((e) => { connecting = undefined; throw e; });
  return connecting;
}

export async function subscribe(l: Listener) {
  await ensure();
  listeners.add(l);
  return () => listeners.delete(l);
}

export async function closeEvents() {
  listeners.clear();
  if (client) {
    await client.query("unlisten *").catch(() => {});
    client.release();
    client = undefined;
  }
}
