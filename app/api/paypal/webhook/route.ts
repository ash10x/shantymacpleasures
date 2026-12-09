import { and, eq } from "drizzle-orm";
import db from "@/server/index";
import { orders } from "@/server/schema";
import { paypalAmount, paypalConfig, paypalRequest } from "@/server/lib/paypal";
import { finalizePayPalOrder } from "@/server/lib/finalizePayPalOrder";
import { sendPayPalReceipt } from "@/server/lib/paypalReceipt";

export const runtime = "nodejs";

type PayPalEvent = {
  id: string;
  event_type: string;
  resource: {
    id?: string;
    amount?: { currency_code?: string; value?: string };
    supplementary_data?: { related_ids?: { order_id?: string } };
  };
};

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 256_000) return Response.json({ error: "Payload too large." }, { status: 413 });
    const event = JSON.parse(raw) as PayPalEvent;
    const webhookId = process.env.PAYPAL_WEBHOOK_ID;
    if (!webhookId) return Response.json({ error: "Webhook is not configured." }, { status: 503 });
    const verified = await paypalRequest<{ verification_status: string }>("/v1/notifications/verify-webhook-signature", {
      method: "POST",
      body: JSON.stringify({
        auth_algo: request.headers.get("paypal-auth-algo"),
        cert_url: request.headers.get("paypal-cert-url"),
        transmission_id: request.headers.get("paypal-transmission-id"),
        transmission_sig: request.headers.get("paypal-transmission-sig"),
        transmission_time: request.headers.get("paypal-transmission-time"),
        webhook_id: webhookId,
        webhook_event: event,
      }),
    });
    if (verified.verification_status !== "SUCCESS") return Response.json({ error: "Invalid webhook signature." }, { status: 401 });

    const orderId = event.resource.supplementary_data?.related_ids?.order_id;
    if (!orderId) return Response.json({ received: true });
    const rows = await db.select().from(orders).where(eq(orders.paypalOrderId, orderId));
    if (!rows.length) return Response.json({ received: true });

    if (event.event_type === "PAYMENT.CAPTURE.COMPLETED") {
      if (rows.some((row) => row.paymentStatus === "paid")) return Response.json({ received: true });
      const config = paypalConfig();
      const capture = await paypalRequest<{ id: string; status: string; amount: { currency_code: string; value: string } }>(
        `/v2/payments/captures/${encodeURIComponent(event.resource.id ?? "")}`,
      );
      const expected = rows.reduce((sum, row) => sum + row.totalPrice, 0) - rows[0].discountAmount;
      if (capture.status !== "COMPLETED" || capture.amount.currency_code !== config.currency || capture.amount.value !== paypalAmount(expected, config.currency)) {
        await db.update(orders).set({ paymentStatus: "mismatch" }).where(eq(orders.paypalOrderId, orderId));
        return Response.json({ received: true });
      }
      const finalized = await finalizePayPalOrder(orderId, capture.id);
      if (!finalized.alreadyPaid) await sendPayPalReceipt(orderId, capture.id).catch((error) => console.error("PayPal receipt email failed", error));
    } else if (["PAYMENT.CAPTURE.DENIED", "CHECKOUT.ORDER.APPROVED"].includes(event.event_type)) {
      if (event.event_type === "PAYMENT.CAPTURE.DENIED") {
        await db.update(orders).set({ paymentStatus: "denied" }).where(and(eq(orders.paypalOrderId, orderId), eq(orders.paymentStatus, "created")));
      }
    } else if (event.event_type === "PAYMENT.CAPTURE.REFUNDED" || event.event_type === "PAYMENT.CAPTURE.REVERSED") {
      const paymentStatus = event.event_type.endsWith("REFUNDED") ? "refunded" : "reversed";
      await db.update(orders).set({ paymentStatus }).where(eq(orders.paypalOrderId, orderId));
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error("PayPal webhook failed", error);
    return Response.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
