"use server";

import { headers } from "next/headers";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import db from "../index";
import { customers, customerVerificationTokens, customerPasswordResetTokens, customerPreferences } from "../schema";
import { eq, and, gt, isNull } from "drizzle-orm";
import { setCustomerCookie, clearCustomerCookie, signCustomerToken, getCustomerSession } from "../lib/customerAuth";
import { checkRateLimit } from "../lib/rateLimit";
import { sendCustomerEmail } from "../lib/customerEmail";

const PASSWORD_MIN = 8;

function validEmail(e: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

async function rateLimit(bucket: string, limit = 10) {
  try {
    const h = await headers();
    const req = new Request("http://local", { headers: h as HeadersInit });
    return await checkRateLimit(req, bucket, limit, 60_000);
  } catch { return null; }
}

export async function registerCustomer(input: {
  firstName: string; lastName: string; email: string; password: string; confirmPassword: string; phone?: string; marketingConsent?: boolean; acceptTerms?: boolean;
}) {
  const rl = await rateLimit("customer-register", 5);
  if (rl) return { error: "Too many requests. Please wait." };

  if (!input.acceptTerms) return { error: "You must accept the terms and conditions." };
  if (!input.firstName?.trim() || input.firstName.length > 120) return { error: "Enter a valid first name." };
  if (!input.lastName?.trim() || input.lastName.length > 120) return { error: "Enter a valid last name." };
  if (!validEmail(input.email) || input.email.length > 255) return { error: "Enter a valid email address." };
  if (input.password.length < PASSWORD_MIN) return { error: `Password must be at least ${PASSWORD_MIN} characters.` };
  if (input.password !== input.confirmPassword) return { error: "Passwords do not match." };

  const email = input.email.trim().toLowerCase();
  const [existing] = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, email)).limit(1);
  if (existing) return { error: "An account with this email already exists." };

  const hash = await bcrypt.hash(input.password, 12);
  const [customer] = await db.insert(customers).values({
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email,
    passwordHash: hash,
    phoneNumber: input.phone?.trim() || null,
    marketingConsent: !!input.marketingConsent,
  }).returning();

  await db.insert(customerPreferences).values({ customerId: customer.id, marketingEmailConsent: !!input.marketingConsent });

  // verification token
  const raw = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
  await db.insert(customerVerificationTokens).values({
    customerId: customer.id,
    tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.shantymacpleasures.com";
  await sendCustomerEmail(email, "Verify your ShantyMac account", `Welcome! Verify your email: ${baseUrl}/verify-email?token=${raw}`, `<p>Hi ${input.firstName},</p><p>Welcome to ShantyMac Pleasures. Please verify your email by clicking <a href="${baseUrl}/verify-email?token=${raw}">here</a>.</p>`);

  // auto sign in but unverified
  const token = await signCustomerToken({ id: customer.id, email });
  await setCustomerCookie(token, false);
  return { success: true, customerId: customer.id };
}

export async function loginCustomer(input: { email: string; password: string; remember?: boolean }) {
  const rl = await rateLimit("customer-login", 10);
  if (rl) return { error: "Too many requests. Please wait." };

  if (!validEmail(input.email)) return { error: "Enter a valid email address." };
  const email = input.email.trim().toLowerCase();
  const [customer] = await db.select().from(customers).where(eq(customers.email, email)).limit(1);
  if (!customer) return { error: "Invalid email or password." };
  const ok = await bcrypt.compare(input.password, customer.passwordHash);
  if (!ok) return { error: "Invalid email or password." };
  if (customer.accountStatus !== "active") return { error: "Your account is not active." };

  const token = await signCustomerToken({ id: customer.id, email });
  await setCustomerCookie(token, !!input.remember);
  // link eligible guest orders
  const { orders } = await import("../schema");
  await db.update(orders).set({ customerId: customer.id }).where(and(eq(orders.customerEmail, email), isNull(orders.customerId)));
  return { success: true };
}

export async function logoutCustomer() {
  await clearCustomerCookie();
  redirect("/");
}

export async function verifyEmailToken(token: string) {
  if (!token || token.length < 10) return { error: "Invalid token." };
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const [row] = await db.select().from(customerVerificationTokens).where(eq(customerVerificationTokens.tokenHash, tokenHash)).limit(1);
  if (!row || row.usedAt) return { error: "This verification link is invalid or has already been used." };
  if (new Date(row.expiresAt) < new Date()) return { error: "This verification link has expired." };
  await db.update(customerVerificationTokens).set({ usedAt: new Date() }).where(eq(customerVerificationTokens.id, row.id));
  await db.update(customers).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(customers.id, row.customerId));
  return { success: true };
}

export async function resendVerification() {
  const session = await (await import("../lib/customerAuth")).getCustomerSession();
  if (!session) return { error: "Not signed in." };
  const [customer] = await db.select().from(customers).where(eq(customers.id, session.id)).limit(1);
  if (!customer) return { error: "Account not found." };
  if (customer.emailVerifiedAt) return { success: true, alreadyVerified: true };

  const raw = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
  await db.insert(customerVerificationTokens).values({ customerId: customer.id, tokenHash, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) });

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.shantymacpleasures.com";
  await sendCustomerEmail(customer.email, "Verify your ShantyMac account", `Verify your email: ${baseUrl}/verify-email?token=${raw}`, `<p>Hi ${customer.firstName},</p><p>Please verify your email by clicking <a href="${baseUrl}/verify-email?token=${raw}">here</a>.</p>`);
  return { success: true };
}

export async function forgotPassword(input: { email: string }) {
  const rl = await rateLimit("customer-forgot", 5);
  if (rl) return { error: "Too many requests. Please wait." };
  const email = (input.email || "").trim().toLowerCase();
  // generic response
  const [customer] = validEmail(email) ? await db.select().from(customers).where(eq(customers.email, email)).limit(1) : [null];
  if (customer) {
    const raw = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
    await db.insert(customerPasswordResetTokens).values({ customerId: customer.id, tokenHash, expiresAt: new Date(Date.now() + 60 * 60 * 1000) });
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.shantymacpleasures.com";
    await sendCustomerEmail(customer.email, "Reset your ShantyMac password", `Reset your password: ${baseUrl}/reset-password?token=${raw}`, `<p>Hi ${customer.firstName},</p><p>Reset your password by clicking <a href="${baseUrl}/reset-password?token=${raw}">here</a>. This link expires in 1 hour.</p>`);
  }
  return { success: true };
}

export async function resetPassword(input: { token: string; password: string; confirmPassword: string }) {
  if (input.password.length < PASSWORD_MIN) return { error: `Password must be at least ${PASSWORD_MIN} characters.` };
  if (input.password !== input.confirmPassword) return { error: "Passwords do not match." };
  const tokenHash = crypto.createHash("sha256").update(input.token).digest("hex");
  const [row] = await db.select().from(customerPasswordResetTokens).where(eq(customerPasswordResetTokens.tokenHash, tokenHash)).limit(1);
  if (!row || row.usedAt) return { error: "This reset link is invalid or has already been used." };
  if (new Date(row.expiresAt) < new Date()) return { error: "This reset link has expired." };
  const hash = await bcrypt.hash(input.password, 12);
  await db.update(customers).set({ passwordHash: hash, updatedAt: new Date() }).where(eq(customers.id, row.customerId));
  await db.update(customerPasswordResetTokens).set({ usedAt: new Date() }).where(eq(customerPasswordResetTokens.id, row.id));
  await sendCustomerEmail((await db.select({ email: customers.email }).from(customers).where(eq(customers.id, row.customerId)).limit(1))[0].email, "Your password was changed", "Your ShantyMac password was successfully changed.", "<p>Your password was changed successfully.</p>");
  return { success: true };
}

export async function changeCustomerPassword(input: { currentPassword: string; newPassword: string; confirmPassword: string }) {
  const session = await getCustomerSession();
  if (!session) return { error: "Not signed in." };
  if (input.newPassword.length < 8) return { error: "Password must be at least 8 characters." };
  if (input.newPassword !== input.confirmPassword) return { error: "Passwords do not match." };
  const [customer] = await db.select().from(customers).where(eq(customers.id, session.id)).limit(1);
  if (!customer) return { error: "Account not found." };
  const ok = await bcrypt.compare(input.currentPassword, customer.passwordHash);
  if (!ok) return { error: "Current password is incorrect." };
  const hash = await bcrypt.hash(input.newPassword, 12);
  await db.update(customers).set({ passwordHash: hash, updatedAt: new Date() }).where(eq(customers.id, session.id));
  return { success: true };
}
