import { asc, eq, inArray } from "drizzle-orm";
import db from "@/server/index";
import { orders, products } from "@/server/schema";

export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get("custom_reference") ?? "";
  if (!/^SM-[0-9a-f-]{36}$/i.test(reference)) return Response.json({ error: "Invalid order reference." }, { status: 400 });
  const rows = await db.select().from(orders).where(eq(orders.fygaroReference, reference)).orderBy(asc(orders.id));
  if (!rows.length) return Response.json({ error: "Order not found." }, { status: 404 });
  const productRows = await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, rows.map((row) => row.productId)));
  const names = new Map(productRows.map((product) => [product.id, product.name]));
  return Response.json({
    status: rows.every((row) => row.paymentStatus === "paid") ? "paid" : rows[0].paymentStatus,
    orderIds: rows.map((row) => row.id), email: rows[0].customerEmail,
    transactionId: rows[0].fygaroTransactionId,
    paymentReference: rows[0].fygaroPaymentReference,
    total: rows.reduce((sum, row) => sum + row.totalPrice, 0) - rows[0].discountAmount,
    items: rows.map((row) => ({ name: names.get(row.productId) ?? "Product", color: row.productColor, quantity: row.quantity })),
  }, { headers: { "Cache-Control": "no-store" } });
}
