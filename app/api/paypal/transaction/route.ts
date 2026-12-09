import { inArray } from "drizzle-orm";
import db from "@/server/index";
import { orders, products } from "@/server/schema";
import { paypalRequest } from "@/server/lib/paypal";

type OrderDetails = {
  id: string;
  status: string;
  purchase_units?: Array<{
    amount?: { currency_code?: string; value?: string };
    payments?: { captures?: Array<{ id: string; status: string; amount: { currency_code: string; value: string }; create_time?: string }> };
  }>;
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const email = url.searchParams.get("email")?.trim().toLowerCase() ?? "";
  const ids = (url.searchParams.get("ids") ?? "").split(",").map(Number);
  if (!email || email.length > 255 || !ids.length || ids.length > 50 || ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    return Response.json({ error: "Invalid order lookup." }, { status: 400 });
  }
  const rows = await db.select().from(orders).where(inArray(orders.id, ids));
  if (rows.length !== ids.length || rows.some((row) => row.customerEmail.toLowerCase() !== email)) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }
  const orderIds = rows.map((row) => row.productId);
  const productRows = await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, orderIds));
  const names = new Map(productRows.map((product) => [product.id, product.name]));
  const orderId = rows[0].paypalOrderId;
  let paypal: { status: string; captureId: string | null; amount: string | null; currency: string | null; paidAt: string | null } | null = null;
  if (orderId) {
    paypal = { status: rows[0].paymentStatus === "paid" ? "COMPLETED" : rows[0].paymentStatus, captureId: rows[0].paypalCaptureId, amount: null, currency: "JMD", paidAt: null };
    try {
      const details = await paypalRequest<OrderDetails>(`/v2/checkout/orders/${encodeURIComponent(orderId)}`);
      const purchase = details.purchase_units?.[0];
      const capture = purchase?.payments?.captures?.[0];
      paypal = {
        status: capture?.status ?? details.status,
        captureId: capture?.id ?? rows[0].paypalCaptureId,
        amount: capture?.amount.value ?? purchase?.amount?.value ?? null,
        currency: capture?.amount.currency_code ?? purchase?.amount?.currency_code ?? "JMD",
        paidAt: capture?.create_time ?? null,
      };
    } catch (error) {
      console.warn("PayPal transaction lookup unavailable; using verified local payment record", error);
    }
  }
  return Response.json({
    paymentMethod: rows[0].paymentMethod,
    paymentStatus: rows[0].paymentStatus,
    paypal,
    orderIds: rows.map((row) => row.id),
    total: rows.reduce((sum, row) => sum + row.totalPrice, 0) - rows[0].discountAmount,
    items: rows.map((row) => ({ name: names.get(row.productId) ?? "Product", color: row.productColor, quantity: row.quantity, lineTotal: row.totalPrice })),
  }, { headers: { "Cache-Control": "no-store" } });
}
