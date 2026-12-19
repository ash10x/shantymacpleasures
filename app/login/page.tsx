"use client";

import { useState, useTransition, Suspense } from "react";
import { loginCustomer } from "@/server/actions/customerAuth";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { LockKeyhole, Mail, ShieldCheck } from "lucide-react";

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [msg, setMsg] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/account";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    startTransition(async () => {
      const res = await loginCustomer({ email, password, remember });
      if ("error" in res) setMsg((res as { error?: string }).error ?? "Error");
      else { router.push(next); router.refresh(); }
    });
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--cp-bg)] px-4 py-28 sm:py-32 text-[var(--cp-text)]">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <div className="relative mx-auto max-w-md">
        <div className="relative overflow-hidden rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] text-white shadow-md">
              <LockKeyhole size={18} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Account</p>
              <h1 className="text-2xl font-bold tracking-tight">
                Welcome{" "}
                <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">back</span>
              </h1>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <label htmlFor="login-email" className="sr-only">Email</label>
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cp-muted)]" />
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" id="login-email" placeholder="Email" required className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent py-2 pl-10 pr-3" />
            </div>
            <label htmlFor="login-password" className="sr-only">Password</label>
            <div className="relative">
              <LockKeyhole size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cp-muted)]" />
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" id="login-password" placeholder="Password" required className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent py-2 pl-10 pr-3" />
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me</label>
            <button type="submit" disabled={isPending} className="w-full rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-3 font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-60">{isPending ? "Signing in…" : "Sign In"}</button>
            {msg && <p className="text-sm text-red-600">{msg}</p>}
          </form>
          <div className="mt-4 flex justify-between text-sm">
            <Link href="/forgot-password" className="text-[var(--cp-primary)] underline">Forgot password?</Link>
            <Link href="/register" className="text-[var(--cp-primary)] underline">Create account</Link>
          </div>
          <div className="mt-6 flex items-center gap-2 rounded-xl bg-[var(--cp-surface-2)]/60 p-3 text-xs text-[var(--cp-muted)]">
            <ShieldCheck size={14} className="shrink-0 text-[var(--cp-primary)]" />
            <span>Your account is protected. Sign in to access your orders and saved details.</span>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}
