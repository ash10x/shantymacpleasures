"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createShippingOption,
  updateShippingOption,
  toggleShippingOption,
  deleteShippingOption,
  type ShippingOptionInput,
} from "@/server/actions/adminShipping";
import { formatMoney } from "@/server/lib/money";
import { Plus, Trash2, X, Check, Loader2, Truck, Pencil, CornerDownRight } from "lucide-react";

type ShippingOption = {
  id: number;
  parentId: number | null;
  name: string;
  description: string;
  price: number;
  active: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

const empty: ShippingOptionInput = { name: "", description: "", price: 0, displayOrder: 0, parentId: null };

function getErrorMessage(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong.";
}

export default function ShippingClient({ options }: { options: ShippingOption[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [parentLocked, setParentLocked] = useState(false);
  const [form, setForm] = useState<ShippingOptionInput>(empty);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const mains = options.filter((option) => option.parentId === null);
  const subOptionsOf = (mainId: number) => options.filter((option) => option.parentId === mainId);
  const editingHasChildren = editingId !== null && options.some((option) => option.parentId === editingId);
  const mainChoices = mains.filter((option) => option.id !== editingId);

  const openCreate = (parentId: number | null = null) => {
    setEditingId(null);
    setParentLocked(parentId !== null);
    setForm({ ...empty, parentId });
    setError("");
    setFormOpen(true);
  };

  const openEdit = (option: ShippingOption) => {
    setEditingId(option.id);
    setParentLocked(option.parentId !== null || options.some((child) => child.parentId === option.id));
    setForm({ name: option.name, description: option.description, price: option.price, displayOrder: option.displayOrder, parentId: option.parentId });
    setError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setParentLocked(false);
    setForm(empty);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        if (editingId === null) await createShippingOption(form);
        else await updateShippingOption(editingId, form);
        closeForm();
        router.refresh();
      } catch (e) {
        setError(getErrorMessage(e));
      }
    });
  };

  const handleToggle = (id: number, active: boolean) => {
    setError("");
    startTransition(async () => {
      try {
        await toggleShippingOption(id, active);
        router.refresh();
      } catch (e) {
        setError(getErrorMessage(e));
      }
    });
  };

  const handleDelete = (id: number) => {
    if (deleteId !== id) { setDeleteId(id); return; }
    setError("");
    startTransition(async () => {
      try {
        await deleteShippingOption(id);
        setDeleteId(null);
        router.refresh();
      } catch (e) {
        setError(getErrorMessage(e));
      }
    });
  };

  const parentOfForm = form.parentId !== null ? options.find((option) => option.id === form.parentId) ?? null : null;

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Shipping</h1>
          <p className="admin-page-copy">{mains.length} main options · {options.length - mains.length} sub-options</p>
        </div>
        <button onClick={() => openCreate(null)} className="admin-button-primary">
          <Plus size={16} /> New Option
        </button>
      </div>

      {error && <div className="admin-banner-error">{error}</div>}

      {formOpen && (
        <div className="admin-panel admin-panel-body">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-800">
              {editingId === null ? (form.parentId !== null ? "New Sub-option" : "New Shipping Option") : "Edit Shipping Option"}
            </h2>
            <button onClick={closeForm} className="admin-button-ghost p-2" aria-label="Close"><X size={18} /></button>
          </div>
          <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="admin-kicker mb-1 block">Parent option</label>
              {parentLocked ? (
                <p className="admin-field bg-slate-50 text-slate-600">
                  {form.parentId === null ? "None (main option)" : parentOfForm?.name ?? "Main option"}
                </p>
              ) : (
                <select
                  className="admin-select w-full"
                  value={form.parentId ?? ""}
                  onChange={(e) => setForm({ ...form, parentId: e.target.value ? Number(e.target.value) : null })}
                >
                  <option value="">None (main option)</option>
                  {mainChoices.map((option) => (
                    <option key={option.id} value={option.id}>{option.name}</option>
                  ))}
                </select>
              )}
              {editingHasChildren && <p className="mt-1 text-xs text-slate-400">This option has sub-options, so it stays a main option.</p>}
            </div>
            <div>
              <label className="admin-kicker mb-1 block">Name</label>
              <input className="admin-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} placeholder={form.parentId !== null ? "Kingston" : "Standard Delivery"} />
            </div>
            <div>
              <label className="admin-kicker mb-1 block">Price (JMD)</label>
              <input type="number" className="admin-field" value={form.price} min={0} step={1} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} required />
            </div>
            <div>
              <label className="admin-kicker mb-1 block">Display order</label>
              <input type="number" className="admin-field" value={form.displayOrder} min={0} step={1} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} />
            </div>
            <div className="sm:col-span-2">
              <label className="admin-kicker mb-1 block">Description (optional)</label>
              <input className="admin-field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} placeholder="Delivery time or details shown at checkout" />
            </div>
            {form.parentId !== null && <p className="sm:col-span-2 text-xs text-slate-400">Customers pick this sub-option after they pick its main option. Its price is used instead of the main option price.</p>}
            <div className="sm:col-span-2 flex gap-3 pt-2">
              <button type="submit" disabled={isPending} className="admin-button-primary disabled:opacity-60">
                {isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                {editingId === null ? "Create" : "Save changes"}
              </button>
              <button type="button" onClick={closeForm} className="admin-button-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="admin-panel overflow-hidden">
        {options.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-slate-400">
            <Truck size={32} strokeWidth={1.5} />
            <p className="text-sm">No shipping options yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Price</th>
                  <th>Order</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {mains.map((option) => {
                  const subs = subOptionsOf(option.id);
                  return [
                    <tr key={option.id}>
                      <td>
                        <p className="font-medium text-slate-800">{option.name}</p>
                        {option.description && <p className="text-xs text-slate-400">{option.description}</p>}
                        <p className="text-xs text-slate-400">{subs.length} sub-option{subs.length === 1 ? "" : "s"}</p>
                      </td>
                      <td>{subs.length > 0 ? <span className="text-xs text-slate-400">Set by sub-option</span> : option.price === 0 ? "Free" : formatMoney(option.price)}</td>
                      <td>{option.displayOrder}</td>
                      <td>
                        <button
                          onClick={() => handleToggle(option.id, !option.active)}
                          disabled={isPending}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${option.active ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
                        >
                          {option.active ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <button onClick={() => openCreate(option.id)} disabled={isPending} className="admin-button-ghost p-1.5" title="Add sub-option">
                            <Plus size={15} />
                          </button>
                          <button onClick={() => openEdit(option)} disabled={isPending} className="admin-button-ghost p-1.5" title="Edit">
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(option.id)}
                            disabled={isPending}
                            className={`admin-button-ghost p-1.5 ${deleteId === option.id ? "text-red-500!" : ""}`}
                            title={deleteId === option.id ? "Click again to confirm" : "Delete"}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>,
                    ...subs.map((sub) => (
                      <tr key={sub.id} className="bg-slate-50/60">
                        <td className="pl-8">
                          <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                            <CornerDownRight size={13} className="shrink-0 text-slate-400" />
                            {sub.name}
                          </p>
                          {sub.description && <p className="pl-5 text-xs text-slate-400">{sub.description}</p>}
                        </td>
                        <td>{sub.price === 0 ? "Free" : formatMoney(sub.price)}</td>
                        <td>{sub.displayOrder}</td>
                        <td>
                          <button
                            onClick={() => handleToggle(sub.id, !sub.active)}
                            disabled={isPending}
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${sub.active ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
                          >
                            {sub.active ? "Active" : "Inactive"}
                          </button>
                        </td>
                        <td>
                          <div className="flex items-center gap-1">
                            <button onClick={() => openEdit(sub)} disabled={isPending} className="admin-button-ghost p-1.5" title="Edit">
                              <Pencil size={15} />
                            </button>
                            <button
                              onClick={() => handleDelete(sub.id)}
                              disabled={isPending}
                              className={`admin-button-ghost p-1.5 ${deleteId === sub.id ? "text-red-500!" : ""}`}
                              title={deleteId === sub.id ? "Click again to confirm" : "Delete"}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )),
                  ];
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
