"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { formatMoney } from "@/server/lib/money";

function ConfirmationContent() {
  const params = useSearchParams();
  const ids = params.get("ids")?.split(",").filter(Boolean) ?? [];
  const idsParam = ids.join(",");
  const email = params.get("email") ?? "";
  const [details, setDetails] = useState<null | { paymentMethod: string | null; paymentStatus: string | null; total: number; shipping?: { name: string | null; cost: number }; paypal: { status: string | null } | null; items: Array<{ name: string; color: string; quantity: number; lineTotal: number }> }>(null);
  useEffect(() => {
    if (!idsParam || !email) return;
    const query = new URLSearchParams({ ids: idsParam, email });
    void fetch(`/api/paypal/transaction?${query.toString()}`, { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (data) setDetails(data); })
      .catch(() => undefined);
  }, [email, idsParam]);
  const paid = details?.paymentStatus === "paid" && details.paypal?.status === "COMPLETED";

  return (
    <div className="min-h-screen bg-[var(--cp-bg)] py-32 px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-linear-to-br from-[var(--cp-surface-2)] via-[var(--cp-surface)] to-[var(--cp-bg)] blur-3xl" />

      <div className="max-w-3xl mx-auto text-center relative z-10">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-20 h-20 mx-auto mb-6 rounded-full bg-linear-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] flex items-center justify-center text-white text-3xl shadow-lg"
        >
          ✓
        </motion.div>

        <motion.h1
          className="text-3xl md:text-4xl font-semibold mb-4"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {paid ? "Payment Confirmed" : "Order Request Received"}
        </motion.h1>

        <p className="text-[var(--cp-text)]/60 mb-10">
          {paid ? "Thank you. PayPal confirmed your payment, and your order is now being processed." : "Thank you. Your order request has been received. We will confirm product availability, final charges, payment instructions, and acceptance with you. No payment has been processed by this website."}
        </p>

        <motion.div
          className="bg-[var(--cp-card)] border border-[var(--cp-border)] rounded-2xl p-6 shadow-md text-left"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h2 className="font-semibold mb-4">Order Summary</h2>
          {ids.length > 0 ? (
            <div className="space-y-2 text-sm text-[var(--cp-text)]/70">
              <p>Order {ids.length === 1 ? "ID" : "IDs"}: <span className="font-mono font-semibold text-[var(--cp-text)]">{ids.map((id) => `#${id}`).join(", ")}</span></p>
              {email && <p>Confirmation will be sent to <span className="font-medium text-[var(--cp-text)]">{email}</span>.</p>}
              {details && <>
                <div className="border-t border-[var(--cp-border)]/10 pt-3">
                  {details.items.map((item, index) => <p key={`${item.name}-${index}`}>{item.name}{item.color ? ` (${item.color})` : ""} × {item.quantity}</p>)}
                  {details.shipping?.name && <p>Shipping ({details.shipping.name}): {details.shipping.cost === 0 ? "Free" : formatMoney(details.shipping.cost)}</p>}
                  <p className="mt-2 font-semibold">Total: {formatMoney(details.total)}</p>
                </div>
              </>}
            </div>
          ) : (
            <p className="text-[var(--cp-text)]/60 text-sm">Your order has been successfully placed.</p>
          )}
        </motion.div>

        <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/shop" className="rounded-full bg-linear-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-3 text-white shadow-md transition hover:brightness-105">
            Continue Shopping
          </Link>
          {email && <a href="mailto:shantymacpleasures@yahoo.com" className="px-6 py-3 rounded-full border border-[var(--cp-border)]/20 hover:bg-[var(--cp-surface)] transition">Contact Us About This Order</a>}
          <Link href="/" className="rounded-full border border-[var(--cp-border)]/20 px-6 py-3 transition hover:bg-[var(--cp-surface)]">
            Back to Home
          </Link>
        </div>

        <p className="text-xs text-[var(--cp-text)]/50 mt-8">We will contact you about order availability and payment.</p>
      </div>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense>
      <ConfirmationContent />
    </Suspense>
  );
}

