/**
 * Runs once when the server starts. In production it writes one line to the
 * logs saying whether email is set up. It never stops the website.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PHASE === "phase-production-build"
  )
    return;

  const { emailConfigProblems } = await import("./lib/email");
  const problems = emailConfigProblems();
  if (problems.length) console.warn(`[email] Not set up: ${problems.join("; ")}`);
  else console.log("[email] Settings look right");
}
