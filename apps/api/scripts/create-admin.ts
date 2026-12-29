// Creates or updates a staff account. No default accounts exist: run this once per person.
//   npm run admin:create -w @protrack/api -- --email you@protrackgps.co.ke --name "Your Name" --role super_admin
// Inside the container:  node scripts/create-admin.ts --email ... --name ... --role ...
// The password is typed in (hidden), never passed on the command line, so it stays out of shell history.
// Add --generate to have a strong password made for you and shown once.
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { createStaff } from "../src/auth.ts";
import { pool } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    let muted = false;
    out._writeToOutput = (s: string) => { if (!muted || s.includes("\n")) out.output.write(muted ? "\n" : s); };
    rl.question(question, (a) => { rl.close(); resolve(a); });
    muted = true;
  });
}

const email = arg("email");
const name = arg("name");
const role = arg("role") ?? "support";
if (!email || !name) {
  console.error('Usage: --email you@example.com --name "Full Name" --role super_admin|sales_admin|finance|support|technician [--generate]');
  process.exit(1);
}

let password: string;
if (process.argv.includes("--generate")) {
  password = `${randomBytes(12).toString("base64url")}7a`;
} else if (process.stdin.isTTY) {
  password = await askHidden("Password (at least 12 characters, letters and numbers): ");
  const again = await askHidden("Type it again: ");
  if (password !== again) { console.error("The passwords do not match."); process.exit(1); }
} else {
  password = (await new Promise<string>((r) => { let d = ""; process.stdin.on("data", (x) => (d += x)); process.stdin.on("end", () => r(d)); })).trim();
}

try {
  await migrate(() => {});
  await createStaff({ email, name, role, password });
  console.log(`Saved ${role} account for ${email}. Any older sessions for this account were signed out.`);
  if (process.argv.includes("--generate")) console.log(`Password (shown once, store it in your password manager): ${password}`);
} catch (e) {
  console.error(`Could not save the account: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
