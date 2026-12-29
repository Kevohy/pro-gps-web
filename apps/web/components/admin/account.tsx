"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { History, KeyRound, Laptop, Loader2, LogOut, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { adminService } from "@/lib/admin/store";
import { api } from "@/lib/orders/service";
import { fmtDateTime, relative } from "@/lib/orders/format";
import { AdminPage, card } from "@/components/admin/shell";
import { Skeleton, StatusBadge } from "@/components/orders/ui";

/*
 * My Account and Security, for the one administrator. Everything here is read from and
 * checked by the API: the page never sees a password, token or session hash.
 */

type Session = { id: string; signedInAt: string; lastSeenAt: string; expiresAt: string; ip?: string; device?: string; current: boolean };
type HistoryRow = { id: string; at: string; event: string; outcome: "success" | "failure" | "denied"; ip?: string; reason?: string };
type Account = {
  name: string;
  email: string;
  createdAt: string;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  sessionHours: number;
  idleMinutes: number;
  lockAfter: number;
  lockMinutes: number;
  reauthMinutes: number;
  sessions: Session[];
  history: HistoryRow[];
};

const EVENTS: Record<string, string> = {
  "staff.login": "Signed in",
  "staff.login_failed": "Sign-in refused",
  "staff.logout": "Signed out",
  "staff.reauthenticated": "Password confirmed",
  "staff.password_changed": "Password changed",
  "staff.password_reset": "Password reset (server terminal)",
  "staff.session_revoked": "Signed out a device",
  "staff.signed_out_everywhere": "Signed out of all devices",
  "staff.mfa_enabled": "Authenticator set up",
  "staff.mfa_disabled": "Authenticator removed",
  "staff.admin_created": "Account created",
};
const REASONS: Record<string, string> = {
  password: "wrong password",
  mfa_code: "wrong code",
  mfa_not_set_up: "authenticator not set up",
  reauth_password: "wrong password",
  reauth_code: "wrong code",
  inactive: "account inactive",
};

/** "Chrome on Windows" from a browser's user-agent text. */
function deviceName(ua?: string) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : /curl|node|undici/i.test(ua) ? "Script" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone or iPad" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}
const isPhone = (ua?: string) => !!ua && /Android|iPhone|iPad|Mobile/.test(ua);

export function MyAccount() {
  const [acc, setAcc] = useState<Account | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    void api<Account>("admin/account").then((r) => {
      if (r.ok) {
        setAcc(r.data);
        setError("");
      } else if (r.status === 401) adminService.endSession();
      else setError(r.message);
    });
  }, []);
  useEffect(load, [load]);

  return (
    <AdminPage
      title="My Account and Security"
      crumbs={[{ name: "Settings" }, { name: "My Account and Security" }]}
      description="The console has one administrator: you. Password, two-step sign-in, signed-in devices and sign-in history."
    >
      {error && <p role="alert" className="mb-4 rounded-xl bg-danger-bg px-4 py-2.5 text-sm text-danger">{error}</p>}
      {!acc ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-64 lg:col-span-2" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Profile acc={acc} />
          <ChangePassword acc={acc} onDone={load} />
          <TwoStep acc={acc} />
          <Protection acc={acc} />
          <Sessions acc={acc} onChange={load} />
          <SignInHistory acc={acc} />
        </div>
      )}
    </AdminPage>
  );
}

function Section({ title, icon, children, wide }: { title: string; icon: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <section className={`${card} p-5 ${wide ? "lg:col-span-2" : ""}`}>
      <h2 className="flex items-center gap-2 text-base font-bold text-ink">
        <span className="text-accent">{icon}</span> {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-copy">{k}</dt>
      <dd className="text-right font-medium text-ink">{v}</dd>
    </div>
  );
}

function Profile({ acc }: { acc: Account }) {
  return (
    <Section title="Account" icon={<UserRound size={18} aria-hidden />}>
      <dl className="divide-y divide-line">
        <Row k="Name" v={acc.name} />
        <Row k="Email" v={acc.email} />
        <Row k="Access" v="Administrator (full access)" />
        <Row k="Created" v={fmtDateTime(acc.createdAt)} />
      </dl>
      <p className="mt-3 text-xs text-muted">
        There are no other staff accounts and no sign-up page. A second administrator cannot be created.
      </p>
    </Section>
  );
}

const input = "min-h-11 w-full rounded-xl border border-line bg-page px-3.5 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30";

function ChangePassword({ acc, onDone }: { acc: Account; onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const local = !next ? "" : next.length < 12 ? "Use at least 12 characters." : !/[a-z]/i.test(next) || !/\d/.test(next) ? "Use letters and numbers." : again && again !== next ? "The new passwords do not match." : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || local || !current || !next || next !== again) return;
    setBusy(true);
    setMsg(null);
    const r = await api("admin/account/password", { body: { current, password: next, ...(code ? { code } : {}) } });
    setBusy(false);
    setCode("");
    if (r.ok) {
      setCurrent("");
      setNext("");
      setAgain("");
      setMsg({ ok: true, text: "Password changed. Every other device was signed out." });
      onDone();
    } else {
      if (r.status === 401 && r.error === "signed_out") adminService.endSession();
      setMsg({ ok: false, text: r.message });
    }
  }

  return (
    <Section title="Change password" icon={<KeyRound size={18} aria-hidden />}>
      <form onSubmit={submit} noValidate className="space-y-3">
        {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-ok-bg text-ok" : "bg-danger-bg text-danger"}`}>{msg.text}</p>}
        <div>
          <label htmlFor="pw-current" className="block text-sm font-semibold text-ink">Current password</label>
          <input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={`${input} mt-1.5`} />
        </div>
        <div>
          <label htmlFor="pw-new" className="block text-sm font-semibold text-ink">New password</label>
          <input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-describedby="pw-help" className={`${input} mt-1.5`} />
          <p id="pw-help" className="mt-1 text-xs text-muted">At least 12 characters, with letters and numbers.</p>
        </div>
        <div>
          <label htmlFor="pw-again" className="block text-sm font-semibold text-ink">New password again</label>
          <input id="pw-again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={`${input} mt-1.5`} />
        </div>
        {acc.mfaEnabled && (
          <div>
            <label htmlFor="pw-code" className="block text-sm font-semibold text-ink">Authenticator code</label>
            <input id="pw-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${input} mt-1.5 tracking-[0.3em]`} />
          </div>
        )}
        {local && <p className="text-sm text-danger">{local}</p>}
        <button type="submit" disabled={busy || !!local || !current || !next || next !== again || (acc.mfaEnabled && code.length !== 6)} className="btn btn-primary min-h-11 rounded-xl px-5 disabled:opacity-60">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <KeyRound size={16} aria-hidden />} Change password
        </button>
      </form>
    </Section>
  );
}

function Cmd({ children }: { children: string }) {
  return <code className="mt-1 block overflow-x-auto whitespace-pre rounded-lg bg-surface px-3 py-2 font-mono text-xs text-ink ring-1 ring-line">{children}</code>;
}

function TwoStep({ acc }: { acc: Account }) {
  return (
    <Section title="Two-step sign-in and recovery" icon={<ShieldCheck size={18} aria-hidden />}>
      <div className="flex items-center gap-2 text-sm">
        <span className="text-copy">Authenticator app (Google Authenticator or similar):</span>
        {acc.mfaEnabled ? <StatusBadge tone="ok" label="On" /> : <StatusBadge tone={acc.mfaRequired ? "danger" : "warn"} label="Off" />}
      </div>
      <p className="mt-3 text-sm text-copy">
        Setting it up and recovering the account are done only from the API container&apos;s terminal in Dokploy, so nobody can do them through the website.
      </p>
      <div className="mt-3 space-y-3 text-sm">
        <div>
          <p className="font-semibold text-ink">Lost or new phone</p>
          <Cmd>{`node scripts/staff-mfa.ts --email ${acc.email} --disable\nnode scripts/staff-mfa.ts --email ${acc.email} --enable`}</Cmd>
          <p className="mt-1 text-xs text-muted">The second command shows a new setup key once. Add it to the app on the new phone.</p>
        </div>
        <div>
          <p className="font-semibold text-ink">Forgotten password</p>
          <Cmd>{`node scripts/create-admin.ts --email ${acc.email} --name "${acc.name}"`}</Cmd>
          <p className="mt-1 text-xs text-muted">Sets a new password and signs out every device. Any other email is refused.</p>
        </div>
      </div>
    </Section>
  );
}

function Protection({ acc }: { acc: Account }) {
  return (
    <Section title="Sign-in protection" icon={<ShieldCheck size={18} aria-hidden />}>
      <ul className="space-y-2 text-sm text-copy">
        <li>After <strong className="text-ink">{acc.lockAfter} wrong passwords or codes</strong>, the account locks for {acc.lockMinutes} minutes.</li>
        <li>A sign-in lasts at most <strong className="text-ink">{acc.sessionHours} hours</strong>, and ends after {acc.idleMinutes / 60} hours without use.</li>
        <li>Payments, refunds, prices and promo codes ask for the password again after {acc.reauthMinutes} minutes.</li>
        <li>Changing the password signs out every other device.</li>
        <li>
          Every change in the console is recorded in the <Link href="/admin/activity" className="font-semibold text-accent hover:underline">activity log</Link>, which cannot be edited or deleted.
        </li>
      </ul>
    </Section>
  );
}

function Sessions({ acc, onChange }: { acc: Account; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [error, setError] = useState("");

  async function revoke(id: string) {
    setBusy(id);
    setError("");
    const r = await api(`admin/account/sessions/${id}/revoke`, { body: {} });
    setBusy(null);
    if (!r.ok) setError(r.message);
    onChange();
  }
  async function revokeAll() {
    setBusy("all");
    await api("admin/account/sessions/revoke-all", { body: {} });
    adminService.endSession();
  }

  return (
    <Section title="Signed-in devices" icon={<Laptop size={18} aria-hidden />} wide>
      {error && <p role="alert" className="mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
      <ul className="divide-y divide-line">
        {acc.sessions.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-surface text-muted ring-1 ring-line">
              {isPhone(s.device) ? <Smartphone size={17} aria-hidden /> : <Laptop size={17} aria-hidden />}
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-ink">
                {deviceName(s.device)} {s.current && <StatusBadge tone="ok" label="This device" className="ml-1" />}
              </p>
              <p className="text-xs text-copy">
                {s.ip ? `IP ${s.ip} · ` : ""}Signed in {fmtDateTime(s.signedInAt)} · Last active {relative(s.lastSeenAt)}
              </p>
            </div>
            {!s.current && (
              <button type="button" onClick={() => void revoke(s.id)} disabled={!!busy} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:border-danger hover:text-danger disabled:opacity-60">
                {busy === s.id ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <LogOut size={14} aria-hidden />} Sign out
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {!confirmAll ? (
          <button type="button" onClick={() => setConfirmAll(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-danger/40 px-4 text-sm font-semibold text-danger hover:bg-danger-bg">
            <LogOut size={15} aria-hidden /> Sign out of all devices
          </button>
        ) : (
          <>
            <span className="text-sm text-ink">This signs out every device, including this one.</span>
            <button type="button" onClick={() => void revokeAll()} disabled={busy === "all"} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-danger px-4 text-sm font-semibold text-page disabled:opacity-60">
              {busy === "all" ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <LogOut size={15} aria-hidden />} Yes, sign out everywhere
            </button>
            <button type="button" onClick={() => setConfirmAll(false)} className="min-h-10 rounded-xl border border-line px-4 text-sm font-semibold text-ink">Cancel</button>
          </>
        )}
      </div>
    </Section>
  );
}

function SignInHistory({ acc }: { acc: Account }) {
  return (
    <Section title="Sign-in history" icon={<History size={18} aria-hidden />} wide>
      {acc.history.length === 0 ? (
        <p className="text-sm text-copy">No sign-ins yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs font-semibold uppercase tracking-wide text-muted">
                <th className="px-2 py-2">When</th>
                <th className="px-2 py-2">Event</th>
                <th className="px-2 py-2">Result</th>
                <th className="px-2 py-2">IP address</th>
              </tr>
            </thead>
            <tbody>
              {acc.history.map((h) => (
                <tr key={h.id} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-2 py-2 text-ink">{fmtDateTime(h.at)}</td>
                  <td className="px-2 py-2 text-ink">
                    {EVENTS[h.event] ?? h.event}
                    {h.reason && <span className="text-copy"> ({REASONS[h.reason] ?? h.reason.replace(/_/g, " ")})</span>}
                  </td>
                  <td className="px-2 py-2">{h.outcome === "success" ? <StatusBadge tone="ok" label="OK" /> : <StatusBadge tone="danger" label="Refused" />}</td>
                  <td className="px-2 py-2 font-mono text-xs text-copy">{h.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">The last 100 events. Repeated refused sign-ins you do not recognise mean someone is guessing: change your password.</p>
    </Section>
  );
}
