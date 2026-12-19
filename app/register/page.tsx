"use client";

import { useState, useTransition } from "react";
import { registerCustomer } from "@/server/actions/customerAuth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus, Mail, LockKeyhole, Phone, ShieldCheck } from "lucide-react";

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
    <main className="relative min-h-screen overflow-hidden bg-[var(--cp-bg)] px-4 py-28 sm:py-32 text-[var(--cp-text)]">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <div className="relative mx-auto max-w-md">
        <div className="relative overflow-hidden rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] text-white shadow-md">
              <UserPlus size={18} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Account</p>
              <h1 className="text-2xl font-bold tracking-tight">
                Create{" "}
                <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">account</span>
              </h1>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} placeholder="First name" required className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
              <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} placeholder="Last name" required className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
            </div>
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cp-muted)]" />
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" placeholder="Email" required className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent py-2 pl-10 pr-3" />
            </div>
            <div className="relative">
              <Phone size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cp-muted)]" />
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone (optional)" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent py-2 pl-10 pr-3" />
            </div>
            <div className="relative">
              <LockKeyhole size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cp-muted)]" />
              <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} type="password" placeholder="Password" required className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent py-2 pl-10 pr-3" />
            </div>
            <div className="relative">
              <LockKeyhole size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cp-muted)]" />
              <input value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} type="password" placeholder="Confirm password" required className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent py-2 pl-10 pr-3" />
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.marketingConsent} onChange={(e) => setForm({ ...form, marketingConsent: e.target.checked })} /> Receive promotional emails</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} /> I accept the Terms & Conditions and Privacy Policy</label>
            <button type="submit" disabled={isPending} className="w-full rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-3 font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-60">{isPending ? "Creating…" : "Register"}</button>
            {msg && <p className="text-sm text-red-600">{msg}</p>}
          </form>
          <div className="mt-6 flex items-center gap-2 rounded-xl bg-[var(--cp-surface-2)]/60 p-3 text-xs text-[var(--cp-muted)]">
            <ShieldCheck size={14} className="shrink-0 text-[var(--cp-primary)]" />
            <span>Your details are kept private and secure.</span>
          </div>
          <p className="mt-4 text-sm text-center">Already have an account? <Link href="/login" className="text-[var(--cp-primary)] underline">Sign in</Link></p>
        </div>
      </div>
    </main>
  );
}
