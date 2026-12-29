// Creates THE administrator (there is only one), or resets its password (account recovery).
// Once the administrator exists, any other email is refused: no second account can be made.
//   npm run admin:create -w @protrack/api -- --email you@protrackgps.co.ke --name "Your Name"
// Inside the API container:  node scripts/create-admin.ts --email ... --name ...
// The password is typed in (hidden), never passed on the command line, so it stays out of shell history.
// Add --generate to have a strong password made for you and shown once.
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { saveAdmin } from "../src/auth.ts";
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
if (!email || !name) {
  console.error('Usage: --email you@example.com --name "Full Name" [--generate]');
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
  // Piped in: the first line is the password.
  password = (await new Promise<string>((r) => { let d = ""; process.stdin.on("data", (x) => (d += x)); process.stdin.on("end", () => r(d)); })).split(/\r?\n/)[0]!.trim();
}

try {
  await migrate(() => {});
  const r = await saveAdmin({ email, name, password });
  console.log(r.created ? `Created the administrator account for ${email}.` : `Password reset for ${email}. Every device was signed out.`);
  if (process.argv.includes("--generate")) console.log(`Password (shown once, store it in your password manager): ${password}`);
} catch (e) {
  console.error(`Could not save the account: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
