"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { api } from "@/lib/orders/service";

/** Only paths inside the admin console are accepted as a return address. */
const safeNext = (n: string | null) => (n && /^\/admin(\/[\w\-/?=&%.]*)?$/.test(n) && !n.startsWith("/admin/login") ? n : "/admin");

export function AdminLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Second step: accounts with two-step sign-in also enter a 6-digit authenticator code.
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (!email.trim() || !password) return setError("Enter your email and password.");
    if (needCode && !/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from your authenticator app.");
    setBusy(true);
    const r = await api("admin/login", { body: { email: email.trim(), password, ...(needCode ? { code } : {}) } });
    if (!r.ok) {
      setBusy(false);
      setCode("");
      if (r.error === "mfa_required") {
        setNeedCode(true);
        return setError("");
      }
      if (r.error !== "mfa_wrong") {
        setPassword("");
        setNeedCode(false);
      }
      return setError(r.message);
    }
    router.replace(safeNext(params.get("next")));
    router.refresh();
  }

  const input = "min-h-12 w-full rounded-xl border border-line bg-page px-3.5 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30";
  return (
    <div className="grid min-h-screen place-items-center bg-surface px-4 py-10">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <Image src="/logo.svg" alt="Protrack" width={140} height={31} className="h-7 w-auto" priority />
          <span className="rounded-md bg-panel px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-copy ring-1 ring-line">Admin</span>
        </div>
        <form onSubmit={submit} noValidate className="rounded-2xl border border-line bg-panel p-6 shadow-sm">
          <h1 className="text-xl font-bold text-ink">Sign in</h1>
          <p className="mt-1 text-sm text-copy">Protrack staff only.</p>
          {error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</p>}
          <label htmlFor="email" className="mt-5 block text-sm font-semibold text-ink">Email</label>
          <input id="email" type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} mt-1.5`} />
          <label htmlFor="password" className="mt-4 block text-sm font-semibold text-ink">Password</label>
          <div className="relative mt-1.5">
            <input id="password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} pr-12`} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-1 my-auto grid h-10 w-10 place-items-center rounded-lg text-muted hover:text-ink">
              {show ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            </button>
          </div>
          {needCode && (
            <>
              <label htmlFor="code" className="mt-4 block text-sm font-semibold text-ink">Authenticator code</label>
              <input id="code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${input} mt-1.5 tracking-[0.3em]`} aria-describedby="code-hint" />
              <p id="code-hint" className="mt-1.5 text-xs text-muted">Open your authenticator app and enter the 6-digit code for Protrack GPS Admin.</p>
            </>
          )}
          <button type="submit" disabled={busy} className="btn btn-primary mt-6 w-full rounded-xl disabled:opacity-60">
            <Lock size={16} aria-hidden /> {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-muted">Accounts are created by an administrator. After 5 wrong passwords an account is locked for 15 minutes.</p>
      </div>
    </div>
  );
}
