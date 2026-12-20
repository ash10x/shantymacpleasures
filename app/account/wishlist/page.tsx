"use client";

import { useEffect, useState, useTransition } from "react";
import { getWishlist, removeFromWishlist } from "@/server/actions/customerProfile";
import type { getWishlist as GetWishlist } from "@/server/actions/customerProfile";

type WishlistItem = Awaited<ReturnType<typeof GetWishlist>>["items"][number];
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";
import { useCart } from "@/app/context/cartContext";

export default function WishlistPage() {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [isPending, startTransition] = useTransition();
  const { addToCart } = useCart();

  const load = () => getWishlist().then((r) => setItems(r.items)).catch(() => {});
  useEffect(() => { load(); }, []);

  return (
    <div className="relative space-y-6">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--cp-secondary)]/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-[var(--cp-accent)]/15 blur-[100px]" />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--cp-primary)]">Account</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          My{" "}
          <span className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">Wishlist</span>
        </h1>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--cp-muted)]">Your wishlist is waiting. Save your favorite products here for easy access.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((row) => {
            const p = row.product;
            return (
              <div key={row.item.id} className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)]/80 p-4 shadow-md backdrop-blur transition hover:-translate-y-1">
                <Link href={`/shop/${p.id}`}><img src={p.image} alt={p.name} className="h-40 w-full object-contain" /></Link>
                <h3 className="mt-2 font-semibold">{p.name}</h3>
                <p className="text-sm">{formatMoney(p.price)}</p>
                <p className="text-xs text-[var(--cp-muted)]">{p.quantity > 0 ? "In stock" : "Sold out"}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => addToCart({ id: p.id, name: p.name, price: p.price, image: p.image, color: "" })} disabled={p.quantity <= 0} className="rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-4 py-1.5 text-xs font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-50">Add to cart</button>
                  <button onClick={() => { startTransition(async () => { await removeFromWishlist(p.id); load(); }); }} className="inline-flex min-h-9 items-center text-xs text-red-500 underline">Remove</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
