import { getCustomerOrders } from "@/server/actions/customerProfile";
import type { orders } from "@/server/schema";

type OrderRow = typeof orders.$inferSelect;
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";

export default async function OrdersPage() {
  const orders = await getCustomerOrders();
  return (
    <div className="relative space-y-6">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Account</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          My{" "}
          <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">Orders</span>
        </h1>
      </div>
      {orders.length === 0 ? (
        <p className="text-sm text-[var(--cp-muted)]">You haven&apos;t placed any orders yet. Your next favorite discovery could be just around the corner.</p>
      ) : (
        <div className="space-y-3">
          {orders.map((o: OrderRow) => (
            <div key={o.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-4 text-sm shadow-md backdrop-blur transition hover:-translate-y-0.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">Order #{o.orderNumber}</p>
                <p className="text-xs text-[var(--cp-muted)]">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-semibold">{formatMoney(o.totalPrice)}</p>
                <p className="text-xs capitalize text-[var(--cp-muted)]">{o.status} · {o.paymentStatus ?? ""}</p>
              </div>
              <Link href={`/account/orders/${o.id}`} className="inline-flex min-h-9 items-center text-[var(--cp-primary)] underline sm:ml-3">View</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
