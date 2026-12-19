"use client";

import { useState, useTransition } from "react";
import { updateCustomerProfile, updateCustomerEmail, updateMarketingConsent } from "@/server/actions/customerProfile";
import { useRouter } from "next/navigation";

export default function ProfileForm({ customer, preferences }: { customer: any; preferences: any }) {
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
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Profile</h1>
      <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
        </div>
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> Receive promotional emails</label>
        <button onClick={save} disabled={isPending} className="rounded-full bg-[var(--cp-primary)] px-6 py-2 font-semibold text-white disabled:opacity-60">{isPending ? "Saving…" : "Save Changes"}</button>
        {msg && <p className="text-sm text-[var(--cp-muted)]">{msg}</p>}
        <p className="text-xs text-[var(--cp-muted)]">Email verified: {customer.emailVerifiedAt ? "Yes" : "No"}. Account created: {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : ""}</p>
      </div>
    </div>
  );
}
