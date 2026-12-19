import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import db from "@/server/index";
import { customers } from "@/server/schema";
import { eq } from "drizzle-orm";

export interface CustomerSessionPayload { id: number; email: string; }

export async function signCustomerToken(payload: CustomerSessionPayload): Promise<string> {
  const secret = new TextEncoder().encode(process.env.AUTH_SECRET!);
  return new SignJWT({ sub: String(payload.id), email: payload.email, role: "customer" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(secret);
}

export async function verifyCustomerToken(token: string): Promise<CustomerSessionPayload | null> {
  try {
    const secret = new TextEncoder().encode(process.env.AUTH_SECRET!);
    const { payload } = await jwtVerify(token, secret);
    if (payload.role !== "customer") return null;
    return { id: Number(payload.sub), email: payload.email as string };
  } catch { return null; }
}

export async function getCustomerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get("customer_token")?.value;
  if (!token) return null;
  const session = await verifyCustomerToken(token);
  if (!session) return null;
  const [customer] = await db.select({ id: customers.id, email: customers.email, accountStatus: customers.accountStatus, emailVerifiedAt: customers.emailVerifiedAt }).from(customers).where(eq(customers.id, session.id)).limit(1);
  if (!customer || customer.accountStatus !== "active") return null;
  return { id: customer.id, email: customer.email, emailVerified: !!customer.emailVerifiedAt };
}

export async function setCustomerCookie(token: string, remember: boolean) {
  const cookieStore = await cookies();
  cookieStore.set("customer_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7,
  });
}

export async function clearCustomerCookie() {
  const cookieStore = await cookies();
  cookieStore.delete("customer_token");
}
