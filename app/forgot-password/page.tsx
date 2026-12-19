"use client";

import { useState, useTransition } from "react";
import { forgotPassword } from "@/server/actions/customerAuth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    startTransition(async () => {
      const res = await forgotPassword({ email });
      if ("error" in res) setMsg((res as { error?: string }).error ?? "Error");
      else setMsg("If an account exists, a reset link has been sent.");
    });
  };

  return (
    <main className="min-h-screen bg-[var(--cp-bg)] px-4 py-24 text-[var(--cp-text)]">
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-bold">Forgot Password</h1>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <button type="submit" disabled={isPending} className="w-full rounded-full bg-[var(--cp-primary)] px-6 py-3 font-semibold text-white disabled:opacity-60">{isPending ? "Sending…" : "Send Reset Link"}</button>
          {msg && <p className="text-sm text-[var(--cp-muted)]">{msg}</p>}
        </form>
      </div>
    </main>
  );
}
