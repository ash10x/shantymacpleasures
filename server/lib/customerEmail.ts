import nodemailer from "nodemailer";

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

export async function sendCustomerEmail(to: string, subject: string, text: string, html: string) {
  if (!smtpConfigured()) { console.warn("Customer email not sent (SMTP not configured)"); return; }
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const transporter = createTransporter();
  await transporter.sendMail({ from, to, subject, text, html: `<div style="font-family:Arial,sans-serif;color:#251a28;max-width:600px;margin:auto">${html}</div>` });
}
