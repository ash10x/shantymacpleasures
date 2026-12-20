"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/account", label: "Overview" },
  { href: "/account/profile", label: "My Profile" },
  { href: "/account/orders", label: "My Orders" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/wishlist", label: "Wishlist" },
  { href: "/account/settings", label: "Settings" },
];

export default function AccountSidebar() {
  const pathname = usePathname();
  return (
    <aside className="min-w-0 rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-3 shadow-xl backdrop-blur md:p-4">
      <div className="mb-2 px-2 md:mb-3">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">My Account</p>
      </div>
      <nav className="flex flex-row gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
        {nav.map((n) => {
          const active = pathname === n.href;
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition ${active ? "bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] text-white shadow-md" : "text-[var(--cp-text)] hover:bg-[var(--cp-surface-2)]"}`}
            >
              {n.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}