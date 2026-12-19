"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createProduct, updateProduct, deleteProduct, deleteUnusedProductImage, importProducts, type ProductInput } from "@/server/actions/adminProducts";
import { Pencil, Trash2, Plus, X, Check, Loader2, Download, FileUp } from "lucide-react";

type Product = {
  id: number;
  name: string;
  price: number;
  quantity: number;
  description: string;
  image: string;
  imageAlt: string;
  images: string[];
  videos: string[];
  colorImages: Record<string, string>;
  category: string;
  colors: string[];
  featured: boolean;
  bestseller: boolean;
};

const empty: ProductInput = {
  name: "", price: 0, quantity: 0, description: "", image: "", imageAlt: "", images: [], videos: [], colorImages: {}, category: "", colors: [],
  featured: false, bestseller: false,
};

function absoluteImageUrl(image: string) {
  try {
    const base = window.location.protocol === "https:" ? window.location.origin : "https://www.shantymacpleasures.com";
    return new URL(image, base).toString();
  } catch {
    return image;
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function parseColorOptions(value: string) {
  return value.split(/[\n,]/).map((color) => color.trim()).filter(Boolean);
}

const inventoryColumns = ["id", "name", "price", "quantity", "description", "image", "imageAlt", "category", "colors", "featured", "bestseller"] as const;

function parseInventoryCsv(source: string): Array<{ id?: number; product: ProductInput }> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const csv = source.replace(/^\uFEFF/, "");

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char === '"' && csv[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && csv[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += char;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (field || row.length) { row.push(field); rows.push(row); }

  const header = rows.shift()?.map((value) => value.trim());
  if (!header || inventoryColumns.some((column) => column !== "colors" && !header.includes(column)) || (!header.includes("colors") && !header.includes("color"))) {
    throw new Error(`CSV must include these columns: ${inventoryColumns.join(", ")}`);
  }
  const index = (column: string) => header.indexOf(column);
  const dataRows = rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
  if (dataRows.length === 0 || dataRows.length > 1000) throw new Error("CSV must contain between 1 and 1,000 product rows.");

  return dataRows.map((cells, rowIndex) => {
    if (cells.length !== header.length) throw new Error(`Row ${rowIndex + 2} has a different number of fields than the header.`);
    const value = (column: string) => cells[index(column)] ?? "";
    const number = (column: string) => {
      const raw = value(column).trim();
      if (!/^\d+$/.test(raw)) throw new Error(`Row ${rowIndex + 2}: ${column} must be a whole number.`);
      return Number(raw);
    };
    const bool = (column: string) => {
      const raw = value(column).trim().toLowerCase();
      if (raw === "true") return true;
      if (raw === "false") return false;
      throw new Error(`Row ${rowIndex + 2}: ${column} must be true or false.`);
    };
    const rawId = value("id").trim();
    if (rawId && !/^\d+$/.test(rawId)) throw new Error(`Row ${rowIndex + 2}: id must be a whole number or blank.`);
    return {
      ...(rawId ? { id: Number(rawId) } : {}),
      product: {
        name: value("name"), price: number("price"), quantity: number("quantity"),
        description: value("description"), image: value("image"), imageAlt: value("imageAlt"), images: [], videos: [], colorImages: {},
        category: value("category"),
        colors: (value("colors") || value("color")).split("|").map((color) => color.trim()).filter(Boolean),
        featured: bool("featured"), bestseller: bool("bestseller"),
      },
    };
  });
}

export default function ProductsClient({ products, categories, categoryManagementConfigured }: { products: Product[]; categories: string[]; categoryManagementConfigured: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState<Product | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<ProductInput>(empty);
  const [colorDraft, setColorDraft] = useState("");
  const [numericDrafts, setNumericDrafts] = useState({ price: "0", quantity: "0" });
  const [isImageUploading, setIsImageUploading] = useState(false);
  const [isAdditionalImagesUploading, setIsAdditionalImagesUploading] = useState(false);
  const [isVideosUploading, setIsVideosUploading] = useState(false);
  const [isColorImageUploading, setIsColorImageUploading] = useState(false);
  const [imageNotice, setImageNotice] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [requiresReload, setRequiresReload] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const importInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const categoryOptions = useMemo(() => [...new Set([...categories, ...products.map((product) => product.category).filter(Boolean)])], [categories, products]);

  const refresh = () => router.refresh();
  const clearError = () => {
    setError("");
    setRequiresReload(false);
  };
  const reportError = (cause: unknown) => {
    const message = getErrorMessage(cause);
    const staleAction = /Server Action .* was not found on the server/i.test(message);
    setRequiresReload(staleAction);
    setError(staleAction
      ? "This page is from an older deployment. Your product change was not saved. Reload this page before trying again."
      : message);
  };

  const handleExport = () => {
    const escape = (value: unknown) => {
      const text = value == null ? "" : String(value);
      return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
    };
    const csv = [inventoryColumns.join(","), ...products.map((product) => inventoryColumns.map((column) => escape(column === "colors" ? product.colors.join(" | ") : column === "image" ? absoluteImageUrl(product.image) : product[column])).join(","))].join("\r\n") + "\r\n";
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "product-inventory.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    clearError();
    setImportMessage("");
    try {
      if (!file.name.toLowerCase().endsWith(".csv") || file.size > 2 * 1024 * 1024) {
        throw new Error("Choose a CSV file smaller than 2 MB.");
      }
      const imported = parseInventoryCsv(await file.text());
      const result = await importProducts(imported);
      setImportMessage(`Import complete: ${result.created} added, ${result.updated} updated.`);
      refresh();
    } catch (e: unknown) {
      reportError(e);
    } finally {
      if (importInput.current) importInput.current.value = "";
    }
  };

  const openAdd = () => {
    setForm(empty);
    setImageNotice("");
    setColorDraft("");
    setNumericDrafts({ price: "0", quantity: "0" });
    setAdding(true);
    setEditing(null);
    clearError();
  };

  const openEdit = (p: Product) => {
    setImageNotice("");
    setForm({
      name: p.name,
      price: p.price,
      quantity: p.quantity,
      description: p.description,
      // Keep local /products paths intact when saving; absoluteImageUrl is only
      // needed by the preview and CSV export.
      image: p.image,
      imageAlt: p.imageAlt,
      images: p.images ?? [],
      videos: p.videos ?? [],
      colorImages: p.colorImages ?? {},
      category: p.category,
      colors: p.colors ?? [],
      featured: p.featured,
      bestseller: p.bestseller,
    });
    setColorDraft((p.colors ?? []).join("\n"));
    setNumericDrafts({ price: String(p.price), quantity: String(p.quantity) });
    setEditing(p);
    setAdding(false);
    clearError();
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  };

  const closeForm = () => {
    setAdding(false);
    setEditing(null);
    setImageNotice("");
  };

  const removeProductImage = () => {
    if (!form.image) return;
    clearError();
    const imageToRemove = form.image;

    // Keep a saved product's current image alive until its replacement is saved.
    if (editing && imageToRemove === editing.image) {
      setForm((current) => ({ ...current, image: "" }));
      setImageNotice("Upload a replacement and save. The old Cloudinary image will be deleted after it is no longer used.");
      return;
    }

    startTransition(async () => {
      try {
        await deleteUnusedProductImage(imageToRemove);
        setForm((current) => current.image === imageToRemove ? { ...current, image: "" } : current);
        setImageNotice("Image deleted from Cloudinary.");
      } catch (cause) {
        reportError(cause);
      }
    });
  };

  const handleSave = () => {
    clearError();
    for (const key of ["price", "quantity"] as const) {
      if (!/^\d+$/.test(numericDrafts[key]) || !Number.isSafeInteger(Number(numericDrafts[key]))) {
        setError(`${key === "price" ? "Price" : "Quantity"} must be a non-negative whole number.`);
        return;
      }
    }
    const colors = parseColorOptions(colorDraft);
    if (colors.length > 20) {
      setError("Add no more than 20 color options.");
      return;
    }
    if (new Set(colors.map((color) => color.toLocaleLowerCase())).size !== colors.length) {
      setError("Each color option must be unique.");
      return;
    }
    const productForm = { ...form, price: Number(numericDrafts.price), quantity: Number(numericDrafts.quantity), colors };
    startTransition(async () => {
      try {
        if (editing) {
          await updateProduct(editing.id, productForm);
        } else {
          await createProduct(productForm);
        }
        closeForm();
        refresh();
      } catch (e: unknown) {
        reportError(e);
      }
    });
  };

  const uploadProductImage = async (file: File | undefined, input: HTMLInputElement) => {
    if (!file) return;
    clearError();
    if (file.size < 1 || file.size > 10 * 1024 * 1024) {
      setError("Choose an image smaller than 10 MB.");
      input.value = "";
      return;
    }
    setIsImageUploading(true);
    try {
      const signatureResponse = await fetch("/api/admin/products/upload-signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, size: file.size }),
      });
      const signatureData = await signatureResponse.json().catch(() => ({}));
      if (!signatureResponse.ok) throw new Error(signatureData.error || "Could not authorize the image upload.");

      const cloudinaryForm = new FormData();
      cloudinaryForm.append("file", file);
      cloudinaryForm.append("api_key", signatureData.apiKey);
      cloudinaryForm.append("timestamp", String(signatureData.timestamp));
      cloudinaryForm.append("folder", signatureData.folder);
      cloudinaryForm.append("public_id", signatureData.publicId);
      cloudinaryForm.append("allowed_formats", signatureData.allowedFormats);
      cloudinaryForm.append("signature", signatureData.signature);

      const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signatureData.cloudName)}/image/upload`, {
        method: "POST",
        body: cloudinaryForm,
      });
      const uploadResult = await uploadResponse.json().catch(() => ({}));
      if (!uploadResponse.ok) throw new Error(uploadResult.error?.message || "Cloudinary could not upload this image.");
      if (typeof uploadResult.secure_url !== "string" || !uploadResult.public_id?.startsWith("shantymac/")) {
        throw new Error("Cloudinary returned an unexpected image location.");
      }
      setForm((current) => ({ ...current, image: uploadResult.secure_url }));
      setImageNotice("");
    } catch (cause) {
      reportError(cause);
    } finally {
      setIsImageUploading(false);
      input.value = "";
    }
  };

  const uploadAdditionalImages = async (files: FileList | null, input: HTMLInputElement) => {
    if (!files || files.length === 0) return;
    clearError();
    setIsAdditionalImagesUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size < 1 || file.size > 10 * 1024 * 1024) throw new Error("Choose images smaller than 10 MB.");
        const signatureResponse = await fetch("/api/admin/products/upload-signature", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType: file.type, size: file.size }),
        });
        const signatureData = await signatureResponse.json().catch(() => ({}));
        if (!signatureResponse.ok) throw new Error(signatureData.error || "Could not authorize the image upload.");
        const cloudinaryForm = new FormData();
        cloudinaryForm.append("file", file);
        cloudinaryForm.append("api_key", signatureData.apiKey);
        cloudinaryForm.append("timestamp", String(signatureData.timestamp));
        cloudinaryForm.append("folder", signatureData.folder);
        cloudinaryForm.append("public_id", signatureData.publicId);
        cloudinaryForm.append("allowed_formats", signatureData.allowedFormats);
        cloudinaryForm.append("signature", signatureData.signature);
        const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signatureData.cloudName)}/image/upload`, { method: "POST", body: cloudinaryForm });
        const uploadResult = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok) throw new Error(uploadResult.error?.message || "Cloudinary could not upload this image.");
        if (typeof uploadResult.secure_url !== "string" || !uploadResult.public_id?.startsWith("shantymac/")) throw new Error("Cloudinary returned an unexpected image location.");
        uploadedUrls.push(uploadResult.secure_url);
      }
      setForm((current) => ({ ...current, images: [...(current.images ?? []), ...uploadedUrls] }));
      setImageNotice("");
    } catch (cause) {
      reportError(cause);
    } finally {
      setIsAdditionalImagesUploading(false);
      input.value = "";
    }
  };

  const removeAdditionalImage = (imageUrl: string) => {
    setForm((current) => ({ ...current, images: (current.images ?? []).filter((url) => url !== imageUrl) }));
  };

  const uploadVideos = async (files: FileList | null, input: HTMLInputElement) => {
    if (!files || files.length === 0) return;
    clearError();
    setIsVideosUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size < 1 || file.size > 50 * 1024 * 1024) throw new Error("Choose videos smaller than 50 MB.");
        const signatureResponse = await fetch("/api/admin/products/upload-video-signature", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType: file.type, size: file.size }),
        });
        const signatureData = await signatureResponse.json().catch(() => ({}));
        if (!signatureResponse.ok) throw new Error(signatureData.error || "Could not authorize the video upload.");
        const cloudinaryForm = new FormData();
        cloudinaryForm.append("file", file);
        cloudinaryForm.append("api_key", signatureData.apiKey);
        cloudinaryForm.append("timestamp", String(signatureData.timestamp));
        cloudinaryForm.append("folder", signatureData.folder);
        cloudinaryForm.append("public_id", signatureData.publicId);
        cloudinaryForm.append("allowed_formats", signatureData.allowedFormats);
        cloudinaryForm.append("signature", signatureData.signature);
        const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signatureData.cloudName)}/video/upload`, { method: "POST", body: cloudinaryForm });
        const uploadResult = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok) throw new Error(uploadResult.error?.message || "Cloudinary could not upload this video.");
        if (typeof uploadResult.secure_url !== "string" || !uploadResult.public_id?.startsWith("shantymac/")) throw new Error("Cloudinary returned an unexpected video location.");
        uploadedUrls.push(uploadResult.secure_url);
      }
      setForm((current) => ({ ...current, videos: [...(current.videos ?? []), ...uploadedUrls] }));
      setImageNotice("");
    } catch (cause) {
      reportError(cause);
    } finally {
      setIsVideosUploading(false);
      input.value = "";
    }
  };

  const removeVideo = (videoUrl: string) => {
    setForm((current) => ({ ...current, videos: (current.videos ?? []).filter((url) => url !== videoUrl) }));
  };

  const uploadColorImage = async (color: string, file: File | undefined, input: HTMLInputElement) => {
    if (!file) return;
    clearError();
    setIsColorImageUploading(true);
    try {
      if (file.size < 1 || file.size > 10 * 1024 * 1024) throw new Error("Choose an image smaller than 10 MB.");
      const signatureResponse = await fetch("/api/admin/products/upload-signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, size: file.size }),
      });
      const signatureData = await signatureResponse.json().catch(() => ({}));
      if (!signatureResponse.ok) throw new Error(signatureData.error || "Could not authorize the image upload.");
      const cloudinaryForm = new FormData();
      cloudinaryForm.append("file", file);
      cloudinaryForm.append("api_key", signatureData.apiKey);
      cloudinaryForm.append("timestamp", String(signatureData.timestamp));
      cloudinaryForm.append("folder", signatureData.folder);
      cloudinaryForm.append("public_id", signatureData.publicId);
      cloudinaryForm.append("allowed_formats", signatureData.allowedFormats);
      cloudinaryForm.append("signature", signatureData.signature);
      const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signatureData.cloudName)}/image/upload`, { method: "POST", body: cloudinaryForm });
      const uploadResult = await uploadResponse.json().catch(() => ({}));
      if (!uploadResponse.ok) throw new Error(uploadResult.error?.message || "Cloudinary could not upload this image.");
      if (typeof uploadResult.secure_url !== "string" || !uploadResult.public_id?.startsWith("shantymac/")) throw new Error("Cloudinary returned an unexpected image location.");
      setForm((current) => ({ ...current, colorImages: { ...(current.colorImages ?? {}), [color]: uploadResult.secure_url } }));
    } catch (cause) {
      reportError(cause);
    } finally {
      setIsColorImageUploading(false);
      input.value = "";
    }
  };

  const removeColorImage = (color: string) => {
    setForm((current) => {
      const next = { ...(current.colorImages ?? {}) };
      delete next[color];
      return { ...current, colorImages: next };
    });
  };

  const handleDelete = (id: number) => {
    startTransition(async () => {
      try {
        await deleteProduct(id);
        setDeleteId(null);
        refresh();
      } catch (e: unknown) {
        reportError(e);
      }
    });
  };

  const field = (key: keyof ProductInput, label: string, type = "text", listId?: string) => (
    <div>
      <label className="admin-kicker mb-1 block" htmlFor={`product-${key}`}>{label}</label>
      {type === "textarea" ? (
        <textarea
          id={`product-${key}`}
          value={form[key] as string}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          rows={3}
          className="admin-textarea"
        />
      ) : type === "checkbox" ? (
        <input
          type="checkbox"
          checked={form[key] as boolean}
          onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
          className="w-4 h-4 accent-pink-500"
        />
      ) : (
        <input
          id={`product-${key}`}
          type={type}
          min={type === "number" ? 0 : undefined}
          step={type === "number" ? 1 : undefined}
          value={type === "number" ? numericDrafts[key as "price" | "quantity"] : form[key] as string}
          onChange={(e) => type === "number"
            ? setNumericDrafts({ ...numericDrafts, [key as "price" | "quantity"]: e.target.value })
            : setForm({ ...form, [key]: e.target.value })}
          className="admin-field"
          list={listId}
        />
      )}
    </div>
  );

  const checkboxField = (key: "featured" | "bestseller", label: string) => (
    <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
      <input
        type="checkbox"
        checked={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
        className="h-4 w-4 accent-pink-500"
      />
      {label}
    </label>
  );

  return (
    <div className="admin-page">
      {/* Header */}
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Products</h1>
          <p className="admin-page-copy">{products.length} items in catalogue</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/dashboard/categories" className="admin-button-secondary">Manage Categories</Link>
          <button type="button" onClick={handleExport} className="admin-button-secondary">
            <Download size={16} /> Export CSV
          </button>
          <button type="button" onClick={() => importInput.current?.click()} className="admin-button-secondary" disabled={isPending}>
            <FileUp size={16} /> Import CSV
          </button>
          <input ref={importInput} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void handleImportFile(e.target.files?.[0])} />
          <button onClick={openAdd} disabled={isPending || isImageUploading} className="admin-button-primary disabled:opacity-60">
            <Plus size={16} /> Add Product
          </button>
        </div>
      </div>

      {importMessage && <div className="admin-banner-success">{importMessage}</div>}
      <p className="mb-4 text-xs text-slate-500">CSV import updates products with a matching ID and adds rows with a blank or unknown ID. Export includes the full catalogue.</p>

      {error && <div role="alert" className="admin-banner-error flex flex-wrap items-center justify-between gap-3"><span>{error}</span>{requiresReload && <button type="button" onClick={() => window.location.reload()} className="shrink-0 font-semibold underline underline-offset-2">Reload page</button>}</div>}

      {/* Form Panel */}
      {(adding || editing) && (
        <div ref={formRef} className="admin-panel admin-panel-body">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-800">{editing ? "Edit Product" : "New Product"}</h2>
            <button onClick={closeForm} disabled={isImageUploading} className="admin-button-ghost p-2 disabled:opacity-40"><X size={18} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field("name", "Name")}
            <div>
              <label className="admin-kicker mb-1 block" htmlFor="product-category">Category</label>
              {categoryManagementConfigured ? (
                <select id="product-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="admin-select">
                  {!form.category && <option value="">Choose a category</option>}
                  {categoryOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              ) : (
                <>
                  <input id="product-category" type="text" list="product-category-options" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="admin-field" placeholder="Enter a category" />
                  <datalist id="product-category-options">{categoryOptions.map((name) => <option key={name} value={name} />)}</datalist>
                  <p className="mt-1 text-xs text-amber-700">Category setup is pending. You can still enter a new category here; the migration will preserve it.</p>
                </>
              )}
              {categoryManagementConfigured && categoryOptions.length === 0 && <Link href="/admin/dashboard/categories" className="mt-1 inline-block text-xs text-purple-700 underline">Create a category first</Link>}
            </div>
            {field("price", "Price (JMD)", "number")}
            {field("quantity", "Quantity", "number")}
            <div>
              <label className="admin-kicker mb-1 block" htmlFor="product-colors">Available Colors</label>
              <textarea
                id="product-colors"
                value={colorDraft}
                onChange={(e) => setColorDraft(e.target.value)}
                rows={3}
                placeholder={"Black\nRose\nLavender"}
                className="admin-textarea"
              />
              <p className="mt-1 text-xs text-slate-500">Enter one option per line or separate options with commas. Up to 20 colors; leave blank if there are no color options.</p>
            </div>
            <div className="sm:col-span-2">
              <label className="admin-kicker mb-1 block" htmlFor="product-image-file">Product image</label>
              <input
                id="product-image-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={isPending || isImageUploading}
                onChange={(event) => void uploadProductImage(event.target.files?.[0], event.currentTarget)}
                className="admin-field"
              />
              <p className="mt-1 text-xs text-slate-500">Choose a JPEG, PNG, WebP, or AVIF file up to 10 MB. Uploads are stored in Cloudinary under <code>shantymac</code>.</p>
              {isImageUploading && <p role="status" className="mt-2 text-xs font-medium text-purple-700">Uploading image to Cloudinary…</p>}
              {form.image && (/^https:\/\//i.test(form.image) || /^\/products\/[a-z0-9._-]+\.(?:jpe?g|png|webp|avif)$/i.test(form.image)) && (
                <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2">
                  <div className="relative h-14 w-14 overflow-hidden rounded-lg bg-slate-100">
                    <Image src={absoluteImageUrl(form.image)} alt="Product preview" fill unoptimized className="object-cover" />
                  </div>
                  <p className="min-w-0 truncate text-xs text-slate-500">{form.image}</p>
                  <button
                    type="button"
                    onClick={removeProductImage}
                    disabled={isPending || isImageUploading}
                    aria-label="Remove product image"
                    title="Remove product image"
                    className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    {isPending ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    Remove image
                  </button>
                </div>
              )}
              {imageNotice && <p role="status" className="mt-2 text-xs text-slate-600">{imageNotice}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="admin-kicker mb-1 block" htmlFor="product-additional-images">Additional product images</label>
              <input
                id="product-additional-images"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                disabled={isPending || isAdditionalImagesUploading}
                onChange={(event) => void uploadAdditionalImages(event.target.files, event.currentTarget)}
                className="admin-field"
              />
              <p className="mt-1 text-xs text-slate-500">Upload up to 12 extra images. They appear as a gallery on the product page.</p>
              {isAdditionalImagesUploading && <p role="status" className="mt-2 text-xs font-medium text-purple-700">Uploading images to Cloudinary…</p>}
              {(form.images ?? []).length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(form.images ?? []).map((imageUrl) => (
                    <div key={imageUrl} className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                      <div className="relative h-20 w-full overflow-hidden rounded-lg bg-slate-100">
                        <Image src={absoluteImageUrl(imageUrl)} alt="Additional product image" fill unoptimized className="object-cover" />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAdditionalImage(imageUrl)}
                        disabled={isPending || isAdditionalImagesUploading}
                        className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {parseColorOptions(colorDraft).length > 0 && (
              <div className="sm:col-span-2">
                <p className="admin-kicker mb-2 block">Color images</p>
                <p className="mb-3 text-xs text-slate-500">Upload an image for each color option.</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {parseColorOptions(colorDraft).map((color) => {
                    const imageUrl = form.colorImages?.[color];
                    return (
                      <div key={color} className="rounded-xl border border-slate-200 bg-white p-3">
                        <p className="mb-2 text-sm font-medium text-slate-700">{color}</p>
                        {imageUrl ? (
                          <div className="mb-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                            <img src={imageUrl} alt={`${color} product`} className="h-24 w-full object-cover" />
                          </div>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
                          <label className="inline-flex cursor-pointer items-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              className="hidden"
                              disabled={isPending || isColorImageUploading}
                              onChange={(event) => void uploadColorImage(color, event.target.files?.[0], event.currentTarget)}
                            />
                            {isColorImageUploading ? "Uploading…" : imageUrl ? "Replace" : "Upload"}
                          </label>
                          {imageUrl && (
                            <button
                              type="button"
                              onClick={() => removeColorImage(color)}
                              disabled={isPending || isColorImageUploading}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                            >
                              <Trash2 size={14} /> Remove
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="admin-kicker mb-1 block" htmlFor="product-videos">Product videos</label>
              <input
                id="product-videos"
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/ogg"
                multiple
                disabled={isPending || isVideosUploading}
                onChange={(event) => void uploadVideos(event.target.files, event.currentTarget)}
                className="admin-field"
              />
              <p className="mt-1 text-xs text-slate-500">Upload up to 5 videos. They appear on the product page.</p>
              {isVideosUploading && <p role="status" className="mt-2 text-xs font-medium text-purple-700">Uploading videos to Cloudinary…</p>}
              {(form.videos ?? []).length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(form.videos ?? []).map((videoUrl) => (
                    <div key={videoUrl} className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                      <video src={videoUrl} className="h-32 w-full rounded-lg bg-slate-100 object-cover" muted />
                      <button
                        type="button"
                        onClick={() => removeVideo(videoUrl)}
                        disabled={isPending || isVideosUploading}
                        className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {field("imageAlt", "Image Alt Text", "text")}
            <div className="col-span-full">{field("description", "Description", "textarea")}</div>
            <div className="col-span-full flex flex-wrap items-center gap-3">
              {checkboxField("featured", "Featured")}
              {checkboxField("bestseller", "Bestseller")}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={closeForm} disabled={isImageUploading} className="admin-button-secondary disabled:opacity-60">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isPending || isImageUploading || isVideosUploading || isColorImageUploading || !form.image || requiresReload}
              className="admin-button-primary disabled:opacity-60"
            >
              {isPending || isImageUploading || isVideosUploading || isColorImageUploading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {isImageUploading ? "Uploading Image" : isVideosUploading ? "Uploading Video" : isColorImageUploading ? "Uploading Image" : editing ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="admin-panel overflow-hidden">
        <div className="flex flex-wrap gap-3 border-b border-slate-100 px-5 py-4">
          <input
            type="search"
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="admin-field max-w-xs"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="admin-select"
          >
            <option value="">All categories</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="admin-table-wrap">
        <table className="admin-table text-sm">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Available Colors</th>
              <th>Price</th>
              <th>Qty</th>
              <th>Flags</th>
              <th className="w-24">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products
              .filter((p) =>
                (!search || p.name.toLowerCase().includes(search.toLowerCase()) || p.description?.toLowerCase().includes(search.toLowerCase())) &&
                (!categoryFilter || p.category === categoryFilter)
              )
              .map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      <Image src={absoluteImageUrl(p.image)} alt={p.name} fill unoptimized className="object-cover" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800">{p.name}</p>
                      <p className="mt-0.5 max-w-50 truncate text-xs text-slate-400">{p.description}</p>
                    </div>
                  </div>
                </td>
                <td>
                  <span className="admin-badge admin-badge-purple">{p.category}</span>
                </td>
                <td>{p.colors.length ? p.colors.join(", ") : <span className="text-slate-400">—</span>}</td>
                <td className="font-semibold text-slate-800">JMD {p.price}</td>
                <td>{p.quantity}</td>
                <td>
                  <div className="flex gap-1 flex-wrap">
                    {p.featured && <span className="admin-badge admin-badge-pink">Featured</span>}
                    {p.bestseller && <span className="admin-badge admin-badge-amber">Bestseller</span>}
                  </div>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEdit(p)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-purple-50 hover:text-purple-600"
                    >
                      <Pencil size={15} />
                    </button>
                    {deleteId === p.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(p.id)}
                          disabled={isPending}
                          aria-label={`Delete ${p.name} and remove its unused Cloudinary image`}
                          title="Delete product and remove its image from Cloudinary if no other product uses it"
                          className="rounded-lg p-1.5 text-red-500 transition hover:bg-red-50"
                        >
                          {isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                        </button>
                        <button onClick={() => setDeleteId(null)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100">
                          <X size={15} />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeleteId(p.id)}
                        aria-label={`Delete ${p.name}`}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {products.length === 0 && (
          <p className="py-12 text-center text-sm text-slate-400">No products yet. Add one above.</p>
        )}
      </div>

    </div>
  );
}
