import { asc, eq, inArray } from "drizzle-orm";
import db from "@/server/index";
import { orders } from "@/server/schema";
import { placeOrder } from "@/server/actions/addOrder";
import { createFygaroCheckoutUrl, fygaroConfig } from "@/server/lib/fygaro";
import { checkRateLimit } from "@/server/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limited = await checkRateLimit(request, "fygaro-create", 8, 60_000);
    if (limited) return limited;
    if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid request origin." }, { status: 403 });
    const config = fygaroConfig();
    const input = await request.json();
    if (typeof input.requestKey !== "string" || !/^[0-9a-f-]{36}$/i.test(input.requestKey)) return Response.json({ error: "Invalid checkout request key." }, { status: 400 });
    if (!Array.isArray(input.cart) || input.cart.length < 1 || input.cart.length > 50) return Response.json({ error: "Your cart is empty or invalid." }, { status: 400 });

    const [existing] = await db.select().from(orders).where(eq(orders.fygaroRequestKey, input.requestKey)).limit(1);
    let orderId = existing?.id;
    let reference = existing?.fygaroReference ?? null;
    if (!orderId) {
      const placed = await placeOrder({
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
        customerAddress: typeof input.customerAddress === "string" ? input.customerAddress : undefined,
        customerId: typeof input.customerId === "number" ? input.customerId : undefined,
        couponCode: typeof input.couponCode === "string" ? input.couponCode : undefined,
        shippingOptionId: typeof input.shippingOptionId === "number" ? input.shippingOptionId : null,
        paymentMethod: "fygaro",
        cart: input.cart.map((item: { id: number; quantity: number; color?: string }) => ({ id: item.id, name: "", price: 0, quantity: item.quantity, color: item.color })),
        fygaroRequestKey: input.requestKey,
      });
      orderId = placed.orderIds[0];
      const [first] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      reference = first.fygaroReference ?? `SM-${crypto.randomUUID()}`;
      await db.update(orders).set({
        paymentMethod: "fygaro",
        paymentStatus: "pending_payment",
        fygaroReference: reference,
      }).where(inArray(orders.id, placed.orderIds));
    }

    if (!reference) {
      const [row] = await db.select().from(orders).where(eq(orders.id, orderId!)).limit(1);
      reference = row.fygaroReference;
    }
    if (!reference) return Response.json({ error: "Unable to prepare this order for payment." }, { status: 409 });
    const rows = await db.select().from(orders).where(eq(orders.fygaroReference, reference)).orderBy(asc(orders.id));
    if (!rows.length || rows.some((row) => row.paymentStatus === "paid")) return Response.json({ error: "This order cannot be paid again." }, { status: 409 });
    const amount = rows.reduce((sum, row) => sum + row.totalPrice, 0) - rows[0].discountAmount + rows[0].shippingCost;
    const checkoutUrl = createFygaroCheckoutUrl({ amount, currency: config.currency, reference, customerName: rows[0].customerName, customerEmail: rows[0].customerEmail });
    return Response.json({ checkoutUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Fygaro checkout creation failed", error);
    return Response.json({ error: error instanceof Error ? error.message : "Unable to start secure checkout." }, { status: 400 });
  }
}
