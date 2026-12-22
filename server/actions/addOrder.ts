"use server";

import db from "../index";
import { randomUUID } from "crypto";
import { orders, coupons, products, discounts, discountRedemptions } from "../schema";
import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { resolveShippingOption } from "../lib/shipping";
import { isDiscountActiveNow } from "../lib/discounts";
import { sendOrderReceipt } from "../lib/orderReceipt";

export type CartItem = {
  id: number;
  name: string;
  price: number;
  quantity: number;
  color?: string;
};

export type OrderInput = {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress?: string;
  couponCode?: string;
  shippingOptionId?: number | null;
  cart: CartItem[];
  fygaroRequestKey?: string;
  paymentMethod?: "manual" | "paypal" | "fygaro";
  customerId?: number;
};

export async function placeOrder(input: OrderInput) {
  if (input.fygaroRequestKey !== undefined) {
    if (!/^[0-9a-f-]{36}$/i.test(input.fygaroRequestKey)) throw new Error("Invalid checkout request key");
    const [existing] = await db.select({ id: orders.id }).from(orders).where(eq(orders.fygaroRequestKey, input.fygaroRequestKey)).limit(1);
    if (existing) return { orderIds: [existing.id], discountAmount: 0 };
  }
  if (!Array.isArray(input.cart) || input.cart.length === 0 || input.cart.length > 50) throw new Error("Cart is empty or invalid");
  if (!input.customerName?.trim() || input.customerName.length > 255) throw new Error("Enter a valid name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.customerEmail ?? "") || input.customerEmail.length > 255) throw new Error("Enter a valid email address");
  const phone = input.customerPhone?.trim() ?? "";
  if (!/^[+\d][\d\s().-]{6,28}$/.test(phone) || phone.replace(/\D/g, "").length < 7) throw new Error("Enter a valid phone number");

  const quantities = new Map<string, { id: number; quantity: number; color: string }>();
  const productQuantities = new Map<number, number>();
  for (const item of input.cart) {
    if (!Number.isSafeInteger(item.id) || item.id < 1 || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) throw new Error("Invalid product or quantity");
    if (item.color !== undefined && (typeof item.color !== "string" || item.color.length > 80)) throw new Error("Invalid product color");
    const color = item.color?.trim() ?? "";
    const key = `${item.id}:${color}`;
    const line = quantities.get(key);
    quantities.set(key, { id: item.id, color, quantity: (line?.quantity ?? 0) + item.quantity });
    productQuantities.set(item.id, (productQuantities.get(item.id) ?? 0) + item.quantity);
  }
  if ([...productQuantities.values()].some((quantity) => quantity > 99)) throw new Error("Invalid quantity");
  const authoritativeProducts = await db.select().from(products);
  const byId = new Map(authoritativeProducts.map((product) => [product.id, product]));
  const verifiedCart = [...quantities.values()].map(({ id, quantity, color }) => {
    const product = byId.get(id);
    if (!product) throw new Error("A product in your cart is no longer available");
    if (product.colors.length && !product.colors.includes(color)) throw new Error(`Select an available color for ${product.name}`);
    if (!product.colors.length && color) throw new Error(`${product.name} has no color options`);
    if (!Number.isSafeInteger(product.price) || product.price < 0) throw new Error("Product price is invalid");
    return { product, quantity, color };
  });
  for (const [id, quantity] of productQuantities) {
    const product = byId.get(id);
    if (product && product.quantity < quantity) throw new Error(`${product.name} does not have enough stock`);
  }
  const subtotal = verifiedCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  if (!Number.isSafeInteger(subtotal)) throw new Error("Order total is invalid");

  const shipping = await resolveShippingOption(input.shippingOptionId);

  let discountAmount = 0;
  let appliedCoupon: string | undefined;
  let reservedCouponId: number | undefined;

  // Centralized discount resolution (product-level + coupon).
  const resolved = await (await import("../lib/pricing")).resolveCartDiscounts(
    input.cart.map((i) => ({ id: i.id, quantity: i.quantity, color: i.color })),
    input.couponCode,
    undefined,
    { customerId: input.customerId ?? null, customerEmail: input.customerEmail },
  );
  discountAmount = resolved.totalDiscount;
  if (resolved.appliedCouponCode) appliedCoupon = resolved.appliedCouponCode;

  // Reserve coupon usage if a coupon code is applied (legacy coupons table).
  if (appliedCoupon) {
    const code = appliedCoupon;
    const [coupon] = await db.select().from(coupons).where(eq(coupons.code, code));
    if (coupon) {
      const usageConditions = [eq(coupons.id, coupon.id), eq(coupons.active, true)];
      if (coupon.maxUses !== null) usageConditions.push(lt(coupons.uses, coupon.maxUses));
      if (coupon.expiresAt) usageConditions.push(gt(coupons.expiresAt, new Date()));
      const [reservedCoupon] = await db.update(coupons)
        .set({ uses: sql`${coupons.uses} + 1` })
        .where(and(...usageConditions))
        .returning({ id: coupons.id });
      if (!reservedCoupon) throw new Error("Discount code is no longer available.");
      reservedCouponId = reservedCoupon.id;
    }
  }

  // Reserve discount usage (discounts table) for applied product + coupon discounts.
  const appliedDiscountIds = [
    ...resolved.appliedProductDiscountIds,
    ...(resolved.appliedCouponDiscount ? [resolved.appliedCouponDiscount.id] : []),
  ];
  const reservedDiscountIds: number[] = [];
  for (const did of appliedDiscountIds) {
    const [d] = await db.select().from(discounts).where(eq(discounts.id, did));
    if (!d) continue;
    if (d.perCustomerLimit) {
      const conds = [eq(discountRedemptions.discountId, d.id)];
      if (input.customerId) conds.push(eq(discountRedemptions.customerId, input.customerId));
      else conds.push(eq(discountRedemptions.customerEmail, input.customerEmail.trim().toLowerCase()));
      const prior = await db.select({ id: discountRedemptions.id }).from(discountRedemptions).where(and(...conds));
      if (prior.length >= d.perCustomerLimit) throw new Error("Discount is no longer available.");
    }
    const conditions = [eq(discounts.id, d.id), eq(discounts.active, true)];
    if (d.maxUses !== null) conditions.push(lt(discounts.uses, d.maxUses));
    if (d.endsAt) conditions.push(gt(discounts.endsAt, new Date()));
    const [reserved] = await db.update(discounts)
      .set({ uses: sql`${discounts.uses} + 1`, updatedAt: new Date() })
      .where(and(...conditions))
      .returning({ id: discounts.id });
    if (!reserved) throw new Error("Discount is no longer available.");
    reservedDiscountIds.push(d.id);
  }

  let inserted: { id: number }[];
  try {
    inserted = await db.insert(orders).values(
      verifiedCart.map((item, idx) => ({
        productId: item.product.id,
        orderNumber: `ORD-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`,
        productColor: item.color,
        quantity: item.quantity,
        totalPrice: item.product.price * item.quantity,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: phone,
        customerAddress: input.customerAddress?.trim() || null,
        couponCode: appliedCoupon ?? null,
        discountAmount: idx === 0 ? discountAmount : 0,
        shippingOptionId: idx === 0 ? shipping.id : null,
        shippingOptionName: idx === 0 ? shipping.name : null,
        shippingCost: idx === 0 ? shipping.price : 0,
        status: "pending",
        paymentMethod: "manual",
        paymentStatus: "unpaid",
        customerId: input.customerId ?? null,
        ...(idx === 0 && input.fygaroRequestKey ? { fygaroRequestKey: input.fygaroRequestKey } : {}),
      })),
    ).returning({ id: orders.id });
  } catch (error) {
    if (reservedCouponId !== undefined) {
      await db.update(coupons).set({ uses: sql`GREATEST(${coupons.uses} - 1, 0)` }).where(eq(coupons.id, reservedCouponId));
    }
    for (const did of reservedDiscountIds) {
      await db.update(discounts).set({ uses: sql`GREATEST(${discounts.uses} - 1, 0)` }).where(eq(discounts.id, did));
    }
    throw error;
  }

  const orderIds = inserted.map((r) => r.id);
  // Record discount snapshots and redemptions.
  try {
    const { recordRedemption, recordOrderDiscounts } = await import("../lib/discounts");
    const snapshotItems: Array<{ discountId?: number | null; name: string; code?: string | null; originalPrice: number; discountAmount: number; finalPrice: number; quantity: number }> = [];
    for (const entry of (resolved.appliedProductDiscountBreakdown ?? [])) {
      const did = entry.discountId;
      const amt = entry.amount;
      const [drow] = await db.select().from((await import("../schema")).discounts).where(eq((await import("../schema")).discounts.id, did));
      await recordRedemption(did, orderIds[0] ?? null, input.customerId ?? null, input.customerEmail, amt, null);
      snapshotItems.push({ discountId: did, name: drow?.name ?? "Product discount", code: null, originalPrice: subtotal, discountAmount: amt, finalPrice: subtotal - amt, quantity: input.cart.reduce((s, i) => s + i.quantity, 0) });
    }
    if (resolved.appliedCouponDiscount) {
      const d = resolved.appliedCouponDiscount;
      await recordRedemption(d.id, orderIds[0] ?? null, input.customerId ?? null, input.customerEmail, resolved.couponDiscount, resolved.appliedCouponCode);
      snapshotItems.push({ discountId: d.id, name: d.name, code: resolved.appliedCouponCode, originalPrice: subtotal, discountAmount: resolved.couponDiscount, finalPrice: subtotal - resolved.couponDiscount, quantity: input.cart.reduce((s, i) => s + i.quantity, 0) });
    }
    if (snapshotItems.length && orderIds[0]) await recordOrderDiscounts(orderIds[0], snapshotItems);
  } catch (e) {
    console.error("Discount snapshot recording failed", e);
  }

  if ((input.paymentMethod ?? "manual") === "manual") {
    try {
      const { completeReservationsForOrder } = await import("../lib/discounts");
      await completeReservationsForOrder(orderIds).catch((e) => console.error("Reservation completion failed", e));
    } catch (e) { console.error("Reservation completion failed", e); }
    try {
      const rows = await db.select().from(orders).where(inArray(orders.id, orderIds));
      await sendOrderReceipt(rows, { paid: false, methodLabel: "Order request" });
    } catch (error) {
      console.error("Order confirmation email failed", error);
    }
  }

  return { orderIds, discountAmount, shippingCost: shipping.price };
}

export async function validateCoupon(code: string, subtotal: number, context?: { customerId?: number | null; customerEmail?: string | null }) {
  if (typeof code !== "string" || code.length > 50 || !Number.isSafeInteger(subtotal) || subtotal < 0) throw new Error("Invalid coupon request");
  const upper = code.trim().toUpperCase();
  // Try discounts table first
  const [d] = await db.select().from(discounts).where(eq(discounts.code, upper));
  if (d) {
    if (!d.active || !isDiscountActiveNow(d)) throw new Error("Invalid or inactive coupon");
    if (d.maxUses !== null && (d.uses ?? 0) >= (d.maxUses ?? 0)) throw new Error("Usage limit reached");
    if (subtotal * 100 < (d.minOrder ?? 0)) throw new Error(`Minimum order JMD ${((d.minOrder ?? 0) / 100).toFixed(2)} required`);
    if (d.perCustomerLimit) {
      const conds = [eq(discountRedemptions.discountId, d.id)];
      if (context?.customerId) conds.push(eq(discountRedemptions.customerId, context.customerId));
      else if (context?.customerEmail) conds.push(eq(discountRedemptions.customerEmail, context.customerEmail.trim().toLowerCase()));
      const prior = context?.customerId || context?.customerEmail ? await db.select({ id: discountRedemptions.id }).from(discountRedemptions).where(and(...conds)) : [];
      if (prior.length >= d.perCustomerLimit) throw new Error("Usage limit reached");
    }
    let discount = 0;
    if (d.type === "percent") discount = Math.round((subtotal * d.value) / 100);
    else if (d.type === "fixed") discount = Math.min(Math.round(d.value / 100), subtotal);
    if (d.maxDiscount !== null && d.maxDiscount !== undefined) discount = Math.min(discount, Math.round(d.maxDiscount / 100));
    discount = Math.min(discount, subtotal);
    if (discount <= 0) throw new Error("Invalid or inactive coupon");
    return { discount, type: d.type, amount: d.value };
  }
  // Legacy coupons table
  const [coupon] = await db.select().from(coupons).where(eq(coupons.code, upper));
  if (!coupon || !coupon.active) throw new Error("Invalid or inactive coupon");
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) throw new Error("Coupon has expired");
  if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses) throw new Error("Usage limit reached");
  if (subtotal * 100 < coupon.minOrder) throw new Error(`Minimum order JMD ${(coupon.minOrder / 100).toFixed(2)} required`);

  const discount = coupon.type === "percent"
    ? Math.round((subtotal * coupon.amount) / 100)
    : Math.min(Math.round(coupon.amount / 100), subtotal);

  return { discount, type: coupon.type, amount: coupon.amount };
}
