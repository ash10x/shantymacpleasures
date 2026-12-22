import { and, eq } from "drizzle-orm";
import db from "@/server/index";
import { orders } from "@/server/schema";
import { paypalAmount, paypalConfig, paypalRequest } from "@/server/lib/paypal";
import { finalizePayPalOrder } from "@/server/lib/finalizePayPalOrder";
import { sendPayPalReceipt } from "@/server/lib/paypalReceipt";
import { checkRateLimit } from "@/server/lib/rateLimit";

export const runtime = "nodejs";
type Capture = { id: string; status: string; purchase_units?: Array<{ payments?: { captures?: Array<{ id: string; status: string; amount: { currency_code: string; value: string } }> } }> };

export async function POST(request: Request) {
  let paypalOrderId = "";
  let captureVerified = false;
  try {
    const limited = await checkRateLimit(request, "paypal-capture", 12, 60_000);
    if (limited) return limited;
    if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid request origin." }, { status: 403 });
    const body = await request.json();
    paypalOrderId = typeof body.orderId === "string" ? body.orderId : "";
    if (!/^[A-Z0-9-]{10,100}$/i.test(paypalOrderId)) return Response.json({ error: "Invalid PayPal order." }, { status: 400 });
    const rows = await db.select().from(orders).where(eq(orders.paypalOrderId, paypalOrderId));
    if (!rows.length) return Response.json({ error: "Order not found." }, { status: 404 });
    if (rows.some((row) => row.paymentStatus === "paid")) {
      return Response.json({ status: "COMPLETED", orderIds: rows.map((row) => row.id) });
    }
    if (rows.some((row) => row.paymentStatus !== "created")) return Response.json({ error: "This payment is already being processed." }, { status: 409 });

    const config = paypalConfig();
    const [claimed] = await db.update(orders).set({ paymentStatus: "capturing" })
      .where(and(eq(orders.id, rows[0].id), eq(orders.paymentStatus, "created"))).returning({ id: orders.id });
    if (!claimed) return Response.json({ error: "This payment is already being processed." }, { status: 409 });

    let capture: Capture;
    try {
      capture = await paypalRequest<Capture>(`/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
        method: "POST",
        headers: { "PayPal-Request-Id": `capture-${paypalOrderId}` },
        body: "{}",
      });
    } catch (error) {
      await db.update(orders).set({ paymentStatus: "created" }).where(and(eq(orders.paypalOrderId, paypalOrderId), eq(orders.paymentStatus, "capturing")));
      throw error;
    }
    const payment = capture.purchase_units?.[0]?.payments?.captures?.[0];
    if ((capture.status === "PENDING" || payment?.status === "PENDING") && payment) {
      captureVerified = true;
      await db.update(orders).set({ paymentStatus: "processing" })
        .where(and(eq(orders.paypalOrderId, paypalOrderId), eq(orders.paymentStatus, "capturing")));
      return Response.json({ status: "PENDING", orderIds: rows.map((row) => row.id) }, { status: 202 });
    }
    const expected = rows.reduce((sum, row) => sum + row.totalPrice, 0) - rows[0].discountAmount + rows[0].shippingCost;
    if (capture.status !== "COMPLETED" || !payment || payment.status !== "COMPLETED" ||
        payment.amount.currency_code !== config.currency || payment.amount.value !== paypalAmount(expected, config.currency)) {
      await db.update(orders).set({ paymentStatus: "mismatch" }).where(eq(orders.paypalOrderId, paypalOrderId));
      const { releaseReservationsForOrder } = await import("@/server/lib/discounts");
      await releaseReservationsForOrder(rows.map((r) => r.id), "failed").catch(() => undefined);
      return Response.json({ error: "The payment could not be verified. Contact support before retrying." }, { status: 409 });
    }
    captureVerified = true;

    const finalized = await finalizePayPalOrder(paypalOrderId, payment.id);
    if (!finalized.alreadyPaid) await sendPayPalReceipt(paypalOrderId, payment.id, finalized.inventoryIssue).catch((error) => console.error("PayPal receipt email failed", error));
    return Response.json({ status: "COMPLETED", orderIds: finalized.orderIds });
  } catch (error) {
    console.error("PayPal capture failed", error);
    if (paypalOrderId && !captureVerified) await db.update(orders).set({ paymentStatus: "created" }).where(and(eq(orders.paypalOrderId, paypalOrderId), eq(orders.paymentStatus, "capturing"))).catch(() => undefined);
    return Response.json({ error: error instanceof Error ? error.message : "Unable to verify PayPal payment." }, { status: 400 });
  }
}
