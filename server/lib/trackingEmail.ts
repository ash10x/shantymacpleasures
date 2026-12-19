import nodemailer from "nodemailer";
import db from "@/server/index";
import { orders, products } from "@/server/schema";
import { inArray } from "drizzle-orm";
import { shipments } from "@/server/schema";

type OrderRow = typeof orders.$inferSelect;
type ShipmentRow = typeof shipments.$inferSelect;

function smtpConfigured() {
  return [process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_USER, process.env.SMTP_PASS].every(Boolean);
}

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

const escapeHtml = (v: string) => v.replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export async function sendTrackingUpdateEmail(order: OrderRow, shipment: ShipmentRow, message: string) {
  if (!smtpConfigured()) {
    console.warn("Tracking email not sent: SMTP not configured.");
    return;
  }
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const transporter = createTransporter();
  const trackUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://www.shantymacpleasures.com"}/track-order?order=${order.orderNumber}&email=${encodeURIComponent(order.customerEmail)}`;
  const trackingLink = shipment.trackingUrl ? `<p>Tracking link: <a href="${escapeHtml(shipment.trackingUrl)}">${escapeHtml(shipment.trackingUrl)}</a></p>` : "";
  const html = `<div style="font-family:Arial,sans-serif;color:#251a28;max-width:600px;margin:auto">
<h1>Order update — #${order.orderNumber}</h1>
<p>Hi ${escapeHtml(order.customerName)},</p>
<p>${escapeHtml(message)}</p>
<p>Order: <strong>#${order.orderNumber}</strong></p>
${shipment.carrierName ? `<p>Carrier: ${escapeHtml(shipment.carrierName)}</p>` : ""}
${shipment.trackingNumber ? `<p>Tracking number: <code>${escapeHtml(shipment.trackingNumber)}</code></p>` : ""}
${shipment.estimatedDeliveryAt ? `<p>Estimated delivery: ${new Date(shipment.estimatedDeliveryAt).toLocaleDateString()}</p>` : ""}
${trackingLink}
<p><a href="${trackUrl}" style="display:inline-block;padding:10px 18px;background:#641B2B;color:#fff;border-radius:999px;text-decoration:none">Track My Order</a></p>
</div>`;
  await transporter.sendMail({
    from,
    to: order.customerEmail,
    subject: `Order update — ShantyMac order #${order.orderNumber}`,
    text: `${message} Order #${order.orderNumber}. ${shipment.carrierName ? `Carrier: ${shipment.carrierName}. ` : ""}${shipment.trackingNumber ? `Tracking: ${shipment.trackingNumber}. ` : ""}Track: ${trackUrl}`,
    html,
  });
}
