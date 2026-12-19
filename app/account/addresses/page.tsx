"use client";

import { useEffect, useState, useTransition } from "react";
import { getAddresses, addAddress, deleteAddress, setDefaultAddress } from "@/server/actions/customerProfile";

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<any[]>([]);
  const [form, setForm] = useState({ label: "Home", recipientFirstName: "", recipientLastName: "", phoneNumber: "", addressLine1: "", addressLine2: "", city: "", stateOrProvince: "", postalCode: "", country: "Jamaica", isDefaultShipping: false, isDefaultBilling: false });
  const [isPending, startTransition] = useTransition();

  const load = () => getAddresses().then(setAddresses).catch(() => {});
  useEffect(() => { load(); }, []);

  const submit = () => {
    startTransition(async () => {
      await addAddress(form);
      setForm({ label: "Home", recipientFirstName: "", recipientLastName: "", phoneNumber: "", addressLine1: "", addressLine2: "", city: "", stateOrProvince: "", postalCode: "", country: "Jamaica", isDefaultShipping: false, isDefaultBilling: false });
      load();
    });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Addresses</h1>
      {addresses.length === 0 && <p className="text-sm text-[var(--cp-muted)]">You haven't saved any delivery addresses yet.</p>}
      <div className="space-y-3">
        {addresses.map((a) => (
          <div key={a.id} className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4 text-sm">
            <p className="font-medium">{a.label} {a.isDefaultShipping && <span className="text-xs text-green-600">(default shipping)</span>}</p>
            <p>{a.recipientFirstName} {a.recipientLastName}</p>
            <p>{a.addressLine1}{a.addressLine2 ? `, ${a.addressLine2}` : ""}</p>
            <p>{a.city}{a.stateOrProvince ? `, ${a.stateOrProvince}` : ""} {a.postalCode}</p>
            <p>{a.country}</p>
            <div className="mt-2 flex gap-3 text-xs">
              <button onClick={() => { startTransition(async () => { await setDefaultAddress(a.id, "shipping"); load(); }); }} className="text-[var(--cp-primary)] underline">Set default shipping</button>
              <button onClick={() => { startTransition(async () => { await deleteAddress(a.id); load(); }); }} className="text-red-500 underline">Delete</button>
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-6 space-y-3">
        <h2 className="font-semibold">Add new address</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Label" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.recipientFirstName} onChange={(e) => setForm({ ...form, recipientFirstName: e.target.value })} placeholder="First name" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.recipientLastName} onChange={(e) => setForm({ ...form, recipientLastName: e.target.value })} placeholder="Last name" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} placeholder="Phone" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} placeholder="Street address" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2 sm:col-span-2" />
          <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.stateOrProvince} onChange={(e) => setForm({ ...form, stateOrProvince: e.target.value })} placeholder="Parish/State" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} placeholder="Postal code" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
          <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Country" className="rounded-lg border border-[var(--cp-border)] bg-transparent px-3 py-2" />
        </div>
        <button onClick={submit} disabled={isPending} className="rounded-full bg-[var(--cp-primary)] px-6 py-2 font-semibold text-white disabled:opacity-60">{isPending ? "Saving…" : "Add Address"}</button>
      </div>
    </div>
  );
}
