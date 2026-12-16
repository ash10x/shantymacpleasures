"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  createProductCategory,
  deleteProductCategory,
  updateProductCategory,
  type ProductCategory,
  type ProductCategoryInput,
} from "@/server/actions/adminCategories";

const blank: ProductCategoryInput = { name: "", description: "", image: "", bannerTitle: "", displayOrder: 0 };

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function CategoriesClient({ categories, configured }: { categories: ProductCategory[]; configured: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<ProductCategoryInput>(blank);
  const [error, setError] = useState("");
  const [deleteName, setDeleteName] = useState<string | null>(null);

  const openCreate = () => {
    setEditing("");
    setForm({ ...blank, displayOrder: categories.length + 1 });
    setError("");
  };

  const openEdit = (category: ProductCategory) => {
    setEditing(category.name);
    setForm({ ...category });
    setError("");
  };

  const closeForm = () => {
    setEditing(null);
    setError("");
  };

  const save = () => {
    setError("");
    startTransition(async () => {
      try {
        if (editing) await updateProductCategory(editing, form);
        else await createProductCategory(form);
        closeForm();
        router.refresh();
      } catch (cause) {
        setError(errorText(cause));
      }
    });
  };

  const remove = (name: string) => {
    setError("");
    startTransition(async () => {
      try {
        await deleteProductCategory(name);
        setDeleteName(null);
        router.refresh();
      } catch (cause) {
        setError(errorText(cause));
      }
    });
  };

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Categories</h1>
          <p className="admin-page-copy">Manage shop categories and their editorial content.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/dashboard/products" className="admin-button-secondary">Products</Link>
          <button type="button" onClick={openCreate} disabled={!configured || isPending} className="admin-button-primary disabled:opacity-50"><Plus size={16} /> Add Category</button>
        </div>
      </div>

      {!configured && <div className="admin-banner-error"><strong>Category management needs a database update.</strong> Apply <code>drizzle/migrations/0006_product_categories.sql</code> to enable edits. Your current category names remain available in the shop until then.</div>}
      {error && <div role="alert" className="admin-banner-error">{error}</div>}

      {editing !== null && configured && (
        <section className="admin-panel admin-panel-body" aria-label={editing ? "Edit category" : "New category"}>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-800">{editing ? `Edit ${editing}` : "New Category"}</h2>
            <button type="button" onClick={closeForm} className="admin-button-ghost p-2" aria-label="Close category editor"><X size={18} /></button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="admin-kicker mb-1 block" htmlFor="category-name">Name</label>
              <input id="category-name" maxLength={255} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="admin-field" />
            </div>
            <div>
              <label className="admin-kicker mb-1 block" htmlFor="category-order">Display order</label>
              <input id="category-order" type="number" min="0" max="100000" step="1" value={form.displayOrder} onChange={(event) => setForm({ ...form, displayOrder: Number(event.target.value) })} className="admin-field" />
            </div>
            <div className="sm:col-span-2">
              <label className="admin-kicker mb-1 block" htmlFor="category-description">Description / editorial copy</label>
              <textarea id="category-description" rows={3} maxLength={1000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="admin-textarea" placeholder="A short introduction shown when shoppers browse this category." />
            </div>
            <div>
              <label className="admin-kicker mb-1 block" htmlFor="category-banner-title">Editorial heading</label>
              <input id="category-banner-title" maxLength={160} value={form.bannerTitle} onChange={(event) => setForm({ ...form, bannerTitle: event.target.value })} className="admin-field" placeholder="Defaults to the category name" />
            </div>
            <div>
              <label className="admin-kicker mb-1 block" htmlFor="category-image">Category / banner image URL</label>
              <input id="category-image" maxLength={2048} value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })} className="admin-field" placeholder="https://… or /images/category.jpg" />
              <p className="mt-1 text-xs text-slate-500">Use a public HTTPS image URL or an image in public/images or public/products.</p>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={closeForm} className="admin-button-secondary">Cancel</button>
            <button type="button" onClick={save} disabled={isPending} className="admin-button-primary disabled:opacity-60">{isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}{editing ? "Save Category" : "Create Category"}</button>
          </div>
        </section>
      )}

      {categories.length === 0 ? (
        <div className="admin-panel p-10 text-center text-sm text-slate-500">No categories yet. Add a category to organize products and create shop editorial content.</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {categories.map((category) => (
            <article key={category.name} className="admin-panel overflow-hidden">
              {category.image && <div className="relative h-40 bg-slate-100"><Image src={category.image} alt="" fill unoptimized sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" /></div>}
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-slate-800">{category.name}</h2>
                    <p className="mt-1 text-xs text-slate-400">Shop order {category.displayOrder}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => openEdit(category)} disabled={!configured || isPending} aria-label={`Edit ${category.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-purple-50 hover:text-purple-600 disabled:opacity-40"><Pencil size={16} /></button>
                    {deleteName === category.name ? <><button type="button" onClick={() => remove(category.name)} disabled={!configured || isPending} aria-label={`Confirm deleting ${category.name}`} className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-40">{isPending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</button><button type="button" onClick={() => setDeleteName(null)} aria-label="Cancel delete" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={16} /></button></> : <button type="button" onClick={() => setDeleteName(category.name)} disabled={!configured || isPending} aria-label={`Delete ${category.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"><Trash2 size={16} /></button>}
                  </div>
                </div>
                {(category.bannerTitle || category.description) && <div className="mt-4 border-t border-slate-100 pt-3"><p className="text-xs font-semibold uppercase tracking-wider text-purple-700">{category.bannerTitle || category.name}</p>{category.description && <p className="mt-1 text-sm leading-6 text-slate-600">{category.description}</p>}</div>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
