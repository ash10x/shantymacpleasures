"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingCart, Search, Menu, X, ShieldCheck, User, LogIn, LogOut, Heart } from "lucide-react";
import MiniCart from "./miniCart";
import CatalogImage from "./CatalogImage";
import { useCart } from "@/app/context/cartContext";
import { searchProducts } from "@/server/actions/getProducts";
import { getWishlist } from "@/server/actions/customerProfile";
import { formatMoney } from "@/server/lib/money";

function AdminQuickLink() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => {
      if (r.ok) setIsAdmin(true);
    });
  }, []);

  if (!isAdmin) return null;

  return (
    <Link
      href="/admin/dashboard"
      className="flex items-center gap-1.5 rounded-full border border-[var(--cp-border)] bg-[var(--cp-surface-2)] px-3 py-1 text-xs font-semibold text-[var(--cp-primary)] transition hover:bg-[var(--cp-surface)]"
    >
      <ShieldCheck size={13} />
      Admin
    </Link>
  );
}

const navLinks = [
  { name: "Home", href: "/" },
  { name: "Shop", href: "/shop" },
  { name: "Gallery", href: "/gallery" },
  { name: "Track Order", href: "/track-order" },
  { name: "About", href: "/about" },
  { name: "Contact", href: "/contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { cart } = useCart();

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: number; name: string; price: number; image: string; category: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [wishlistCount, setWishlistCount] = useState(0);

  useEffect(() => {
    fetch("/api/customer/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const c = d?.customer;
        if (c) {
          const name = [c.firstName, c.lastName].filter(Boolean).join(" ").trim();
          setCustomerName(name || c.email || "Guest");
        } else {
          setCustomerName(null);
        }
      })
      .catch(() => setCustomerName(null));

    getWishlist()
      .then((r) => setWishlistCount((r.items || []).length))
      .catch(() => setWishlistCount(0));
  }, [pathname]);

  const searchRef = useRef<HTMLDivElement>(null);

  /* ================= ADMIN HIDE ================= */
  const isAdminRoute = pathname.startsWith("/admin");

  /* ================= SCROLL ================= */
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  /* ================= GLOBAL CLOSE ================= */
  useEffect(() => {
    document.body.style.overflow =
      menuOpen || searchOpen || cartOpen ? "hidden" : "auto";

    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
        setCartOpen(false);
      }
    };

    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [menuOpen, searchOpen, cartOpen]);

  useEffect(() => {
    const openCart = () => setCartOpen(true);
    window.addEventListener("open-cart", openCart);
    return () => window.removeEventListener("open-cart", openCart);
  }, []);

  /* ================= CLICK OUTSIDE ================= */
  // Intentionally not clearing results on outside click — the search overlay
  // is a full-screen modal; clicking outside the input box should not wipe results.

  /* ================= SEARCH ================= */
  useEffect(() => {
    const delay = setTimeout(async () => {
      if (!query.trim()) return setResults([]);
      setSearching(true);
      try {
        const data = await searchProducts(query.trim());
        setResults(data);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(delay);
  }, [query]);

  // Re-run search when overlay reopens with an existing query
  useEffect(() => {
    if (searchOpen && query.trim()) {
      setSearching(true);
      searchProducts(query.trim())
        .then(setResults)
        .finally(() => setSearching(false));
    }
  }, [searchOpen, query]);

  const handleResultClick = (id: number) => {
    setSearchOpen(false);
    setQuery("");
    setResults([]);
    router.push(`/shop/${id}`);
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  const handleSignOut = async () => {
    try { await fetch("/api/customer/logout", { method: "POST" }); } catch { /* ignore */ }
    setCustomerName(null);
    router.refresh();
    router.push("/");
  };
  if (isAdminRoute) return null;

  return (
    <>
      <nav
        className={`fixed top-0 left-0 z-50 h-20 w-full transition-all duration-300 ${
          scrolled
            ? "py-2 bg-[var(--cp-nav)]/95 backdrop-blur-xl shadow-sm"
            : "py-3 bg-[var(--cp-nav)]/85 backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4">
          {/* LOGO */}
          <Link href="/" aria-label="ShantyMac Pleasures home" className="shrink-0"><Image src="/logo/logo.png" alt="ShantyMac Pleasures" width={72} height={72} style={{ height: "auto" }} className="object-contain" /></Link>

          {/* DESKTOP LINKS */}
          <div className="hidden md:flex gap-8">
            {navLinks.map((link) => {
              const active = pathname === link.href;

              return (
                <Link key={link.name} href={link.href} aria-current={active ? "page" : undefined}>
                  <div className="relative group cursor-pointer text-sm font-semibold tracking-wide">
                      <span className="text-[var(--cp-muted)] group-hover:text-[var(--cp-heading)] transition">
                      {link.name}
                    </span>

                    {active && (
                      <motion.div
                        layoutId="pill"
                        className="absolute -bottom-2 left-0 right-0 h-0.75 bg-[var(--cp-primary)] rounded-full"
                      />
                    )}

                    <span className="absolute left-0 -bottom-2 h-0.75 w-0 bg-[var(--cp-primary)] group-hover:w-full transition-all duration-300" />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* ACTIONS */}
          <div className="flex items-center gap-2 sm:gap-5">
            <AdminQuickLink />
            <button type="button" onClick={() => setSearchOpen(true)} className="rounded-full p-2 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)]" aria-label="Search products"><Search size={19} /></button>

            {/* CART ICON */}
            <button type="button" onClick={() => setCartOpen(true)} className="relative rounded-full p-2 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)]" aria-label={`Open shopping bag${cartCount ? `, ${cartCount} items` : ""}`}>
              <ShoppingCart size={19} />

              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-[var(--cp-primary)] px-1.5 py-0.5 text-xs text-white">
                  {cartCount}
                </span>
              )}
            </button>

            {/* WISHLIST ICON */}
            <Link
              href={customerName ? "/account/wishlist" : "/register"}
              className="relative rounded-full p-2 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)]"
              aria-label="Wishlist"
            >
              <Heart size={19} />
              {wishlistCount > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-[var(--cp-primary)] px-1.5 py-0.5 text-xs text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {/* USER ICON */}
            <Link
              href={customerName ? "/account" : "/register"}
              className="flex items-center gap-1.5 rounded-full border border-[var(--cp-border)] bg-[var(--cp-surface-2)] px-3 py-1.5 text-sm font-medium text-[var(--cp-text)] transition hover:bg-[var(--cp-surface)]"
              aria-label={customerName ? "Account overview" : "Sign up"}
            >
              <User size={17} />
              <span className="hidden sm:inline max-w-[8rem] truncate">{customerName ?? "Guest"}</span>
            </Link>

            {customerName ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="hidden text-sm font-medium text-[var(--cp-primary)] underline-offset-4 transition hover:underline sm:inline"
              >
                Sign out
              </button>
            ) : (
              <Link
                href="/login"
                className="hidden text-sm font-medium text-[var(--cp-primary)] underline-offset-4 transition hover:underline sm:inline"
              >
                Sign in
              </Link>
            )}

            <button type="button" onClick={() => setMenuOpen(true)} className="shrink-0 rounded-full p-2 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)] md:hidden" aria-label="Open navigation menu"><Menu size={20} /></button>
          </div>
        </div>
      </nav>

      {/* SEARCH */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-search-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[var(--cp-card)]/90 backdrop-blur-2xl flex justify-center pt-32 px-4 z-50"
          >
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close product search"
              className="absolute top-6 right-6 p-2 rounded-full bg-black/10 hover:bg-black/20 transition"
            >
              <X size={22} />
            </button>

            <div ref={searchRef} className="w-full max-w-2xl">
              <h2 id="product-search-title" className="sr-only">Search the product catalog</h2>
              <label htmlFor="site-product-search" className="sr-only">Search products</label>
              <input
                id="site-product-search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products..."
                className="w-full text-2xl border-b border-gray-300 bg-transparent outline-none pb-3"
              />

              <div className="mt-6 space-y-3">
                {!query && (
                  <p className="text-gray-400">Start typing to search...</p>
                )}

                {query && searching && (
                  <p className="text-gray-400">Searching...</p>
                )}

                {query && !searching && results.length === 0 && (
                  <p className="text-gray-500">No products found</p>
                )}

                {results.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleResultClick(item.id)}
                    className="w-full flex items-center gap-3 p-3 hover:bg-[var(--cp-surface-2)] rounded-xl cursor-pointer transition text-left group"
                  >
                    {/* Thumbnail */}
                    <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-[var(--cp-surface-2)] shrink-0">
                      <CatalogImage
                        src={item.image}
                        alt={item.name}
                        fill
                        className="object-contain p-1"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-800 group-hover:text-[var(--cp-primary)] transition truncate">{item.name}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{item.category}</p>
                    </div>
                    <span className="text-[var(--cp-primary)] font-semibold shrink-0">{formatMoney(item.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CART */}
      <MiniCart isOpen={cartOpen} onClose={() => setCartOpen(false)} />

      {/* MOBILE */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-navigation-title"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            className="fixed right-0 top-0 h-full w-2/3 bg-[var(--cp-bg)] p-6 z-50"
          >
            <div className="flex items-center justify-between">
              <h2 id="mobile-navigation-title" className="text-lg font-semibold">Menu</h2>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close navigation menu" className="rounded-full p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)]"><X aria-hidden="true" /></button>
            </div>

            <div className="mt-10 flex flex-col gap-6 text-lg font-medium">
              {navLinks.map((link) => (
                <Link key={link.name} href={link.href} aria-current={pathname === link.href ? "page" : undefined} onClick={() => setMenuOpen(false)}>
                  {link.name}
                </Link>
              ))}
              <Link href={customerName ? "/account/wishlist" : "/register"} onClick={() => setMenuOpen(false)} className="flex items-center gap-2">
                <Heart size={18} /> Wishlist
              </Link>
              <Link href={customerName ? "/account" : "/register"} onClick={() => setMenuOpen(false)} className="flex items-center gap-2">
                <User size={18} /> {customerName ?? "Guest"}
              </Link>
              {customerName ? (
                <button type="button" onClick={() => { handleSignOut(); setMenuOpen(false); }} className="text-left text-[var(--cp-primary)]">Sign out</button>
              ) : (
                <Link href="/login" onClick={() => setMenuOpen(false)} className="text-[var(--cp-primary)]">Sign in</Link>
              )}
              <AdminQuickLink />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
