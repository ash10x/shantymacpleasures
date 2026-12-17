"use server";

import db from "../index";
import { shippingOptions } from "../schema";
import { asc, eq } from "drizzle-orm";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";

export type ShippingOptionInput = {
  name: string;
  description: string;
  price: number;
  displayOrder: number;
};

function validateInput(input: ShippingOptionInput) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (name.length < 1 || name.length > 120) throw new Error("Name must be 1–120 characters");
  if (description.length > 500) throw new Error("Description must be 500 characters or less");
  if (!Number.isSafeInteger(input.price) || input.price < 0 || input.price > 2_147_483_647) throw new Error("Price must be a valid whole JMD amount");
  if (!Number.isSafeInteger(input.displayOrder) || input.displayOrder < 0 || input.displayOrder > 1_000_000) throw new Error("Display order must be a valid whole number");
  return { name, description, price: input.price, displayOrder: input.displayOrder };
}

export async function getShippingOptions() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  return db.select().from(shippingOptions).orderBy(asc(shippingOptions.displayOrder), asc(shippingOptions.id));
}

export async function createShippingOption(input: ShippingOptionInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const values = validateInput(input);
  const [option] = await db.insert(shippingOptions).values(values).returning();
  await writeAuditLog("CREATE_SHIPPING_OPTION", "shipping_option", option.id, `Created shipping option "${values.name}"`, session.id);
  return option;
}

export async function updateShippingOption(id: number, input: ShippingOptionInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid shipping option id");
  const values = validateInput(input);
  const [option] = await db.update(shippingOptions).set({ ...values, updatedAt: new Date() }).where(eq(shippingOptions.id, id)).returning();
  if (!option) throw new Error("Shipping option not found");
  await writeAuditLog("UPDATE_SHIPPING_OPTION", "shipping_option", id, `Updated shipping option "${values.name}"`, session.id);
  return option;
}

export async function toggleShippingOption(id: number, active: boolean) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1 || typeof active !== "boolean") throw new Error("Invalid shipping option update");
  const [option] = await db.update(shippingOptions).set({ active, updatedAt: new Date() }).where(eq(shippingOptions.id, id)).returning();
  if (!option) throw new Error("Shipping option not found");
  await writeAuditLog("TOGGLE_SHIPPING_OPTION", "shipping_option", id, `Shipping option "${option.name}" ${active ? "enabled" : "disabled"}`, session.id);
  return option;
}

export async function deleteShippingOption(id: number) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid shipping option id");
  const [option] = await db.delete(shippingOptions).where(eq(shippingOptions.id, id)).returning();
  if (!option) throw new Error("Shipping option not found");
  await writeAuditLog("DELETE_SHIPPING_OPTION", "shipping_option", id, `Deleted shipping option "${option.name}"`, session.id);
  return option;
}
