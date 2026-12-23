"use server";

import db from "../index";
import { products } from "../schema";
import { eq, ilike } from "drizzle-orm";
import { resolveProductDiscount } from "../lib/pricing";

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

async function attachDiscount(product: typeof products.$inferSelect) {
  const base = withVerifiedMedia(product);
  try {
    const r = await resolveProductDiscount(base);
    if (r.salePrice !== null && r.salePrice < base.price) {
      return { ...base, salePrice: r.salePrice, savingsPercent: r.savingsPercent, discountName: r.discount?.title || r.discount?.name || "", discountBadge: r.discount?.badge || "" };
    }
  } catch {
    /* ignore */
  }
  return { ...base, salePrice: null as number | null, savingsPercent: 0, discountName: "", discountBadge: "" };
}

export async function getProducts() {
  const rows = await db.select().from(products);
  return Promise.all(rows.map((r) => attachDiscount(r)));
}

export async function getProductById(id: number) {
  const result = await db.select().from(products).where(eq(products.id, id));
  return result[0] ? await attachDiscount(result[0]) : null;
}

export async function getBestsellers() {
  const rows = await db.select().from(products).where(eq(products.bestseller, true));
  return Promise.all(rows.map((r) => attachDiscount(r)));
}

export async function getFeaturedProducts() {
  const rows = await db.select().from(products).where(eq(products.featured, true));
  return Promise.all(rows.map((r) => attachDiscount(r)));
}

export async function searchProducts(query: string) {
  const rows = await db.select().from(products).where(ilike(products.name, `%${query}%`));
  return Promise.all(rows.map((r) => attachDiscount(r)));
}
