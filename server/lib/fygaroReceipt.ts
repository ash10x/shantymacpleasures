import nodemailer from "nodemailer";
import { eq, inArray } from "drizzle-orm";
import db from "@/server/index";
import { orders, products } from "@/server/schema";

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

export async function sendFygaroReceipt(reference: string, transactionId: string, inventoryIssue = false) {
  const required = [process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_USER, process.env.SMTP_PASS];
  if (required.some((value) => !value)) { console.warn("Fygaro receipt not sent: SMTP is not configured."); return; }
  const rows = await db.select().from(orders).where(eq(orders.fygaroReference, reference));
  if (!rows.length) return;
  const productIds = [...new Set(rows.map((row) => row.productId))];
  const productRows = await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, productIds));
  const names = new Map(productRows.map((product) => [product.id, product.name]));
  const total = rows.reduce((sum, row) => sum + row.totalPrice, 0) - rows[0].discountAmount + rows[0].shippingCost;
  const money = new Intl.NumberFormat("en-JM", { style: "currency", currency: "JMD", maximumFractionDigits: 2 }).format(total);
  const list = rows.map((row) => `<li>${escapeHtml(names.get(row.productId) ?? "Product")}${row.productColor ? ` (${escapeHtml(row.productColor)})` : ""} × ${row.quantity}</li>`).join("");
  const transporter = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT), secure: process.env.SMTP_SECURE === "true", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  const inventoryMessage = inventoryIssue ? "Inventory needs a manual review. Our team will contact you about fulfillment." : "Your order is being processed.";
  const text = `Fygaro payment was verified. Order #${rows[0].id}. Customer: ${rows[0].customerName} (${rows[0].customerEmail}). Items: ${rows.map((row) => `${names.get(row.productId) ?? "Product"} × ${row.quantity}`).join(", ")}. Total paid: ${money}. Transaction: ${transactionId}.${inventoryIssue ? " Inventory review required." : ""}`;
  const html = `<div style="font-family:Arial,sans-serif;color:#251a28;max-width:600px;margin:auto"><h1>Payment confirmed</h1><p>Thank you, ${escapeHtml(rows[0].customerName)}. ${inventoryMessage}</p><p>Order reference: <strong>#${rows[0].id}</strong></p><ul>${list}</ul><p>Total paid: <strong>${money}</strong></p><p>Fygaro transaction: <code>${escapeHtml(transactionId)}</code></p></div>`;
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: rows[0].customerEmail,
    subject: `Payment confirmed — ShantyMac order #${rows[0].id}`,
    text: `Your ${text}`,
    html,
  });
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  if (adminEmail) await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: adminEmail,
    subject: `Paid Fygaro order #${rows[0].id}`,
    text,
    html: `<div style="font-family:Arial,sans-serif;color:#251a28;max-width:600px;margin:auto"><h1>Paid order received</h1><p>Customer: ${escapeHtml(rows[0].customerName)} (${escapeHtml(rows[0].customerEmail)})</p><p>Order: #${rows[0].id}</p><ul>${list}</ul><p>Total paid: <strong>${money}</strong></p><p>Fygaro transaction: <code>${escapeHtml(transactionId)}</code></p>${inventoryIssue ? "<p><strong>Inventory review required.</strong></p>" : ""}</div>`,
  });
}
