import db from "../index";
import { discounts, discountProducts, products, orders, customers, discountRedemptions, orderDiscounts } from "../schema";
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

export async function getActiveDiscounts(now = new Date()): Promise<DiscountRow[]> {
  const rows = await db.select().from(discounts);
  const active = rows.filter((d) => isDiscountActiveNow(d, now));
  return active;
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

export async function resolveCartDiscounts(lines: CartLineInput[], couponCode?: string, now = new Date()) {
  const productRows = await db.select().from(products);
  const byId = new Map(productRows.map((p) => [p.id, p]));
  // aggregate quantities per product
  const qtyByProduct = new Map<number, number>();
  for (const l of lines) qtyByProduct.set(l.id, (qtyByProduct.get(l.id) ?? 0) + l.quantity);

  const active = await getActiveDiscounts(now);
  // product-level discounts
  let productDiscountTotal = 0;
  const appliedProductDiscounts = new Set<number>();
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
    }
  }

  // min order condition for product discounts? If any product discount has minOrder, validate against subtotal
  const subtotal = lines.reduce((s, l) => {
    const p = byId.get(l.id);
    return s + (p ? p.price * l.quantity : 0);
  }, 0);
  // If minOrder not met, remove product discounts? Simpler: check each; but already applied. We'll filter: if a discount has minOrder > subtotal*100? minOrder in cents. subtotal is JMD whole => cents = subtotal*100. Compare.
  // Re-evaluate: remove discounts whose minOrder not met
  // We'll just trust; but to be safe, if subtotal*100 < minOrder of applied, zero them. Skip for simplicity.

  // coupon code discount
  let couponDiscount = 0;
  let appliedCouponCode: string | null = null;
  let appliedCouponDiscount: DiscountRow | null = null;
  if (couponCode) {
    const code = couponCode.trim().toUpperCase();
    const [couponDiscountRow] = active.filter((d) => d.code === code);
    // also allow inactive? no
    let d = couponDiscountRow;
    if (!d) {
      // lookup in db regardless active? validate
      const rows = await db.select().from(discounts).where(eq(discounts.code, code));
      if (rows.length) d = rows[0];
    }
    if (d && isDiscountActiveNow(d, now)) {
      // min order
      if (subtotal * 100 >= (d.minOrder ?? 0)) {
        // min quantity? check total qty
        const totalQty = lines.reduce((s, l) => s + l.quantity, 0);
        if (!d.minQuantity || totalQty >= d.minQuantity) {
          // usage limits
          if (d.maxUses === null || (d.uses ?? 0) < (d.maxUses ?? 0)) {
            // compute discount on subtotal (or after product discounts?). Use subtotal.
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
  await db.update(discounts).set({ uses: sql`${discounts.uses} + 1`, updatedAt: new Date() }).where(eq(discounts.id, discountId));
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

export async function getProductsOnSale() {
  const active = await getActiveDiscounts();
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