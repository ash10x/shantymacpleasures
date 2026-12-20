"use server";

import { headers } from "next/headers";
import db from "../index";
import { orders, shipments, shipmentEvents, products } from "../schema";
import { eq, and, inArray } from "drizzle-orm";
import { checkRateLimit } from "../lib/rateLimit";

export type TrackingResult = {
  order: {
    id: number;
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    status: string;
    paymentStatus: string | null;
    paymentMethod: string | null;
    createdAt: Date | null;
    totalPrice: number;
    shippingOptionName: string | null;
    shippingCost: number;
    customerAddress: string | null;
    customerCity: string | null;
    discountAmount: number;
  };
  items: { name: string; quantity: number; lineTotal: number; color: string }[];
  shipments: Array<{
    id: number;
    carrierName: string;
    trackingNumber: string;
    trackingUrl: string;
    shipmentStatus: string;
    shippedAt: Date | null;
    estimatedDeliveryAt: Date | null;
    deliveredAt: Date | null;
    events: Array<{ id: number; status: string; description: string; location: string | null; visibleToCustomer: boolean; eventTimestamp: Date | null }>;
  }>;
};

export async function lookupOrderTracking(orderNumber: string, email: string): Promise<TrackingResult | { error: string }> {
  // rate limit by IP
  try {
    const h = await headers();
    const req = new Request("http://local", { headers: h as HeadersInit });
    const rl = await checkRateLimit(req, "track-order", 10, 60_000);
    if (rl) return { error: "Too many requests. Please wait and try again." };
  } catch {
    // ignore
  }

  const code = (orderNumber || "").trim();
  if (!code) return { error: "Enter a valid order number." };
  const trimmedEmail = (email || "").trim();
  if (!trimmedEmail) return { error: "Enter the email address used for the order." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) return { error: "Enter a valid email address." };

  const [order] = await db.select().from(orders).where(eq(orders.orderNumber, code)).limit(1);
  if (!order) return { error: "Order not found." };
  if (trimmedEmail && order.customerEmail.toLowerCase() !== trimmedEmail.toLowerCase()) return { error: "Order not found." };

  const orderShipments = await db.select().from(shipments).where(eq(shipments.orderId, order.id)).orderBy(shipments.createdAt);
  const shipmentIds = orderShipments.map((s) => s.id);
  const events = shipmentIds.length
    ? await db.select().from(shipmentEvents).where(inArray(shipmentEvents.shipmentId, shipmentIds)).orderBy(shipmentEvents.eventTimestamp)
    : [];

  // items: orders table is per-line; fetch product names
  const productIds = [order.productId];
  const productRows = productIds.length ? await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, productIds)) : [];
  const nameMap = new Map(productRows.map((p) => [p.id, p.name]));

  // Need all order lines with same customer? Orders are per product line sharing id? Actually each cart line creates separate order row with own id. But orderNumber is single id. So one line. But receipt groups by... Actually placeOrder inserts multiple rows (one per cart line) each with own id. So "order number" per line. Tracking per line. Items array just this line. But user expects full order. Hmm.

  // To support full order grouping, group by createdAt + customerEmail? Risky. For now return this line. But spec wants items purchased. Let's group recent orders by same customer+timestamp minute? Simpler: find orders with same customerEmail and createdAt within same minute. 
  const siblings = await db.select().from(orders).where(eq(orders.customerEmail, order.customerEmail));
  const sameBatch = siblings.filter((o) => {
    if (!o.createdAt || !order.createdAt) return o.id === order.id;
    return Math.abs(new Date(o.createdAt).getTime() - new Date(order.createdAt).getTime()) < 60_000;
  });

  const allProductIds = [...new Set(sameBatch.map((o) => o.productId))];
  const allProducts = allProductIds.length ? await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, allProductIds)) : [];
  const allNames = new Map(allProducts.map((p) => [p.id, p.name]));

  const items = sameBatch.map((o) => ({
    name: allNames.get(o.productId) ?? "Product",
    quantity: o.quantity,
    lineTotal: o.totalPrice,
    color: o.productColor,
  }));

  const total = sameBatch.reduce((s, o) => s + o.totalPrice, 0) - (sameBatch[0]?.discountAmount ?? 0) + (sameBatch[0]?.shippingCost ?? 0);

  return {
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt,
      totalPrice: total,
      shippingOptionName: order.shippingOptionName,
      shippingCost: order.shippingCost,
      customerAddress: order.customerAddress,
      customerCity: order.customerCity,
      discountAmount: order.discountAmount,
    },
    items,
    shipments: orderShipments.map((s) => ({
      id: s.id,
      carrierName: s.carrierName,
      trackingNumber: s.trackingNumber,
      trackingUrl: s.trackingUrl,
      shipmentStatus: s.shipmentStatus,
      shippedAt: s.shippedAt,
      estimatedDeliveryAt: s.estimatedDeliveryAt,
      deliveredAt: s.deliveredAt,
      events: events.filter((e) => e.shipmentId === s.id && e.visibleToCustomer).map((e) => ({
        id: e.id,
        status: e.status,
        description: e.description,
        location: e.location,
        visibleToCustomer: e.visibleToCustomer,
        eventTimestamp: e.eventTimestamp,
      })),
    })),
  };
}
