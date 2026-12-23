"use server";

import db from "../index";
import { customers, customerAddresses, customerPreferences, wishlists, wishlistItems, products, orders } from "../schema";
import { eq, and, inArray, sql } from "drizzle-orm";
import { getCustomerSession } from "../lib/customerAuth";

async function requireCustomer() {
  const session = await getCustomerSession();
  if (!session) throw new Error("Unauthorized");
  return session;
}

export async function getCustomerProfile() {
  const session = await requireCustomer();
  const [customer] = await db.select().from(customers).where(eq(customers.id, session.id)).limit(1);
  if (!customer) throw new Error("Not found");
  const [prefs] = await db.select().from(customerPreferences).where(eq(customerPreferences.customerId, session.id)).limit(1);
  return { customer, preferences: prefs || null };
}

export async function updateCustomerProfile(input: { firstName: string; lastName: string; phone?: string; profileImage?: string }) {
  const session = await requireCustomer();
  if (!input.firstName?.trim() || input.firstName.length > 120) throw new Error("Invalid first name");
  if (!input.lastName?.trim() || input.lastName.length > 120) throw new Error("Invalid last name");
  await db.update(customers).set({
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    phoneNumber: input.phone?.trim() || null,
    profileImage: input.profileImage || null,
    updatedAt: new Date(),
  }).where(eq(customers.id, session.id));
  return { success: true };
}

export async function updateCustomerEmail(newEmail: string) {
  const session = await requireCustomer();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail) || newEmail.length > 255) throw new Error("Invalid email");
  const email = newEmail.trim().toLowerCase();
  const [existing] = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, email)).limit(1);
  if (existing && existing.id !== session.id) throw new Error("Email already in use");
  await db.update(customers).set({ email, emailVerifiedAt: null, updatedAt: new Date() }).where(eq(customers.id, session.id));
  return { success: true };
}

export async function updateMarketingConsent(consent: boolean) {
  const session = await requireCustomer();
  await db.update(customers).set({ marketingConsent: consent, updatedAt: new Date() }).where(eq(customers.id, session.id));
  await db.insert(customerPreferences).values({ customerId: session.id, marketingEmailConsent: consent }).onConflictDoUpdate({ target: customerPreferences.customerId, set: { marketingEmailConsent: consent, updatedAt: new Date() } });
  return { success: true };
}

export async function getAddresses() {
  const session = await requireCustomer();
  return db.select().from(customerAddresses).where(eq(customerAddresses.customerId, session.id));
}

export type AddressInput = {
  label?: string;
  recipientFirstName?: string;
  recipientLastName?: string;
  phoneNumber?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  stateOrProvince?: string;
  postalCode?: string;
  country?: string;
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
};

export async function addAddress(input: AddressInput) {
  const session = await requireCustomer();
  const [addr] = await db.insert(customerAddresses).values({
    customerId: session.id,
    label: input.label || "Home",
    recipientFirstName: input.recipientFirstName || "",
    recipientLastName: input.recipientLastName || "",
    phoneNumber: input.phoneNumber || null,
    addressLine1: input.addressLine1,
    addressLine2: input.addressLine2 || null,
    city: input.city,
    stateOrProvince: input.stateOrProvince || null,
    postalCode: input.postalCode || null,
    country: input.country || "Jamaica",
    isDefaultShipping: !!input.isDefaultShipping,
    isDefaultBilling: !!input.isDefaultBilling,
  }).returning();
  if (input.isDefaultShipping) {
    await db.update(customerAddresses).set({ isDefaultShipping: false }).where(and(eq(customerAddresses.customerId, session.id), sql`${customerAddresses.id} <> ${addr.id}`));
  }
  return addr;
}

export async function updateAddress(id: number, input: AddressInput) {
  const session = await requireCustomer();
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid id");
  await db.update(customerAddresses).set({
    label: input.label,
    recipientFirstName: input.recipientFirstName,
    recipientLastName: input.recipientLastName,
    phoneNumber: input.phoneNumber || null,
    addressLine1: input.addressLine1,
    addressLine2: input.addressLine2 || null,
    city: input.city,
    stateOrProvince: input.stateOrProvince || null,
    postalCode: input.postalCode || null,
    country: input.country,
    isDefaultShipping: !!input.isDefaultShipping,
    isDefaultBilling: !!input.isDefaultBilling,
    updatedAt: new Date(),
  }).where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerId, session.id)));
  return { success: true };
}

export async function deleteAddress(id: number) {
  const session = await requireCustomer();
  await db.delete(customerAddresses).where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerId, session.id)));
  return { success: true };
}

export async function setDefaultAddress(id: number, type: "shipping" | "billing") {
  const session = await requireCustomer();
  if (type === "shipping") {
    await db.update(customerAddresses).set({ isDefaultShipping: false }).where(eq(customerAddresses.customerId, session.id));
    await db.update(customerAddresses).set({ isDefaultShipping: true }).where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerId, session.id)));
  } else {
    await db.update(customerAddresses).set({ isDefaultBilling: false }).where(eq(customerAddresses.customerId, session.id));
    await db.update(customerAddresses).set({ isDefaultBilling: true }).where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerId, session.id)));
  }
  return { success: true };
}

export async function getWishlist() {
  const session = await getCustomerSession();
  if (!session) return { wishlist: null, items: [] };
  let [wl] = await db.select().from(wishlists).where(eq(wishlists.customerId, session.id)).limit(1);
  if (!wl) {
    [wl] = await db.insert(wishlists).values({ customerId: session.id }).returning();
  }
  const items = await db.select({ item: wishlistItems, product: products }).from(wishlistItems).innerJoin(products, eq(wishlistItems.productId, products.id)).where(eq(wishlistItems.wishlistId, wl.id));
  return { wishlist: wl, items };
}

export async function addToWishlist(productId: number) {
  const session = await requireCustomer();
  let [wl] = await db.select().from(wishlists).where(eq(wishlists.customerId, session.id)).limit(1);
  if (!wl) [wl] = await db.insert(wishlists).values({ customerId: session.id }).returning();
  await db.insert(wishlistItems).values({ wishlistId: wl.id, productId }).onConflictDoNothing();
  return { success: true };
}

export async function removeFromWishlist(productId: number) {
  const session = await requireCustomer();
  const [wl] = await db.select().from(wishlists).where(eq(wishlists.customerId, session.id)).limit(1);
  if (!wl) return { success: true };
  await db.delete(wishlistItems).where(and(eq(wishlistItems.wishlistId, wl.id), eq(wishlistItems.productId, productId)));
  return { success: true };
}

export async function getCustomerOrders() {
  const session = await requireCustomer();
  const customer = await db.select({ email: customers.email }).from(customers).where(eq(customers.id, session.id)).limit(1);
  const email = customer[0]?.email;
  const { orders } = await import("../schema");
  const ords = await db.select().from(orders).where(eq(orders.customerId, session.id));
  let byEmail: (typeof orders.$inferSelect)[] = [];
  if (email) {
    byEmail = await db.select().from(orders).where(eq(orders.customerEmail, email));
  }
  const map = new Map<number, typeof orders.$inferSelect>();
  for (const o of [...ords, ...byEmail]) map.set(o.id, o);
  return [...map.values()];
}

export async function getCustomerOrder(orderId: number) {
  const session = await requireCustomer();
  const { orders, shipments, shipmentEvents } = await import("../schema");
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) throw new Error("Not found");
  // ownership: customerId matches or email matches customer email
  const [customer] = await db.select({ email: customers.email }).from(customers).where(eq(customers.id, session.id)).limit(1);
  const owns = order.customerId === session.id || (customer && order.customerEmail.toLowerCase() === customer.email.toLowerCase());
  if (!owns) throw new Error("Unauthorized");
  const ords = await db.select().from(orders).where(eq(orders.customerEmail, order.customerEmail));
  // group siblings by createdAt
  const siblings = ords.filter((o) => !o.createdAt || !order.createdAt || Math.abs(new Date(o.createdAt).getTime() - new Date(order.createdAt).getTime()) < 60_000);
  const shipmentRows = await db.select().from(shipments).where(eq(shipments.orderId, order.id));
  const ids = shipmentRows.map((s) => s.id);
  const events = ids.length ? await db.select().from(shipmentEvents).where(inArray(shipmentEvents.shipmentId, ids)) : [];
  return { order, siblings, shipments: shipmentRows.map((s) => ({ ...s, events: events.filter((e) => e.shipmentId === s.id && e.visibleToCustomer) })) };
}
