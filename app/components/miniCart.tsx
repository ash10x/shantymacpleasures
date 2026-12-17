"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useCart } from "@/app/context/cartContext";
import Link from "next/link";
import CatalogImage from "./CatalogImage";
import { formatMoney } from "@/server/lib/money";

export default function MiniCart({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { cart, total, increaseQty, decreaseQty, removeFromCart } = useCart();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* OVERLAY */}
          <motion.div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* DRAWER */}
          <motion.div
            className="fixed right-0 top-0 h-full w-80 bg-[var(--cp-bg)] z-50 p-6 flex flex-col shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mini-cart-title"
            initial={{ x: 320 }}
            animate={{ x: 0 }}
            exit={{ x: 320 }}
          >
            {/* HEADER */}
            <div className="flex justify-between items-center mb-6">
              <h2 id="mini-cart-title" className="text-lg font-semibold">Your Cart</h2>

              {/* ❌ CLOSE BUTTON */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shopping cart"
                className="text-xl hover:text-[var(--cp-primary)] transition"
              >
                ✕
              </button>
            </div>

            {/* CART ITEMS */}
            <div className="flex-1 overflow-y-auto space-y-5">
              {cart.length === 0 ? (
                <p className="text-sm text-[var(--cp-muted)] text-center mt-10">
                  Your cart is empty
                </p>
              ) : (
                cart.map((item) => (
                  <div key={item.key} className="flex gap-3 border-b pb-4">
                    <CatalogImage
                      src={item.image}
                      alt={item.name}
                      width={64}
                      height={64}
                      className="w-16 h-16 rounded-lg object-cover"
                    />

                    <div className="flex-1">
                      <p className="text-sm font-medium">{item.name}</p>
                      {item.color && <p className="text-xs text-[var(--cp-muted)]">Color: {item.color}</p>}
                      <p className="text-xs text-[var(--cp-muted)]">{formatMoney(item.price)}</p>

                      {/* QUANTITY */}
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          onClick={() => decreaseQty(item.key)}
                          aria-label={`Decrease ${item.name} quantity`}
                          className="w-6 h-6 rounded bg-gray-100 hover:bg-[var(--cp-surface-2)]"
                        >
                          -
                        </button>

                        <span className="text-sm">{item.quantity}</span>

                        <button
                          onClick={() => increaseQty(item.key)}
                          aria-label={`Increase ${item.name} quantity`}
                          className="w-6 h-6 rounded bg-gray-100 hover:bg-[var(--cp-surface-2)]"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* REMOVE */}
                    <button
                      onClick={() => removeFromCart(item.key)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="text-sm hover:text-red-500"
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* FOOTER */}
            <div className="mt-6">
              <div className="flex justify-between font-semibold mb-4">
                <span>Total</span>
                <span>{formatMoney(total)}</span>
              </div>

              {/* CHECKOUT */}
              <Link
                href="/checkout"
                onClick={onClose}
                aria-disabled={cart.length === 0}
                tabIndex={cart.length === 0 ? -1 : undefined}
                className={`block w-full rounded-lg bg-linear-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] py-3 text-center text-white shadow-md transition hover:shadow-[var(--cp-primary)]/30 ${cart.length === 0 ? "pointer-events-none opacity-50" : ""}`}
              >
                Checkout
              </Link>

              {/* TRUST */}
              <p className="text-xs text-[var(--cp-muted)] text-center mt-3">
                🔒 Secure • Discreet • Fast delivery
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
