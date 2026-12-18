"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createFaq, updateFaq, toggleFaq, deleteFaq, type FaqInput } from "@/server/actions/adminFaqs";
import { Plus, Trash2, X, Check, Loader2, Pencil, HelpCircle } from "lucide-react";

type Faq = {
  id: number;
  question: string;
  answer: string;
  displayOrder: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const empty: FaqInput = { question: "", answer: "", displayOrder: 0, active: true };

function getErrorMessage(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong.";
}

export default function FaqsClient({ items }: { items: Faq[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FaqInput>(empty);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const openCreate = () => {
    setEditingId(null);
    setForm(empty);
    setError("");
    setFormOpen(true);
  };

  const openEdit = (item: Faq) => {
    setEditingId(item.id);
    setForm({ question: item.question, answer: item.answer, displayOrder: item.displayOrder, active: item.active });
    setError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setForm(empty);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        if (editingId === null) await createFaq(form);
        else await updateFaq(editingId, form);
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
        await toggleFaq(id, active);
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
        await deleteFaq(id);
        setDeleteId(null);
        router.refresh();
      } catch (e) {
        setError(getErrorMessage(e));
      }
    });
  };

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">FAQs</h1>
          <p className="admin-page-copy">{items.length} entries · {items.filter((i) => i.active).length} active</p>
        </div>
        <button onClick={openCreate} className="admin-button-primary">
          <Plus size={16} /> New FAQ
        </button>
      </div>

      {error && <div className="admin-banner-error">{error}</div>}

      {formOpen && (
        <div className="admin-panel admin-panel-body">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-800">{editingId === null ? "New FAQ" : "Edit FAQ"}</h2>
            <button onClick={closeForm} className="admin-button-ghost p-2" aria-label="Close"><X size={18} /></button>
          </div>
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="admin-kicker mb-1 block">Question</label>
              <input className="admin-field" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} required maxLength={255} />
            </div>
            <div>
              <label className="admin-kicker mb-1 block">Answer</label>
              <textarea className="admin-field min-h-32" value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} required maxLength={5000} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="admin-kicker mb-1 block">Display order</label>
                <input type="number" className="admin-field" value={form.displayOrder} min={0} step={1} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} />
              </div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 sm:mt-7">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="accent-pink-600" />
                Active
              </label>
            </div>
            <div className="flex gap-3 pt-2">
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
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-slate-400">
            <HelpCircle size={32} strokeWidth={1.5} />
            <p className="text-sm">No FAQs yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Order</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <p className="font-medium text-slate-800">{item.question}</p>
                      <p className="mt-1 text-xs text-slate-400 line-clamp-2">{item.answer}</p>
                    </td>
                    <td>{item.displayOrder}</td>
                    <td>
                      <button
                        onClick={() => handleToggle(item.id, !item.active)}
                        disabled={isPending}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${item.active ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
                      >
                        {item.active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(item)} disabled={isPending} className="admin-button-ghost p-1.5" title="Edit">
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          disabled={isPending}
                          className={`admin-button-ghost p-1.5 ${deleteId === item.id ? "text-red-500!" : ""}`}
                          title={deleteId === item.id ? "Click again to confirm" : "Delete"}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
