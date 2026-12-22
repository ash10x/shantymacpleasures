import db from "../index";
import { discounts, discountProducts, products, discountRedemptions, orderDiscounts, coupons, seasonalCampaigns, orders } from "../schema";
import { and, eq, inArray, sql } from "drizzle-orm";

export type DiscountRow = typeof discounts.$inferSelect;
export type ProductRow = typeof products.$inferSelect;

export function isDiscountActiveNow(d: DiscountRow, now = new Date()): boolean {
  if (!d.active) return false;
  if (d.status === "inactive" || d.status === "draft") return false;
  if (d.startsAt && new Date(d.startsAt) > now) return false;
  if (d.endsAt && new Date(d.endsAt) < now) return false;
  return true;
}

export async function getActiveCampaignDiscountIds(now = new Date()): Promise<number[]> {
  const rows = await db.select().from(seasonalCampaigns);
  const ids = new Set<number>();
  for (const c of rows) {
    if (c.status !== "active") continue;
    if (c.startsAt && new Date(c.startsAt) > now) continue;
    if (c.endsAt && new Date(c.endsAt) < now) continue;
    const cfg = (c.config ?? {}) as { discountIds?: unknown };
    if (Array.isArray(cfg.discountIds)) {
      for (const id of cfg.discountIds) {
        if (Number.isSafeInteger(id) && (id as number) > 0) ids.add(id as number);
      }
    }
  }
  return [...ids];
}

export async function getActiveDiscounts(now = new Date()): Promise<DiscountRow[]> {
  const rows = await db.select().from(discounts);
  const active = rows.filter((d) => isDiscountActiveNow(d, now));
  const byId = new Map(active.map((d) => [d.id, d]));
  const campaignIds = await getActiveCampaignDiscountIds(now);
  for (const id of campaignIds) {
    const d = rows.find((r) => r.id === id);
    if (d && isDiscountActiveNow(d, now) && !byId.has(d.id)) byId.set(d.id, d);
  }
  return [...byId.values()];
}

export async function discountAppliesToProduct(d: DiscountRow, product: ProductRow): Promise<boolean> {
  if (d.appliesTo === "all") return true;
  const links = await db.select().from(discountProducts).where(eq(discountProducts.discountId, d.id));
  if (d.appliesTo === "products") {
    return links.some((l) => l.productId === product.id);
  }
  if (d.appliesTo === "categories") {
    return links.some((l) => l.category === product.category);
  }
  return false;
}

export function computeLineDiscountAmount(d: DiscountRow, product: ProductRow, quantity: number): number {
  // returns discount amount in JMD (whole) for this line, before caps
  const price = product.price;
  const lineTotal = price * quantity;
  if (d.type === "percent") {
    const raw = Math.round((lineTotal * d.value) / 100);
    return raw;
  }
  if (d.type === "fixed") {
    // value stored as JMD cents -> convert to whole JMD
    const amountJmd = Math.round(d.value / 100);
    return Math.min(amountJmd * quantity, lineTotal); // per unit? treat as per order line flat total
  }
  if (d.type === "sale_price") {
    // value stored as JMD cents sale price per unit
    const salePrice = Math.round(d.value / 100);
    if (salePrice >= price) return 0;
    const perUnit = price - salePrice;
    return perUnit * quantity;
  }
  // buy_x_get_y: value encodes "buy X get Y free"? Not implemented fully; treat as 0
  return 0;
}

export async function resolveProductDiscount(product: ProductRow, now = new Date()): Promise<{ discount: DiscountRow | null; salePrice: number | null; savingsPercent: number }> {
  const active = await getActiveDiscounts(now);
  let best: { d: DiscountRow; amount: number } | null = null;
  for (const d of active) {
    if (!(await discountAppliesToProduct(d, product))) continue;
    // auto-only for storefront product pricing? codes require entry; but product-level display should only auto discounts
    if (d.code && !d.autoApply) continue;
    const amount = computeLineDiscountAmount(d, product, 1);
    if (amount <= 0) continue;
    if (!best || amount > best.amount) best = { d, amount };
  }
  if (!best) return { discount: null, salePrice: null, savingsPercent: 0 };
  const salePrice = Math.max(0, product.price - best.amount);
  const savingsPercent = product.price > 0 ? Math.round((best.amount / product.price) * 100) : 0;
  return { discount: best.d, salePrice, savingsPercent };
}

// Cart-level resolution
export type CartLineInput = { id: number; quantity: number; color?: string };

export async function resolveCartDiscounts(lines: CartLineInput[], couponCode?: string, now = new Date(), context?: { customerId?: number | null; customerEmail?: string | null }) {
  const productRows = await db.select().from(products);
  const byId = new Map(productRows.map((p) => [p.id, p]));
  // aggregate quantities per product
  const qtyByProduct = new Map<number, number>();
  for (const l of lines) qtyByProduct.set(l.id, (qtyByProduct.get(l.id) ?? 0) + l.quantity);

  const active = await getActiveDiscounts(now);
  const subtotal = lines.reduce((s, l) => {
    const p = byId.get(l.id);
    return s + (p ? p.price * l.quantity : 0);
  }, 0);
  // product-level discounts
  let productDiscountTotal = 0;
  const appliedProductDiscounts = new Set<number>();
  const appliedProductDiscountBreakdown = new Map<number, number>();
  const lineDiscounts = new Map<string, number>(); // key id:color -> amount
  for (const l of lines) {
    const product = byId.get(l.id);
    if (!product) continue;
    // find best applicable auto discount for this product
    let best: { d: DiscountRow; amount: number } | null = null;
    for (const d of active) {
      if (d.code && !d.autoApply) continue; // code discounts handled separately
      if (!(await discountAppliesToProduct(d, product))) continue;
      // min quantity condition
      const totalQty = qtyByProduct.get(l.id) ?? l.quantity;
      if (d.minQuantity && totalQty < d.minQuantity) continue;
      // per-customer limit enforcement
      if (d.perCustomerLimit) {
        const email = context?.customerEmail?.trim().toLowerCase();
        const conditions = [eq(discountRedemptions.discountId, d.id)];
        if (context?.customerId) conditions.push(eq(discountRedemptions.customerId, context.customerId));
        else if (email) conditions.push(eq(discountRedemptions.customerEmail, email));
        const prior = email || context?.customerId ? await db.select({ id: discountRedemptions.id }).from(discountRedemptions).where(and(...conditions)) : [];
        if (prior.length >= d.perCustomerLimit) continue;
      }
      // min order condition
      if (d.minOrder && subtotal * 100 < d.minOrder) continue;
      const amount = computeLineDiscountAmount(d, product, l.quantity);
      if (amount <= 0) continue;
      if (!best || amount > best.amount) best = { d, amount };
    }
    if (best) {
      // cap by maxDiscount if set
      let amt = best.amount;
      if (best.d.maxDiscount !== null && best.d.maxDiscount !== undefined) {
        amt = Math.min(amt, Math.round(best.d.maxDiscount / 100));
      }
      amt = Math.min(amt, product.price * l.quantity);
      lineDiscounts.set(`${l.id}:${l.color ?? ""}`, amt);
      productDiscountTotal += amt;
      appliedProductDiscounts.add(best.d.id);
      appliedProductDiscountBreakdown.set(best.d.id, (appliedProductDiscountBreakdown.get(best.d.id) ?? 0) + amt);
    }
  }

  // min order condition already checked per discount above

  // coupon code discount
  let couponDiscount = 0;
  let appliedCouponCode: string | null = null;
  let appliedCouponDiscount: DiscountRow | null = null;
  if (couponCode) {
    const code = couponCode.trim().toUpperCase();
    // discounts table first
    const [couponDiscountRow] = active.filter((d) => d.code === code);
    let d: DiscountRow | null = couponDiscountRow ?? null;
    if (!d) {
      const rows = await db.select().from(discounts).where(eq(discounts.code, code));
      if (rows.length) d = rows[0];
    }
    if (d && isDiscountActiveNow(d, now)) {
      if (subtotal * 100 >= (d.minOrder ?? 0)) {
        const totalQty = lines.reduce((s, l) => s + l.quantity, 0);
        if (!d.minQuantity || totalQty >= d.minQuantity) {
          if (d.maxUses === null || (d.uses ?? 0) < (d.maxUses ?? 0)) {
            // per-customer limit
            let allowed = true;
            if (d.perCustomerLimit) {
              const email = context?.customerEmail?.trim().toLowerCase();
              const conditions = [eq(discountRedemptions.discountId, d.id)];
              if (context?.customerId) conditions.push(eq(discountRedemptions.customerId, context.customerId));
              else if (email) conditions.push(eq(discountRedemptions.customerEmail, email));
              const prior = email || context?.customerId ? await db.select({ id: discountRedemptions.id }).from(discountRedemptions).where(and(...conditions)) : [];
              if (prior.length >= d.perCustomerLimit) allowed = false;
            }
            if (allowed) {
              let amt = 0;
              if (d.type === "percent") amt = Math.round((subtotal * d.value) / 100);
              else if (d.type === "fixed") amt = Math.min(Math.round(d.value / 100), subtotal);
              else if (d.type === "sale_price") amt = 0;
              if (d.maxDiscount !== null && d.maxDiscount !== undefined) amt = Math.min(amt, Math.round(d.maxDiscount / 100));
              amt = Math.min(amt, subtotal - productDiscountTotal);
              if (amt > 0) {
                couponDiscount = amt;
                appliedCouponCode = code;
                appliedCouponDiscount = d;
              }
            }
          }
        }
      }
    } else {
      // legacy coupons table bridge
      const [c] = await db.select().from(coupons).where(eq(coupons.code, code));
      if (c && c.active && (!c.expiresAt || new Date(c.expiresAt) > now) && (c.maxUses === null || (c.uses ?? 0) < (c.maxUses ?? 0)) && subtotal * 100 >= (c.minOrder ?? 0)) {
        let amt = 0;
        if (c.type === "percent") amt = Math.round((subtotal * c.amount) / 100);
        else amt = Math.min(Math.round(c.amount / 100), subtotal);
        amt = Math.min(amt, subtotal - productDiscountTotal);
        if (amt > 0) {
          couponDiscount = amt;
          appliedCouponCode = code;
          appliedCouponDiscount = null;
        }
      }
    }
  }

  const totalDiscount = productDiscountTotal + couponDiscount;
  const finalTotal = Math.max(0, subtotal - totalDiscount);

  return {
    subtotal,
    productDiscountTotal,
    couponDiscount,
    totalDiscount,
    finalTotal,
    lineDiscounts,
    appliedProductDiscountIds: [...appliedProductDiscounts],
    appliedProductDiscountBreakdown: [...appliedProductDiscountBreakdown.entries()].map(([discountId, amount]) => ({ discountId, amount })),
    appliedCouponCode,
    appliedCouponDiscount,
  };
}

export async function recordRedemption(discountId: number, orderId: number | null, customerId: number | null, email: string | undefined, amount: number, code?: string | null) {
  await db.insert(discountRedemptions).values({
    discountId,
    orderId: orderId ?? null,
    customerId: customerId ?? null,
    customerEmail: email ?? null,
    amount,
    code: code ?? null,
  });
}

export async function recordOrderDiscounts(orderId: number, items: Array<{ discountId?: number | null; name: string; code?: string | null; originalPrice: number; discountAmount: number; finalPrice: number; quantity: number }>) {
  if (items.length === 0) return;
  await db.insert(orderDiscounts).values(items.map((i) => ({
    orderId,
    discountId: i.discountId ?? null,
    discountName: i.name,
    discountCode: i.code ?? null,
    originalPrice: i.originalPrice,
    discountAmount: i.discountAmount,
    finalPrice: i.finalPrice,
    quantity: i.quantity,
  })));
}

export async function releaseReservationsForOrder(orderIds: number[]) {
  if (!orderIds.length) return;
  const rows = await db.select().from(orderDiscounts).where(inArray(orderDiscounts.orderId, orderIds));
  const discountIds = new Set<number>();
  for (const r of rows) if (r.discountId) discountIds.add(r.discountId);
  for (const did of discountIds) {
    await db.update(discounts).set({ uses: sql`GREATEST(${discounts.uses} - 1, 0)`, updatedAt: new Date() }).where(eq(discounts.id, did));
  }
  const orderRows = await db.select({ couponCode: orders.couponCode }).from(orders).where(inArray(orders.id, orderIds));
  const codes = new Set<string>();
  for (const r of orderRows) if (r.couponCode) codes.add(r.couponCode);
  for (const code of codes) {
    const [c] = await db.select().from(coupons).where(eq(coupons.code, code));
    if (c) await db.update(coupons).set({ uses: sql`GREATEST(${coupons.uses} - 1, 0)` }).where(eq(coupons.id, c.id));
  }
}

export async function getProductsOnSale() {
  const productRows = await db.select().from(products);
  const onSale: Array<ProductRow & { salePrice: number; savingsPercent: number; discountName: string }> = [];
  for (const p of productRows) {
    const r = await resolveProductDiscount(p);
    if (r.salePrice !== null && r.salePrice < p.price) {
      onSale.push({ ...p, salePrice: r.salePrice, savingsPercent: r.savingsPercent, discountName: r.discount?.name ?? "" });
    }
  }
  return onSale;
}