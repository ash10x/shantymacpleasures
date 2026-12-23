"use server";

import db from "../index";
import { discounts, discountProducts, products, orders, customers, discountRedemptions, coupons } from "../schema";
import { and, eq, ilike, inArray, desc, gte, lte, sql } from "drizzle-orm";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";

export type DiscountInput = {
  name: string;
  title?: string;
  description?: string;
  badge?: string;
  type: "percent" | "fixed" | "sale_price" | "buy_x_get_y";
  value: number;
  code?: string | null;
  autoApply: boolean;
  appliesTo: "all" | "products" | "categories";
  productIds?: number[];
  categories?: string[];
  minOrder?: number;
  minQuantity?: number;
  maxDiscount?: number | null;
  maxUses?: number | null;
  perCustomerLimit?: number | null;
  stackable?: boolean;
  priority?: number;
  active?: boolean;
  status?: "draft" | "scheduled" | "active" | "expired" | "inactive";
  timezone?: string;
  startsAt?: string | null;
  endsAt?: string | null;
};

const DB_INTEGER_MAX = 2_147_483_647;

function validate(input: DiscountInput, partial = false) {
  if (!partial) {
    if (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 180) throw new Error("Discount name is invalid");
  } else if (input.name !== undefined && (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 180)) throw new Error("Discount name is invalid");
  const types = ["percent", "fixed", "sale_price", "buy_x_get_y"];
  if (!partial && !types.includes(input.type)) throw new Error("Invalid discount type");
  if (partial && input.type !== undefined && !types.includes(input.type)) throw new Error("Invalid discount type");
  if (!partial && (!Number.isSafeInteger(input.value) || input.value < 0)) throw new Error("Discount value is invalid");
  if (partial && input.value !== undefined && (!Number.isSafeInteger(input.value) || input.value < 0)) throw new Error("Discount value is invalid");
  if (input.code !== undefined && input.code !== null) {
    const code = String(input.code).trim().toUpperCase();
    if (code && !/^[A-Z0-9_-]{2,50}$/.test(code)) throw new Error("Code must contain 2–50 letters, numbers, dashes, or underscores");
  }
  if (input.appliesTo !== undefined && !["all", "products", "categories"].includes(input.appliesTo)) throw new Error("Invalid applies-to value");
  for (const key of ["minOrder", "minQuantity"] as const) {
    if (input[key] !== undefined && (!Number.isSafeInteger(input[key]) || (input[key] as number) < 0)) throw new Error(`${key} is invalid`);
  }
  if (input.maxDiscount !== undefined && input.maxDiscount !== null && (!Number.isSafeInteger(input.maxDiscount) || input.maxDiscount < 0)) throw new Error("maxDiscount is invalid");
  if (input.maxUses !== undefined && input.maxUses !== null && (!Number.isSafeInteger(input.maxUses) || input.maxUses < 1)) throw new Error("maxUses is invalid");
  if (input.perCustomerLimit !== undefined && input.perCustomerLimit !== null && (!Number.isSafeInteger(input.perCustomerLimit) || input.perCustomerLimit < 1)) throw new Error("perCustomerLimit is invalid");
  if (input.startsAt && !Number.isFinite(new Date(input.startsAt).getTime())) throw new Error("Invalid start date");
  if (input.endsAt && !Number.isFinite(new Date(input.endsAt).getTime())) throw new Error("Invalid end date");
  if (input.startsAt && input.endsAt && new Date(input.endsAt) <= new Date(input.startsAt)) throw new Error("End date must be after start date");
  if (input.type === "percent" && input.value !== undefined && (input.value < 1 || input.value > 100)) throw new Error("Percent must be 1–100");
}

export async function getDiscounts() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const rows = await db.select().from(discounts).orderBy(desc(discounts.createdAt));
  // attach product ids
  const links = await db.select().from(discountProducts);
  const byDiscount = new Map<number, { productIds: number[]; categories: string[] }>();
  for (const l of links) {
    const entry = byDiscount.get(l.discountId) ?? { productIds: [], categories: [] };
    if (l.productId !== null) entry.productIds.push(l.productId);
    if (l.category) entry.categories.push(l.category);
    byDiscount.set(l.discountId, entry);
  }
  return rows.map((d) => ({
    ...d,
    productIds: byDiscount.get(d.id)?.productIds ?? [],
    categories: byDiscount.get(d.id)?.categories ?? [],
  }));
}

export async function getDiscount(id: number) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid discount id");
  const [d] = await db.select().from(discounts).where(eq(discounts.id, id));
  if (!d) throw new Error("Discount not found");
  const links = await db.select().from(discountProducts).where(eq(discountProducts.discountId, id));
  return {
    ...d,
    productIds: links.filter((l) => l.productId !== null).map((l) => l.productId as number),
    categories: links.filter((l) => l.category).map((l) => l.category as string),
  };
}

export async function createDiscount(input: DiscountInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!input || typeof input !== "object") throw new Error("Invalid discount data");
  validate(input);
  const code = input.code ? input.code.trim().toUpperCase() : null;
  if (code) {
    const [existing] = await db.select({ id: discounts.id }).from(discounts).where(eq(discounts.code, code));
    if (existing) throw new Error("Discount code already exists");
    const [existingCoupon] = await db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, code));
    if (existingCoupon) throw new Error("Discount code already exists");
  }
  const now = new Date();
  let status = input.status ?? "draft";
  if (input.active === false) status = "inactive";
  const [d] = await db.insert(discounts).values({
    name: input.name.trim(),
    title: (input.title ?? "").trim(),
    description: input.description ?? "",
    badge: (input.badge ?? "").trim(),
    type: input.type,
    value: input.value,
    code,
    autoApply: input.autoApply ?? true,
    appliesTo: input.appliesTo ?? "all",
    minOrder: input.minOrder ?? 0,
    minQuantity: input.minQuantity ?? 0,
    maxDiscount: input.maxDiscount ?? null,
    maxUses: input.maxUses ?? null,
    perCustomerLimit: input.perCustomerLimit ?? null,
    stackable: input.stackable ?? false,
    priority: input.priority ?? 0,
    active: input.active ?? true,
    status,
    timezone: input.timezone ?? "America/Jamaica",
    startsAt: input.startsAt ? (status === "active" && new Date(input.startsAt) > now ? now : new Date(input.startsAt)) : null,
    endsAt: input.endsAt ? new Date(input.endsAt) : null,
    createdBy: session.id,
  }).returning();

  // product/category links
  const links: { discountId: number; productId: number | null; category: string | null }[] = [];
  if ((input.appliesTo ?? "all") === "products") {
    for (const pid of input.productIds ?? []) links.push({ discountId: d.id, productId: pid, category: null });
  } else if ((input.appliesTo ?? "all") === "categories") {
    for (const c of input.categories ?? []) links.push({ discountId: d.id, productId: null, category: c });
  }
  if (links.length) await db.insert(discountProducts).values(links);

  await writeAuditLog("CREATE_DISCOUNT", "discount", d.id, `Created discount "${d.name}"`, session.id);
  return d;
}

export async function updateDiscount(id: number, input: Partial<DiscountInput>) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid discount id");
  if (!input || typeof input !== "object") throw new Error("Invalid discount data");
  validate(input as DiscountInput, true);
  const [before] = await db.select().from(discounts).where(eq(discounts.id, id));
  if (!before) throw new Error("Discount not found");

  const update: Record<string, unknown> = {};
  if (input.name !== undefined) update.name = input.name.trim();
  if (input.title !== undefined) update.title = input.title.trim();
  if (input.description !== undefined) update.description = input.description;
  if (input.badge !== undefined) update.badge = input.badge.trim();
  if (input.type !== undefined) update.type = input.type;
  if (input.value !== undefined) update.value = input.value;
  if (input.code !== undefined) {
    const code = input.code ? input.code.trim().toUpperCase() : null;
    if (code) {
      const [existing] = await db.select({ id: discounts.id }).from(discounts).where(and(eq(discounts.code, code), sql`${discounts.id} <> ${id}`));
      if (existing) throw new Error("Discount code already exists");
      const [existingCoupon] = await db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, code));
      if (existingCoupon) throw new Error("Discount code already exists");
    }
    update.code = code;
  }
  if (input.autoApply !== undefined) update.autoApply = input.autoApply;
  if (input.appliesTo !== undefined) update.appliesTo = input.appliesTo;
  if (input.minOrder !== undefined) update.minOrder = input.minOrder;
  if (input.minQuantity !== undefined) update.minQuantity = input.minQuantity;
  if (input.maxDiscount !== undefined) update.maxDiscount = input.maxDiscount;
  if (input.maxUses !== undefined) update.maxUses = input.maxUses;
  if (input.perCustomerLimit !== undefined) update.perCustomerLimit = input.perCustomerLimit;
  if (input.stackable !== undefined) update.stackable = input.stackable;
  if (input.priority !== undefined) update.priority = input.priority;
  if (input.active !== undefined) update.active = input.active;
  if (input.status !== undefined) update.status = input.status;
  if (input.timezone !== undefined) update.timezone = input.timezone;
  if (input.startsAt !== undefined) update.startsAt = input.startsAt ? new Date(input.startsAt) : null;
  if (input.status === "active" && update.startsAt && (update.startsAt as Date) > new Date()) update.startsAt = new Date();
  if (input.endsAt !== undefined) update.endsAt = input.endsAt ? new Date(input.endsAt) : null;
  update.updatedAt = new Date();

  const [d] = await db.update(discounts).set(update).where(eq(discounts.id, id)).returning();
  if (!d) throw new Error("Discount not found");

  if (input.appliesTo !== undefined || input.productIds !== undefined || input.categories !== undefined) {
    await db.delete(discountProducts).where(eq(discountProducts.discountId, id));
    const appliesTo = input.appliesTo ?? before.appliesTo;
    const links: { discountId: number; productId: number | null; category: string | null }[] = [];
    if (appliesTo === "products") {
      for (const pid of input.productIds ?? []) links.push({ discountId: id, productId: pid, category: null });
    } else if (appliesTo === "categories") {
      for (const c of input.categories ?? []) links.push({ discountId: id, productId: null, category: c });
    }
    if (links.length) await db.insert(discountProducts).values(links);
  }

  await writeAuditLog("UPDATE_DISCOUNT", "discount", id, `Updated discount "${d.name}"`, session.id);
  return d;
}

export async function toggleDiscount(id: number, active: boolean) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1 || typeof active !== "boolean") throw new Error("Invalid discount update");
  const [before] = await db.select().from(discounts).where(eq(discounts.id, id));
  if (!before) throw new Error("Discount not found");
  const now = new Date();
  const update: Record<string, unknown> = { active, status: active ? "active" : "inactive", updatedAt: now };
  if (active && before.startsAt && new Date(before.startsAt) > now) {
    update.startsAt = now;
  }
  const [d] = await db.update(discounts).set(update).where(eq(discounts.id, id)).returning();
  if (!d) throw new Error("Discount not found");
  await writeAuditLog("TOGGLE_DISCOUNT", "discount", id, `Discount "${d.name}" ${active ? "enabled" : "disabled"}`, session.id);
  return d;
}

export async function deleteDiscount(id: number) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid discount id");
  const [d] = await db.delete(discounts).where(eq(discounts.id, id)).returning();
  if (!d) throw new Error("Discount not found");
  await writeAuditLog("DELETE_DISCOUNT", "discount", id, `Deleted discount "${d.name}"`, session.id);
  return d;
}

export async function duplicateDiscount(id: number) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const full = await getDiscount(id);
  const { id: _id, createdAt, updatedAt, uses } = full;
  const copy = await createDiscount({
    name: `${full.name} (Copy)`,
    title: full.title,
    description: full.description,
    badge: full.badge,
    type: full.type as "percent" | "fixed" | "sale_price" | "buy_x_get_y",
    value: full.value,
    code: null,
    autoApply: full.autoApply,
    appliesTo: full.appliesTo as "all" | "products" | "categories",
    productIds: full.productIds,
    categories: full.categories,
    minOrder: full.minOrder,
    minQuantity: full.minQuantity,
    maxDiscount: full.maxDiscount,
    maxUses: full.maxUses,
    perCustomerLimit: full.perCustomerLimit,
    stackable: full.stackable,
    priority: full.priority,
    active: false,
    status: "draft",
    timezone: full.timezone,
    startsAt: full.startsAt ? new Date(full.startsAt).toISOString() : null,
    endsAt: full.endsAt ? new Date(full.endsAt).toISOString() : null,
  });
  return copy;
}

export async function getDiscountStats() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const all = await db.select().from(discounts);
  const now = new Date();
  const active = all.filter((d) => d.active && isDiscountActiveNow(d, now));
  const scheduled = all.filter((d) => d.active && d.startsAt && new Date(d.startsAt) > now);
  const expired = all.filter((d) => d.endsAt && new Date(d.endsAt) < now);
  const redemptions = await db.select().from(discountRedemptions);
  const totalValue = redemptions.reduce((s, r) => s + (r.amount ?? 0), 0);
  const reservationCounts = { pending: 0, completed: 0, released: 0, expired: 0, failed: 0 };
  for (const r of redemptions) {
    const s = r.status ?? "pending";
    if (Object.prototype.hasOwnProperty.call(reservationCounts, s)) reservationCounts[s as keyof typeof reservationCounts]++;
  }
  const onSaleProducts = await db.select({ id: products.id }).from(products);
  return {
    total: all.length,
    active: active.length,
    scheduled: scheduled.length,
    expired: expired.length,
    productsOnSale: onSaleProducts.length,
    totalDiscountValue: totalValue,
    reservations: reservationCounts,
    recent: all.slice(0, 5),
  };
}

function isDiscountActiveNow(d: typeof discounts.$inferSelect, now: Date) {
  if (!d.active) return false;
  if (d.status === "inactive" || d.status === "draft" || d.status === "expired") return false;
  if (d.status !== "active" && d.startsAt && new Date(d.startsAt) > now) return false;
  if (d.endsAt && new Date(d.endsAt) < now) return false;
  return true;
}