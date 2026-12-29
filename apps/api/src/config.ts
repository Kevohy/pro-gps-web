/**
 * Runtime settings, read from the environment when the process starts.
 * Nothing here is needed to build an image. Secrets are never logged:
 * configProblems() names a setting, never its value.
 */

const env = process.env;
const isProd = env.NODE_ENV === "production";

/**
 * A yes/no setting. "1"/"true" = on, "0"/"false" = off (any case, spaces ignored),
 * empty or missing = the default. Anything else is invalid: `valid` is false and
 * configProblems() stops the API from starting.
 */
export function parseFlag(raw: string | undefined, fallback: boolean): { value: boolean; valid: boolean } {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "") return { value: fallback, valid: true };
  if (v === "1" || v === "true") return { value: true, valid: true };
  if (v === "0" || v === "false") return { value: false, valid: true };
  return { value: fallback, valid: false };
}
// Two-step sign-in for the administrator: on by default in production. An invalid value
// keeps it ON (fail closed) for anything that runs without checking configProblems().
const mfaFlag = parseFlag(env.MFA_REQUIRED, isProd);

const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const trimSlash = (s: string) => s.replace(/\/+$/, "");

export const config = {
  isProd,
  port: Number(env.PORT || 4000),
  databaseUrl: env.DATABASE_URL ?? "",
  /** Public website, used for links in emails. */
  siteUrl: trimSlash(env.PUBLIC_SITE_URL || "http://localhost:3007"),
  /** Administration console, used for "View order" buttons. */
  adminUrl: trimSlash(env.ADMIN_URL || `${trimSlash(env.PUBLIC_SITE_URL || "http://localhost:3007")}/admin`),
  /** Origins allowed to send state-changing requests (the website). */
  allowedOrigins: list(env.ALLOWED_ORIGINS).length ? list(env.ALLOWED_ORIGINS) : [trimSlash(env.PUBLIC_SITE_URL || "http://localhost:3007")],
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === "1" : isProd,
  trustProxy: env.TRUST_PROXY === "1",
  /** HMAC key for tracking codes and IP fingerprints. */
  trackingSecret: env.TRACKING_SECRET ?? "",

  mail: {
    /** smtp = Amazon SES. dev-outbox = write files to a folder (refused in production). */
    transport: (env.MAIL_TRANSPORT || "smtp") as "smtp" | "dev-outbox",
    devDir: env.DEV_MAIL_DIR || ".mail-outbox",
    host: env.SMTP_HOST ?? "",
    port: env.SMTP_PORT ?? "587",
    username: env.SMTP_USERNAME ?? "",
    password: env.SMTP_PASSWORD ?? "",
    fromName: env.MAIL_FROM_NAME || "Protrack GPS",
    fromEmail: env.MAIL_FROM_EMAIL ?? "",
    /** Trusted administrator inbox. Customers never choose this. */
    adminTo: env.ADMIN_NOTIFY_EMAIL || env.MAIL_TO || "",
    replyTo: env.MAIL_REPLY_TO || env.MAIL_TO || "",
    supportPhone: env.SUPPORT_PHONE || "+254 740 599 395",
    configurationSet: env.SES_CONFIGURATION_SET ?? "",
  },

  ses: {
    /** SNS topic that receives SES delivery, bounce and complaint events. Empty = webhook off. */
    snsTopicArn: env.SES_SNS_TOPIC_ARN ?? "",
  },

  /** The header holding the visitor address (see apps/web/lib/client-ip.ts). Default x-real-ip; the website bridge sets it. */
  clientIpHeader: (env.CLIENT_IP_HEADER || "x-real-ip").toLowerCase(),
  /** Origins allowed to send admin requests (the console). Default: ALLOWED_ORIGINS. */
  adminOrigins: list(env.ADMIN_ORIGINS).length ? list(env.ADMIN_ORIGINS) : list(env.ALLOWED_ORIGINS).length ? list(env.ALLOWED_ORIGINS) : [trimSlash(env.PUBLIC_SITE_URL || "http://localhost:3007")],
  /** Roles that must use a second sign-in step (authenticator app). */
  /** Two-step sign-in is required for the administrator in production (MFA_REQUIRED=0 turns it off). */
  mfaRequired: mfaFlag.valid ? mfaFlag.value : true,
  /** Minutes after signing in during which sensitive actions need no password re-entry. */
  reauthMinutes: Number(env.REAUTH_MINUTES || 10),

  turnstile: {
    /** Cloudflare Turnstile secret. Empty = bot check off. Secret. */
    secret: env.TURNSTILE_SECRET_KEY ?? "",
    hostnames: list(env.TURNSTILE_HOSTNAMES),
  },

  mpesa: {
    /** Daraja environment: sandbox or production. Empty = M-PESA online payment off. */
    env: (env.MPESA_ENV ?? "") as "" | "sandbox" | "production",
    consumerKey: env.MPESA_CONSUMER_KEY ?? "",
    consumerSecret: env.MPESA_CONSUMER_SECRET ?? "",
    shortcode: env.MPESA_SHORTCODE ?? "",
    passkey: env.MPESA_PASSKEY ?? "",
    /** Long random secret in the callback address, so only Safaricom (who was given it) can call it. */
    callbackToken: env.MPESA_CALLBACK_TOKEN ?? "",
    /** Public base address of the API for callbacks, e.g. https://api.protrackgps.co.ke */
    callbackBase: trimSlash(env.MPESA_CALLBACK_BASE ?? ""),
    /** Optional: only accept callbacks from these IP addresses. */
    callbackIps: list(env.MPESA_CALLBACK_IPS),
  },

  worker: {
    pollMs: Number(env.EMAIL_WORKER_POLL_MS || 5000),
    batch: Number(env.EMAIL_WORKER_BATCH || 10),
    leaseSeconds: 120,
  },
};

const ADDRESS = /^[^\s@,;:<>"()[\]\\]+@[^\s@,;:<>"()[\]\\]+\.[^\s@,;:<>"()[\]\\]+$/;
const HOSTNAME = /^[a-z\d]([a-z\d.-]*[a-z\d])?$/i;

/** Plain-word problems with the core settings. Never includes values. */
export function configProblems(): string[] {
  const p: string[] = [];
  if (!config.databaseUrl) p.push("DATABASE_URL is missing");
  if (!mfaFlag.valid) p.push("MFA_REQUIRED must be 1, true, 0 or false (or empty for the default: on in production)");
  if (isProd && config.trackingSecret.length < 32) p.push("TRACKING_SECRET must be at least 32 random characters");
  if (isProd && !/^https:\/\//.test(config.siteUrl)) p.push("PUBLIC_SITE_URL must start with https://");
  if (isProd && config.mail.transport !== "smtp") p.push("MAIL_TRANSPORT must be smtp in production");
  if (config.mpesa.env && config.mpesa.callbackToken.length < 32) p.push("MPESA_CALLBACK_TOKEN must be at least 32 random characters when M-PESA is on");
  if (isProd && config.mpesa.env === "sandbox") p.push("MPESA_ENV=sandbox is not allowed in production");
  return p;
}

/** Plain-word problems with the email settings. Never includes values. */
export function mailProblems(): string[] {
  const m = config.mail;
  const p: string[] = [];
  if (m.transport === "dev-outbox") {
    if (!m.adminTo) p.push("ADMIN_NOTIFY_EMAIL (or MAIL_TO) is missing");
    return p;
  }
  for (const [name, v] of [["SMTP_HOST", m.host], ["SMTP_USERNAME", m.username], ["SMTP_PASSWORD", m.password], ["MAIL_FROM_EMAIL", m.fromEmail]] as const)
    if (!v.trim()) p.push(`${name} is missing`);
  if (!m.adminTo) p.push("ADMIN_NOTIFY_EMAIL (or MAIL_TO) is missing");
  if (m.host && !HOSTNAME.test(m.host)) p.push("SMTP_HOST must be a server name only, without smtp:// or a port");
  if (m.port !== "587") p.push("SMTP_PORT must be 587");
  for (const [name, v] of [["SMTP_USERNAME", m.username], ["SMTP_PASSWORD", m.password]] as const)
    if (v && /[\s"']/.test(v)) p.push(`${name} must not contain spaces or quotes`);
  for (const [name, v] of [["MAIL_FROM_EMAIL", m.fromEmail], ["ADMIN_NOTIFY_EMAIL", m.adminTo]] as const)
    if (v && !ADDRESS.test(v)) p.push(`${name} must be one plain email address`);
  return p;
}

export const isPlainAddress = (s: string) => s.length <= 254 && ADDRESS.test(s);
