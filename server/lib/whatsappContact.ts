import db from "@/server/index";
import { whatsappContact } from "@/server/schema";
import { asc } from "drizzle-orm";

export type WhatsAppContactSettings = {
  enabled: boolean;
  phoneNumber: string;
  message: string;
  label: string;
  position: "bottom-right" | "bottom-left";
};

export async function getWhatsAppContactSettings(): Promise<WhatsAppContactSettings | null> {
  try {
    const [row] = await db.select().from(whatsappContact).orderBy(asc(whatsappContact.id)).limit(1);
    if (!row || !row.enabled || !row.phoneNumber.trim()) return null;
    return {
      enabled: row.enabled,
      phoneNumber: row.phoneNumber.trim(),
      message: row.message,
      label: row.label,
      position: row.position === "bottom-left" ? "bottom-left" : "bottom-right",
    };
  } catch {
    return null;
  }
}
