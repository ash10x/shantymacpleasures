"use server";

import db from "../index";
import { customers, orders } from "../schema";
import { eq, desc, sql, ilike, or } from "drizzle-orm";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";

export async function getCustomers(search?: string) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const base = db.select().from(customers).orderBy(desc(customers.createdAt));
  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    return db.select().from(customers).where(or(ilike(customers.email, q), ilike(customers.firstName, q), ilike(customers.lastName, q))).orderBy(desc(customers.createdAt));
  }
  return base;
}

export async function getCustomerDetail(id: number) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const [customer] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  if (!customer) throw new Error("Not found");
  const custOrders = await db.select().from(orders).where(eq(orders.customerId, id));
  return { customer, orders: custOrders };
}

export async function updateCustomerStatus(id: number, status: string) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  await db.update(customers).set({ accountStatus: status, updatedAt: new Date() }).where(eq(customers.id, id));
  await writeAuditLog("UPDATE_CUSTOMER_STATUS", "customer", id, `Status → ${status}`, session.id);
  return { success: true };
}
