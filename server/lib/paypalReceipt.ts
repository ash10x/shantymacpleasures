import nodemailer from "nodemailer";
import { eq, inArray } from "drizzle-orm";
import db from "@/server/index";
import { orders, products } from "@/server/schema";

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

export async function sendPayPalReceipt(paypalOrderId: string, captureId: string, inventoryIssue = false) {
  const required = [process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_USER, process.env.SMTP_PASS];
  if (required.some((value) => !value)) {
    console.warn("PayPal receipt was not emailed because SMTP is not configured.");
    return;
  }
  const rows = await db.select().from(orders).where(eq(orders.paypalOrderId, paypalOrderId));
  if (!rows.length) return;
  const productIds = [...new Set(rows.map((row) => row.productId))];
  const productsList = await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, productIds));
  const names = new Map(productsList.map((product) => [product.id, product.name]));
  const total = rows.reduce((sum, row) => sum + row.totalPrice, 0) - rows[0].discountAmount + rows[0].shippingCost;
  const money = new Intl.NumberFormat("en-JM", { style: "currency", currency: "JMD", maximumFractionDigits: 0 }).format(total);
  const fulfillmentMessage = inventoryIssue
    ? "Your payment is confirmed. We are reviewing item availability and will contact you about fulfillment."
    : "Your order is being processed.";
  const itemHtml = rows.map((row) => `<li>${escapeHtml(names.get(row.productId) ?? "Product")}${row.productColor ? ` (${escapeHtml(row.productColor)})` : ""} × ${row.quantity} — ${new Intl.NumberFormat("en-JM", { style: "currency", currency: "JMD", maximumFractionDigits: 0 }).format(row.totalPrice)}</li>`).join("");
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: rows[0].customerEmail,
    subject: `Payment confirmed — ShantyMac order #${rows[0].id}`,
    text: `Your PayPal payment was confirmed. Order #${rows[0].id}. ${fulfillmentMessage} Total paid: ${money}. PayPal transaction: ${captureId}.`,
    html: `<div style="font-family:Arial,sans-serif;color:#251a28;max-width:600px;margin:auto"><h1>Payment confirmed</h1><p>Thank you, ${escapeHtml(rows[0].customerName)}. ${fulfillmentMessage}</p><p>Order reference: <strong>#${rows[0].id}</strong></p><ul>${itemHtml}</ul><p>Total paid: <strong>${money}</strong></p><p>PayPal transaction: <code>${escapeHtml(captureId)}</code></p></div>`,
  });
}
