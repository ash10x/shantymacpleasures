"use server";

import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { galleryCategories, galleryItems, type GalleryItem } from "@/app/gallery/galleryData";
import db from "@/server/index";
import { galleryMedia } from "@/server/schema";
import { getAdminSession } from "@/server/lib/adminSession";
import { writeAuditLog } from "@/server/lib/audit";

const shapes = ["portrait", "landscape", "square"] as const;
const mediaTypes = ["image", "video"] as const;

export type GalleryMediaInput = Omit<GalleryItem, "id">;

function missingGalleryTable(error: unknown) {
  const value = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  return (value.code ?? value.cause?.code) === "42P01" && /gallery_media/i.test(`${value.message ?? ""} ${value.cause?.message ?? ""}`);
}

function asGalleryItem(row: typeof galleryMedia.$inferSelect): GalleryItem {
  return {
    id: row.id,
    imageUrl: row.mediaUrl,
    ...(row.thumbnailUrl ? { thumbnailUrl: row.thumbnailUrl } : {}),
    mediaType: row.mediaType as GalleryItem["mediaType"],
    category: row.category as GalleryItem["category"],
    title: row.title,
    description: row.description,
    alt: row.alt,
    featured: row.featured,
    order: row.displayOrder,
    shape: row.shape as GalleryItem["shape"],
  };
}

function validateMediaUrl(value: unknown, label: string, mediaType?: GalleryItem["mediaType"]) {
  if (typeof value !== "string" || !value.trim() || value.length > 2048 || value !== value.trim()) {
    throw new Error(`${label} is required and must be no longer than 2,048 characters.`);
  }
  if (value.startsWith("/")) {
    if (mediaType === "video" || !/^\/(?:images|products|gallery)\/[a-z0-9._/-]+\.(?:jpe?g|png|webp|avif)$/i.test(value) || value.includes("..")) {
      throw new Error(`${label} must be an HTTPS URL or a local image asset path.`);
    }
    return value;
  }
  let url: URL;
  try { url = new URL(value); } catch { throw new Error(`${label} must be a valid HTTPS URL.`); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error(`${label} must use a public HTTPS URL.`);
  if (mediaType === "video") {
    const isVideoHost = ["youtube.com", "www.youtube.com", "youtu.be", "www.youtu.be", "vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(url.hostname.toLowerCase());
    const isVideoFile = /\.(?:mp4|webm|ogg)$/i.test(url.pathname);
    if (!isVideoHost && !isVideoFile) throw new Error("Video URL must be from YouTube, Vimeo, or point to an MP4, WebM, or Ogg video.");
  }
  return value;
}

function validateInput(input: GalleryMediaInput) {
  if (!input || typeof input !== "object") throw new Error("Gallery item details are required.");
  if (!(mediaTypes as readonly string[]).includes(input.mediaType)) throw new Error("Choose image or video media.");
  if (!(galleryCategories as readonly string[]).includes(input.category)) throw new Error("Choose a valid gallery category.");
  if (typeof input.title !== "string" || !input.title.trim() || input.title.length > 160) throw new Error("Title must be between 1 and 160 characters.");
  if (typeof input.description !== "string" || input.description.length > 500) throw new Error("Description must be no longer than 500 characters.");
  if (typeof input.alt !== "string" || input.alt.length > 255 || (input.mediaType === "image" && !input.alt.trim())) throw new Error("Image alt text is required and must be no longer than 255 characters.");
  if (typeof input.featured !== "boolean") throw new Error("Featured must be true or false.");
  if (!Number.isSafeInteger(input.order) || input.order < 0 || input.order > 100000) throw new Error("Display order must be a whole number from 0 to 100,000.");
  if (!(shapes as readonly string[]).includes(input.shape)) throw new Error("Choose a valid image layout shape.");
  const mediaUrl = validateMediaUrl(input.imageUrl, "Media URL", input.mediaType);
  const thumbnailUrl = input.thumbnailUrl ? validateMediaUrl(input.thumbnailUrl, "Thumbnail URL", "image") : null;
  return {
    mediaType: input.mediaType,
    mediaUrl,
    thumbnailUrl,
    category: input.category,
    title: input.title.trim(),
    description: input.description.trim(),
    alt: input.alt.trim(),
    featured: input.featured,
    displayOrder: input.order,
    shape: input.shape,
  };
}

async function readGallery() {
  try {
    const rows = await db.select().from(galleryMedia).orderBy(asc(galleryMedia.displayOrder), asc(galleryMedia.createdAt));
    return { items: rows.map(asGalleryItem), configured: true };
  } catch (error) {
    if (!missingGalleryTable(error)) throw error;
    return { items: [...galleryItems].sort((a, b) => a.order - b.order), configured: false };
  }
}

export async function getGalleryItems(): Promise<GalleryItem[]> {
  return (await readGallery()).items;
}

export async function getGalleryAdminData() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  return readGallery();
}

export async function createGalleryItem(input: GalleryMediaInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const values = validateInput(input);
  const [created] = await db.insert(galleryMedia).values({ id: randomUUID(), ...values }).returning();
  await writeAuditLog("CREATE_GALLERY_MEDIA", "gallery_media", undefined, `Added ${input.mediaType}: ${input.title.trim()}`, session.id);
  return asGalleryItem(created);
}

export async function updateGalleryItem(id: string, input: GalleryMediaInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/i.test(id)) throw new Error("Invalid gallery item id.");
  const values = validateInput(input);
  const [updated] = await db.update(galleryMedia).set({ ...values, updatedAt: new Date() }).where(eq(galleryMedia.id, id)).returning();
  if (!updated) throw new Error("Gallery item not found.");
  await writeAuditLog("UPDATE_GALLERY_MEDIA", "gallery_media", undefined, `Updated ${input.mediaType}: ${input.title.trim()}`, session.id);
  return asGalleryItem(updated);
}

export async function deleteGalleryItem(id: string) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/i.test(id)) throw new Error("Invalid gallery item id.");
  const [deleted] = await db.delete(galleryMedia).where(eq(galleryMedia.id, id)).returning({ title: galleryMedia.title });
  if (!deleted) throw new Error("Gallery item not found.");
  await writeAuditLog("DELETE_GALLERY_MEDIA", "gallery_media", undefined, `Removed: ${deleted.title}`, session.id);
}
