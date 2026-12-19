"use server";

import db from "../index";
import { orders } from "../schema";
import { eq, desc } from "drizzle-orm";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";

export async function getOrders() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  try {
    return await db.select().from(orders).orderBy(desc(orders.createdAt));
  } catch (error) {
    // Older databases may not have the additive payment columns yet. Keep the
    // fulfillment screen usable until the guarded schema repair is applied.
    const paymentColumns = "payment_method|paypal_order_id|paypal_request_key|paypal_capture_id|fygaro_request_key|fygaro_reference|fygaro_payment_reference|fygaro_transaction_id|fygaro_auth_code|payment_status|payment_amount|payment_currency|payment_date";
    const causes: Array<{ code?: unknown; message?: unknown }> = [];
    const seen = new Set<unknown>();
    let current: unknown = error;
    while (current && typeof current === "object" && !seen.has(current)) {
      seen.add(current);
      const item = current as { code?: unknown; message?: unknown; cause?: unknown };
      causes.push(item);
      current = item.cause;
    }
    const hasUndefinedColumnCode = causes.some((item) => item.code === "42703");
    // PostgreSQL generally reports `column "payment_method" does not exist`;
    // the table name is not part of that message for a SELECT query.
    const missingPaymentColumn = causes.some((item) =>
      typeof item.message === "string" &&
      new RegExp(`column\\s+(?:["']?orders["']?\\.)?["']?(?:${paymentColumns})["']?\\s+does not exist`, "i").test(item.message),
    );
    const paymentColumnMissing = hasUndefinedColumnCode && missingPaymentColumn;
    if (!paymentColumnMissing) throw error;

    const legacyOrders = await db.select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      productId: orders.productId,
      quantity: orders.quantity,
      totalPrice: orders.totalPrice,
      productColor: orders.productColor,
      customerName: orders.customerName,
      customerEmail: orders.customerEmail,
      customerPhone: orders.customerPhone,
      customerAddress: orders.customerAddress,
      customerCity: orders.customerCity,
      couponCode: orders.couponCode,
      discountAmount: orders.discountAmount,
      shippingOptionId: orders.shippingOptionId,
      shippingOptionName: orders.shippingOptionName,
      shippingCost: orders.shippingCost,
      status: orders.status,
      createdAt: orders.createdAt,
    }).from(orders).orderBy(desc(orders.createdAt));

    return legacyOrders.map((order) => ({
      ...order,
      orderNumber: order.orderNumber ?? `ORD-${order.id}`,
      shippingOptionId: null,
      shippingOptionName: null,
      shippingCost: 0,
      paymentMethod: null,
      paypalOrderId: null,
      paypalRequestKey: null,
      paypalCaptureId: null,
      fygaroRequestKey: null,
      fygaroReference: null,
      fygaroPaymentReference: null,
      fygaroTransactionId: null,
      fygaroAuthCode: null,
      paymentStatus: null,
      paymentAmount: null,
      paymentCurrency: null,
      paymentDate: null,
    }));
  }
}

export async function updateOrderStatus(id: number, status: string) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");

  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid order id");
  const allowedTransitions: Record<string, string[]> = {
    pending: ["processing", "cancelled"],
    inventory_review: ["processing", "cancelled"],
    processing: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: [],
    cancelled: [],
  };
  const [current] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, id)).limit(1);
  if (!current) throw new Error("Order not found");
  if (!allowedTransitions[current.status]?.includes(status)) throw new Error("Invalid order status transition");

  const [order] = await db.update(orders).set({ status }).where(eq(orders.id, id)).returning();
  await writeAuditLog("UPDATE_ORDER_STATUS", "order", id, `Order #${id}: ${current.status} → ${status}`, session.id);
  return order;
}

export async function deleteOrder(id: number) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid order id");
  const [order] = await db.delete(orders).where(eq(orders.id, id)).returning();
  if (!order) throw new Error("Order not found");
  await writeAuditLog("DELETE_ORDER", "order", id, `Deleted order #${id}`, session.id);
  return order;
}
