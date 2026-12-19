"use client";

import { useState, useTransition } from "react";
import { changeCustomerPassword } from "@/server/actions/customerAuth";
import { updateMarketingConsent } from "@/server/actions/customerProfile";

export default function SettingsPage() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [marketing, setMarketing] = useState(false);
  const [msg, setMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  const changePwd = () => {
    setMsg("");
    startTransition(async () => {
      const res = await changeCustomerPassword({ currentPassword: current, newPassword: next, confirmPassword: confirm });
      if ("error" in res) setMsg((res as { error?: string }).error ?? "Error");
      else { setMsg("Password changed."); setCurrent(""); setNext(""); setConfirm(""); }
    });
  };

  const savePrefs = () => {
    startTransition(async () => {
      await updateMarketingConsent(marketing);
      setMsg("Preferences saved.");
    });
  };

  return (
    <div className="relative space-y-6">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Account</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          Account{" "}
          <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">Settings</span>
        </h1>
      </div>
      <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 space-y-3 shadow-xl backdrop-blur">
        <h2 className="font-semibold">Change Password</h2>
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" className="w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password" className="w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm new password" className="w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
        <button onClick={changePwd} disabled={isPending} className="rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-2 font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-60">Change Password</button>
      </div>
      <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 space-y-3 shadow-xl backdrop-blur">
        <h2 className="font-semibold">Communication Preferences</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> Receive promotional emails</label>
        <button onClick={savePrefs} disabled={isPending} className="rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-2 font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-60">Save Preferences</button>
      </div>
      {msg && <p className="text-sm text-[var(--cp-muted)]">{msg}</p>}
    </div>
  );
}
