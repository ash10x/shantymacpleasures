"use client";

import { useState } from "react";
import { addToWishlist, removeFromWishlist } from "@/server/actions/customerProfile";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";

export default function WishlistButton({ productId }: { productId: number }) {
  const [liked, setLiked] = useState(false);
  const [pending, setPending] = useState(false);
  const router = useRouter();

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
    <button type="button" onClick={toggle} disabled={pending} aria-label="Toggle wishlist" className="rounded-full p-1.5 text-[var(--cp-primary)] hover:bg-[var(--cp-surface-2)]">
      <Heart size={16} fill={liked ? "currentColor" : "none"} />
    </button>
  );
}
