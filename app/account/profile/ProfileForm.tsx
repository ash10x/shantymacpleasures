"use client";

import { useState, useTransition } from "react";
import { updateCustomerProfile, updateCustomerEmail, updateMarketingConsent } from "@/server/actions/customerProfile";
import type { getCustomerProfile } from "@/server/actions/customerProfile";

type ProfileData = Awaited<ReturnType<typeof getCustomerProfile>>;
type CustomerRow = ProfileData["customer"];
type PreferenceRow = ProfileData["preferences"];
import { useRouter } from "next/navigation";

export default function ProfileForm({ customer, preferences }: { customer: CustomerRow; preferences: PreferenceRow }) {
  const [firstName, setFirstName] = useState(customer.firstName);
  const [lastName, setLastName] = useState(customer.lastName);
  const [phone, setPhone] = useState(customer.phoneNumber || "");
  const [email, setEmail] = useState(customer.email);
  const [marketing, setMarketing] = useState(preferences?.marketingEmailConsent ?? customer.marketingConsent);
  const [msg, setMsg] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const save = () => {
    setMsg("");
    startTransition(async () => {
      try {
        await updateCustomerProfile({ firstName, lastName, phone });
        if (email !== customer.email) await updateCustomerEmail(email);
        await updateMarketingConsent(marketing);
        setMsg("Saved.");
        router.refresh();
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Error");
      }
    });
  };

  return (
    <div className="relative space-y-6">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Account</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          My{" "}
          <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">Profile</span>
        </h1>
      </div>
      <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 space-y-4 shadow-xl backdrop-blur">
        <div className="grid gap-4 sm:grid-cols-2">
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
          <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
        </div>
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> Receive promotional emails</label>
        <button onClick={save} disabled={isPending} className="rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-2 font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-60">{isPending ? "Saving…" : "Save Changes"}</button>
        {msg && <p className="text-sm text-[var(--cp-muted)]">{msg}</p>}
        <p className="text-xs text-[var(--cp-muted)]">Email verified: {customer.emailVerifiedAt ? "Yes" : "No"}. Account created: {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : ""}</p>
      </div>
    </div>
  );
}
