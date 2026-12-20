import { getCustomerSession } from "@/server/lib/customerAuth";
import { getCustomerProfile, getCustomerOrders, getAddresses } from "@/server/actions/customerProfile";
import type { orders } from "@/server/schema";

type OrderRow = typeof orders.$inferSelect;
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";
import { ShoppingBag, Truck, CheckCircle2, MapPin, User, Heart, Settings as SettingsIcon, ArrowRight, Package } from "lucide-react";

export default async function AccountDashboardPage() {
  const session = await getCustomerSession();
  if (!session) return null;
  const { customer } = await getCustomerProfile();
  const orders = await getCustomerOrders();
  const addresses = await getAddresses();
  const totalOrders = orders.length;
  const active = orders.filter((o: OrderRow) => ["pending", "processing", "shipped", "in_transit", "out_for_delivery", "partially_shipped"].includes(o.status)).length;
  const delivered = orders.filter((o: OrderRow) => o.status === "delivered").length;

  const stats = [
    { label: "Total Orders", value: totalOrders, icon: ShoppingBag, from: "from-[var(--cp-cta-from)]", to: "to-[var(--cp-cta-to)]" },
    { label: "Active Orders", value: active, icon: Truck, from: "from-[var(--cp-primary)]", to: "to-[var(--cp-secondary)]" },
    { label: "Delivered", value: delivered, icon: CheckCircle2, from: "from-emerald-500", to: "to-teal-500" },
    { label: "Saved Addresses", value: addresses.length, icon: MapPin, from: "from-[var(--cp-secondary)]", to: "to-[var(--cp-accent)]" },
  ];

  const actions = [
    { href: "/account/profile", label: "Edit Profile", desc: "Update your personal details", icon: User },
    { href: "/account/addresses", label: "Manage Addresses", desc: "Add or edit delivery addresses", icon: MapPin },
    { href: "/account/wishlist", label: "Wishlist", desc: "View your saved favorites", icon: Heart },
    { href: "/account/settings", label: "Settings", desc: "Password and preferences", icon: SettingsIcon },
  ];

  return (
    <div className="relative space-y-8">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">My Account</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">
            Welcome back,{" "}
            <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">
              {customer.firstName || "there"}
            </span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--cp-muted)]">
            Your personal shopping space. Manage your account, explore your orders, and keep everything conveniently in one place.
          </p>
        </div>
        <Link
          href="/shop"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-6 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
        >
          Continue shopping <ArrowRight size={16} />
        </Link>
      </div>

      <div className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="group relative overflow-hidden rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-5 shadow-lg backdrop-blur transition hover:-translate-y-1 hover:shadow-xl"
            >
              <div className={`absolute -right-6 -top-6 h-20 w-20 rounded-full bg-gradient-to-br ${s.from} ${s.to} opacity-10 blur-2xl transition group-hover:opacity-20`} />
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wide text-[var(--cp-muted)]">{s.label}</p>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${s.from} ${s.to} text-white shadow-md`}>
                  <Icon size={16} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight">{s.value}</p>
            </div>
          );
        })}
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-6 shadow-xl backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package size={18} className="text-[var(--cp-primary)]" />
            <h2 className="text-lg font-semibold">Recent Orders</h2>
          </div>
          <Link href="/account/orders" className="text-sm font-medium text-[var(--cp-primary)] underline-offset-4 hover:underline">
            View all
          </Link>
        </div>
        {orders.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--cp-muted)]">You haven&apos;t placed any orders yet. Your next favorite discovery could be just around the corner.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {orders.slice(0, 5).map((o: OrderRow) => (
              <li
                key={o.id}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/60 p-4 text-sm transition hover:border-[var(--cp-primary)]/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] text-white shadow-md">
                    <ShoppingBag size={16} />
                  </div>
                  <div>
                    <p className="font-medium">Order #{o.orderNumber}</p>
                    <p className="text-xs text-[var(--cp-muted)]">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 sm:ml-auto">
                  <div className="text-right">
                    <p className="font-semibold">{formatMoney(o.totalPrice)}</p>
                    <p className="text-xs capitalize text-[var(--cp-muted)]">{o.status}</p>
                  </div>
                  <Link
                    href={`/account/orders/${o.id}`}
                    className="inline-flex min-h-9 items-center rounded-full border border-[var(--cp-border)] px-4 text-xs font-semibold text-[var(--cp-primary)] transition hover:bg-[var(--cp-primary)] hover:text-white"
                  >
                    View
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <Link
              key={a.href}
              href={a.href}
              className="group relative overflow-hidden rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-5 shadow-md backdrop-blur transition hover:-translate-y-1 hover:border-[var(--cp-primary)]/40 hover:shadow-xl"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--cp-surface-2)] text-[var(--cp-primary)] transition group-hover:bg-gradient-to-br group-hover:from-[var(--cp-cta-from)] group-hover:to-[var(--cp-cta-to)] group-hover:text-white">
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{a.label}</p>
                  <p className="mt-0.5 text-xs text-[var(--cp-muted)]">{a.desc}</p>
                </div>
              </div>
              <ArrowRight size={16} className="absolute bottom-4 right-4 text-[var(--cp-muted)] transition group-hover:translate-x-1 group-hover:text-[var(--cp-primary)]" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}