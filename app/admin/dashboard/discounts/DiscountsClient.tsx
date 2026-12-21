"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createDiscount, updateDiscount, toggleDiscount, deleteDiscount, duplicateDiscount, type DiscountInput } from "@/server/actions/adminDiscounts";
import { getProducts } from "@/server/actions/getProducts";
import { getProductCategories } from "@/server/actions/adminCategories";
import { Plus, Trash2, X, Check, Loader2, Tag, Search, Copy, Pencil } from "lucide-react";

type Discount = any;

const empty: DiscountInput = {
  name: "", title: "", description: "", badge: "", type: "percent", value: 10, code: null, autoApply: true,
  appliesTo: "all", productIds: [], categories: [], minOrder: 0, minQuantity: 0, maxDiscount: null,
  maxUses: null, perCustomerLimit: null, stackable: false, priority: 0, active: true, status: "draft",
  timezone: "America/Jamaica", startsAt: null, endsAt: null,
};

function getErrorMessage(e: unknown) { return e instanceof Error ? e.message : "Something went wrong."; }

export default function DiscountsClient({ discounts, stats }: { discounts: Discount[]; stats: any }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Discount | null>(null);
  const [form, setForm] = useState<DiscountInput>(empty);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const PER_PAGE = 10;

  const loadProducts = async () => {
    if (productsLoaded) return;
    try {
      const [p, c] = await Promise.all([getProducts(), getProductCategories()]);
      setProducts(p);
      setCategories(c);
      setProductsLoaded(true);
    } catch {}
  };

  const openCreate = async () => {
    await loadProducts();
    setEditing(null);
    setForm(empty);
    setShowForm(true);
    setError("");
  };

  const openEdit = async (d: Discount) => {
    await loadProducts();
    setEditing(d);
    setForm({
      name: d.name, title: d.title, description: d.description, badge: d.badge, type: d.type, value: d.value,
      code: d.code, autoApply: d.autoApply, appliesTo: d.appliesTo, productIds: d.productIds ?? [], categories: d.categories ?? [],
      minOrder: d.minOrder, minQuantity: d.minQuantity, maxDiscount: d.maxDiscount, maxUses: d.maxUses,
      perCustomerLimit: d.perCustomerLimit, stackable: d.stackable, priority: d.priority, active: d.active,
      status: d.status, timezone: d.timezone,
      startsAt: d.startsAt ? new Date(d.startsAt).toISOString().slice(0, 16) : null,
      endsAt: d.endsAt ? new Date(d.endsAt).toISOString().slice(0, 16) : null,
    });
    setShowForm(true);
    setError("");
  };

  const closeForm = () => { setShowForm(false); setEditing(null); setForm(empty); };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        if (editing) await updateDiscount(editing.id, form);
        else await createDiscount(form);
        closeForm();
        router.refresh();
      } catch (e) { setError(getErrorMessage(e)); }
    });
  };

  const handleToggle = (id: number, active: boolean) => {
    setError("");
    startTransition(async () => {
      try { await toggleDiscount(id, active); router.refresh(); } catch (e) { setError(getErrorMessage(e)); }
    });
  };

  const handleDelete = (id: number) => {
    if (deleteId !== id) { setDeleteId(id); return; }
    setError("");
    startTransition(async () => {
      try { await deleteDiscount(id); setDeleteId(null); router.refresh(); } catch (e) { setError(getErrorMessage(e)); }
    });
  };

  const handleDuplicate = (id: number) => {
    setError("");
    startTransition(async () => {
      try { await duplicateDiscount(id); router.refresh(); } catch (e) { setError(getErrorMessage(e)); }
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return discounts.filter((d: Discount) => {
      const matchesQuery = !q || d.name.toLowerCase().includes(q) || (d.code ?? "").toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || d.status === statusFilter || (statusFilter === "active" && d.active);
      return matchesQuery && matchesStatus;
    });
  }, [discounts, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const toggleProduct = (id: number) => {
    setForm((f) => {
      const ids = f.productIds ?? [];
      return { ...f, productIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] };
    });
  };
  const toggleCategory = (name: string) => {
    setForm((f) => {
      const cats = f.categories ?? [];
      return { ...f, categories: cats.includes(name) ? cats.filter((x) => x !== name) : [...cats, name] };
    });
  };

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Discounts & Promotions</h1>
          <p className="admin-page-copy">{stats.total} discounts created</p>
        </div>
        <button onClick={openCreate} className="admin-button-primary"><Plus size={16} /> New Discount</button>
      </div>

      {error && <div className="admin-banner-error">{error}</div>}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="admin-panel p-5"><p className="text-2xl font-bold">{stats.total}</p><p className="text-sm text-slate-500">Total discounts</p></div>
        <div className="admin-panel p-5"><p className="text-2xl font-bold">{stats.active}</p><p className="text-sm text-slate-500">Active</p></div>
        <div className="admin-panel p-5"><p className="text-2xl font-bold">{stats.scheduled}</p><p className="text-sm text-slate-500">Scheduled</p></div>
        <div className="admin-panel p-5"><p className="text-2xl font-bold">{stats.expired}</p><p className="text-sm text-slate-500">Expired</p></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="admin-panel p-5"><p className="text-2xl font-bold">{stats.totalDiscountValue}</p><p className="text-sm text-slate-500">Total discount value (JMD cents)</p></div>
        <div className="admin-panel p-5"><p className="text-2xl font-bold">{stats.productsOnSale}</p><p className="text-sm text-slate-500">Products tracked</p></div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="admin-field pl-9" placeholder="Search discounts" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
        </div>
        <select className="admin-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="admin-panel overflow-hidden">
        {current.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-slate-400"><Tag size={32} /><p className="text-sm">No discounts yet.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th><th>Code</th><th>Type</th><th>Value</th><th>Applies</th><th>Start</th><th>End</th><th>Uses</th><th>Status</th><th></th>
                </tr>
              </thead>
              <tbody>
                {current.map((d: Discount) => (
                  <tr key={d.id}>
                    <td className="font-medium">{d.name}</td>
                    <td>{d.code ?? "—"}</td>
                    <td>{d.type}</td>
                    <td>{d.type === "percent" ? `${d.value}%` : d.type === "sale_price" ? `JMD ${(d.value/100).toFixed(2)}` : `JMD ${(d.value/100).toFixed(2)}`}</td>
                    <td>{d.appliesTo}</td>
                    <td className="text-xs">{d.startsAt ? new Date(d.startsAt).toLocaleDateString() : "—"}</td>
                    <td className="text-xs">{d.endsAt ? new Date(d.endsAt).toLocaleDateString() : "Never"}</td>
                    <td>{d.uses}{d.maxUses !== null ? ` / ${d.maxUses}` : ""}</td>
                    <td>
                      <button onClick={() => handleToggle(d.id, !d.active)} disabled={isPending}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${d.active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}>
                        {d.active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="flex gap-1">
                      <button onClick={() => openEdit(d)} className="admin-button-ghost p-1.5" title="Edit"><Pencil size={15} /></button>
                      <button onClick={() => handleDuplicate(d.id)} className="admin-button-ghost p-1.5" title="Duplicate"><Copy size={15} /></button>
                      <button onClick={() => handleDelete(d.id)} disabled={isPending} className={`admin-button-ghost p-1.5 ${deleteId === d.id ? "text-red-500!" : ""}`} title={deleteId === d.id ? "Click again to confirm" : "Delete"}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <button key={n} onClick={() => setPage(n)} className={`px-3 py-1 border rounded ${n === page ? "bg-slate-900 text-white" : ""}`}>{n}</button>
          ))}
        </div>
      )}

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{editing ? "Edit Discount" : "Create Discount"}</h2>
              <button onClick={closeForm} className="admin-button-ghost p-2"><X size={18} /></button>
            </div>
            <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="admin-kicker mb-1 block">Internal name</label>
                <input className="admin-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Customer-facing title</label>
                <input className="admin-field" value={form.title ?? ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Badge text</label>
                <input className="admin-field" value={form.badge ?? ""} onChange={(e) => setForm({ ...form, badge: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="admin-kicker mb-1 block">Description</label>
                <textarea className="admin-field" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Type</label>
                <select className="admin-select w-full" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as any })}>
                  <option value="percent">Percentage</option>
                  <option value="fixed">Fixed amount</option>
                  <option value="sale_price">Sale price</option>
                  <option value="buy_x_get_y">Buy X Get Y</option>
                </select>
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Value</label>
                <input type="number" className="admin-field" value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} required />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Code (optional)</label>
                <input className="admin-field uppercase" value={form.code ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value || null })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Auto apply?</label>
                <select className="admin-select w-full" value={form.autoApply ? "yes" : "no"} onChange={(e) => setForm({ ...form, autoApply: e.target.value === "yes" })}>
                  <option value="yes">Automatic</option>
                  <option value="no">Requires code</option>
                </select>
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Applies to</label>
                <select className="admin-select w-full" value={form.appliesTo} onChange={(e) => setForm({ ...form, appliesTo: e.target.value as any })}>
                  <option value="all">All products</option>
                  <option value="products">Specific products</option>
                  <option value="categories">Categories</option>
                </select>
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Min order (JMD cents)</label>
                <input type="number" className="admin-field" value={form.minOrder ?? 0} onChange={(e) => setForm({ ...form, minOrder: Number(e.target.value) })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Min quantity</label>
                <input type="number" className="admin-field" value={form.minQuantity ?? 0} onChange={(e) => setForm({ ...form, minQuantity: Number(e.target.value) })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Max discount (JMD cents)</label>
                <input type="number" className="admin-field" value={form.maxDiscount ?? ""} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value ? Number(e.target.value) : null })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Max uses</label>
                <input type="number" className="admin-field" value={form.maxUses ?? ""} onChange={(e) => setForm({ ...form, maxUses: e.target.value ? Number(e.target.value) : null })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Starts at</label>
                <input type="datetime-local" className="admin-field" value={form.startsAt ?? ""} onChange={(e) => setForm({ ...form, startsAt: e.target.value || null })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Ends at</label>
                <input type="datetime-local" className="admin-field" value={form.endsAt ?? ""} onChange={(e) => setForm({ ...form, endsAt: e.target.value || null })} />
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Status</label>
                <select className="admin-select w-full" value={form.status ?? "draft"} onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="admin-kicker mb-1 block">Active</label>
                <select className="admin-select w-full" value={form.active ? "yes" : "no"} onChange={(e) => setForm({ ...form, active: e.target.value === "yes" })}>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>

              {form.appliesTo === "products" && (
                <div className="sm:col-span-2">
                  <label className="admin-kicker mb-1 block">Select products</label>
                  <div className="max-h-60 overflow-auto border rounded p-2 space-y-1">
                    {products.map((p: any) => (
                      <label key={p.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={(form.productIds ?? []).includes(p.id)} onChange={() => toggleProduct(p.id)} />
                        <img src={p.image} alt="" className="h-8 w-8 object-cover rounded" />
                        <span>{p.name}</span>
                        <span className="text-slate-400 ml-auto">JMD {p.price}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {form.appliesTo === "categories" && (
                <div className="sm:col-span-2">
                  <label className="admin-kicker mb-1 block">Select categories</label>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((c: any) => (
                      <button type="button" key={c.name} onClick={() => toggleCategory(c.name)}
                        className={`px-3 py-1 rounded border text-sm ${(form.categories ?? []).includes(c.name) ? "bg-slate-900 text-white" : ""}`}>
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="sm:col-span-2 flex gap-3 pt-2">
                <button type="submit" disabled={isPending} className="admin-button-primary disabled:opacity-60">
                  {isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                  {editing ? "Save" : "Create"}
                </button>
                <button type="button" onClick={closeForm} className="admin-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}