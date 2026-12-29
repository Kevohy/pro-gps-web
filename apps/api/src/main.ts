import { serve } from "@hono/node-server";
import { buildApp } from "./app.ts";
import { config, configProblems, mailProblems } from "./config.ts";
import { pool } from "./db.ts";
import { closeEvents } from "./events.ts";
import { migrate } from "./migrate.ts";
import { startWorker } from "./email/worker.ts";

/*
 * One program, three ways to run:
 *   node src/main.ts api      HTTP API only
 *   node src/main.ts worker   email worker only
 *   node src/main.ts          both (default; simplest for one Dokploy service)
 */

const role = (process.argv[2] || process.env.APP_ROLE || "all") as "api" | "worker" | "all";
const problems = configProblems();
if (problems.length) {
  console.error(`[api] Cannot start: ${problems.join("; ")}`);
  process.exit(1);
}
const mail = mailProblems();
console.log(mail.length ? `[email] Not set up: ${mail.join("; ")} (orders still save; emails wait in the queue)` : `[email] Settings look right (${config.mail.transport})`);

if (process.env.RUN_MIGRATIONS !== "0") {
  try {
    await migrate();
  } catch (e) {
    // A failed migration is rolled back and not recorded; it runs again on the next start.
    console.error(`[migrate] Failed: ${(e as Error).message}`);
    process.exit(1);
  }
}

const stops: (() => Promise<void> | void)[] = [];

if (role === "api" || role === "all") {
  const server = serve({ fetch: buildApp().fetch, port: config.port, hostname: process.env.HOST || "0.0.0.0" }, (i) => console.log(`[api] Listening on port ${i.port}`));
  stops.push(() => new Promise<void>((r) => server.close(() => r())));
}
if (role === "worker" || role === "all") stops.push(startWorker());

let stopping = false;
async function shutdown(sig: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[api] ${sig}: stopping`);
  const force = setTimeout(() => process.exit(0), 10_000);
  for (const s of stops) await Promise.resolve(s()).catch(() => {});
  await closeEvents();
  await pool.end().catch(() => {});
  clearTimeout(force);
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
