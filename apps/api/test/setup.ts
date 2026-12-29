/*
 * Test settings. Imported first by every test file, before any app module,
 * because the app reads its settings once when it loads.
 *
 * Tests only ever use a local database whose name ends in _test. They wipe and
 * rebuild it, so they refuse anything else. Email goes to a temporary folder
 * (the dev-outbox transport); nothing is sent to Amazon SES.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.env.TEST_DATABASE_URL || "postgres://protrack@127.0.0.1:54329/protrack_test";
const u = new URL(url);
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(u.hostname) || !u.pathname.endsWith("_test")) {
  throw new Error("Tests only run against a local database whose name ends in _test (set TEST_DATABASE_URL).");
}

export const mailDir = mkdtempSync(join(tmpdir(), "protrack-test-mail-"));

Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: url,
  DATABASE_POOL_MAX: "20",
  PUBLIC_SITE_URL: "http://localhost:3007",
  ALLOWED_ORIGINS: "http://localhost:3007",
  TRUST_PROXY: "1",
  // Synthetic value for tests only.
  TRACKING_SECRET: "test-only-tracking-secret-not-used-anywhere-else-0001",
  MAIL_TRANSPORT: "dev-outbox",
  DEV_MAIL_DIR: mailDir,
  ADMIN_NOTIFY_EMAIL: "admin-inbox@test.protrack.test",
  MAIL_REPLY_TO: "info@protrackgps.co.ke",
  RUN_MIGRATIONS: "0",
});
