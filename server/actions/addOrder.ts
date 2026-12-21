"use server";

import db from "../index";
import { randomUUID } from "crypto";
import { orders, coupons, products } from "../schema";
import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { resolveShippingOption } from "../lib/shipping";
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
  const resolved = await (await import("../lib/discounts")).resolveCartDiscounts(
    input.cart.map((i) => ({ id: i.id, quantity: i.quantity, color: i.color })),
    input.couponCode,
  );
  discountAmount = resolved.totalDiscount;
  if (resolved.appliedCouponCode) appliedCoupon = resolved.appliedCouponCode;

  // Reserve coupon usage if a coupon code is applied.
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
      if (reservedCoupon) reservedCouponId = reservedCoupon.id;
    }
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
    throw error;
  }

  const orderIds = inserted.map((r) => r.id);
  // Record discount snapshots and redemptions.
  try {
    const { recordRedemption, recordOrderDiscounts } = await import("../lib/discounts");
    const snapshotItems: Array<{ discountId?: number | null; name: string; code?: string | null; originalPrice: number; discountAmount: number; finalPrice: number; quantity: number }> = [];
    for (const did of resolved.appliedProductDiscountIds) {
      // find discount name
      const [drow] = await db.select().from((await import("../schema")).discounts).where(eq((await import("../schema")).discounts.id, did));
      const amt = resolved.productDiscountTotal; // aggregate; split not per-discount
      // record redemption per discount (amount split equally not exact, but okay)
      await recordRedemption(did, orderIds[0] ?? null, input.customerId ?? null, input.customerEmail, 0, null);
      snapshotItems.push({ discountId: did, name: drow?.name ?? "Product discount", code: null, originalPrice: subtotal, discountAmount: resolved.productDiscountTotal, finalPrice: subtotal - resolved.productDiscountTotal, quantity: input.cart.reduce((s, i) => s + i.quantity, 0) });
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
      const rows = await db.select().from(orders).where(inArray(orders.id, orderIds));
      await sendOrderReceipt(rows, { paid: false, methodLabel: "Order request" });
    } catch (error) {
      console.error("Order confirmation email failed", error);
    }
  }

  return { orderIds, discountAmount, shippingCost: shipping.price };
}

export async function validateCoupon(code: string, subtotal: number) {
  if (typeof code !== "string" || code.length > 50 || !Number.isSafeInteger(subtotal) || subtotal < 0) throw new Error("Invalid coupon request");
  const upper = code.trim().toUpperCase();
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
