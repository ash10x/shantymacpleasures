import { eq } from "drizzle-orm";
import db from "@/server/index";
import { orders } from "@/server/schema";
import { sendOrderReceipt } from "./orderReceipt";

export async function sendFygaroReceipt(reference: string, transactionId: string, inventoryIssue = false) {
  const rows = await db.select().from(orders).where(eq(orders.fygaroReference, reference));
  if (!rows.length) return;
  await sendOrderReceipt(rows, { paid: true, methodLabel: "Fygaro", transactionId, inventoryIssue });
}
