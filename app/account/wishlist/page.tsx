"use client";

import { useEffect, useState, useTransition } from "react";
import { getWishlist, removeFromWishlist } from "@/server/actions/customerProfile";
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";
import { useCart } from "@/app/context/cartContext";

export default function WishlistPage() {
  const [items, setItems] = useState<any[]>([]);
  const [isPending, startTransition] = useTransition();
  const { addToCart } = useCart();

  const load = () => getWishlist().then((r) => setItems(r.items)).catch(() => {});
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Wishlist</h1>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--cp-muted)]">Your wishlist is waiting. Save your favorite products here for easy access.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((row) => {
            const p = row.product;
            return (
              <div key={row.item.id} className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-4">
                <Link href={`/shop/${p.id}`}><img src={p.image} alt={p.name} className="h-40 w-full object-contain" /></Link>
                <h3 className="mt-2 font-semibold">{p.name}</h3>
                <p className="text-sm">{formatMoney(p.price)}</p>
                <p className="text-xs text-[var(--cp-muted)]">{p.quantity > 0 ? "In stock" : "Sold out"}</p>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => addToCart({ id: p.id, name: p.name, price: p.price, image: p.image, color: "" })} disabled={p.quantity <= 0} className="rounded-full bg-[var(--cp-primary)] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Add to cart</button>
                  <button onClick={() => { startTransition(async () => { await removeFromWishlist(p.id); load(); }); }} className="text-xs text-red-500 underline">Remove</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
