"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { formatMoney } from "@/server/lib/money";
import { useCart } from "@/app/context/cartContext";

type OrderStatus = { status: string; orderIds: number[]; email: string; total: number; transactionId: string | null; paymentReference: string | null; items: Array<{ name: string; color: string; quantity: number }> };

function FygaroReturnContent() {
  const params = useSearchParams();
  const customReference = params.get("custom_reference") ?? params.get("customReference") ?? "";
  const { clearCart } = useCart();
  const [order, setOrder] = useState<OrderStatus | null>(null);
  useEffect(() => {
    if (!customReference) return;
    const query = new URLSearchParams({ custom_reference: customReference });
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    const refresh = async () => {
      try {
        const response = await fetch(`/api/fygaro/order-status?${query}`, { cache: "no-store" });
        if (response.ok && active) {
          const value = await response.json() as OrderStatus;
          setOrder(value);
          if (value.status === "paid") { clearCart(); return; }
        }
      } catch { /* Keep showing the unverified state. */ }
      attempt += 1;
      if (active && attempt < 6) timer = setTimeout(() => void refresh(), 2500);
    };
    void refresh();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [customReference, clearCart]);
  const paid = order?.status === "paid";
  return <main className="min-h-screen bg-white px-6 py-32"><section className="mx-auto max-w-2xl rounded-3xl border border-black/10 bg-white p-8 text-center shadow-lg">
    <h1 className="mb-4 text-3xl font-semibold">{paid ? "Payment Confirmed" : "Payment Processing"}</h1>
    <p className="mb-6 text-black/60">{paid ? "Fygaro confirmed your payment. Your order is now being processed." : "Your order is not marked paid until we verify Fygaro’s signed payment notification. If you completed payment, this status will update after verification."}</p>
    {order && <div className="space-y-2 text-left text-sm text-black/70"><p>Order: {order.orderIds.map((id) => `#${id}`).join(", ")}</p><p>Confirmation email: {order.email}</p>{order.items.map((item, index) => <p key={`${item.name}-${index}`}>{item.name}{item.color ? ` (${item.color})` : ""} × {item.quantity}</p>)}<p className="font-semibold">Total: {formatMoney(order.total)}</p>{paid && order.paymentReference && <p>Fygaro reference: {order.paymentReference}</p>}{paid && order.transactionId && <p>Fygaro transaction: {order.transactionId}</p>}</div>}
    <Link className="mt-8 inline-block rounded-full bg-pink-600 px-6 py-3 text-white" href="/shop">Continue Shopping</Link>
  </section></main>;
}

export default function FygaroReturnPage() {
  return <Suspense><FygaroReturnContent /></Suspense>;
}
