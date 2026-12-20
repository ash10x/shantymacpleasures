"use client";

import { useEffect, useState, useTransition } from "react";
import { getAddresses, addAddress, updateAddress, deleteAddress, setDefaultAddress } from "@/server/actions/customerProfile";
import type { customerAddresses } from "@/server/schema";

type Address = typeof customerAddresses.$inferSelect;

const emptyForm = { label: "Home", recipientFirstName: "", recipientLastName: "", phoneNumber: "", addressLine1: "", addressLine2: "", city: "", stateOrProvince: "", postalCode: "", country: "Jamaica", isDefaultShipping: false, isDefaultBilling: false };

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [form, setForm] = useState({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  const load = () => getAddresses().then(setAddresses).catch(() => {});
  useEffect(() => { load(); }, []);

  const submit = () => {
    startTransition(async () => {
      if (editingId) {
        await updateAddress(editingId, form);
      } else {
        await addAddress(form);
      }
      setForm({ ...emptyForm });
      setEditingId(null);
      load();
    });
  };

  const startEdit = (a: Address) => {
    setEditingId(a.id);
    setForm({
      label: a.label || "Home",
      recipientFirstName: a.recipientFirstName || "",
      recipientLastName: a.recipientLastName || "",
      phoneNumber: a.phoneNumber || "",
      addressLine1: a.addressLine1 || "",
      addressLine2: a.addressLine2 || "",
      city: a.city || "",
      stateOrProvince: a.stateOrProvince || "",
      postalCode: a.postalCode || "",
      country: a.country || "Jamaica",
      isDefaultShipping: !!a.isDefaultShipping,
      isDefaultBilling: !!a.isDefaultBilling,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
  };

  return (
    <div className="relative space-y-6">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Account</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          My{" "}
          <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">Addresses</span>
        </h1>
        <p className="mt-2 text-sm text-[var(--cp-muted)]">Manage your delivery destinations.</p>
      </div>
      {addresses.length === 0 && <p className="text-sm text-[var(--cp-muted)]">You haven&apos;t saved any delivery addresses yet.</p>}
      <div className="space-y-3">
        {addresses.map((a) => (
          <div key={a.id} className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-4 text-sm shadow-md backdrop-blur transition hover:-translate-y-0.5">
            <p className="font-medium">{a.label} {a.isDefaultShipping && <span className="text-xs text-green-600">(default shipping)</span>}</p>
            <p>{a.recipientFirstName} {a.recipientLastName}</p>
            <p>{a.addressLine1}{a.addressLine2 ? `, ${a.addressLine2}` : ""}</p>
            <p>{a.city}{a.stateOrProvince ? `, ${a.stateOrProvince}` : ""} {a.postalCode}</p>
            <p>{a.country}</p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              <button onClick={() => startEdit(a)} className="inline-flex min-h-9 items-center text-[var(--cp-primary)] underline">Edit</button>
              <button onClick={() => { startTransition(async () => { await setDefaultAddress(a.id, "shipping"); load(); }); }} className="inline-flex min-h-9 items-center text-[var(--cp-primary)] underline">Set default shipping</button>
              <button onClick={() => { startTransition(async () => { await deleteAddress(a.id); load(); }); }} className="inline-flex min-h-9 items-center text-red-500 underline">Delete</button>
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 space-y-3 shadow-xl backdrop-blur">
        <h2 className="text-lg font-semibold">{editingId ? "Edit address" : "Add new address"}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Label" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
          <input value={form.recipientFirstName} onChange={(e) => setForm({ ...form, recipientFirstName: e.target.value })} placeholder="First name" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
          <input value={form.recipientLastName} onChange={(e) => setForm({ ...form, recipientLastName: e.target.value })} placeholder="Last name" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
          <input value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} placeholder="Phone" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
          <input value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} placeholder="Street address" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none sm:col-span-2" />
          <input value={form.addressLine2} onChange={(e) => setForm({ ...form, addressLine2: e.target.value })} placeholder="Address line 2" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none sm:col-span-2" />
          <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
          <input value={form.stateOrProvince} onChange={(e) => setForm({ ...form, stateOrProvince: e.target.value })} placeholder="Parish/State" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
          <input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} placeholder="Postal code" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
          <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Country" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button onClick={submit} disabled={isPending} className="rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-2 font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-60">{isPending ? "Saving…" : editingId ? "Update Address" : "Add Address"}</button>
          {editingId && <button onClick={cancelEdit} className="rounded-full border border-[var(--cp-border)] px-6 py-2 text-sm font-medium">Cancel</button>}
        </div>
      </div>
    </div>
  );
}