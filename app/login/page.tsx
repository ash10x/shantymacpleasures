"use client";

import { useState, useTransition, Suspense } from "react";
import { loginCustomer } from "@/server/actions/customerAuth";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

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
    <main className="min-h-screen bg-[var(--cp-bg)] px-4 py-24 text-[var(--cp-text)]">
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-bold">Sign In</h1>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Password" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me</label>
          <button type="submit" disabled={isPending} className="w-full rounded-full bg-[var(--cp-primary)] px-6 py-3 font-semibold text-white disabled:opacity-60">{isPending ? "Signing in…" : "Sign In"}</button>
          {msg && <p className="text-sm text-red-600">{msg}</p>}
        </form>
        <div className="mt-4 flex justify-between text-sm">
          <Link href="/forgot-password" className="text-[var(--cp-primary)] underline">Forgot password?</Link>
          <Link href="/register" className="text-[var(--cp-primary)] underline">Create account</Link>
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
