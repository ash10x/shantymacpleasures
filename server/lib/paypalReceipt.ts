import { eq } from "drizzle-orm";
import db from "@/server/index";
import { orders } from "@/server/schema";
import { sendOrderReceipt } from "./orderReceipt";

export async function sendPayPalReceipt(paypalOrderId: string, captureId: string, inventoryIssue = false) {
  const rows = await db.select().from(orders).where(eq(orders.paypalOrderId, paypalOrderId));
  if (!rows.length) return;
  await sendOrderReceipt(rows, { paid: true, methodLabel: "PayPal", transactionId: captureId, inventoryIssue });
}
