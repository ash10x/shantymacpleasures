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
    <aside className="rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-4 shadow-xl backdrop-blur">
      <div className="mb-3 px-2">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">My Account</p>
      </div>
      <nav className="flex flex-col gap-1">
        {nav.map((n) => {
          const active = pathname === n.href;
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`rounded-xl px-3 py-2 text-sm font-medium transition ${active ? "bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] text-white shadow-md" : "text-[var(--cp-text)] hover:bg-[var(--cp-surface-2)]"}`}
            >
              {n.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}