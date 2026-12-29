// Checks the email settings and the encrypted SMTP login WITHOUT sending anything.
//   npm run email:check -w @protrack/api
//   In the container: node scripts/email-check.ts
// Add --send-admin-test to send ONE test email to the administrator inbox from the
// server settings (ADMIN_NOTIFY_EMAIL). There is no option to choose another recipient.
import { config, mailProblems } from "../src/config.ts";
import { sendMail, verifyConnection } from "../src/email/transport.ts";

const problems = mailProblems();
if (problems.length) {
  console.error("Email settings need fixing:");
  for (const p of problems) console.error(`- ${p}`);
  process.exit(1);
}
console.log(`Settings: OK (transport: ${config.mail.transport})`);
if (config.mail.transport !== "smtp") console.log("Note: dev-outbox does not contact Amazon SES. This proves nothing about real delivery.");

const v = await verifyConnection();
if (!v.ok) {
  console.error(`Connection, encryption or login failed: ${v.code}`);
  process.exit(1);
}
console.log("Encrypted connection (STARTTLS) and login: OK");

if (process.argv.includes("--send-admin-test")) {
  const r = await sendMail({
    id: `check-${Date.now()}`,
    to: config.mail.adminTo,
    subject: "Protrack API email test",
    text: "This is a test from the Protrack API. If you can read it, Amazon SES accepted and delivered it.",
    html: "<p>This is a test from the Protrack API. If you can read it, Amazon SES accepted and delivered it.</p>",
  });
  console.log(`Accepted by the mail server (id ${r.providerId ?? r.messageId}). Now check the administrator inbox, including spam.`);
}
process.exit(0);
