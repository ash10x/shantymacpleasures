"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Images, Loader2, Pencil, Plus, Trash2, Video, X } from "lucide-react";
import { createGalleryItem, deleteGalleryItem, updateGalleryItem, type GalleryMediaInput } from "@/server/actions/galleryMedia";
import { galleryCategories, type GalleryItem } from "@/app/gallery/galleryData";

const categories = galleryCategories.filter((category) => category !== "All");
const blank: GalleryMediaInput = {
  imageUrl: "", thumbnailUrl: "", mediaType: "image", category: categories[0], title: "", description: "", alt: "", featured: false, order: 1, shape: "portrait",
};

function message(error: unknown) { return error instanceof Error ? error.message : "Unable to save this gallery item."; }

export default function GalleryManager({ items, configured }: { items: GalleryItem[]; configured: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<GalleryMediaInput>(blank);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isPending, startTransition] = useTransition();

  const openAdd = () => { setForm({ ...blank, order: items.length + 1 }); setEditing(null); setAdding(true); setError(""); setNotice(""); };
  const openEdit = (item: GalleryItem) => {
    setForm({ ...item, thumbnailUrl: item.thumbnailUrl ?? "" });
    setEditing(item);
    setAdding(false);
    setError("");
    setNotice("");
  };
  const closeForm = () => { setAdding(false); setEditing(null); };
  const save = () => {
    setError(""); setNotice("");
    startTransition(async () => {
      try {
        if (editing) await updateGalleryItem(editing.id, form);
        else await createGalleryItem(form);
        closeForm(); setNotice(editing ? "Gallery item updated." : "Gallery item added."); router.refresh();
      } catch (caught) { setError(message(caught)); }
    });
  };
  const remove = (id: string) => {
    startTransition(async () => {
      try { await deleteGalleryItem(id); setPendingDelete(null); setNotice("Gallery item removed."); router.refresh(); }
      catch (caught) { setError(message(caught)); }
    });
  };
  const field = (key: keyof GalleryMediaInput, label: string, type = "text", hint?: string) => <div>
    <label className="admin-kicker mb-1 block" htmlFor={`gallery-${key}`}>{label}</label>
    <input id={`gallery-${key}`} type={type} value={form[key] as string | number} onChange={(event) => setForm({ ...form, [key]: type === "number" ? Number(event.target.value) : event.target.value })} className="admin-field" />
    {hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}
  </div>;

  return <div className="admin-page">
    <div className="admin-page-header"><div><h1 className="admin-page-title">Gallery</h1><p className="admin-page-copy">Manage the images and videos shown on your public gallery and homepage.</p></div>{configured && <button type="button" onClick={openAdd} className="admin-button-primary"><Plus size={16} /> Add media</button>}</div>
    {!configured && <div className="admin-banner-error"><strong>Gallery storage needs setup.</strong> Apply <code>drizzle/migrations/0005_gallery_media.sql</code> to your database to enable adding, editing, and removing media. The existing gallery is shown below as a preview until then.</div>}
    {error && <div className="admin-banner-error">{error}</div>}
    {notice && <div className="admin-banner-success">{notice}</div>}

    {(adding || editing) && <section className="admin-panel admin-panel-body">
      <div className="mb-6 flex items-center justify-between"><div><h2 className="text-base font-semibold text-slate-800">{editing ? "Edit gallery media" : "Add gallery media"}</h2><p className="mt-1 text-xs text-slate-500">Add a public HTTPS image or a hosted video link.</p></div><button type="button" onClick={closeForm} className="admin-button-ghost p-2" aria-label="Close form"><X size={18} /></button></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div><label className="admin-kicker mb-1 block" htmlFor="gallery-media-type">Media type</label><select id="gallery-media-type" className="admin-select" value={form.mediaType} onChange={(event) => setForm({ ...form, mediaType: event.target.value as GalleryMediaInput["mediaType"] })}><option value="image">Image</option><option value="video">Video</option></select></div>
        <div><label className="admin-kicker mb-1 block" htmlFor="gallery-category">Category</label><select id="gallery-category" className="admin-select" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as GalleryMediaInput["category"] })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
        {field("imageUrl", form.mediaType === "video" ? "Video URL" : "Image URL", "url", form.mediaType === "video" ? "Paste a YouTube or Vimeo share link, or a public MP4/WebM/Ogg URL. Uploading video files requires a hosted media URL." : "Paste a public HTTPS image URL or a local /images, /products, or /gallery asset path.")}
        {field("thumbnailUrl", "Thumbnail URL (optional)", "url", form.mediaType === "video" ? "Recommended for video previews. YouTube thumbnails can use https://img.youtube.com/vi/VIDEO_ID/hqdefault.jpg" : "Optional alternate preview image.")}
        {field("title", "Title")}
        {field("order", "Display order", "number", "Lower numbers appear first.")}
        <div className="sm:col-span-2"><label className="admin-kicker mb-1 block" htmlFor="gallery-description">Description / caption</label><textarea id="gallery-description" rows={3} maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="admin-textarea" /></div>
        {form.mediaType === "image" && field("alt", "Image alt text", "text", "Describe what the image shows for screen readers and search engines.")}
        <div><label className="admin-kicker mb-1 block" htmlFor="gallery-shape">Tile shape</label><select id="gallery-shape" className="admin-select" value={form.shape} onChange={(event) => setForm({ ...form, shape: event.target.value as GalleryMediaInput["shape"] })}><option value="portrait">Portrait</option><option value="landscape">Landscape</option><option value="square">Square</option></select></div>
        <label className="flex min-h-11 items-center gap-2 self-end rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"><input type="checkbox" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} className="h-4 w-4 accent-pink-500" />Feature on homepage</label>
      </div>
      <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={closeForm} className="admin-button-secondary">Cancel</button><button type="button" onClick={save} disabled={isPending} className="admin-button-primary disabled:opacity-60">{isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}{editing ? "Save changes" : "Add to gallery"}</button></div>
    </section>}

    <div className="admin-panel overflow-hidden"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-700">Gallery items</h2><span className="text-xs text-slate-500">{items.length} total · {items.filter((item) => item.featured).length} featured</span></div>
      {items.length === 0 ? <div className="flex flex-col items-center gap-3 py-16 text-slate-400"><Images size={32} /><p className="text-sm">No media yet. Add your first image or video.</p></div> : <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="relative aspect-[4/3] bg-[#f3eff3]">{item.mediaType === "image" || item.thumbnailUrl ? <Image src={item.thumbnailUrl || item.imageUrl} alt={item.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1200px) 50vw, 33vw" unoptimized={/^https?:\/\//i.test(item.thumbnailUrl || item.imageUrl)} className="object-cover" /> : <div className="flex h-full items-center justify-center text-slate-400"><Video size={34} /></div>}{item.mediaType === "video" && <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-2.5 py-1 text-xs text-white">Video</span>}{item.featured && <span className="absolute right-3 top-3 rounded-full bg-[#76227e] px-2.5 py-1 text-xs font-semibold text-white">Homepage</span>}</div>
          <div className="p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.category} · Order {item.order}</p></div><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] uppercase tracking-wider text-slate-500">{item.shape}</span></div>{item.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{item.description}</p>}<p className="mt-2 truncate text-[11px] text-slate-400">{item.imageUrl}</p>
            {configured && <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">{pendingDelete === item.id ? <><button type="button" onClick={() => remove(item.id)} disabled={isPending} className="admin-button-danger">{isPending ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Confirm remove</button><button type="button" onClick={() => setPendingDelete(null)} className="admin-button-secondary">Cancel</button></> : <><button type="button" onClick={() => openEdit(item)} className="admin-button-secondary"><Pencil size={14} /> Edit</button><button type="button" onClick={() => { setError(""); setPendingDelete(item.id); }} className="admin-button-ghost text-red-500 hover:bg-red-50"><Trash2 size={14} /> Remove</button></>}</div>}
          </div>
        </article>)}
      </div>}
    </div>
  </div>;
}
