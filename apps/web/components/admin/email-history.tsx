"use client";

import { useState } from "react";
import { Loader2, Mail, RotateCw } from "lucide-react";
import { adminService } from "@/lib/admin/store";
import { emailStatus } from "@/lib/orders/status";
import { fmtDateTime } from "@/lib/orders/format";
import type { EmailSummary } from "@/lib/orders/types";
import { card } from "@/components/admin/shell";
import { StatusBadge } from "@/components/orders/ui";

/** "Delivered" appears only after Amazon SES reports delivery; "Accepted" means SES took the message. */
export function EmailHistory({ emails, canResend, title = "Emails" }: { emails: EmailSummary[]; canResend: boolean; title?: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const resend = async (e: EmailSummary) => {
    setBusy(e.id);
    setMsg(null);
    const r = await adminService.resendEmail(e.id);
    setBusy(null);
    setMsg(r.ok ? { ok: true, text: `Queued again: ${e.subject}` } : { ok: false, text: r.error });
  };

  return (
    <section className={`${card} p-5`} aria-labelledby="emails-title">
      <h2 id="emails-title" className="mb-3 flex items-center gap-2 font-semibold text-ink">
        <Mail size={16} aria-hidden className="text-muted" /> {title}
      </h2>
      <ul className="space-y-3">
        {emails.map((e) => {
          const st = emailStatus[e.status];
          return (
            <li key={e.id} className="text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block text-ink">{e.categoryLabel ?? e.subject}</span>
                  <span className="block truncate text-xs text-copy">
                    {e.audience === "admin" ? "Admin inbox" : e.recipient} · {fmtDateTime(e.createdAt)}
                    {e.attempts > 1 ? ` · ${e.attempts} attempts` : ""}
                  </span>
                  {e.lastError && ["failed", "retrying", "bounced", "complaint", "suppressed"].includes(e.status) && <span className="block text-xs text-danger">{e.lastError}</span>}
                  {e.status === "retrying" && e.nextAttemptAt && <span className="block text-xs text-copy">Next try {fmtDateTime(e.nextAttemptAt)}</span>}
                </span>
                <StatusBadge tone={st.tone} label={st.label} />
              </div>
              {canResend && e.category !== "tracking_code" && ["failed", "bounced", "accepted", "delivered", "suppressed"].includes(e.status) && (
                <button type="button" disabled={busy === e.id} onClick={() => resend(e)} className="mt-1 inline-flex min-h-8 items-center gap-1.5 rounded-md text-xs font-semibold text-accent hover:underline disabled:opacity-60">
                  {busy === e.id ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <RotateCw size={13} aria-hidden />} Resend
                </button>
              )}
            </li>
          );
        })}
        {emails.length === 0 && <li className="text-sm text-copy">No emails yet.</li>}
      </ul>
      {msg && <p role="status" className={`mt-3 rounded-lg px-3 py-2 text-xs ${msg.ok ? "bg-ok-bg text-ok" : "bg-danger-bg text-danger"}`}>{msg.text}</p>}
      <p className="mt-3 text-xs text-muted">Accepted means Amazon SES took the email. Delivered appears only when SES confirms delivery to the recipient&apos;s mail server.</p>
    </section>
  );
}
