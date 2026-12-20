"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { lookupOrderTracking } from "@/server/actions/tracking";
import type { TrackingResult } from "@/server/actions/tracking";
import { formatMoney } from "@/server/lib/money";
import { Truck, CheckCircle2, Clock, MapPin, AlertCircle } from "lucide-react";

const STAGES = [
  { key: "placed", label: "Order Placed", desc: "Your order has been received." },
  { key: "payment", label: "Payment Confirmed", desc: "Payment has been verified." },
  { key: "processing", label: "Processing", desc: "We are preparing your order." },
  { key: "packaged", label: "Packaged", desc: "Items are packaged for dispatch." },
  { key: "shipped", label: "Shipped", desc: "Handed over to the carrier." },
  { key: "transit", label: "In Transit", desc: "On the way to you." },
  { key: "out", label: "Out for Delivery", desc: "Out for delivery today." },
  { key: "delivered", label: "Delivered", desc: "Delivered successfully." },
];

function stageIndex(status: string, shipmentStatus: string | null, paymentStatus: string | null) {
  const s = (shipmentStatus || status || "").toLowerCase();
  if (s === "delivered") return 7;
  if (s === "out_for_delivery" || s === "out for delivery") return 6;
  if (s === "in_transit" || s === "in transit") return 5;
  if (s === "shipped") return 4;
  if (s === "packaged") return 3;
  if (s === "processing") return 2;
  if (paymentStatus === "paid") return 1;
  return 0;
}

const EXCEPTIONAL = ["cancelled", "refunded", "on_hold", "payment_failed", "returned_to_sender", "delivery_attempt_failed", "partially_shipped", "partially_delivered"];

export default function TrackOrderClient() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get("order") || "");
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<TrackingResult | null>(null);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResult(null);
    startTransition(async () => {
      const res = await lookupOrderTracking(orderNumber.trim(), email.trim());
      if ("error" in res) setError(res.error);
      else setResult(res);
    });
  };

  const exceptional = result && EXCEPTIONAL.includes((result.order.status || "").toLowerCase());

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--cp-bg)] px-4 py-28 text-[var(--cp-text)] sm:py-32">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <div className="relative mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Orders</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Track Your{" "}
          <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">Order</span>
        </h1>
        <p className="mt-2 text-sm text-[var(--cp-muted)]">
          Your order, your peace of mind. Enter your order details below to check its latest status and follow its journey to your doorstep.
        </p>

        <form onSubmit={submit} className="mt-8 space-y-4 rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wide">Order Number</label>
            <input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" placeholder="e.g. ORD-ABCD1234" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase tracking-wide">Email Address</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 px-4 py-2.5 transition focus:border-[var(--cp-primary)] focus:ring-2 focus:ring-[var(--cp-primary)]/20 outline-none" placeholder="you@example.com" />
          </div>
          <button type="submit" disabled={isPending} className="w-full rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-3 font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-60">
            {isPending ? "Checking…" : "TRACK MY ORDER"}
          </button>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>

        {result && (
          <div className="mt-10 space-y-6">
            {exceptional && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-800">
                <div className="flex items-center gap-2 font-semibold"><AlertCircle size={16} /> {result.order.status.replace(/_/g, " ").toUpperCase()}</div>
                <p className="mt-1 text-sm">Your order is in an exceptional state. Please contact support for help.</p>
              </div>
            )}

            <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur">
              <h2 className="text-lg font-semibold">Order Summary</h2>
              <div className="mt-4 grid gap-2 text-sm">
                <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Order number</span><span className="font-mono">#{result.order.orderNumber}</span></div>
                <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Order date</span><span>{result.order.createdAt ? new Date(result.order.createdAt).toLocaleString() : "—"}</span></div>
                <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Customer</span><span>{result.order.customerName}</span></div>
                <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Status</span><span className="capitalize">{result.order.status.replace(/_/g, " ")}</span></div>
                <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Payment</span><span className="capitalize">{result.order.paymentStatus ?? "—"}</span></div>
                <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Shipping</span><span>{result.order.shippingOptionName ?? "—"}</span></div>
                {result.order.customerAddress && <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Destination</span><span>{result.order.customerAddress}{result.order.customerCity ? `, ${result.order.customerCity}` : ""}</span></div>}
                <div className="flex justify-between font-semibold"><span>Total</span><span>{formatMoney(result.order.totalPrice)}</span></div>
              </div>
            </div>

            <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur">
              <h2 className="text-lg font-semibold">Order Progress</h2>
              {(() => {
                const ship = result.shipments[0];
                const idx = exceptional ? -1 : stageIndex(result.order.status, ship?.shipmentStatus ?? null, result.order.paymentStatus);
                return (
                  <ol className="mt-4 space-y-4">
                    {STAGES.map((stage, i) => {
                      const done = !exceptional && i < idx;
                      const current = !exceptional && i === idx;
                      return (
                        <li key={stage.key} className="flex gap-3">
                          <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${done ? "border-green-500 bg-green-500 text-white" : current ? "border-[var(--cp-primary)] bg-[var(--cp-primary)] text-white" : "border-[var(--cp-border)] text-[var(--cp-muted)]"}`}>
                            {done ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                          </div>
                          <div>
                            <p className={`font-medium ${current ? "text-[var(--cp-primary)]" : ""}`}>{stage.label}</p>
                            <p className="text-xs text-[var(--cp-muted)]">{stage.desc}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                );
              })()}
            </div>

            {result.shipments.length > 0 && (
              <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur">
                <h2 className="text-lg font-semibold">Shipment Details</h2>
                {result.shipments.map((sh: TrackingResult["shipments"][number]) => (
                  <div key={sh.id} className="mt-4 space-y-2 text-sm">
                    {sh.carrierName && <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Carrier</span><span>{sh.carrierName}</span></div>}
                    {sh.trackingNumber && <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Tracking number</span><span className="font-mono">{sh.trackingNumber}</span></div>}
                    {sh.estimatedDeliveryAt && <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Estimated delivery</span><span>{new Date(sh.estimatedDeliveryAt).toLocaleDateString()}</span></div>}
                    {sh.trackingUrl && <a href={sh.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--cp-primary)] underline">Track with carrier <Truck size={14} /></a>}
                    {sh.events.length > 0 && (
                      <ul className="mt-3 space-y-2 border-t border-[var(--cp-border)] pt-3">
                        {sh.events.map((ev: TrackingResult["shipments"][number]["events"][number]) => (
                          <li key={ev.id} className="flex gap-2 text-xs">
                            <MapPin size={12} className="mt-0.5 shrink-0 text-[var(--cp-muted)]" />
                            <div>
                              <p className="font-medium capitalize">{ev.status.replace(/_/g, " ")}</p>
                              {ev.description && <p className="text-[var(--cp-muted)]">{ev.description}</p>}
                              {ev.location && <p className="text-[var(--cp-muted)]">{ev.location}</p>}
                              <p className="text-[var(--cp-muted)]">{ev.eventTimestamp ? new Date(ev.eventTimestamp).toLocaleString() : ""}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur">
              <h2 className="text-lg font-semibold">Items Purchased</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {result.items.map((it: TrackingResult["items"][number], i: number) => (
                  <li key={i} className="flex justify-between">
                    <span>{it.name}{it.color ? ` (${it.color})` : ""} × {it.quantity}</span>
                    <span>{formatMoney(it.lineTotal)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 text-center shadow-xl backdrop-blur">
              <p className="text-sm text-[var(--cp-muted)]">Need assistance with your order? Our support team is here to help.</p>
              <a href="/contact" className="mt-3 inline-block rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 py-2 text-sm font-semibold text-white shadow-md transition hover:brightness-105">Contact Support</a>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
