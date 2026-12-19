"use client";

import { useState, useTransition } from "react";
import { registerCustomer } from "@/server/actions/customerAuth";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "", confirmPassword: "", phone: "", marketingConsent: false, acceptTerms: false });
  const [msg, setMsg] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    startTransition(async () => {
      const res = await registerCustomer(form);
      if ("error" in res) setMsg((res as { error?: string }).error ?? "Error");
      else { router.push("/account"); router.refresh(); }
    });
  };

  return (
    <main className="min-h-screen bg-[var(--cp-bg)] px-4 py-24 text-[var(--cp-text)]">
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-bold">Create Account</h1>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} placeholder="First name" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
            <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} placeholder="Last name" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          </div>
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" placeholder="Email" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone (optional)" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} type="password" placeholder="Password" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} type="password" placeholder="Confirm password" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.marketingConsent} onChange={(e) => setForm({ ...form, marketingConsent: e.target.checked })} /> Receive promotional emails</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} /> I accept the Terms & Conditions and Privacy Policy</label>
          <button type="submit" disabled={isPending} className="w-full rounded-full bg-[var(--cp-primary)] px-6 py-3 font-semibold text-white disabled:opacity-60">{isPending ? "Creating…" : "Register"}</button>
          {msg && <p className="text-sm text-red-600">{msg}</p>}
        </form>
        <p className="mt-4 text-sm">Already have an account? <Link href="/login" className="text-[var(--cp-primary)] underline">Sign in</Link></p>
      </div>
    </main>
  );
}
