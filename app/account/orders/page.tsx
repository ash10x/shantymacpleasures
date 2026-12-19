import { getCustomerOrders } from "@/server/actions/customerProfile";
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";

export default async function OrdersPage() {
  const orders = await getCustomerOrders();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Orders</h1>
      {orders.length === 0 ? (
        <p className="text-sm text-[var(--cp-muted)]">You haven't placed any orders yet. Your next favorite discovery could be just around the corner.</p>
      ) : (
        <div className="space-y-3">
          {orders.map((o: any) => (
            <div key={o.id} className="flex items-center justify-between rounded-xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4 text-sm">
              <div>
                <p className="font-medium">Order #{o.id}</p>
                <p className="text-xs text-[var(--cp-muted)]">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{formatMoney(o.totalPrice)}</p>
                <p className="text-xs capitalize text-[var(--cp-muted)]">{o.status} · {o.paymentStatus ?? ""}</p>
              </div>
              <Link href={`/account/orders/${o.id}`} className="ml-3 text-[var(--cp-primary)] underline">View</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
