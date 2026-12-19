import { getCustomerSession } from "@/server/lib/customerAuth";
import { getCustomerProfile, getCustomerOrders, getAddresses } from "@/server/actions/customerProfile";
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";

export default async function AccountDashboardPage() {
  const session = await getCustomerSession();
  if (!session) return null;
  const { customer } = await getCustomerProfile();
  const orders = await getCustomerOrders();
  const addresses = await getAddresses();
  const totalOrders = orders.length;
  const active = orders.filter((o: any) => ["pending", "processing", "shipped", "in_transit", "out_for_delivery", "partially_shipped"].includes(o.status)).length;
  const delivered = orders.filter((o: any) => o.status === "delivered").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome back, {customer.firstName || "there"}</h1>
        <p className="mt-1 text-sm text-[var(--cp-muted)]">Your personal shopping space. Manage your account, explore your orders, and keep everything conveniently in one place.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4"><p className="text-xs text-[var(--cp-muted)]">Total Orders</p><p className="text-2xl font-bold">{totalOrders}</p></div>
        <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4"><p className="text-xs text-[var(--cp-muted)]">Active Orders</p><p className="text-2xl font-bold">{active}</p></div>
        <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4"><p className="text-xs text-[var(--cp-muted)]">Delivered</p><p className="text-2xl font-bold">{delivered}</p></div>
        <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4"><p className="text-xs text-[var(--cp-muted)]">Saved Addresses</p><p className="text-2xl font-bold">{addresses.length}</p></div>
      </div>
      <div className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-6">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Recent Orders</h2><Link href="/account/orders" className="text-sm text-[var(--cp-primary)] underline">View all</Link></div>
        {orders.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--cp-muted)]">You haven't placed any orders yet. Your next favorite discovery could be just around the corner.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {orders.slice(0, 5).map((o: any) => (
              <li key={o.id} className="flex items-center justify-between rounded-xl border border-[var(--cp-border)] p-3 text-sm">
                <div>
                  <p className="font-medium">Order #{o.id}</p>
                  <p className="text-xs text-[var(--cp-muted)]">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatMoney(o.totalPrice)}</p>
                  <p className="text-xs capitalize text-[var(--cp-muted)]">{o.status}</p>
                </div>
                <Link href={`/account/orders/${o.id}`} className="ml-3 text-[var(--cp-primary)] underline">View</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/account/profile" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4 text-sm font-medium">Edit Profile</Link>
        <Link href="/account/addresses" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4 text-sm font-medium">Manage Addresses</Link>
        <Link href="/account/wishlist" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4 text-sm font-medium">Wishlist</Link>
        <Link href="/account/settings" className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4 text-sm font-medium">Settings</Link>
      </div>
    </div>
  );
}
