import { getCustomerOrder } from "@/server/actions/customerProfile";
import db from "@/server/index";
import { products } from "@/server/schema";
import { inArray } from "drizzle-orm";
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const orderId = Number(id);
  const { order, siblings, shipments } = await getCustomerOrder(orderId);
  const productIds = [...new Set(siblings.map((o: any) => o.productId))];
  const productRows = productIds.length ? await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, productIds)) : [];
  const nameMap = new Map(productRows.map((p) => [p.id, p.name]));

  return (
    <div className="space-y-6">
      <Link href="/account/orders" className="text-sm text-[var(--cp-primary)] underline">← Back to orders</Link>
      <h1 className="text-2xl font-bold">Order #{order.id}</h1>
      <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-6 text-sm space-y-2">
        <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Date</span><span>{order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"}</span></div>
        <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Status</span><span className="capitalize">{order.status}</span></div>
        <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Payment</span><span className="capitalize">{order.paymentStatus ?? "—"}</span></div>
        <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Shipping</span><span>{order.shippingOptionName ?? "—"}</span></div>
        {order.customerAddress && <div className="flex justify-between"><span className="text-[var(--cp-muted)]">Address</span><span>{order.customerAddress}{order.customerCity ? `, ${order.customerCity}` : ""}</span></div>}
      </div>
      <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-6">
        <h2 className="font-semibold">Items</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {siblings.map((o: any) => (
            <li key={o.id} className="flex justify-between">
              <span>{nameMap.get(o.productId) ?? "Product"}{o.productColor ? ` (${o.productColor})` : ""} × {o.quantity}</span>
              <span>{formatMoney(o.totalPrice)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-[var(--cp-border)] pt-3 text-sm">
          {order.discountAmount > 0 && <div className="flex justify-between"><span>Discount</span><span>−{formatMoney(order.discountAmount)}</span></div>}
          <div className="flex justify-between"><span>Shipping</span><span>{order.shippingCost > 0 ? formatMoney(order.shippingCost) : "Free"}</span></div>
          <div className="flex justify-between font-semibold"><span>Total</span><span>{formatMoney(order.totalPrice * 0 + siblings.reduce((s: number, o: any) => s + o.totalPrice, 0) - order.discountAmount + order.shippingCost)}</span></div>
        </div>
      </div>
      {shipments.length > 0 && (
        <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-6">
          <h2 className="font-semibold">Tracking</h2>
          {shipments.map((sh: any) => (
            <div key={sh.id} className="mt-3 text-sm space-y-1">
              {sh.carrierName && <p>Carrier: {sh.carrierName}</p>}
              {sh.trackingNumber && <p>Tracking: {sh.trackingNumber}</p>}
              {sh.trackingUrl && <a href={sh.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--cp-primary)] underline">Track with carrier</a>}
              {sh.estimatedDeliveryAt && <p>Estimated delivery: {new Date(sh.estimatedDeliveryAt).toLocaleDateString()}</p>}
              <Link href={`/track-order`} className="text-[var(--cp-primary)] underline">Track order</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
