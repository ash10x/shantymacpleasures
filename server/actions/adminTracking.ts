"use server";

import db from "../index";
import { orders, shipments, shipmentEvents, notificationRecords, products, users } from "../schema";
import { eq, desc, and, inArray } from "drizzle-orm";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";
import { sendTrackingUpdateEmail } from "../lib/trackingEmail";

export type ShipmentInput = {
  orderId: number;
  carrierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  shipmentStatus?: string;
  shippedAt?: string | null;
  estimatedDeliveryAt?: string | null;
  deliveredAt?: string | null;
  internalNotes?: string;
  customerVisibleMessage?: string;
  notifyCustomer?: boolean;
};

function toDate(value: string | null | undefined) {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  return session;
}

export async function getShipmentsForOrder(orderId: number) {
  await requireAdmin();
  if (!Number.isSafeInteger(orderId) || orderId < 1) throw new Error("Invalid order id");
  const rows = await db.select().from(shipments).where(eq(shipments.orderId, orderId)).orderBy(desc(shipments.createdAt));
  const ids = rows.map((r) => r.id);
  const events = ids.length
    ? await db.select().from(shipmentEvents).where(inArray(shipmentEvents.shipmentId, ids)).orderBy(desc(shipmentEvents.eventTimestamp))
    : [];
  return rows.map((s) => ({ ...s, events: events.filter((e) => e.shipmentId === s.id) }));
}

export async function createShipment(input: ShipmentInput) {
  const session = await requireAdmin();
  if (!Number.isSafeInteger(input.orderId) || input.orderId < 1) throw new Error("Invalid order id");

  const [order] = await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1);
  if (!order) throw new Error("Order not found");

  const [shipment] = await db.insert(shipments).values({
    orderId: input.orderId,
    carrierName: input.carrierName?.trim() || "",
    trackingNumber: input.trackingNumber?.trim() || "",
    trackingUrl: input.trackingUrl?.trim() || "",
    shipmentStatus: input.shipmentStatus || "pending",
    shippedAt: toDate(input.shippedAt),
    estimatedDeliveryAt: toDate(input.estimatedDeliveryAt),
    deliveredAt: toDate(input.deliveredAt),
    internalNotes: input.internalNotes?.trim() || "",
  }).returning();

  await db.insert(shipmentEvents).values({
    shipmentId: shipment.id,
    status: shipment.shipmentStatus,
    description: input.customerVisibleMessage?.trim() || "Shipment created",
    eventSource: "admin",
    visibleToCustomer: true,
    createdBy: session.id,
    eventTimestamp: new Date(),
  });

  if (input.notifyCustomer) {
    await notifyCustomer(order, shipment, input.customerVisibleMessage?.trim() || "Your shipment has been created.");
  }

  await writeAuditLog("CREATE_SHIPMENT", "order", input.orderId, `Shipment #${shipment.id} created`, session.id);
  return shipment;
}

export async function updateShipment(shipmentId: number, input: Partial<ShipmentInput> & { customerVisibleMessage?: string; notifyCustomer?: boolean }) {
  const session = await requireAdmin();
  if (!Number.isSafeInteger(shipmentId) || shipmentId < 1) throw new Error("Invalid shipment id");

  const [existing] = await db.select().from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
  if (!existing) throw new Error("Shipment not found");

  const [order] = await db.select().from(orders).where(eq(orders.id, existing.orderId)).limit(1);
  if (!order) throw new Error("Order not found");

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (input.carrierName !== undefined) update.carrierName = input.carrierName.trim();
  if (input.trackingNumber !== undefined) update.trackingNumber = input.trackingNumber.trim();
  if (input.trackingUrl !== undefined) update.trackingUrl = input.trackingUrl.trim();
  if (input.shipmentStatus !== undefined) update.shipmentStatus = input.shipmentStatus;
  if (input.shippedAt !== undefined) update.shippedAt = toDate(input.shippedAt);
  if (input.estimatedDeliveryAt !== undefined) update.estimatedDeliveryAt = toDate(input.estimatedDeliveryAt);
  if (input.deliveredAt !== undefined) update.deliveredAt = toDate(input.deliveredAt);
  if (input.internalNotes !== undefined) update.internalNotes = input.internalNotes.trim();

  const [updated] = await db.update(shipments).set(update).where(eq(shipments.id, shipmentId)).returning();

  const statusChanged = input.shipmentStatus !== undefined && input.shipmentStatus !== existing.shipmentStatus;
  if (statusChanged || input.customerVisibleMessage) {
    await db.insert(shipmentEvents).values({
      shipmentId,
      status: updated.shipmentStatus,
      description: input.customerVisibleMessage?.trim() || `Status updated to ${updated.shipmentStatus}`,
      eventSource: "admin",
      visibleToCustomer: true,
      createdBy: session.id,
      eventTimestamp: new Date(),
    });
  }

  if (input.notifyCustomer) {
    await notifyCustomer(order, updated, input.customerVisibleMessage?.trim() || `Shipment status: ${updated.shipmentStatus}`);
  }

  await writeAuditLog("UPDATE_SHIPMENT", "order", existing.orderId, `Shipment #${shipmentId} updated`, session.id);
  return updated;
}

async function notifyCustomer(order: typeof orders.$inferSelect, shipment: typeof shipments.$inferSelect, message: string) {
  const type = `shipment_${shipment.shipmentStatus}`;
  // idempotency check
  const [existing] = await db.select().from(notificationRecords)
    .where(and(eq(notificationRecords.orderId, order.id), eq(notificationRecords.notificationType, type), eq(notificationRecords.shipmentId, shipment.id)))
    .limit(1);
  if (existing && existing.deliveryStatus === "sent") return;

  let recordId: number | null = null;
  try {
    const [rec] = await db.insert(notificationRecords).values({
      orderId: order.id,
      shipmentId: shipment.id,
      notificationType: type,
      recipientEmail: order.customerEmail,
      deliveryStatus: "pending",
    }).onConflictDoNothing().returning({ id: notificationRecords.id });
    recordId = rec?.id ?? null;
  } catch {
    // ignore
  }

  try {
    await sendTrackingUpdateEmail(order, shipment, message);
    if (recordId) {
      await db.update(notificationRecords).set({ deliveryStatus: "sent", sentAt: new Date() }).where(eq(notificationRecords.id, recordId));
    }
  } catch (err) {
    console.error("Tracking email failed", err);
    if (recordId) {
      await db.update(notificationRecords).set({ deliveryStatus: "failed" }).where(eq(notificationRecords.id, recordId));
    }
  }
}

export async function addTrackingEvent(shipmentId: number, input: { status: string; description?: string; location?: string; visibleToCustomer?: boolean }) {
  const session = await requireAdmin();
  if (!Number.isSafeInteger(shipmentId) || shipmentId < 1) throw new Error("Invalid shipment id");
  const [shipment] = await db.select().from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
  if (!shipment) throw new Error("Shipment not found");
  const [ev] = await db.insert(shipmentEvents).values({
    shipmentId,
    status: input.status,
    description: input.description?.trim() || "",
    location: input.location?.trim() || null,
    eventSource: "admin",
    visibleToCustomer: input.visibleToCustomer ?? true,
    createdBy: session.id,
    eventTimestamp: new Date(),
  }).returning();
  await writeAuditLog("ADD_TRACKING_EVENT", "shipment", shipmentId, `Event ${input.status}`, session.id);
  return ev;
}

export async function deleteShipment(shipmentId: number) {
  const session = await requireAdmin();
  if (!Number.isSafeInteger(shipmentId) || shipmentId < 1) throw new Error("Invalid shipment id");
  const [s] = await db.delete(shipments).where(eq(shipments.id, shipmentId)).returning();
  if (!s) throw new Error("Shipment not found");
  await writeAuditLog("DELETE_SHIPMENT", "shipment", shipmentId, `Deleted shipment #${shipmentId}`, session.id);
  return s;
}
