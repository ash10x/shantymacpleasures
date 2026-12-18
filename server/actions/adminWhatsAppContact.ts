"use server";

import db from "../index";
import { whatsappContact } from "../schema";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";
import { asc, eq } from "drizzle-orm";

export type WhatsAppContactInput = {
  enabled: boolean;
  phoneNumber: string;
  message: string;
  label: string;
  position: string;
};

function validateInput(input: WhatsAppContactInput) {
  const enabled = input.enabled === true;
  const phoneNumber = typeof input.phoneNumber === "string" ? input.phoneNumber.trim() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const label = typeof input.label === "string" ? input.label.trim() : "";
  const position = input.position === "bottom-left" ? "bottom-left" : "bottom-right";

  // Basic phone validation: digits and optional leading +, spaces, dashes, parentheses.
  const phoneDigits = phoneNumber.replace(/[^0-9]/g, "");
  if (phoneNumber.length > 0 && phoneDigits.length < 7) throw new Error("Phone number must contain at least 7 digits");
  if (phoneNumber.length > 40) throw new Error("Phone number must be 1–40 characters");
  if (message.length < 1 || message.length > 1000) throw new Error("Message must be 1–1000 characters");
  if (label.length < 1 || label.length > 80) throw new Error("Label must be 1–80 characters");

  return { enabled, phoneNumber, message, label, position };
}

export async function getWhatsAppContact() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const rows = await db.select().from(whatsappContact).orderBy(asc(whatsappContact.id)).limit(1);
  if (rows.length === 0) {
    const [created] = await db
      .insert(whatsappContact)
      .values({
        enabled: true,
        phoneNumber: "",
        message: "Hi, I would like to know more about your products.",
        label: "Chat with us on WhatsApp",
        position: "bottom-right",
      })
      .returning();
    return created;
  }
  return rows[0];
}

export async function updateWhatsAppContact(input: WhatsAppContactInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const values = validateInput(input);
  const existing = await db.select({ id: whatsappContact.id }).from(whatsappContact).orderBy(asc(whatsappContact.id)).limit(1);
  let row;
  if (existing.length === 0) {
    [row] = await db
      .insert(whatsappContact)
      .values({ ...values, updatedAt: new Date() })
      .returning();
  } else {
    [row] = await db
      .update(whatsappContact)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(whatsappContact.id, existing[0].id))
      .returning();
  }
  await writeAuditLog("UPDATE_WHATSAPP_CONTACT", "whatsapp_contact", row.id, `Updated WhatsApp contact (${values.enabled ? "enabled" : "disabled"})`, session.id);
  return row;
}
