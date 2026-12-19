"use server";

import db from "../index";
import { orders, products } from "../schema";
import { eq } from "drizzle-orm";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";
import { deleteManagedProductImage, getManagedProductImagePublicId, deleteManagedProductVideo, getManagedProductVideoPublicId } from "../lib/cloudinary";

const DB_INTEGER_MAX = 2_147_483_647;
const EDITABLE_PRODUCT_FIELDS = ["name", "price", "quantity", "description", "image", "imageAlt", "images", "videos", "colorImages", "category", "colors", "featured", "bestseller"] as const;

/** Clean up replaced/deleted assets only after no product row references them. */
async function deleteImageIfUnused(imageUrl: string, productId: number, adminId: number) {
  const publicId = getManagedProductImagePublicId(imageUrl);
  if (!publicId) return;
  try {
    const references = await db.select({ image: products.image, images: products.images }).from(products);
    if (references.some((reference) => getManagedProductImagePublicId(reference.image) === publicId || (reference.images ?? []).some((imageUrl) => getManagedProductImagePublicId(imageUrl) === publicId))) return;
    await deleteManagedProductImage(publicId);
  } catch (error) {
    const details = error instanceof Error ? error.message : "Unknown Cloudinary error";
    try {
      await writeAuditLog("DELETE_PRODUCT_IMAGE_FAILED", "product", productId, `Cloudinary cleanup failed: ${details}`, adminId);
    } catch {
      // Cleanup is best effort and must not make a committed product change appear to fail.
    }
  }
}

function pickProductFields(input: Partial<ProductInput>): Partial<ProductInput> {
  return Object.fromEntries(EDITABLE_PRODUCT_FIELDS
    .filter((field) => Object.hasOwn(input, field))
    .map((field) => [field, input[field]])) as Partial<ProductInput>;
}

function validateProduct(input: Partial<ProductInput>, partial = false) {
  const required = ["name", "price", "quantity", "description", "image", "category", "colors", "featured", "bestseller"] as const;
  if (!partial && required.some((key) => input[key] === undefined)) throw new Error("All required product fields must be provided");
  if (input.name !== undefined && (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 255)) throw new Error("Product name must be 1–255 characters");
  if (input.price !== undefined && (!Number.isSafeInteger(input.price) || input.price < 0 || input.price > DB_INTEGER_MAX)) throw new Error("Price must be a valid non-negative whole JMD amount");
  if (input.quantity !== undefined && (!Number.isSafeInteger(input.quantity) || input.quantity < 0 || input.quantity > DB_INTEGER_MAX)) throw new Error("Quantity must be a valid non-negative whole number");
  for (const [key, max] of [["description", 255], ["imageAlt", 255], ["category", 255]] as const) {
    const value = input[key];
    if (value !== undefined && (typeof value !== "string" || value.length > max || (key !== "imageAlt" && !value.trim()))) throw new Error(`${key} is invalid`);
  }
  if (input.image !== undefined) {
    if (typeof input.image !== "string" || input.image.length > 2048 || input.image !== input.image.trim()) throw new Error("Image must be a valid HTTPS URL or a local product asset path");
    if (!/^\/products\/[a-z0-9._-]+\.(?:jpe?g|png|webp|avif)$/i.test(input.image)) {
      try {
        const imageUrl = new URL(input.image);
        if (imageUrl.protocol !== "https:" || !imageUrl.hostname || imageUrl.username || imageUrl.password) throw new Error();
      } catch {
        throw new Error("Image must be a valid HTTPS URL or a local product asset path");
      }
    }
  }
  if (input.colors !== undefined && (!Array.isArray(input.colors) || input.colors.length > 20 || input.colors.some((color) => typeof color !== "string" || !color.trim() || color.trim().length > 80) || new Set(input.colors.map((color) => color.trim().toLocaleLowerCase())).size !== input.colors.length)) throw new Error("Colors must be a list of up to 20 unique names, each 1–80 characters");
  if (input.images !== undefined) {
    if (!Array.isArray(input.images) || input.images.length > 12) throw new Error("Images must be a list of up to 12 image URLs");
    for (const imageUrl of input.images) {
      if (typeof imageUrl !== "string" || imageUrl !== imageUrl.trim() || imageUrl.length > 2048) throw new Error("Image must be a valid HTTPS URL or a local product asset path");
      if (!/^\/products\/[a-z0-9._-]+\.(?:jpe?g|png|webp|avif)$/i.test(imageUrl)) {
        try {
          const parsed = new URL(imageUrl);
          if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) throw new Error();
        } catch {
          throw new Error("Image must be a valid HTTPS URL or a local product asset path");
        }
      }
    }
    if (new Set(input.images.map((url) => url.trim())).size !== input.images.length) throw new Error("Images must be unique");
  }
  if (input.videos !== undefined) {
    if (!Array.isArray(input.videos) || input.videos.length > 5) throw new Error("Videos must be a list of up to 5 video URLs");
    for (const videoUrl of input.videos) {
      if (typeof videoUrl !== "string" || videoUrl !== videoUrl.trim() || videoUrl.length > 2048) throw new Error("Video must be a valid HTTPS URL or a local product asset path");
      if (!/^\/products\/[a-z0-9._-]+\.(?:mp4|webm|mov|ogg)$/i.test(videoUrl)) {
        try {
          const parsed = new URL(videoUrl);
          if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) throw new Error();
        } catch {
          throw new Error("Video must be a valid HTTPS URL or a local product asset path");
        }
      }
    }
    if (new Set(input.videos.map((url) => url.trim())).size !== input.videos.length) throw new Error("Videos must be unique");
  }
  if (input.colorImages !== undefined) {
    if (!input.colorImages || typeof input.colorImages !== "object" || Array.isArray(input.colorImages)) throw new Error("Color images must be an object");
    for (const [color, imageUrl] of Object.entries(input.colorImages)) {
      if (typeof color !== "string" || !color.trim() || color.trim().length > 80) throw new Error("Color name is invalid");
      if (typeof imageUrl !== "string" || imageUrl !== imageUrl.trim() || imageUrl.length > 2048) throw new Error("Color image must be a valid HTTPS URL or a local product asset path");
      if (!/^\/products\/[a-z0-9._-]+\.(?:jpe?g|png|webp|avif)$/i.test(imageUrl)) {
        try {
          const parsed = new URL(imageUrl);
          if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) throw new Error();
        } catch {
          throw new Error("Color image must be a valid HTTPS URL or a local product asset path");
        }
      }
    }
  }
  for (const key of ["featured", "bestseller"] as const) {
    if (input[key] !== undefined && typeof input[key] !== "boolean") throw new Error(`${key} must be true or false`);
  }
}

export type ProductInput = {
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

export async function createProduct(input: ProductInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!input || typeof input !== "object") throw new Error("Invalid product data");
  const editable = pickProductFields(input);
  if (Object.keys(editable).length !== EDITABLE_PRODUCT_FIELDS.length) throw new Error("All required product fields must be provided");
  const productInput = editable as ProductInput;
  validateProduct(productInput);

  const colorImages = Object.fromEntries(Object.entries(productInput.colorImages ?? {}).map(([color, url]) => [color.trim(), url.trim()]));
  const [product] = await db.insert(products).values({ ...productInput, name: productInput.name.trim(), category: productInput.category.trim(), image: productInput.image.trim(), colors: productInput.colors.map((color) => color.trim()), images: productInput.images.map((imageUrl) => imageUrl.trim()), videos: productInput.videos.map((videoUrl) => videoUrl.trim()), colorImages }).returning();
  await writeAuditLog("CREATE_PRODUCT", "product", product.id, `Created "${product.name}"`, session.id);
  return product;
}

/** Import inventory rows, updating matching IDs and creating rows with missing IDs. */
export async function importProducts(rows: Array<{ id?: number; product: ProductInput }>) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 1000) throw new Error("Import must contain between 1 and 1,000 products");

  // Validate the complete file before writing any rows.
  for (const row of rows) {
    if (!row || typeof row !== "object" || !row.product || typeof row.product !== "object") throw new Error("Invalid product row");
    if (row.id !== undefined && (!Number.isSafeInteger(row.id) || row.id < 1)) throw new Error("Product IDs must be positive whole numbers");
    const editable = pickProductFields(row.product);
    if (Object.keys(editable).length !== EDITABLE_PRODUCT_FIELDS.length) throw new Error("Each row must include every product field");
    validateProduct(editable);
  }

  let created = 0;
  let updated = 0;
  for (const row of rows) {
    const productInput = { ...row.product, name: row.product.name.trim(), category: row.product.category.trim(), image: row.product.image.trim(), colors: row.product.colors.map((color) => color.trim()), images: (row.product.images ?? []).map((imageUrl) => imageUrl.trim()), videos: (row.product.videos ?? []).map((videoUrl) => videoUrl.trim()), colorImages: Object.fromEntries(Object.entries(row.product.colorImages ?? {}).map(([color, url]) => [color.trim(), url.trim()])) };
    const [existing] = row.id === undefined
      ? []
      : await db.select({ id: products.id, image: products.image }).from(products).where(eq(products.id, row.id)).limit(1);

    if (existing) {
      const [product] = await db.update(products).set(productInput).where(eq(products.id, existing.id)).returning();
      await writeAuditLog("IMPORT_PRODUCT", "product", product.id, `Imported update for "${product.name}"`, session.id);
      if (product.image !== existing.image) await deleteImageIfUnused(existing.image, product.id, session.id);
      updated++;
    } else {
      const [product] = await db.insert(products).values(productInput).returning();
      await writeAuditLog("IMPORT_PRODUCT", "product", product.id, `Imported new product "${product.name}"`, session.id);
      created++;
    }
  }
  return { created, updated };
}

export async function updateProduct(id: number, input: Partial<ProductInput>) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid product id");
  if (!input || typeof input !== "object") throw new Error("Invalid product data");
  input = pickProductFields(input);
  validateProduct(input, true);
  if (Object.keys(input).length === 0) throw new Error("No product fields to update");

  const [before] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!before) throw new Error("Product not found");
  const colorImagesUpdate = input.colorImages !== undefined ? { colorImages: Object.fromEntries(Object.entries(input.colorImages).map(([color, url]) => [color.trim(), url.trim()])) } : {};
  const [product] = await db.update(products).set({ ...input, ...(input.name !== undefined ? { name: input.name.trim() } : {}), ...(input.category !== undefined ? { category: input.category.trim() } : {}), ...(input.image !== undefined ? { image: input.image.trim() } : {}), ...(input.colors !== undefined ? { colors: input.colors.map((color) => color.trim()) } : {}), ...(input.images !== undefined ? { images: input.images.map((imageUrl) => imageUrl.trim()) } : {}), ...(input.videos !== undefined ? { videos: input.videos.map((videoUrl) => videoUrl.trim()) } : {}), ...colorImagesUpdate }).where(eq(products.id, id)).returning();
  if (!product) throw new Error("Product not found");
  const changes: string[] = [];
  if (input.price !== undefined && input.price !== before.price) changes.push(`price JMD ${before.price} → ${input.price}`);
  if (input.quantity !== undefined && input.quantity !== before.quantity) changes.push(`stock ${before.quantity} → ${input.quantity}`);
  if (input.name !== undefined && input.name.trim() !== before.name) changes.push("name changed");
  if (input.category !== undefined && input.category.trim() !== before.category) changes.push("category changed");
  if (input.colors !== undefined && input.colors.join(",") !== before.colors.join(",")) changes.push("available colors changed");
  await writeAuditLog("UPDATE_PRODUCT", "product", product.id, changes.length ? changes.join("; ") : `Updated "${product.name}"`, session.id);
  if (input.image !== undefined && product.image !== before.image) await deleteImageIfUnused(before.image, product.id, session.id);
  if (input.images !== undefined) {
    const removedImages = before.images.filter((imageUrl) => !product.images.includes(imageUrl));
    for (const removedImage of removedImages) await deleteImageIfUnused(removedImage, product.id, session.id);
  }
  if (input.videos !== undefined) {
    const removedVideos = before.videos.filter((videoUrl) => !product.videos.includes(videoUrl));
    for (const removedVideo of removedVideos) {
      const publicId = getManagedProductVideoPublicId(removedVideo);
      if (publicId) {
        try { await deleteManagedProductVideo(publicId); } catch { /* best effort */ }
      }
    }
  }
  if (input.colorImages !== undefined) {
    const removedColorImages = Object.values(before.colorImages ?? {}).filter((url) => !Object.values(product.colorImages ?? {}).includes(url));
    for (const removedImage of removedColorImages) {
      const publicId = getManagedProductImagePublicId(removedImage);
      if (publicId) {
        try { await deleteManagedProductImage(publicId); } catch { /* best effort */ }
      }
    }
  }
  return product;
}

/** Delete an uploaded image that is not currently used by any product. */
export async function deleteUnusedProductImage(imageUrl: string) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (typeof imageUrl !== "string" || imageUrl.length > 2048) throw new Error("Invalid image URL");
  const publicId = getManagedProductImagePublicId(imageUrl);
  if (!publicId) throw new Error("Only images in the shantymac Cloudinary folder can be deleted here.");

  const references = await db.select({ image: products.image, images: products.images }).from(products);
  if (references.some((reference) => getManagedProductImagePublicId(reference.image) === publicId || (reference.images ?? []).some((imageUrl) => getManagedProductImagePublicId(imageUrl) === publicId))) {
    throw new Error("This image is still used by a product. Upload a replacement and save the product first.");
  }

  await deleteManagedProductImage(publicId);
  await writeAuditLog("DELETE_PRODUCT_IMAGE", "product_image", undefined, `Deleted unused Cloudinary image ${publicId}`, session.id);
  return { deleted: true };
}

export async function deleteProduct(id: number) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid product id");
  const [existingOrder] = await db.select({ id: orders.id }).from(orders).where(eq(orders.productId, id)).limit(1);
  if (existingOrder) throw new Error("This product has order history and cannot be deleted");

  const [product] = await db.delete(products).where(eq(products.id, id)).returning();
  if (!product) throw new Error("Product not found");
  await writeAuditLog("DELETE_PRODUCT", "product", id, `Deleted "${product.name}"`, session.id);
  await deleteImageIfUnused(product.image, id, session.id);
  for (const imageUrl of product.images ?? []) await deleteImageIfUnused(imageUrl, id, session.id);
  for (const videoUrl of product.videos ?? []) {
    const publicId = getManagedProductVideoPublicId(videoUrl);
    if (publicId) {
      try { await deleteManagedProductVideo(publicId); } catch { /* best effort */ }
    }
  }
  for (const imageUrl of Object.values(product.colorImages ?? {})) {
    const publicId = getManagedProductImagePublicId(imageUrl);
    if (publicId) {
      try { await deleteManagedProductImage(publicId); } catch { /* best effort */ }
    }
  }
  return product;
}
