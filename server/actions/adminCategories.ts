"use server";

import { asc, eq, sql } from "drizzle-orm";
import db from "@/server/index";
import { productCategories, products } from "@/server/schema";
import { getAdminSession } from "@/server/lib/adminSession";
import { writeAuditLog } from "@/server/lib/audit";

export type ProductCategoryInput = {
  name: string;
  description: string;
  image: string;
  bannerTitle: string;
  displayOrder: number;
};

export type ProductCategory = ProductCategoryInput;

function isMissingCategoryTable(error: unknown) {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const item = current as { code?: unknown; message?: unknown; cause?: unknown };
    if (typeof item.message === "string") {
      const missingRelation = /relation\s+(?:[a-z0-9_]+\.)?["']?product_categories["']?\s+does not exist/i.test(item.message);
      if (missingRelation || (item.code === "42P01" && /product_categories/i.test(item.message))) return true;
    }
    current = item.cause;
  }
  return false;
}

function validate(input: ProductCategoryInput) {
  if (!input || typeof input !== "object") throw new Error("Category details are required.");
  if (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 255) throw new Error("Category name must be between 1 and 255 characters.");
  if (typeof input.description !== "string" || input.description.length > 1000) throw new Error("Category description must be no longer than 1,000 characters.");
  if (typeof input.bannerTitle !== "string" || input.bannerTitle.length > 160) throw new Error("Editorial heading must be no longer than 160 characters.");
  if (!Number.isSafeInteger(input.displayOrder) || input.displayOrder < 0 || input.displayOrder > 100000) throw new Error("Display order must be a whole number from 0 to 100,000.");
  if (typeof input.image !== "string" || input.image.length > 2048 || input.image !== input.image.trim()) throw new Error("Image must be an HTTPS URL or a local image path.");
  if (input.image) {
    if (input.image.startsWith("/")) {
      if (!/^\/(?:images|products)\/[a-z0-9._/-]+\.(?:jpe?g|png|webp|avif)$/i.test(input.image) || input.image.includes("..")) throw new Error("Image must be an HTTPS URL or a local image path.");
    } else {
      try {
        const url = new URL(input.image);
        if (url.protocol !== "https:" || url.username || url.password) throw new Error();
      } catch {
        throw new Error("Image must be an HTTPS URL or a local image path.");
      }
    }
  }
  return {
    name: input.name.trim(),
    description: input.description.trim(),
    image: input.image,
    bannerTitle: input.bannerTitle.trim(),
    displayOrder: input.displayOrder,
  };
}

async function readCategories() {
  try {
    const rows = await db.select({
      name: productCategories.name,
      description: productCategories.description,
      image: productCategories.image,
      bannerTitle: productCategories.bannerTitle,
      displayOrder: productCategories.displayOrder,
    }).from(productCategories).orderBy(asc(productCategories.displayOrder), asc(productCategories.name));
    return { categories: rows, configured: true };
  } catch (error) {
    if (!isMissingCategoryTable(error)) throw error;
    const rows = await db.select({ name: products.category }).from(products).groupBy(products.category).orderBy(asc(products.category));
    return {
      categories: rows.map(({ name }, index) => ({ name, description: "", image: "", bannerTitle: "", displayOrder: index + 1 })),
      configured: false,
    };
  }
}

export async function getProductCategories(): Promise<ProductCategory[]> {
  return (await readCategories()).categories;
}

export async function getProductCategoryOptions() {
  return readCategories();
}

export async function getCategoryAdminData() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  return readCategories();
}

export async function createProductCategory(input: ProductCategoryInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const values = validate(input);
  const [duplicate] = await db.select({ name: productCategories.name }).from(productCategories)
    .where(sql`lower(${productCategories.name}) = lower(${values.name})`).limit(1);
  if (duplicate) throw new Error("A category with this name already exists.");
  const [created] = await db.insert(productCategories).values(values).returning();
  await writeAuditLog("CREATE_PRODUCT_CATEGORY", "product_category", undefined, `Created category "${created.name}"`, session.id);
  return created;
}

export async function updateProductCategory(currentName: string, input: ProductCategoryInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (typeof currentName !== "string" || !currentName.trim()) throw new Error("Invalid category name.");
  const values = validate(input);
  const [duplicate] = await db.select({ name: productCategories.name }).from(productCategories)
    .where(sql`lower(${productCategories.name}) = lower(${values.name}) AND ${productCategories.name} <> ${currentName}`).limit(1);
  if (duplicate) throw new Error("A category with this name already exists.");
  const [updated] = await db.update(productCategories).set({ ...values, updatedAt: new Date() })
    .where(eq(productCategories.name, currentName)).returning();
  if (!updated) throw new Error("Category not found.");
  if (values.name !== currentName) {
    await db.update(products).set({ category: values.name }).where(eq(products.category, currentName));
  }
  await writeAuditLog("UPDATE_PRODUCT_CATEGORY", "product_category", undefined, `Updated category "${currentName}" to "${updated.name}"`, session.id);
  return updated;
}

export async function deleteProductCategory(name: string) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (typeof name !== "string" || !name.trim()) throw new Error("Invalid category name.");
  const [usage] = await db.select({ count: sql<number>`count(*)::int` }).from(products).where(eq(products.category, name));
  if (usage.count > 0) throw new Error("Move this category’s products to another category before deleting it.");
  const [deleted] = await db.delete(productCategories).where(eq(productCategories.name, name)).returning({ name: productCategories.name });
  if (!deleted) throw new Error("Category not found.");
  await writeAuditLog("DELETE_PRODUCT_CATEGORY", "product_category", undefined, `Deleted category "${name}"`, session.id);
  return deleted;
}
