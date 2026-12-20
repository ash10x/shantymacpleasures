"use client";

import { motion } from "framer-motion";
import { useCart } from "../../context/cartContext";
import { useState } from "react";
import ShareButton from "@/app/components/ShareButton";

interface Props {
  id: number;
  name: string;
  price: number;
  image: string;
  quantity: number;
  colors: string[];
  colorImages?: Record<string, string>;
}

export default function AddToCartButton({ id, name, price, image, quantity, colors, colorImages }: Props) {
  const { addToCart } = useCart();
  const [selectedColor, setSelectedColor] = useState("");
  const outOfStock = quantity === 0;
  const selectedImage = selectedColor && colorImages?.[selectedColor] ? colorImages[selectedColor] : image;

  return (
    <div className="space-y-3">
    {colors.length > 0 ? (
      <div className="flex items-end gap-3">
        <label className="block flex-1 text-sm font-medium text-[var(--cp-text)]">Choose a color
          <select value={selectedColor} onChange={(event) => { setSelectedColor(event.target.value); window.dispatchEvent(new CustomEvent("product-color-change", { detail: event.target.value })); }} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-card)] px-3.5 py-3 text-base focus:border-[var(--cp-primary)] focus:outline-none sm:text-sm">
            <option value="">Select a color</option>
            {colors.map((color) => <option key={color} value={color}>{color}</option>)}
          </select>
        </label>
        <ShareButton url={`/shop/${id}`} title={name} />
      </div>
    ) : (
      <div className="flex justify-end">
        <ShareButton url={`/shop/${id}`} title={name} />
      </div>
    )}
    {selectedColor && colorImages?.[selectedColor] && (
      <img src={colorImages[selectedColor]} alt={selectedColor} className="h-40 w-full rounded-xl border border-[var(--cp-border)] object-contain bg-[var(--cp-surface)] p-2" />
    )}
    <motion.button
      whileTap={outOfStock ? undefined : { scale: 0.95 }}
      whileHover={outOfStock ? undefined : { scale: 1.03 }}
      transition={{ type: "spring", stiffness: 200 }}
      disabled={outOfStock || (colors.length > 0 && !selectedColor)}
      onClick={() => {
        if (outOfStock || (colors.length > 0 && !selectedColor)) return;
        addToCart({ id, name, price, image: selectedImage, color: selectedColor });
        window.dispatchEvent(new Event("open-cart"));
      }}
      className={`min-h-12 w-full rounded-xl px-4 py-3.5 text-base font-medium transition-all duration-300 sm:text-sm ${
        outOfStock || (colors.length > 0 && !selectedColor)
          ? "bg-gray-100 text-gray-400 cursor-not-allowed"
          : "bg-linear-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] text-white shadow-lg hover:shadow-[var(--cp-primary)]/40"
      }`}
    >
      {outOfStock ? "Out of Stock" : colors.length > 0 && !selectedColor ? "Choose a Color" : "Add to Cart"}
    </motion.button>
    </div>
  );
}
