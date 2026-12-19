import { redirect } from "next/navigation";
import Link from "next/link";
import { getCustomerSession } from "@/server/lib/customerAuth";
import { LogOut } from "lucide-react";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await getCustomerSession();
  if (!session) redirect("/login?next=/account");

  const nav = [
    { href: "/account", label: "Overview" },
    { href: "/account/profile", label: "My Profile" },
    { href: "/account/orders", label: "My Orders" },
    { href: "/account/addresses", label: "Addresses" },
    { href: "/account/wishlist", label: "Wishlist" },
    { href: "/account/settings", label: "Settings" },
  ];

  return (
    <main className="min-h-screen bg-[var(--cp-bg)] px-4 py-24 text-[var(--cp-text)]">
      <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-[220px_1fr]">
        <aside className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4">
          <nav className="flex flex-col gap-1">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm hover:bg-[var(--cp-surface-2)]">{n.label}</Link>
            ))}
            <form action="/api/customer/logout" method="post" className="mt-2">
              <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"><LogOut size={14} /> Sign Out</button>
            </form>
          </nav>
        </aside>
        <section>{children}</section>
      </div>
    </main>
  );
}
