import { getCustomerOrder } from "@/server/actions/customerProfile";

type CustomerOrderResult = Awaited<ReturnType<typeof getCustomerOrder>>;
type ShipmentRow = CustomerOrderResult["shipments"][number];
import db from "@/server/index";
import { products, orders } from "@/server/schema";

type OrderRow = typeof orders.$inferSelect;
import { inArray } from "drizzle-orm";
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const orderId = Number(id);
  const { order, siblings, shipments } = await getCustomerOrder(orderId);
  const productIds = [...new Set(siblings.map((o: OrderRow) => o.productId))];
  const productRows = productIds.length ? await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, productIds)) : [];
  const nameMap = new Map(productRows.map((p) => [p.id, p.name]));

  return (
    <div className="relative space-y-6">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <Link href="/account/orders" className="relative inline-flex min-h-9 items-center gap-2 text-sm font-medium text-[var(--cp-primary)] underline-offset-4 hover:underline">← Back to orders</Link>
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Account</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          Order{" "}
          <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">#{order.orderNumber}</span>
        </h1>
      </div>
      <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-4 text-sm space-y-2 shadow-xl backdrop-blur sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:justify-between"><span className="text-[var(--cp-muted)]">Date</span><span className="break-words">{order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"}</span></div>
        <div className="flex flex-col gap-1 sm:flex-row sm:justify-between"><span className="text-[var(--cp-muted)]">Status</span><span className="capitalize">{order.status}</span></div>
        <div className="flex flex-col gap-1 sm:flex-row sm:justify-between"><span className="text-[var(--cp-muted)]">Payment</span><span className="capitalize">{order.paymentStatus ?? "—"}</span></div>
        <div className="flex flex-col gap-1 sm:flex-row sm:justify-between"><span className="text-[var(--cp-muted)]">Shipping</span><span className="break-words">{order.shippingOptionName ?? "—"}</span></div>
        {order.customerAddress && <div className="flex flex-col gap-1 sm:flex-row sm:justify-between"><span className="text-[var(--cp-muted)]">Address</span><span className="break-words">{order.customerAddress}{order.customerCity ? `, ${order.customerCity}` : ""}</span></div>}
      </div>
      <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur">
        <h2 className="font-semibold">Items</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {siblings.map((o: OrderRow) => (
            <li key={o.id} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <span className="break-words">{nameMap.get(o.productId) ?? "Product"}{o.productColor ? ` (${o.productColor})` : ""} × {o.quantity}</span>
              <span>{formatMoney(o.totalPrice)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-[var(--cp-border)] pt-3 text-sm">
          {order.discountAmount > 0 && <div className="flex justify-between gap-2"><span>Discount</span><span>−{formatMoney(order.discountAmount)}</span></div>}
          <div className="flex justify-between gap-2"><span>Shipping</span><span>{order.shippingCost > 0 ? formatMoney(order.shippingCost) : "Free"}</span></div>
          <div className="flex justify-between gap-2 font-semibold"><span>Total</span><span>{formatMoney(order.totalPrice * 0 + siblings.reduce((s: number, o: OrderRow) => s + o.totalPrice, 0) - order.discountAmount + order.shippingCost)}</span></div>
        </div>
      </div>
      {shipments.length > 0 && (
        <div className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur">
          <h2 className="font-semibold">Tracking</h2>
          {shipments.map((sh: ShipmentRow) => (
            <div key={sh.id} className="mt-3 text-sm space-y-1">
              {sh.carrierName && <p>Carrier: {sh.carrierName}</p>}
              {sh.trackingNumber && <p>Tracking: {sh.trackingNumber}</p>}
              {sh.trackingUrl && <a href={sh.trackingUrl} target="_blank" rel="noopener noreferrer" className="inline-block min-h-9 text-[var(--cp-primary)] underline">Track with carrier</a>}
              {sh.estimatedDeliveryAt && <p>Estimated delivery: {new Date(sh.estimatedDeliveryAt).toLocaleDateString()}</p>}
              <Link href={`/track-order?order=${order.orderNumber}`} className="inline-block min-h-9 text-[var(--cp-primary)] underline">Track order</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
