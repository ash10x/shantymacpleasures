"use client";

import { useState, useTransition, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { resetPassword } from "@/server/actions/customerAuth";

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    startTransition(async () => {
      const res = await resetPassword({ token, password, confirmPassword: confirm });
      if ("error" in res) setMsg((res as { error?: string }).error ?? "Error");
      else { setMsg("Password reset. You can now sign in."); setTimeout(() => router.push("/login"), 1500); }
    });
  };

  return (
    <main className="min-h-screen bg-[var(--cp-bg)] px-4 py-24 text-[var(--cp-text)]">
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-bold">Reset Password</h1>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="New password" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="password" placeholder="Confirm new password" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <button type="submit" disabled={isPending} className="w-full rounded-full bg-[var(--cp-primary)] px-6 py-3 font-semibold text-white disabled:opacity-60">{isPending ? "Resetting…" : "Reset Password"}</button>
          {msg && <p className="text-sm text-[var(--cp-muted)]">{msg}</p>}
        </form>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-8">Loading…</div>}>
      <ResetForm />
    </Suspense>
  );
}
