import { asc, eq, inArray } from "drizzle-orm";
import db from "@/server/index";
import { orders } from "@/server/schema";
import { paypalAmount, paypalConfig, paypalRequest } from "@/server/lib/paypal";
import { placeOrder } from "@/server/actions/addOrder";
import { checkRateLimit } from "@/server/lib/rateLimit";

export const runtime = "nodejs";

type CreateResult = { id: string; status: string };

export async function POST(request: Request) {
  let requestId = "";
  try {
    const limited = await checkRateLimit(request, "paypal-create", 12, 60_000);
    if (limited) return limited;
    if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid request origin." }, { status: 403 });
    const input = await request.json();
    if (!Array.isArray(input.cart) || input.cart.length < 1 || input.cart.length > 50) {
      return Response.json({ error: "Your cart is empty or invalid." }, { status: 400 });
    }
    requestId = typeof input.requestId === "string" ? input.requestId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
      return Response.json({ error: "Invalid checkout request key." }, { status: 400 });
    }
    const config = paypalConfig();
    const [existing] = await db.select().from(orders).where(eq(orders.paypalRequestKey, requestId)).limit(1);
    if (existing?.paypalOrderId && !existing.paypalOrderId.startsWith("pending:")) {
      return Response.json({ id: existing.paypalOrderId });
    }
    let rows = existing?.paypalOrderId
      ? await db.select().from(orders).where(eq(orders.paypalOrderId, existing.paypalOrderId)).orderBy(asc(orders.id))
      : [];
    let pendingId = existing?.paypalOrderId ?? "";
    if (!rows.length) {
      const result = await placeOrder({
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
        customerId: typeof input.customerId === "number" ? input.customerId : undefined,
        couponCode: input.couponCode || undefined,
        shippingOptionId: typeof input.shippingOptionId === "number" ? input.shippingOptionId : null,
        paymentMethod: "paypal",
        cart: input.cart.map((item: { id: number; quantity: number; color?: string }) => ({
          id: item.id, name: "", price: 0, quantity: item.quantity, color: item.color,
        })),
      });
      pendingId = `pending:${requestId}:${result.orderIds[0]}`;
      await db.update(orders).set({ paymentMethod: "paypal", paypalOrderId: pendingId, paymentStatus: "creating" })
        .where(inArray(orders.id, result.orderIds));
      await db.update(orders).set({ paypalRequestKey: requestId }).where(eq(orders.id, result.orderIds[0]));
      rows = await db.select().from(orders).where(eq(orders.paypalOrderId, pendingId)).orderBy(asc(orders.id));
    }
    const totalJmd = rows.reduce((sum, row) => sum + row.totalPrice, 0) - rows[0].discountAmount + rows[0].shippingCost;
    if (totalJmd <= 0) return Response.json({ error: "PayPal cannot process a zero-value order." }, { status: 400 });
    const body = await paypalRequest<CreateResult>("/v2/checkout/orders", {
      method: "POST",
      headers: { "PayPal-Request-Id": requestId },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: String(rows[0].id),
          custom_id: rows.map((row) => row.id).join(","),
          amount: { currency_code: config.currency, value: paypalAmount(totalJmd, config.currency) },
          description: `ShantyMac Pleasures order #${rows[0].id}`,
        }],
        application_context: {
          brand_name: "ShantyMac Pleasures",
          user_action: "PAY_NOW",
          shipping_preference: "NO_SHIPPING",
        },
      }),
    });
    await db.update(orders).set({ paypalOrderId: body.id, paymentStatus: "created" })
      .where(eq(orders.paypalOrderId, pendingId));
    return Response.json({ id: body.id });
  } catch (error) {
    console.error("PayPal order creation failed", error);
    if (requestId) {
      const [existing] = await db.select({ id: orders.id, paypalOrderId: orders.paypalOrderId }).from(orders).where(eq(orders.paypalRequestKey, requestId)).limit(1).catch(() => []);
      if (existing?.paypalOrderId && !existing.paypalOrderId.startsWith("pending:")) return Response.json({ id: existing.paypalOrderId });
      if (existing) return Response.json({ error: "Checkout is still starting. Retry using the same checkout page." }, { status: 409 });
    }
    return Response.json({ error: error instanceof Error ? error.message : "Unable to start PayPal checkout." }, { status: 400 });
  }
}
