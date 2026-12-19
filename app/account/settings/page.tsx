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
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Account Settings</h1>
      <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-6 space-y-3">
        <h2 className="font-semibold">Change Password</h2>
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm new password" className="w-full rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
        <button onClick={changePwd} disabled={isPending} className="rounded-full bg-[var(--cp-primary)] px-6 py-2 font-semibold text-white disabled:opacity-60">Change Password</button>
      </div>
      <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-6 space-y-3">
        <h2 className="font-semibold">Communication Preferences</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> Receive promotional emails</label>
        <button onClick={savePrefs} disabled={isPending} className="rounded-full bg-[var(--cp-primary)] px-6 py-2 font-semibold text-white disabled:opacity-60">Save Preferences</button>
      </div>
      {msg && <p className="text-sm text-[var(--cp-muted)]">{msg}</p>}
    </div>
  );
}
