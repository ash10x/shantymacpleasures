"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import CatalogImage from "@/app/components/CatalogImage";
import ShareButton from "@/app/components/ShareButton";
import Link from "next/link";
import { ArrowDownWideNarrow, Check, Filter, Search, X } from "lucide-react";
import { useCart } from "../context/cartContext";
import { formatMoney } from "@/server/lib/money";
import type { products } from "@/server/schema";
import type { ProductCategory } from "@/server/actions/adminCategories";

type Product = typeof products.$inferSelect & { salePrice?: number | null; savingsPercent?: number; discountName?: string };
type SortMode = "featured" | "price-asc" | "price-desc";
type Availability = "all" | "in-stock" | "on-sale";
const ITEMS_PER_PAGE = 12;

interface Props {
  products: Product[];
  categories: ProductCategory[];
  initialCategory?: string;
}
export default function ShopClient({ products, categories, initialCategory = "All" }: Props) {
  const { addToCart } = useCart();
  const reduceMotion = useReducedMotion();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [availability, setAvailability] = useState<Availability>("all");
  const [sortMode, setSortMode] = useState<SortMode>("featured");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [quickQuantity, setQuickQuantity] = useState(1);
  const [selectedColor, setSelectedColor] = useState("");
  const [addedProductId, setAddedProductId] = useState<number | null>(null);
  const closeQuickViewRef = useRef<HTMLButtonElement>(null);
  const closeFiltersRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const min = minPrice.trim() ? Math.max(0, Number(minPrice)) : null;
    const max = maxPrice.trim() ? Math.max(0, Number(maxPrice)) : null;
    const filtered = products.filter((product) => {
      const matchesQuery = !query || `${product.name} ${product.category} ${product.colors.join(" ")} ${product.description}`.toLocaleLowerCase().includes(query);
      const matchesCategory = category === "All" || product.category === category;
      const matchesStock = availability === "all" || availability === "on-sale" || product.quantity > 0;
      const matchesSale = availability !== "on-sale" || (product.salePrice !== null && product.salePrice !== undefined && product.salePrice < product.price);
      const displayPrice = product.salePrice ?? product.price;
      const matchesMin = min === null || !Number.isFinite(min) || displayPrice >= min;
      const matchesMax = max === null || !Number.isFinite(max) || displayPrice <= max;
      return matchesQuery && matchesCategory && matchesStock && matchesSale && matchesMin && matchesMax;
    });

    return filtered.sort((a, b) => {
      const pa = a.salePrice ?? a.price;
      const pb = b.salePrice ?? b.price;
      if (sortMode === "price-asc") return pa - pb;
      if (sortMode === "price-desc") return pb - pa;
      return Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name);
    });
  }, [products, search, category, availability, minPrice, maxPrice, sortMode]);

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE);
  const currentProducts = filteredProducts.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const hasFilters = Boolean(search || category !== "All" || availability !== "all" || minPrice || maxPrice);
  const selectedCategory = categories.find((item) => item.name === category);

  const clearFilters = () => {
    setSearch("");
    setCategory("All");
    setAvailability("all");
    setMinPrice("");
    setMaxPrice("");
    setPage(1);
  };

  const selectCategory = (nextCategory: string) => {
    setCategory(nextCategory);
    setPage(1);
  };

  const openQuickView = (product: Product) => {
    returnFocusRef.current = document.activeElement as HTMLElement;
    setQuickQuantity(1);
    setSelectedColor("");
    setQuickView(product);
  };

  useEffect(() => {
    if (!quickView && !filtersOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setQuickView(null);
        setFiltersOpen(false);
      }
      if (event.key === "Tab") {
        const dialog = document.querySelector<HTMLElement>("[data-shop-dialog]");
        const focusable = dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled)');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [quickView, filtersOpen]);

  useEffect(() => {
    if (quickView) requestAnimationFrame(() => closeQuickViewRef.current?.focus());
    else requestAnimationFrame(() => returnFocusRef.current?.focus());
  }, [quickView]);

  useEffect(() => {
    if (filtersOpen) requestAnimationFrame(() => closeFiltersRef.current?.focus());
    else if (!quickView) requestAnimationFrame(() => returnFocusRef.current?.focus());
  }, [filtersOpen, quickView]);

  const colorImageFor = (product: Product, color: string) => {
    const colorImages = (product as { colorImages?: unknown }).colorImages;
    if (color && colorImages && typeof colorImages === "object" && !Array.isArray(colorImages)) {
      const url = (colorImages as Record<string, unknown>)[color];
      if (typeof url === "string" && url.trim() !== "") return url;
    }
    return product.image;
  };

  const addProduct = (product: Product, quantity = 1, color = "") => {
    if (product.quantity <= 0 || quantity < 1 || quantity > product.quantity) return;
    if (product.colors.length > 0 && !color) {
      openQuickView(product);
      return;
    }
    addToCart({ id: product.id, name: product.name, price: (product.salePrice ?? product.price), image: colorImageFor(product, color), color }, quantity);
    setAddedProductId(product.id);
    window.dispatchEvent(new Event("open-cart"));
    setTimeout(() => setAddedProductId((current) => current === product.id ? null : current), 1600);
    setQuickView(null);
  };

  const filterFields = (
    <>
      <label className="relative block min-w-48 flex-1">
        <span className="sr-only">Search products</span>
        <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          placeholder="Search the collection"
          className="h-11 w-full border-b border-stone-300 bg-transparent pl-9 pr-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-stone-900"
        />
      </label>
      <label className="flex min-w-0 items-center gap-2 text-sm text-stone-700">
        <span className="text-xs uppercase tracking-[0.12em] text-stone-500">Stock</span>
        <select value={availability} onChange={(event) => { setAvailability(event.target.value as Availability); setPage(1); }} className="h-11 min-w-28 border-b border-stone-300 bg-transparent px-1 text-sm outline-none focus:border-stone-900">
          <option value="all">All products</option>
          <option value="in-stock">In stock</option>
          <option value="on-sale">On sale</option>
        </select>
      </label>
      <div className="flex items-center gap-2">
        <span className="whitespace-nowrap text-xs uppercase tracking-[0.12em] text-stone-500">JMD price</span>
        <label className="flex items-center gap-1 border-b border-stone-300 px-1 text-sm focus-within:border-stone-900">
          <span className="sr-only">Minimum price in JMD</span><span className="text-[10px] font-medium text-stone-400">JMD</span>
          <input inputMode="decimal" type="number" min="0" step="1" value={minPrice} onChange={(event) => { setMinPrice(event.target.value); setPage(1); }} placeholder="Min" className="w-14 bg-transparent py-3 outline-none placeholder:text-stone-400" />
        </label>
        <span className="text-stone-400">â€“</span>
        <label className="flex items-center gap-1 border-b border-stone-300 px-1 text-sm focus-within:border-stone-900">
          <span className="sr-only">Maximum price in JMD</span><span className="text-[10px] font-medium text-stone-400">JMD</span>
          <input inputMode="decimal" type="number" min="0" step="1" value={maxPrice} onChange={(event) => { setMaxPrice(event.target.value); setPage(1); }} placeholder="Max" className="w-14 bg-transparent py-3 outline-none placeholder:text-stone-400" />
        </label>
      </div>
    </>
  );

  return (
    <main className="min-h-screen bg-[var(--cp-bg)] pb-24 text-[var(--cp-text)]">
      <section aria-label="Browse product categories" className="mx-auto max-w-[1540px] px-4 pt-36 sm:px-8 lg:px-12 lg:pt-40">
        <h1 className="bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-center text-4xl font-bold tracking-tight text-transparent sm:text-5xl">Shop Our Premium Collection</h1>
        <div className="mt-10 flex flex-wrap justify-center gap-3" role="group" aria-label="Filter by category">
          {["All", ...categories.map((item) => item.name)].map((name) => {
            const active = category === name;
            return <button key={name} type="button" aria-pressed={active} onClick={() => selectCategory(name)} className={`min-h-11 rounded-full px-6 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)] ${active ? "bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] text-white shadow-md" : "bg-[var(--cp-surface)] text-[var(--cp-muted)] hover:bg-[var(--cp-border)]"}`}>
              {name}
            </button>;
          })}
        </div>
      </section>

      <section id="collection" className="mx-auto max-w-[1540px] scroll-mt-24 px-4 pt-14 sm:px-8 lg:px-12 lg:pt-[4.25rem]">
        {selectedCategory && (selectedCategory.image || selectedCategory.description || selectedCategory.bannerTitle) && (
          <section aria-label={`${selectedCategory.name} category introduction`} className="mb-10 grid overflow-hidden border border-[var(--cp-border)] bg-[var(--cp-surface)] md:grid-cols-2">
            {selectedCategory.image && <div className="relative min-h-52 bg-[var(--cp-surface)] md:min-h-72"><CatalogImage src={selectedCategory.image} alt={selectedCategory.name} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" /></div>}
            <div className="flex flex-col justify-center px-6 py-8 sm:px-10 md:py-12">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--cp-primary)]">Explore the collection</p>
              <h2 className="mt-3 font-serif text-3xl leading-tight text-[var(--cp-heading)] sm:text-4xl">{selectedCategory.bannerTitle || selectedCategory.name}</h2>
              {selectedCategory.description && <p className="mt-4 max-w-prose text-sm leading-7 text-stone-600">{selectedCategory.description}</p>}
            </div>
          </section>
        )}

        <div className="mb-4 flex items-center justify-end gap-4 text-sm text-stone-500">
          <span aria-live="polite">{filteredProducts.length} {filteredProducts.length === 1 ? "piece" : "pieces"}</span>
          <label className="flex items-center gap-2"><ArrowDownWideNarrow size={15} aria-hidden="true"/><span className="sr-only">Sort products</span><select value={sortMode} onChange={(event) => { setSortMode(event.target.value as SortMode); setPage(1); }} className="bg-transparent py-2 text-sm text-stone-700 outline-none focus-visible:ring-2 focus-visible:ring-[var(--cp-primary)]"><option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label>
        </div>

        <div className="flex items-center gap-3 border-b border-[var(--cp-border)] py-3 md:hidden">
          <button type="button" onClick={(event) => { returnFocusRef.current = event.currentTarget; setFiltersOpen(true); }} className="inline-flex h-10 items-center gap-2 border border-[var(--cp-border)] px-3 text-xs font-semibold uppercase tracking-[0.12em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)]"><Filter size={15} aria-hidden="true"/> Filters {hasFilters && <span className="h-1.5 w-1.5 rounded-full bg-[var(--cp-primary)]"/>}</button>
          {hasFilters && <button type="button" onClick={clearFilters} className="text-xs text-stone-500 underline underline-offset-4">Clear all</button>}
        </div>
        <details className="group my-2 hidden md:block">
          <summary className="cursor-pointer list-none text-right text-xs text-stone-500 underline underline-offset-4">Search and refine</summary>
          <div className="mt-3 flex flex-wrap items-center gap-6 border-b border-[var(--cp-border)] py-2">{filterFields}{hasFilters && <button type="button" onClick={clearFilters} className="shrink-0 text-xs text-stone-500 underline underline-offset-4 hover:text-stone-900">Clear all</button>}</div>
        </details>

        {currentProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 pt-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-12">
            {currentProducts.map((product) => (
              <article key={product.id} className="group min-w-0 overflow-hidden rounded-[20px] border border-[var(--cp-border)] bg-[var(--cp-card)] shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-lg">
                <div className="relative aspect-[4/5] overflow-hidden bg-[var(--cp-card)]">
                  <Link href={`/shop/${product.id}`} aria-label={`View ${product.name}`} className="absolute inset-0 z-[1] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--cp-primary)]">
                    <CatalogImage src={product.image} alt={product.imageAlt?.trim() || product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035] motion-reduce:transition-none" />
                  </Link>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:transition-none" />
                  {product.featured && <span className="absolute left-2 top-2 z-[2] rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-2.5 py-1.5 text-[10px] font-medium text-white sm:left-3 sm:top-3">Bestseller</span>}
                  {product.quantity === 0 && <span className="absolute bottom-2 left-2 z-[2] bg-[var(--cp-primary)]/90 px-2 py-1 text-[9px] font-medium uppercase tracking-[0.12em] text-white sm:bottom-3 sm:left-3">Sold out</span>}
                  {product.quantity > 0 && product.quantity <= 3 && <span className="absolute bottom-2 left-2 z-[2] bg-[var(--cp-surface)]/95 px-2 py-1 text-[9px] font-medium uppercase tracking-[0.1em] text-[var(--cp-primary-dark)] sm:bottom-3 sm:left-3">Only {product.quantity} left</span>}
                  <button type="button" onClick={() => openQuickView(product)} className="absolute bottom-2 right-2 z-[3] bg-[var(--cp-surface)]/95 px-2.5 py-2 text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--cp-heading)] transition-colors hover:bg-[var(--cp-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)] sm:bottom-3 sm:right-3 sm:px-3 sm:text-[10px]">Quick view</button>
                </div>
                <div className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5">
                  <p className="truncate text-[9px] uppercase tracking-[0.16em] text-stone-500 sm:text-[10px]">{product.category}</p>
                  <Link href={`/shop/${product.id}`} className="mt-1 block"><h3 className="product-card-title font-sans text-base font-semibold leading-snug text-[var(--cp-text)] transition-colors group-hover:text-[var(--cp-primary-dark)] sm:text-lg">{product.name}</h3></Link>
                  {product.colors.length > 0 && <p className="mt-1 text-xs text-stone-500">{product.colors.length} colors available</p>}
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1"><p className="text-sm font-medium tabular-nums text-[var(--cp-heading)] sm:text-base">{product.salePrice ? <><span className="text-stone-400 line-through mr-2 text-xs">{formatMoney(product.price).replace(/JMD\s*/, "$")}</span>{formatMoney(product.salePrice).replace(/JMD\s*/, "$")}</> : formatMoney(product.price).replace(/JMD\s*/, "$")}{product.savingsPercent ? <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[9px] font-bold text-red-600">{product.savingsPercent}% OFF</span> : null}</p><span className={`text-[9px] uppercase tracking-[0.1em] ${product.quantity > 0 ? "text-stone-500" : "text-stone-400"}`}>{product.quantity > 0 ? "In stock" : "Unavailable"}</span></div>
                  <div className="mt-3 flex items-center gap-3">
                    <button type="button" disabled={product.quantity <= 0} onClick={() => addProduct(product)} className="min-h-10 flex-1 border border-[var(--cp-primary)] px-2 text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--cp-heading)] transition-colors hover:bg-[var(--cp-primary)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)] disabled:cursor-not-allowed disabled:border-stone-300 disabled:text-stone-400 disabled:hover:bg-transparent disabled:hover:text-stone-400 sm:text-[10px]">{addedProductId === product.id ? <span className="inline-flex items-center gap-1"><Check size={13}/> Added</span> : product.quantity > 0 ? "Add to bag" : "Sold out"}</button>
                    <Link href={`/shop/${product.id}`} className="hidden text-[10px] uppercase tracking-[0.12em] text-stone-500 underline-offset-4 hover:text-stone-900 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--cp-primary)] sm:inline">Details</Link>
                    <ShareButton url={`/shop/${product.id}`} title={product.name} className="ml-auto" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mx-auto max-w-xl py-20 text-center sm:py-28">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--cp-primary)]">A fresh start</p>
            <h3 className="mt-3 font-serif text-3xl">{products.length ? "No pieces match your search" : "The collection is being refreshed"}</h3>
            <p className="mt-3 text-sm leading-6 text-stone-600">{products.length ? "Try another search or clear your filters to explore the full collection." : "Please check back soon, or contact us for help finding something."}</p>
            {products.length ? <button type="button" onClick={clearFilters} className="mt-6 border-b border-[var(--cp-primary)] pb-1 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cp-primary-dark)]">Clear filters</button> : <Link href="/contact" className="mt-6 inline-block border-b border-[var(--cp-primary)] pb-1 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cp-primary-dark)]">Contact us</Link>}
          </div>
        )}

        {totalPages > 1 && <nav aria-label="Product pages" className="mt-14 flex items-center justify-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => { setPage((value) => Math.max(1, value - 1)); document.getElementById("collection")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); }} className="min-h-10 px-3 text-xs uppercase tracking-[0.12em] text-stone-600 disabled:opacity-40">Previous</button>
          {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => <button key={number} type="button" aria-current={number === page ? "page" : undefined} onClick={() => setPage(number)} className={`h-10 min-w-10 border text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)] ${number === page ? "border-[var(--cp-primary)] bg-[var(--cp-primary)] text-white" : "border-[var(--cp-border)] text-stone-700 hover:border-[var(--cp-primary)]"}`}>{number}</button>)}
          <button type="button" disabled={page >= totalPages} onClick={() => { setPage((value) => Math.min(totalPages, value + 1)); document.getElementById("collection")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); }} className="min-h-10 px-3 text-xs uppercase tracking-[0.12em] text-stone-600 disabled:opacity-40">Next</button>
        </nav>}
      </section>

      <AnimatePresence>
        {filtersOpen && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="fixed inset-0 z-[70] bg-black/35 md:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) setFiltersOpen(false); }}>
          <motion.section data-shop-dialog role="dialog" aria-modal="true" aria-labelledby="mobile-filters-title" initial={{ y: reduceMotion ? 0 : "100%" }} animate={{ y: 0 }} exit={{ y: reduceMotion ? 0 : "100%" }} transition={{ duration: reduceMotion ? 0 : 0.24 }} className="absolute inset-x-0 bottom-0 bg-[var(--cp-surface)] px-5 pb-8 pt-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--cp-border)] pb-4"><h2 id="mobile-filters-title" className="font-serif text-2xl">Refine the collection</h2><button ref={closeFiltersRef} type="button" onClick={() => setFiltersOpen(false)} aria-label="Close filters" className="p-2 focus-visible:outline-2 focus-visible:outline-[var(--cp-primary)]"><X size={20}/></button></div>
            <div className="flex flex-col gap-3 py-4">{filterFields}<label className="flex items-center gap-2 border-b border-[var(--cp-border)] py-3 text-xs uppercase tracking-[0.12em] text-stone-500">Category<select value={category} onChange={(event) => { selectCategory(event.target.value); }} className="ml-auto max-w-48 bg-transparent py-2 text-sm normal-case tracking-normal text-stone-800"><option>All</option>{categories.map((item) => <option key={item.name}>{item.name}</option>)}</select></label></div>
            <div className="flex gap-3"><button type="button" onClick={clearFilters} className="min-h-12 flex-1 border border-[var(--cp-primary)] text-xs font-semibold uppercase tracking-[0.12em]">Clear all</button><button type="button" onClick={() => setFiltersOpen(false)} className="min-h-12 flex-1 bg-[var(--cp-primary)] text-xs font-semibold uppercase tracking-[0.12em] text-white">Show {filteredProducts.length} results</button></div>
          </motion.section>
        </motion.div>}
      </AnimatePresence>

      <AnimatePresence>
        {quickView && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickView(null); }}>
          <motion.section data-shop-dialog role="dialog" aria-modal="true" aria-labelledby="quick-view-title" initial={{ opacity: 0, y: reduceMotion ? 0 : 14, scale: reduceMotion ? 1 : 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: reduceMotion ? 0 : 10 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="scrollbar-hide relative grid max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[var(--cp-border)] bg-[var(--cp-surface)] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.45)] md:grid-cols-2">
            <button ref={closeQuickViewRef} type="button" onClick={() => setQuickView(null)} aria-label="Close quick view" className="absolute right-3 top-3 z-10 bg-[var(--cp-surface)]/90 p-2 text-[var(--cp-heading)] focus-visible:outline-2 focus-visible:outline-[var(--cp-primary)]"><X size={20}/></button>
            <div className="relative min-h-64 bg-[var(--cp-surface)] sm:min-h-80 md:min-h-[520px]"><CatalogImage src={selectedColor && colorImageFor(quickView, selectedColor) ? colorImageFor(quickView, selectedColor) : quickView.image} alt={quickView.imageAlt?.trim() || quickView.name} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-contain p-8"/></div>
            <div className="flex flex-col p-6 sm:p-9 md:justify-center md:p-12"><p className="text-[10px] uppercase tracking-[0.2em] text-[var(--cp-primary)]">{quickView.category}</p><h2 id="quick-view-title" className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">{quickView.name}</h2><p className="mt-4 text-lg tabular-nums">{quickView.salePrice ? <><span className="text-stone-400 line-through mr-2 text-sm">{formatMoney(quickView.price).replace(/JMD\s*/, "$")}</span>{formatMoney(quickView.salePrice).replace(/JMD\s*/, "$")}</> : formatMoney(quickView.price).replace(/JMD\s*/, "$")}{quickView.savingsPercent ? <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-600">{quickView.savingsPercent}% OFF</span> : null}</p><p className="mt-5 line-clamp-5 text-sm leading-7 text-stone-600">{quickView.description}</p>
              {quickView.colors.length > 0 && <label className="mt-5 block text-xs uppercase tracking-[0.12em] text-stone-600">Choose a color<select value={selectedColor} onChange={(event) => setSelectedColor(event.target.value)} className="mt-2 h-11 w-full border border-[var(--cp-border)] bg-transparent px-3 text-sm normal-case tracking-normal text-[var(--cp-heading)]"><option value="">Select a color</option>{quickView.colors.map((color) => <option key={color} value={color}>{color}</option>)}</select></label>}
              {selectedColor && colorImageFor(quickView, selectedColor) !== quickView.image && <img src={colorImageFor(quickView, selectedColor)} alt={selectedColor} className="mt-3 h-40 w-full rounded-xl border border-[var(--cp-border)] object-contain bg-[var(--cp-surface)] p-2" />}
              <p className={`mt-4 text-xs uppercase tracking-[0.12em] ${quickView.quantity > 0 ? "text-stone-500" : "text-[var(--cp-primary-dark)]"}`}>{quickView.quantity > 0 ? `${quickView.quantity} available` : "Currently unavailable"}</p>
              {quickView.quantity > 0 && <label className="mt-5 flex items-center gap-4 text-xs uppercase tracking-[0.12em] text-stone-600">Quantity<input type="number" min={1} max={Math.min(99, quickView.quantity)} value={quickQuantity} onChange={(event) => setQuickQuantity(Math.min(Math.min(99, quickView.quantity), Math.max(1, Number(event.target.value) || 1)))} className="h-11 w-20 border border-[var(--cp-border)] bg-transparent px-3 text-sm text-[var(--cp-heading)]"/></label>}
              <button type="button" disabled={quickView.quantity <= 0 || (quickView.colors.length > 0 && !selectedColor)} onClick={() => addProduct(quickView, quickQuantity, selectedColor)} className="mt-6 min-h-12 w-full bg-[var(--cp-primary)] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[var(--cp-primary-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)] disabled:cursor-not-allowed disabled:bg-stone-300">{quickView.quantity <= 0 ? "Sold out" : quickView.colors.length > 0 && !selectedColor ? "Choose a color" : "Add to bag"}</button>
              <Link href={`/shop/${quickView.id}`} onClick={() => setQuickView(null)} className="mt-4 self-start border-b border-[var(--cp-primary)] pb-1 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--cp-primary-dark)]">View full details</Link>
            </div>
          </motion.section>
        </motion.div>}
      </AnimatePresence>
    </main>
  );
}

