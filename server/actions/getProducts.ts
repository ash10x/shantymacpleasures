"use server";

import db from "../index";
import { products } from "../schema";
import { eq, ilike } from "drizzle-orm";

const verifiedProductMedia = new Map<string, { image: string; imageAlt: string }>([
  ["ShantyMac NoirMesh Remote Bullet Panty", {
    image: "/products/rcvibratorpanties.jpg",
    imageAlt: "Black lace panties shown with the remote vibrator and charging accessories.",
  }],
]);

function withVerifiedMedia<T extends { name: string; image: string; imageAlt: string | null; colorImages?: unknown }>(product: T): T & { colorImages: Record<string, string> } {
  const media = verifiedProductMedia.get(product.name);
  const base = media ? { ...product, ...media } : product;
  return { ...base, colorImages: (base.colorImages && typeof base.colorImages === "object" && !Array.isArray(base.colorImages)) ? base.colorImages as Record<string, string> : {} } as T & { colorImages: Record<string, string> };
}

export async function getProducts() {
  const rows = await db.select().from(products);
  return rows.map(withVerifiedMedia);
}

export async function getProductById(id: number) {
  const result = await db.select().from(products).where(eq(products.id, id));
  return result[0] ? withVerifiedMedia(result[0]) : null;
}

export async function getBestsellers() {
  return (await db.select().from(products).where(eq(products.bestseller, true))).map(withVerifiedMedia);
}

export async function getFeaturedProducts() {
  return (await db.select().from(products).where(eq(products.featured, true))).map(withVerifiedMedia);
}

export async function searchProducts(query: string) {
  return (await db
    .select()
    .from(products)
    .where(ilike(products.name, `%${query}%`))).map(withVerifiedMedia);
}
