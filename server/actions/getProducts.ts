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

function withVerifiedMedia<T extends { name: string; image: string; imageAlt: string | null }>(product: T): T {
  const media = verifiedProductMedia.get(product.name);
  return media ? { ...product, ...media } : product;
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
