import nodemailer from "nodemailer";
import { inArray } from "drizzle-orm";
import db from "@/server/index";
import { orders, products, users } from "@/server/schema";

type OrderRow = typeof orders.$inferSelect;

const jmd = new Intl.NumberFormat("en-JM", { style: "currency", currency: "JMD", maximumFractionDigits: 2 });
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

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

async function adminRecipients() {
  const configured = process.env.ADMIN_EMAIL?.trim();
  if (configured) return configured.split(",").map((email) => email.trim()).filter(Boolean);
  try {
    const rows = await db.select({ email: users.email }).from(users);
    return [...new Set(rows.map((row) => row.email.trim()).filter(Boolean))];
  } catch (error) {
    console.error("Could not load admin email addresses", error);
    return [];
  }
}

export type OrderReceiptOptions = {
  paid: boolean;
  methodLabel: string;
  transactionId?: string;
  inventoryIssue?: boolean;
};

/** Send an order receipt to the customer and a copy to the store admins. */
export async function sendOrderReceipt(rows: OrderRow[], options: OrderReceiptOptions) {
  if (!rows.length) return;
  if (!smtpConfigured()) {
    console.warn("Order receipt was not emailed because SMTP is not configured.");
    return;
  }
  const first = rows[0];
  const productIds = [...new Set(rows.map((row) => row.productId))];
  const productRows = productIds.length
    ? await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, productIds))
    : [];
  const names = new Map(productRows.map((product) => [product.id, product.name]));

  const subtotal = rows.reduce((sum, row) => sum + row.totalPrice, 0);
  const discount = rows.reduce((sum, row) => sum + row.discountAmount, 0);
  const shipping = first.shippingCost;
  const total = subtotal - discount + shipping;
  const items = rows.map((row) => ({
    name: names.get(row.productId) ?? "Product",
    color: row.productColor,
    quantity: row.quantity,
    lineTotal: row.totalPrice,
  }));

  const itemHtml = items.map((item) => `<li>${escapeHtml(item.name)}${item.color ? ` (${escapeHtml(item.color)})` : ""} × ${item.quantity} — ${jmd.format(item.lineTotal)}</li>`).join("");
  const itemText = items.map((item) => `${item.name}${item.color ? ` (${item.color})` : ""} × ${item.quantity} — ${jmd.format(item.lineTotal)}`).join("; ");
  const totalsHtml = `<p>Subtotal: ${jmd.format(subtotal)}</p>${discount > 0 ? `<p>Discount: −${jmd.format(discount)}</p>` : ""}${first.shippingOptionName ? `<p>Shipping (${escapeHtml(first.shippingOptionName)}): ${shipping > 0 ? jmd.format(shipping) : "Free"}</p>` : shipping > 0 ? `<p>Shipping: ${jmd.format(shipping)}</p>` : ""}<p>${options.paid ? "Total paid" : "Order total"}: <strong>${jmd.format(total)}</strong></p>`;
  const totalsText = `Subtotal: ${jmd.format(subtotal)}${discount > 0 ? `; Discount: −${jmd.format(discount)}` : ""}${first.shippingOptionName ? `; Shipping (${first.shippingOptionName}): ${shipping > 0 ? jmd.format(shipping) : "Free"}` : shipping > 0 ? `; Shipping: ${jmd.format(shipping)}` : ""}; ${options.paid ? "Total paid" : "Order total"}: ${jmd.format(total)}`;

  const customerMessage = options.paid
    ? options.inventoryIssue
      ? "Your payment is confirmed. We are reviewing item availability and will contact you about fulfillment."
      : "Your payment is confirmed. Your order is being processed."
    : "We received your order request. Our team will contact you to arrange payment.";
  const paymentLine = options.transactionId ? ` Transaction reference: ${options.transactionId}.` : "";

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const transporter = createTransporter();

  await transporter.sendMail({
    from,
    to: first.customerEmail,
    subject: `${options.paid ? "Payment receipt" : "Order request received"} — ShantyMac order #${first.id}`,
    text: `${customerMessage} Order #${first.id}. Items: ${itemText}. ${totalsText}. Payment method: ${options.methodLabel}.${paymentLine}`,
    html: `<div style="font-family:Arial,sans-serif;color:#251a28;max-width:600px;margin:auto"><h1>${options.paid ? "Payment receipt" : "Order request received"}</h1><p>Thank you, ${escapeHtml(first.customerName)}. ${customerMessage}</p><p>Order reference: <strong>#${first.id}</strong></p><ul>${itemHtml}</ul>${totalsHtml}<p>Payment method: ${escapeHtml(options.methodLabel)}</p>${options.transactionId ? `<p>Transaction: <code>${escapeHtml(options.transactionId)}</code></p>` : ""}${options.inventoryIssue ? "<p><strong>We are reviewing item availability.</strong></p>" : ""}</div>`,
  });

  const admins = await adminRecipients();
  if (!admins.length) {
    console.warn("Admin order confirmation was not emailed because no admin email is configured.");
    return;
  }
  const contact = `${first.customerName} (${first.customerEmail}${first.customerPhone ? `, ${first.customerPhone}` : ""})`;
  await transporter.sendMail({
    from,
    to: admins.join(", "),
    subject: `${options.paid ? "Paid order" : "New order request"} #${first.id} — ${options.methodLabel}`,
    text: `${options.paid ? "Paid order received" : "New order request"} #${first.id}. Customer: ${contact}. Items: ${itemText}. ${totalsText}. Payment method: ${options.methodLabel}.${paymentLine}${options.inventoryIssue ? " Inventory review required." : ""}`,
    html: `<div style="font-family:Arial,sans-serif;color:#251a28;max-width:600px;margin:auto"><h1>${options.paid ? "Paid order received" : "New order request"}</h1><p>Customer: ${escapeHtml(contact)}</p><p>Order: #${first.id}</p><ul>${itemHtml}</ul>${totalsHtml}<p>Payment method: ${escapeHtml(options.methodLabel)}</p>${options.transactionId ? `<p>Transaction: <code>${escapeHtml(options.transactionId)}</code></p>` : ""}${options.inventoryIssue ? "<p><strong>Inventory review required.</strong></p>" : ""}</div>`,
  });
}
