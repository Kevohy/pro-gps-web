"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { finishReauth } from "@/lib/admin/store";
import { api } from "@/lib/orders/service";
import { trapTab } from "@/lib/shop/focus-trap";

/**
 * Asks for the password again before a sensitive action (payments, refunds, prices,
 * promo codes). The server decides when this is needed; this dialog only collects
 * the password and retries the action once the server accepts it.
 */
export function ReauthDialog() {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finishReauth(false);
      else trapTab(e, ref.current);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError("");
    const r = await api("admin/reauth", { body: { password, ...(code.trim() ? { code: code.trim() } : {}) } });
    setBusy(false);
    if (r.ok) return finishReauth(true);
    if (r.error === "mfa_required" || r.error === "mfa_wrong") setNeedCode(true);
    if (r.error !== "mfa_required") setPassword("");
    setCode("");
    setError(r.message);
  }

  const input = "min-h-11 w-full rounded-xl border border-line bg-page px-3.5 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30";
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4" role="presentation">
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="reauth-title" className="w-full max-w-sm rounded-2xl border border-line bg-panel p-6 shadow-xl">
        <form onSubmit={submit} noValidate>
          <h2 id="reauth-title" className="flex items-center gap-2 text-lg font-bold text-ink">
            <ShieldCheck size={20} className="text-accent" aria-hidden /> Confirm it is you
          </h2>
          <p className="mt-1 text-sm text-copy">This action changes money or prices. Enter your password to continue.</p>
          {error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
          <label htmlFor="reauth-password" className="mt-4 block text-sm font-semibold text-ink">Password</label>
          <input ref={first} id="reauth-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} mt-1.5`} />
          {needCode && (
            <>
              <label htmlFor="reauth-code" className="mt-3 block text-sm font-semibold text-ink">Authenticator code</label>
              <input id="reauth-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${input} mt-1.5 tracking-[0.3em]`} />
            </>
          )}
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => finishReauth(false)} className="min-h-11 flex-1 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:border-accent">
              Cancel
            </button>
            <button type="submit" disabled={busy || !password} className="btn btn-primary min-h-11 flex-1 rounded-xl disabled:opacity-60">
              <Lock size={15} aria-hidden /> {busy ? "Checking…" : "Continue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
