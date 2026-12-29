"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, BellOff, Check, CircleAlert, CircleCheck, Clock, History, Loader2, Mail, MailWarning, RotateCw, Search, Server, ShieldCheck } from "lucide-react";
import { adminService, notificationTypes, setPrefs, useAdmin, usePrefs } from "@/lib/admin/store";
import { api } from "@/lib/orders/service";
import { emailStatus } from "@/lib/orders/status";
import { fmtDateTime, relative } from "@/lib/orders/format";
import type { EmailStatus, EmailSummary } from "@/lib/orders/types";
import { AdminPage, card, NotificationRow } from "@/components/admin/shell";
import { Dialog, Empty, Skeleton, StatusBadge } from "@/components/orders/ui";

function useQuery() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return { params, set };
}

function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
      {options.map(([k, l]) => (
        <button key={k} role="tab" type="button" aria-selected={value === k} onClick={() => onChange(k)} className="relative shrink-0 px-3 py-2.5 text-sm font-semibold text-copy aria-selected:text-ink">
          {l}
          {value === k && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand" aria-hidden />}
        </button>
      ))}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-b border-line text-sm text-ink last:border-0">
      {label}
      <span className="relative inline-flex">
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2" aria-hidden />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" aria-hidden />
      </span>
    </label>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="min-h-8 rounded-full px-3 text-xs font-semibold text-copy ring-1 ring-line hover:text-ink aria-pressed:bg-ink aria-pressed:text-page aria-pressed:ring-ink">
      {children}
    </button>
  );
}

/* ---------------- notification centre ---------------- */

export function NotificationCentre() {
  const state = useAdmin();
  const prefs = usePrefs();
  const router = useRouter();
  const { params, set } = useQuery();
  const tab = (["all", "unread", "preferences"] as const).find((t) => t === params.get("tab")) ?? "all";
  const type = params.get("type") ?? "";
  const list = state?.notifications.filter((n) => (tab !== "unread" || !n.read) && (!type || n.type === type)) ?? [];
  const unread = state?.notifications.filter((n) => !n.read).length ?? 0;

  return (
    <AdminPage
      title={tab === "preferences" ? "Notification settings" : "Notifications"}
      crumbs={[{ name: "Communication" }, { name: "Notifications" }]}
      description={state ? `${unread} unread` : "Loading…"}
      actions={unread > 0 && tab !== "preferences" ? <button type="button" onClick={() => void adminService.markAllRead()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-ink hover:border-brand"><Check size={16} aria-hidden /> Mark all as read</button> : undefined}
    >
      <div className={`${card} overflow-hidden`}>
        <div className="px-3">
          <Tabs label="Notifications" value={tab} onChange={(t) => set({ tab: t === "all" ? null : t })} options={[["all", "All"], ["unread", `Unread (${unread})`], ["preferences", "Preferences"]]} />
        </div>
        {!state ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : tab === "preferences" ? (
          <div className="grid gap-6 p-5 lg:grid-cols-2">
            <fieldset>
              <legend className="font-semibold text-ink">Alerts</legend>
              <Toggle label="Show a popup when something new arrives" checked={prefs.popups} onChange={(v) => setPrefs({ ...prefs, popups: v })} />
              <Toggle label="Play a sound for new notifications" checked={prefs.sound} onChange={(v) => setPrefs({ ...prefs, sound: v })} />
              <p className="mt-3 text-xs text-muted">These display choices are saved in this browser only. Notifications themselves, and who has read them, are stored on the server and arrive over a live connection.</p>
            </fieldset>
            <fieldset>
              <legend className="font-semibold text-ink">Pop up for</legend>
              {Object.entries(notificationTypes).map(([t, label]) => (
                <Toggle key={t} label={label} checked={prefs.types[t] !== false} onChange={(v) => setPrefs({ ...prefs, types: { ...prefs.types, [t]: v } })} />
              ))}
            </fieldset>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-3">
              <Chip on={!type} onClick={() => set({ type: null })}>All types</Chip>
              {Object.entries(notificationTypes).map(([t, label]) => (
                <Chip key={t} on={type === t} onClick={() => set({ type: t })}>{label}</Chip>
              ))}
            </div>
            {list.length === 0 ? (
              <Empty icon={<BellOff size={22} aria-hidden />} title={tab === "unread" ? "You're all caught up" : "No notifications"} text="New orders, bookings and email problems appear here." />
            ) : (
              <ul className="divide-y divide-line">
                {list.map((n) => (
                  <li key={n.id}>
                    <NotificationRow n={n} onOpen={() => { void adminService.markRead(n.id); router.push(n.href); }} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </AdminPage>
  );
}

/* ---------------- communication: email dashboard, history, templates, health ---------------- */

type EmailList = { emails: (EmailSummary & { reference?: string })[]; counts: Partial<Record<EmailStatus, number>> };
type Health = {
  transport: string;
  simulated: boolean;
  smtp: { configured: boolean; problems: string[]; host: string | null; port: number; encryption: string; lastOk: string | null; lastError: { at: string; code: string } | null };
  sender: string | null;
  adminInboxConfigured: boolean;
  lastAccepted: string | null;
  lastDelivered: string | null;
  deliveryEvents: { webhookConfigured: boolean; configurationSet: string; lastEvent: string | null };
  queue: Record<"pending" | "processing" | "retrying" | "failed" | "bounced" | "suppressed" | "accepted" | "delivered", number> & { oldestPending: string | null };
  workers: { id: string; lastTickAt: string; startedAt: string; healthy: boolean }[];
  workerHealthy: boolean;
};
type Template = { id: string; label: string; audience: "customer" | "admin"; subject: string };

const commTabs: [CommTab, string][] = [
  ["dashboard", "Dashboard"],
  ["history", "History"],
  ["failed", "Failed"],
  ["pending", "Pending"],
  ["templates", "Templates"],
  ["health", "Infrastructure health"],
];
type CommTab = "dashboard" | "history" | "failed" | "pending" | "templates" | "health";

export function Communication() {
  const state = useAdmin();
  const { params, set } = useQuery();
  const tab: CommTab = commTabs.find(([k]) => k === params.get("tab"))?.[0] ?? "dashboard";
  const canHealth = state?.me.permissions.capabilities.includes("email_health") ?? false;
  const canResend = state?.me.permissions.capabilities.includes("resend_email") ?? false;
  const tabs = commTabs.filter(([k]) => k !== "health" || canHealth);

  return (
    <AdminPage title="Communication" crumbs={[{ name: "Communication" }, { name: commTabs.find(([k]) => k === tab)![1] }]} description="Every customer and admin email, from the database. Times in Nairobi (EAT).">
      <div className={`${card} overflow-hidden`}>
        <div className="px-3">
          <Tabs label="Communication" value={tab} onChange={(t) => set({ tab: t === "dashboard" ? null : t, q: null })} options={tabs} />
        </div>
        {tab === "dashboard" && <EmailDashboard canHealth={canHealth} />}
        {(tab === "history" || tab === "failed" || tab === "pending") && <EmailTable key={tab} filter={tab === "history" ? "all" : tab} canResend={canResend} />}
        {tab === "templates" && <Templates />}
        {tab === "health" && canHealth && <HealthView />}
      </div>
    </AdminPage>
  );
}

/** Loads from the API and reloads whenever the live admin data changes. */
function useLiveFetch<T>(path: string | null) {
  const tick = useAdmin()?.generatedAt;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    void api<T>(path, { signal: ctrl.signal }).then((r) => {
      if (r.ok) {
        setData(r.data);
        setError(null);
      } else if (r.error !== "aborted") setError(r.message);
    });
    return () => ctrl.abort();
  }, [path, tick, nonce]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, reload };
}

function EmailDashboard({ canHealth }: { canHealth: boolean }) {
  const { data: list } = useLiveFetch<EmailList>("admin/emails?status=all");
  const { data: health } = useLiveFetch<Health>(canHealth ? "admin/email-health" : null);
  if (!list) return <div className="grid gap-3 p-4 sm:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;
  const c = list.counts;
  const n = (...s: EmailStatus[]) => s.reduce((t, k) => t + (c[k] ?? 0), 0);
  const tiles: { label: string; value: number; sub: string; tab: CommTab; tone?: "warn" | "danger" }[] = [
    { label: "Pending", value: n("queued", "processing", "retrying"), sub: "Queued, sending or waiting to retry", tab: "pending", tone: n("retrying") ? "warn" : undefined },
    { label: "Accepted by SES", value: n("accepted"), sub: "Taken by Amazon SES, no delivery report yet", tab: "history" },
    { label: "Delivered", value: n("delivered"), sub: "Confirmed by an SES delivery event", tab: "history" },
    { label: "Failed", value: n("failed"), sub: "Stopped after retries or a permanent error", tab: "failed", tone: n("failed") ? "danger" : undefined },
    { label: "Bounced or complaint", value: n("bounced", "complaint"), sub: "Reported by SES", tab: "failed", tone: n("bounced", "complaint") ? "danger" : undefined },
    { label: "Suppressed", value: n("suppressed"), sub: "Not sent: the address bounced or complained before", tab: "failed" },
  ];
  const problems = list.emails.filter((e) => ["failed", "bounced", "complaint", "retrying"].includes(e.status)).slice(0, 6);
  return (
    <div className="space-y-5 p-4">
      {health && (health.simulated || !health.smtp.configured || !health.workerHealthy) && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn">
          <CircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            {health.simulated ? "Emails are not going out: this server writes them to a local folder (development mode). " : ""}
            {!health.smtp.configured ? `Email settings are incomplete (${health.smtp.problems.join(", ")}). Emails wait in the queue until this is fixed. ` : ""}
            {!health.workerHealthy ? "The email worker is not running, so queued emails are not being sent." : ""}
          </span>
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link href={`/admin/communication?tab=${t.tab}`} className="flex h-full flex-col rounded-xl border border-line p-4 hover:border-brand/50">
              <span className="text-[13px] font-medium text-copy">{t.label}</span>
              <span className={`mt-1 text-2xl font-bold tabular-nums ${t.tone === "danger" ? "text-danger" : t.tone === "warn" ? "text-warn" : "text-ink"}`}>{t.value}</span>
              <span className="mt-1 text-xs text-muted">{t.sub}</span>
            </Link>
          </li>
        ))}
      </ul>
      <section aria-labelledby="probs" className="rounded-xl border border-line">
        <h2 id="probs" className="flex items-center gap-2 border-b border-line px-4 py-3 font-semibold text-ink"><MailWarning size={16} className="text-muted" aria-hidden /> Recent problems</h2>
        {problems.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-copy">No failed, bounced or retrying emails.</p>
        ) : (
          <ul className="divide-y divide-line">
            {problems.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{e.subject}</span>
                  <span className="block truncate text-xs text-copy">{e.audience === "admin" ? "Admin inbox" : e.recipient}{e.lastError ? ` · ${e.lastError}` : ""} · {relative(e.updatedAt)}</span>
                </span>
                <StatusBadge tone={emailStatus[e.status].tone} label={emailStatus[e.status].label} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs text-muted">Accepted means Amazon SES took the email for delivery. Delivered is shown only after SES reports delivery to the recipient&apos;s mail server through the event webhook.</p>
    </div>
  );
}

function EmailTable({ filter, canResend }: { filter: "all" | "failed" | "pending"; canResend: boolean }) {
  const { params, set } = useQuery();
  const q = params.get("q") ?? "";
  const { data, error, reload } = useLiveFetch<EmailList>(`admin/emails?status=${filter}&q=${encodeURIComponent(q)}`);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const resend = async (e: EmailSummary) => {
    setBusy(e.id);
    setMsg(null);
    const r = await adminService.resendEmail(e.id);
    setBusy(null);
    setMsg(r.ok ? { ok: true, text: `Queued again: ${e.subject}` } : { ok: false, text: r.error });
    reload();
  };

  return (
    <div>
      <div className="border-b border-line p-3">
        <div className="relative">
          <label htmlFor="em-q" className="sr-only">Search emails</label>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input id="em-q" type="search" defaultValue={q} key={q} placeholder="Recipient, subject or reference" onKeyDown={(e) => e.key === "Enter" && set({ q: (e.target as HTMLInputElement).value.trim() || null })} onBlur={(e) => e.target.value.trim() !== q && set({ q: e.target.value.trim() || null })} className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:bg-panel focus:outline-none" />
        </div>
      </div>
      {msg && <p role="status" className={`mx-3 mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-ok-bg text-ok" : "bg-danger-bg text-danger"}`}>{msg.text}</p>}
      {error && <p role="alert" className="m-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
      {!data ? (
        <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : data.emails.length === 0 ? (
        <Empty icon={<Mail size={22} aria-hidden />} title={filter === "failed" ? "No failed emails" : filter === "pending" ? "Nothing waiting" : "No emails"} text={q ? "Try another search." : "Emails appear here as orders and bookings come in."} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-line bg-surface text-left text-xs text-copy">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Created</th>
                <th className="px-3 py-2.5 font-semibold">Email</th>
                <th className="px-3 py-2.5 font-semibold">To</th>
                <th className="px-3 py-2.5 font-semibold">Reference</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 text-right font-semibold">Tries</th>
                <th className="px-3 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.emails.map((e) => (
                <tr key={e.id} className="align-top hover:bg-surface/60">
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs tabular-nums text-copy">{fmtDateTime(e.createdAt)}</td>
                  <td className="max-w-[320px] px-3 py-2.5">
                    <button type="button" onClick={() => setOpen(e.id)} className="block max-w-full truncate text-left font-medium text-ink hover:text-accent hover:underline">{e.subject}</button>
                    <span className="block text-xs text-copy">{e.categoryLabel}</span>
                    {e.lastError && !["delivered", "accepted"].includes(e.status) && <span className="block text-xs text-danger">{e.lastError}</span>}
                  </td>
                  <td className="max-w-[200px] truncate px-3 py-2.5 text-copy">{e.audience === "admin" ? "Admin inbox" : e.recipient}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs">{e.reference ?? "—"}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge tone={emailStatus[e.status].tone} label={emailStatus[e.status].label} />
                    {e.status === "retrying" && e.nextAttemptAt && <span className="mt-0.5 block text-xs text-copy">Next {fmtDateTime(e.nextAttemptAt)}</span>}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{e.attempts}</td>
                  <td className="px-3 py-2.5 text-right">
                    {canResend && e.category !== "tracking_code" && ["failed", "bounced", "accepted", "delivered", "suppressed"].includes(e.status) && (
                      <button type="button" disabled={busy === e.id} onClick={() => resend(e)} className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-accent hover:bg-surface disabled:opacity-60">
                        {busy === e.id ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <RotateCw size={13} aria-hidden />} Resend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open && <EmailEvents id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function EmailEvents({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error } = useLiveFetch<{ email: EmailSummary; events: { event: string; detail?: string; code?: string; at: string }[] }>(`admin/emails/${id}`);
  return (
    <Dialog title="Email delivery history" wide onClose={onClose} footer={<button type="button" onClick={onClose} className="btn btn-secondary rounded-xl">Close</button>}>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {!data ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="space-y-4 text-sm">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            <div><dt className="text-xs text-muted">Subject</dt><dd className="text-ink">{data.email.subject}</dd></div>
            <div><dt className="text-xs text-muted">To</dt><dd className="break-all text-ink">{data.email.recipient}</dd></div>
            <div><dt className="text-xs text-muted">Status</dt><dd><StatusBadge tone={emailStatus[data.email.status].tone} label={emailStatus[data.email.status].label} /></dd></div>
            <div><dt className="text-xs text-muted">SES message id</dt><dd className="break-all font-mono text-xs text-ink">{data.email.providerId ?? "—"}</dd></div>
          </dl>
          <ol className="space-y-2 border-t border-line pt-3">
            {data.events.map((ev, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-40 shrink-0 text-xs tabular-nums text-muted">{fmtDateTime(ev.at)}</span>
                <span className="min-w-0">
                  <span className="font-medium text-ink">{ev.event.replace(/_/g, " ")}</span>
                  {ev.code && <span className="ml-2 font-mono text-xs text-copy">{ev.code}</span>}
                  {ev.detail && <span className="block break-words text-xs text-copy">{ev.detail}</span>}
                </span>
              </li>
            ))}
            {data.events.length === 0 && <li className="text-copy">No attempts yet.</li>}
          </ol>
        </div>
      )}
    </Dialog>
  );
}

function Templates() {
  const { data } = useLiveFetch<{ templates: Template[] }>("admin/email-templates");
  const [sel, setSel] = useState<string | null>(null);
  const [mode, setMode] = useState<"html" | "text">("html");
  const current = sel ?? data?.templates[0]?.id ?? null;
  const { data: preview } = useLiveFetch<{ subject: string; html: string; text: string }>(current ? `admin/email-templates/${current}` : null);
  const groups = useMemo(() => {
    const t = data?.templates ?? [];
    return [["customer", "Customer emails"], ["admin", "Admin emails"]].map(([a, label]) => ({ label, items: t.filter((x) => x.audience === a) }));
  }, [data]);
  if (!data) return <Skeleton className="m-4 h-96" />;
  return (
    <div className="grid lg:grid-cols-[280px_1fr]">
      <nav aria-label="Templates" className="border-b border-line p-3 lg:border-b-0 lg:border-r">
        {groups.map((g) => (
          <div key={g.label} className="mb-3">
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{g.label}</p>
            <ul>
              {g.items.map((t) => (
                <li key={t.id}>
                  <button type="button" aria-current={current === t.id ? "true" : undefined} onClick={() => setSel(t.id)} className={`flex min-h-9 w-full items-center rounded-md px-2 text-left text-sm ${current === t.id ? "bg-brand-50 font-semibold text-accent" : "text-ink hover:bg-surface"}`}>
                    {t.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="min-w-0 p-4">
        {!preview ? (
          <Skeleton className="h-96" />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 text-sm"><span className="text-copy">Subject: </span><span className="font-semibold text-ink">{preview.subject}</span></p>
              <div className="inline-flex rounded-lg bg-surface p-1 ring-1 ring-line" role="group" aria-label="Preview format">
                {(["html", "text"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className="h-8 rounded-md px-3 text-xs font-semibold text-copy aria-pressed:bg-panel aria-pressed:text-ink aria-pressed:shadow-sm">{m === "html" ? "Designed" : "Plain text"}</button>
                ))}
              </div>
            </div>
            {mode === "html" ? (
              <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="mt-3 h-[640px] w-full rounded-xl border border-line bg-white" />
            ) : (
              <pre className="mt-3 max-h-[640px] overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-surface p-4 text-xs text-ink">{preview.text}</pre>
            )}
            <p className="mt-2 text-xs text-muted">Preview with made-up sample details. Templates are part of the code, so wording changes go through a normal code review.</p>
          </>
        )}
      </div>
    </div>
  );
}

function HealthRow({ ok, warn, label, value }: { ok: boolean; warn?: boolean; label: string; value: React.ReactNode }) {
  return (
    <li className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <span className="flex shrink-0 items-center gap-2 text-ink">
        {ok ? <CircleCheck size={16} className="text-ok" aria-label="OK" /> : warn ? <Clock size={16} className="text-warn" aria-label="Warning" /> : <CircleAlert size={16} className="text-danger" aria-label="Problem" />}
        {label}
      </span>
      <span className="min-w-0 text-right text-copy">{value}</span>
    </li>
  );
}

function HealthView() {
  const { data: h, error, reload } = useLiveFetch<Health>("admin/email-health");
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<{ ok: boolean; code?: string } | null>(null);
  const runCheck = async () => {
    setChecking(true);
    const r = await api<{ ok: boolean; code?: string }>("admin/email-health/check", { body: {} });
    setChecking(false);
    setCheck(r.ok ? r.data : { ok: false, code: r.message });
    reload();
  };
  if (error) return <p role="alert" className="m-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>;
  if (!h) return <Skeleton className="m-4 h-80" />;
  const ts = (iso: string | null) => (iso ? fmtDateTime(iso) : "Never");
  const lastFailed = !!h.smtp.lastError && (!h.smtp.lastOk || h.smtp.lastError.at > h.smtp.lastOk);
  return (
    <div className="grid gap-5 p-4 lg:grid-cols-2">
      <section className="rounded-xl border border-line p-4" aria-labelledby="h-smtp">
        <h2 id="h-smtp" className="mb-1 flex items-center gap-2 font-semibold text-ink"><Server size={16} className="text-muted" aria-hidden /> Sending (Amazon SES SMTP)</h2>
        <ul className="divide-y divide-line">
          <HealthRow ok={!h.simulated} warn label="Transport" value={h.simulated ? "Development folder (no real email)" : "Amazon SES SMTP"} />
          <HealthRow ok={h.smtp.configured} label="Settings" value={h.smtp.configured ? "Complete" : `Missing: ${h.smtp.problems.join(", ")}`} />
          {h.smtp.host && <HealthRow ok label="Server" value={`${h.smtp.host}:${h.smtp.port}`} />}
          <HealthRow ok label="Encryption" value={h.smtp.encryption} />
          <HealthRow ok={!!h.sender} label="Sender address" value={h.sender ?? "Not set"} />
          <HealthRow ok={h.adminInboxConfigured} label="Admin inbox" value={h.adminInboxConfigured ? "Set" : "Not set"} />
          <HealthRow ok={!!h.smtp.lastOk && !lastFailed} warn={!h.smtp.lastOk && !lastFailed} label="Last connection check" value={lastFailed ? `Failed ${ts(h.smtp.lastError!.at)} (${h.smtp.lastError!.code})` : h.smtp.lastOk ? `OK ${ts(h.smtp.lastOk)}` : "Not run yet"} />
        </ul>
        <button type="button" onClick={runCheck} disabled={checking} className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:border-brand disabled:opacity-60">
          {checking ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <ShieldCheck size={15} aria-hidden />} Check SMTP now
        </button>
        {check && <p role="status" className={`mt-2 text-sm ${check.ok ? "text-ok" : "text-danger"}`}>{check.ok ? (h.simulated ? "Development folder is writable. No email was sent." : "Connected and signed in over STARTTLS. No email was sent.") : `Check failed: ${check.code}`}</p>}
      </section>
      <section className="rounded-xl border border-line p-4" aria-labelledby="h-del">
        <h2 id="h-del" className="mb-1 flex items-center gap-2 font-semibold text-ink"><Activity size={16} className="text-muted" aria-hidden /> Delivery reports and worker</h2>
        <ul className="divide-y divide-line">
          <HealthRow ok={h.workerHealthy} label="Email worker" value={h.workers.length ? h.workers.map((w) => `${w.healthy ? "Running" : "Stopped"}, last tick ${relative(w.lastTickAt)}`).join("; ") : "Not running"} />
          <HealthRow ok={h.deliveryEvents.webhookConfigured} warn label="SES event webhook" value={h.deliveryEvents.webhookConfigured ? "Configured" : "Not configured: no delivery, bounce or complaint reports"} />
          <HealthRow ok={h.deliveryEvents.configurationSet === "set"} warn label="SES configuration set" value={h.deliveryEvents.configurationSet === "set" ? "Set" : "Not set"} />
          <HealthRow ok={!!h.deliveryEvents.lastEvent} warn label="Last SES event" value={ts(h.deliveryEvents.lastEvent)} />
          <HealthRow ok={!!h.lastAccepted} warn label="Last accepted" value={ts(h.lastAccepted)} />
          <HealthRow ok={!!h.lastDelivered} warn label="Last confirmed delivery" value={ts(h.lastDelivered)} />
        </ul>
      </section>
      <section className="rounded-xl border border-line p-4 lg:col-span-2" aria-labelledby="h-q">
        <h2 id="h-q" className="mb-3 font-semibold text-ink">Queue</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([["Waiting", h.queue.pending], ["Sending now", h.queue.processing], ["Retrying", h.queue.retrying], ["Failed", h.queue.failed], ["Accepted", h.queue.accepted], ["Delivered", h.queue.delivered], ["Bounced or complaint", h.queue.bounced], ["Suppressed", h.queue.suppressed]] as const).map(([k, v]) => (
            <div key={k} className="rounded-lg bg-surface px-3 py-2">
              <dt className="text-xs text-copy">{k}</dt>
              <dd className="text-lg font-bold tabular-nums text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        {h.queue.oldestPending && <p className="mt-3 text-xs text-copy">Oldest waiting email is due {fmtDateTime(h.queue.oldestPending)}.</p>}
      </section>
      <p className="text-xs text-muted lg:col-span-2">These checks read live server state and never show passwords or SMTP credentials. DNS records (SPF, DKIM, DMARC, MAIL FROM) and the SES account status are checked in the AWS console; see EMAIL.md.</p>
    </div>
  );
}

/* ---------------- activity log ---------------- */

export function ActivityLog() {
  const state = useAdmin();
  const [kind, setKind] = useState("");
  const [limit, setLimit] = useState(60);
  const events = useMemo(() => (state ? state.activity.filter((e) => !kind || e.actorType === kind) : []), [state, kind]);
  const href = (e: (typeof events)[number]) =>
    e.entityType === "order" && e.entityId ? `/admin/orders/${e.entityId}` : e.entityType === "booking" && e.entityId ? `/admin/bookings?open=${e.entityId}` : e.entityType === "customer" && e.entityId ? `/admin/customers/${e.entityId}` : null;

  return (
    <AdminPage title="Activity log" crumbs={[{ name: "Settings" }, { name: "Activity log" }]} description="Who did what, newest first. Permanent: entries cannot be edited or deleted. Nairobi time.">
      <div className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-3">
          {[["", "All"], ["staff", "Staff"], ["customer", "Customers"], ["system", "System"]].map(([k, l]) => (
            <Chip key={k} on={kind === k} onClick={() => setKind(k)}>{l}</Chip>
          ))}
        </div>
        {!state ? (
          <div className="space-y-2 p-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : events.length === 0 ? (
          <Empty icon={<History size={22} aria-hidden />} title="No activity" text="Nothing recorded for this filter." />
        ) : (
          <>
            <ul className="divide-y divide-line">
              {events.slice(0, limit).map((e) => {
                const inner = (
                  <>
                    <span className="text-xs tabular-nums text-muted">{fmtDateTime(e.at)}</span>
                    <span className="font-mono text-xs font-semibold text-ink">{e.ref ?? "—"}</span>
                    <span className="min-w-0 text-sm text-ink">{e.action}</span>
                    <span className="text-xs text-copy">{e.by}</span>
                  </>
                );
                const cls = "grid gap-1 px-4 py-2.5 sm:grid-cols-[150px_160px_1fr_auto] sm:items-center sm:gap-4";
                const h = href(e);
                return <li key={e.id}>{h ? <Link href={h} className={`${cls} hover:bg-surface`}>{inner}</Link> : <div className={cls}>{inner}</div>}</li>;
              })}
            </ul>
            {events.length > limit && (
              <div className="border-t border-line p-3 text-center">
                <button type="button" onClick={() => setLimit(limit + 100)} className="text-sm font-semibold text-accent hover:underline">Show more ({events.length - limit} left)</button>
              </div>
            )}
          </>
        )}
      </div>
    </AdminPage>
  );
}
