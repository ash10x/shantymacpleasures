"use client";

import { useState, useEffect } from "react";
import { addToWishlist, removeFromWishlist, getWishlist } from "@/server/actions/customerProfile";
import type { getWishlist as GetWishlist } from "@/server/actions/customerProfile";

type WishlistRow = Awaited<ReturnType<typeof GetWishlist>>["items"][number];
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";

export default function WishlistButton({ productId }: { productId: number }) {
  const [liked, setLiked] = useState(false);
  const [pending, setPending] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    getWishlist()
      .then((r) => {
        if (cancelled) return;
        const ids = (r.items || []).map((row: WishlistRow) => row.product?.id ?? row.item?.productId);
        setLiked(ids.includes(productId));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [productId]);

  const toggle = async () => {
    setPending(true);
    try {
      if (liked) { await removeFromWishlist(productId); setLiked(false); }
      else { await addToWishlist(productId); setLiked(true); }
    } catch {
      router.push("/login?next=/account/wishlist");
    } finally {
      setPending(false);
    }
  };

  return (
    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(); }} disabled={pending} aria-label="Toggle wishlist" className="rounded-full p-1.5 text-[var(--cp-primary)] hover:bg-[var(--cp-surface-2)]">
      <Heart size={16} fill={liked ? "currentColor" : "none"} />
    </button>
  );
}