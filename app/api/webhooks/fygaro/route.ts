import { FygaroWebhookValidator } from "@fygaro/webhook";
import { fygaroConfig } from "@/server/lib/fygaro";
import { finalizeFygaroOrder } from "@/server/lib/finalizeFygaroOrder";
import { sendFygaroReceipt } from "@/server/lib/fygaroReceipt";

export const runtime = "nodejs";

type FygaroHook = {
  transactionId?: unknown; reference?: unknown; customReference?: unknown; authCode?: unknown;
  currency?: unknown; amount?: unknown; createdAt?: unknown;
};

export async function POST(request: Request) {
  try {
    fygaroConfig();
    const raw = await request.text();
    if (raw.length > 64_000) return Response.json({ error: "Payload too large." }, { status: 413 });
    const keyId = (process.env.FYGARO_WEBHOOK_KEY_ID ?? process.env.FYGARO_KEY_ID)?.trim().replace(/^['"]|['"]$/g, "");
    const signature = request.headers.get("fygaro-signature");
    const receivedKeyId = request.headers.get("fygaro-key-id");
    const secret = (process.env.FYGARO_WEBHOOK_SECRET?.trim() || process.env.FYGARO_SECRET_KEY?.trim())?.replace(/^['"]|['"]$/g, "");
    if (!signature || !keyId || receivedKeyId !== keyId || !secret) return Response.json({ error: "Webhook authentication failed." }, { status: 401 });
    const validator = new FygaroWebhookValidator({ secrets: [secret], maxAge: 300 });
    if (!validator.verifySignature(signature, raw)) return Response.json({ error: "Invalid webhook signature." }, { status: 401 });

    const event = JSON.parse(raw) as FygaroHook;
    if (typeof event.transactionId !== "string" || !/^[0-9a-f-]{36}$/i.test(event.transactionId) ||
        typeof event.customReference !== "string" || !/^SM-[0-9a-f-]{36}$/i.test(event.customReference) ||
        typeof event.reference !== "string" || event.reference.length > 100 ||
        typeof event.currency !== "string" || !/^[A-Z]{3}$/.test(event.currency) ||
        typeof event.amount !== "string" || !/^\d+\.\d{2}$/.test(event.amount) ||
        typeof event.createdAt !== "string" || !Number.isFinite(Date.parse(event.createdAt)) ||
        (event.authCode !== undefined && event.authCode !== null && (typeof event.authCode !== "string" || event.authCode.length > 100))) {
      return Response.json({ error: "Invalid payment notification." }, { status: 400 });
    }
    const amount = Number(event.amount);
    if (!Number.isSafeInteger(amount)) return Response.json({ error: "Unsupported payment precision." }, { status: 400 });
    const result = await finalizeFygaroOrder({
      reference: event.customReference,
      paymentReference: event.reference,
      transactionId: event.transactionId,
      authCode: typeof event.authCode === "string" ? event.authCode : null,
      amount,
      currency: event.currency,
      paidAt: new Date(event.createdAt),
    });
    if (!result.alreadyPaid) await sendFygaroReceipt(event.customReference, event.transactionId, result.inventoryIssue).catch((error) => console.error("Fygaro confirmation email failed", error));
    return Response.json({ received: true });
  } catch (error) {
    console.error("Fygaro webhook processing failed", error);
    return Response.json({ error: "Webhook processing failed." }, { status: 400 });
  }
}
