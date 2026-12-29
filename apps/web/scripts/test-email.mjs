// Checks the email settings and sends one real test email.
//   On this computer:         npm run email:test
//   In the Docker container:  email-test
// Add --check to test the settings and login without sending anything.
import { emailConfigProblems, sendEmail, verifyEmailLogin } from "../lib/email.ts";

const problems = emailConfigProblems();
if (problems.length) {
  console.error("Email settings need fixing:");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log("Settings: OK");

if (!(await verifyEmailLogin())) process.exit(1);
console.log("Encrypted connection and login: OK");

if (!process.argv.includes("--check")) {
  const result = await sendEmail({
    subject: "Protrack website email test",
    text: "This is a test. If you can read it, the website can send email through Amazon SES.",
  });
  if (!result.ok) process.exit(1);
  console.log(`Accepted for delivery to ${process.env.MAIL_TO}. Now check that inbox.`);
}
