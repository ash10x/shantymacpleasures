"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { CreditCard, LockKeyhole, Zap, ArrowDown, ArrowRight } from "lucide-react";
import type { products } from "@/server/schema";
import { formatMoney } from "@/server/lib/money";
import { useCart } from "@/app/context/cartContext";
import CatalogImage from "@/app/components/CatalogImage";
import ShareButton from "@/app/components/ShareButton";
import WishlistButton from "@/app/components/WishlistButton";
import type { GalleryItem } from "@/app/gallery/galleryData";
import GalleryVideoPreview from "@/app/gallery/GalleryVideoPreview";

type Product = typeof products.$inferSelect & { salePrice?: number | null; savingsPercent?: number; discountName?: string; discountBadge?: string };
type Category = { name: string; image: string; alt: string };
export default function HomeClient({ featuredProducts, newArrivals, allProducts, categories, galleryItems, campaign = null }: { featuredProducts: Product[]; newArrivals: Product[]; allProducts: Product[]; categories: Category[]; galleryItems: GalleryItem[]; campaign?: { name: string; config: Record<string, any> } | null }) {
  const { addToCart } = useCart();
  const reduceMotion = useReducedMotion();
  const [addedId, setAddedId] = useState<number | null>(null);
  const reveal = reduceMotion ? {} : { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.15 }, transition: { duration: 0.55 } };

  const addProduct = (item: Product) => {
    if (item.quantity <= 0) return;
    addToCart({ id: item.id, name: item.name, price: item.salePrice ?? item.price, image: item.image, color: "" });
    setAddedId(item.id);
    window.dispatchEvent(new Event("open-cart"));
    window.setTimeout(() => setAddedId(null), 1600);
  };

  const campaignConfig = campaign?.config;
  const theme = campaignConfig?.theme || {};
  const campaignProducts = (section: any): Product[] => {
    const picked = Array.isArray(section.productIds) ? (section.productIds.map((id: number) => allProducts.find((p) => p.id === id)).filter(Boolean) as Product[]) : [];
    if (picked.length > 0) return picked;
    if (Array.isArray(section.categories) && section.categories.length > 0) return allProducts.filter((p) => p.quantity > 0 && section.categories.includes(p.category));
    return [];
  };
  const showAnnouncement = !!campaign && !!campaignConfig?.announcement?.visible;
  const showCampaignHero = !!campaign && !!campaignConfig?.hero?.visible;
  const topOffset = showAnnouncement ? "" : "mt-20";
  const campaignSections = campaign ? (campaignConfig?.sections || []).filter((section: any) => section.visible && (campaignProducts(section).length > 0 || section.image || section.categories?.length > 0)) : [];
  return <main className="overflow-hidden bg-[var(--cp-bg)] text-[var(--cp-text)]" style={campaign ? { backgroundColor: theme.background || "#FFF9F2", color: theme.text || "#241A1C" } : undefined}>
    {campaign && campaignConfig?.announcement?.visible && <div className="mt-20 px-4 py-3 text-center text-sm font-medium text-white" style={{ backgroundColor: theme.primary || "#641B2B" }}>{campaignConfig.announcement.text || campaign.name}</div>}
    {showCampaignHero ? <section className={`campaign-home-hero ${topOffset} relative flex min-h-[calc(100svh-6rem)] items-center justify-center overflow-hidden bg-cover bg-center px-6 py-20 text-center text-white`} style={{ backgroundColor: theme.accent || "#193D32", backgroundImage: `url('${campaignConfig.hero.image || "/images/bg1.jpg"}')` }}>
      {campaignConfig.hero.mobileImage && <style>{`@media(max-width:640px){.campaign-home-hero{background-image:url("${campaignConfig.hero.mobileImage}")!important}}`}</style>}
      <div className="absolute inset-0 bg-[var(--cp-accent)]/35" />
      <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-b from-[var(--cp-bg)]/0 via-[var(--cp-bg)]/75 to-[var(--cp-bg)]" />
      <motion.div {...(reduceMotion ? {} : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8 } })} className="relative z-10 mx-auto max-w-4xl pb-10">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: theme.secondary }}>A seasonal edit</p>
        <h1 className="text-4xl font-bold leading-tight text-white sm:text-6xl" style={{ textShadow: "0 2px 10px rgba(0,0,0,0.65)" }}>{campaignConfig.hero.heading || campaign.name}</h1>
        <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-white/95" style={{ textShadow: "0 1px 6px rgba(0,0,0,0.6)" }}>{campaignConfig.hero.description || campaignConfig.hero.tagline || "Discover something made for sharing."}</p>
        <Link href={campaignConfig.hero.href || "/shop"} className="mt-8 inline-flex min-h-12 items-center rounded-full px-8 font-semibold" style={{ backgroundColor: theme.secondary || "#D6B477", color: theme.text || "#241A1C" }}>{campaignConfig.hero.cta || "Explore the collection"}</Link>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-white/95">
          <span className="inline-flex items-center gap-1.5"><LockKeyhole size={12} aria-hidden="true" className="text-amber-300" />Discreet Shipping</span>
          <span className="inline-flex items-center gap-1.5"><CreditCard size={13} aria-hidden="true" className="text-sky-300" />Secure Checkout</span>
          <span className="inline-flex items-center gap-1.5"><Zap size={12} aria-hidden="true" className="text-amber-300" />Fast Delivery</span>
        </div>
      </motion.div>
      <div aria-hidden="true" className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-1 text-[11px] text-[var(--cp-muted)]">Scroll<ArrowDown size={14} /></div>
    </section> : <section className={`${topOffset} relative flex min-h-[calc(100svh-6rem)] items-center justify-center overflow-hidden bg-[var(--cp-accent)] px-6 py-20 text-center text-white`}>
      <div className="absolute inset-0">
        <Image src="/images/bg1.jpg" alt="A woman in white lingerie reclining on a bed" fill priority sizes="100vw" className="object-cover object-center" />
        <div className="absolute inset-0 bg-[var(--cp-accent)]/35" />
        <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-b from-[var(--cp-bg)]/0 via-[var(--cp-bg)]/75 to-[var(--cp-bg)]" />
      </div>
      <motion.div {...(reduceMotion ? {} : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8 } })} className="relative z-10 mx-auto max-w-4xl pb-10">
        <h1 className="text-4xl font-bold leading-[1.04] tracking-tight text-white sm:text-6xl">Your Pleasure Is<span className="mt-1 block bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">Our Business</span></h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-6 text-white/95">Discover a curated collection of intimate products designed to elevate your experience with elegance and discretion.</p>
        <Link href="/shop" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-gradient-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-8 text-base font-medium text-white shadow-sm transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">Explore Collection</Link>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-white/95">
          <span className="inline-flex items-center gap-1.5"><LockKeyhole size={12} aria-hidden="true" className="text-amber-300" />Discreet Shipping</span>
          <span className="inline-flex items-center gap-1.5"><CreditCard size={13} aria-hidden="true" className="text-sky-300" />Secure Checkout</span>
          <span className="inline-flex items-center gap-1.5"><Zap size={12} aria-hidden="true" className="text-amber-300" />Fast Delivery</span>
        </div>
      </motion.div>
      <div aria-hidden="true" className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-1 text-[11px] text-[var(--cp-muted)]">Scroll<ArrowDown size={14} /></div>
    </section>}
    {allProducts.some((p) => p.salePrice) && (
      <section className="mx-auto max-w-[1380px] px-6 py-10">
        <div className="rounded-2xl px-6 py-6 text-center text-white" style={{ backgroundColor: theme.primary || "#641B2B" }}>
          <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: theme.secondary || "#D6B477" }}>Limited time offer</p>
          <h2 className="mt-2 text-2xl font-bold">{allProducts.find((p) => p.salePrice)?.discountBadge || allProducts.find((p) => p.salePrice)?.discountName || "Discount promotion"}</h2>
          <p className="mt-2 text-sm text-white/90">Save up to {Math.max(0, ...allProducts.filter((p) => p.salePrice).map((p) => p.savingsPercent || 0))}% on selected products.</p>
          <Link href="/shop" className="mt-4 inline-flex min-h-11 items-center rounded-full px-6 font-semibold" style={{ backgroundColor: theme.secondary || "#D6B477", color: theme.text || "#241A1C" }}>Shop the sale</Link>
        </div>
      </section>
    )}
    {campaignSections.map((section: any) => <section key={section.key} className="mx-auto max-w-[1380px] px-6 py-16 md:px-10 md:py-20" style={{ backgroundColor: section.background || "transparent" }}><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl font-bold" style={{ color: theme.primary }}>{section.title}</h2>{section.description && <p className="mt-2 max-w-2xl">{section.description}</p>}</div>{section.categories?.length > 0 && <Link href={`/shop?category=${encodeURIComponent(section.categories[0])}`} className="underline underline-offset-4">Shop collection</Link>}</div>{section.image && <img src={section.image} alt="" className="mb-6 max-h-80 w-full rounded-2xl object-cover" />}<div className="grid grid-cols-2 gap-4 md:grid-cols-4">{campaignProducts(section).slice(0, section.limit || 4).map((product: Product) => <Link key={product.id} href={`/shop/${product.id}`} className="rounded-2xl bg-[var(--cp-card)] p-4 text-[var(--cp-text)] shadow-sm"><CatalogImage src={product.image} alt={product.imageAlt || product.name} width={360} height={360} className="h-44 w-full object-contain"/><h3 className="mt-2 font-semibold">{product.name}</h3><p className="home-product-price">{product.salePrice ? <><span className="line-through text-stone-400 mr-2">{formatMoney(product.price).replace(/JMD\s*/, "JMD $")}</span>{formatMoney(product.salePrice).replace(/JMD\s*/, "JMD $")}</> : formatMoney(product.price).replace(/JMD\s*/, "JMD $")}</p><p className="text-xs">{product.quantity > 0 ? "Available" : "Sold out"}</p></Link>)}</div></section>)}
    {featuredProducts.length > 0 && campaignConfig?.showFeaturedProducts !== false && <section className="home-products home-featured">
      <div className="home-products-inner">
        <motion.div {...reveal} className="home-products-head">
          <div>
            <p className="home-products-eyebrow">Curated for you</p>
            <h2 className="home-products-title">Featured <span>Products</span></h2>
            <p className="home-products-copy">Our hand-picked essentials, chosen for quality, comfort and confidence.</p>
          </div>
          <Link href="/shop" className="home-products-link">View all products <ArrowRight size={16} aria-hidden="true" /></Link>
        </motion.div>
        <div className="home-products-grid">
          {featuredProducts.slice(0, 3).map((product) => <motion.article key={product.id} {...reveal} className="home-product-card group">
            <Link href={`/shop/${product.id}`} className="home-product-link">
              <div className="home-product-media">
                <CatalogImage src={product.image} alt={product.imageAlt || product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />
                {product.salePrice ? <span className="home-product-badge home-product-badge-sale">{product.savingsPercent ?? 0}% OFF</span> : (product.bestseller || product.featured) && <span className="home-product-badge">{product.bestseller ? "Bestseller" : "Featured"}</span>}
                {product.quantity <= 0 && <span className="home-product-badge home-product-badge-muted">Sold out</span>}
              </div>
              <div className="home-product-info">
                <h3 className="home-product-name">{product.name}</h3>
                <div className="flex items-center justify-between"><p className="home-product-price">{product.salePrice ? <><span className="line-through text-stone-400 mr-2">{formatMoney(product.price).replace(/JMD\s*/, "JMD $")}</span>{formatMoney(product.salePrice).replace(/JMD\s*/, "JMD $")}</> : formatMoney(product.price).replace(/JMD\s*/, "JMD $")}</p><div className="flex items-center gap-2"><WishlistButton productId={product.id} /><ShareButton url={`/shop/${product.id}`} title={product.name} /></div></div>
              </div>
            </Link>
            {product.colors.length > 0 ? <Link href={`/shop/${product.id}`} className="home-product-cta">Choose color</Link> : <button type="button" disabled={product.quantity <= 0} onClick={() => addProduct(product)} className="home-product-cta">{addedId === product.id ? "Added to cart" : product.quantity > 0 ? "Add to Cart" : "Unavailable"}</button>}
          </motion.article>)}
        </div>
      </div>
    </section>}
    {featuredProducts.length === 0 && campaign && campaignConfig?.showFeaturedProducts !== false && <section className="home-products home-featured">
      <motion.div {...reveal} className="home-products-empty">
        <p className="home-products-eyebrow">Curated for you</p>
        <h2 className="home-products-title">Featured <span>Products</span></h2>
        <p className="home-products-copy">No products are currently available. Contact us for assistance or browse the full collection.</p>
        <Link href="/shop" className="home-products-link">Browse the collection <ArrowRight size={16} aria-hidden="true" /></Link>
      </motion.div>
    </section>}
    {newArrivals.length > 0 && campaignConfig?.showNewArrivals !== false && <section className="home-products home-arrivals">
      <div className="home-products-inner">
        <motion.div {...reveal} className="home-products-head">
          <div>
            <p className="home-products-eyebrow">Just landed</p>
            <h2 className="home-products-title">New <span>Arrivals</span></h2>
            <p className="home-products-copy">The latest additions to the collection. Fresh, elegant and ready to ship.</p>
          </div>
          <Link href="/shop" className="home-products-link">Shop all new arrivals <ArrowRight size={16} aria-hidden="true" /></Link>
        </motion.div>
        <div className="home-products-grid">
          {newArrivals.slice(0, 3).map((product) => <motion.article key={product.id} {...reveal} className="home-product-card group">
            <Link href={`/shop/${product.id}`} className="home-product-link">
              <div className="home-product-media">
                <CatalogImage src={product.image} alt={product.imageAlt || product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />
                {product.salePrice ? <span className="home-product-badge home-product-badge-sale">{product.savingsPercent ?? 0}% OFF</span> : <span className="home-product-badge">New</span>}
                {product.quantity <= 0 && <span className="home-product-badge home-product-badge-muted">Sold out</span>}
              </div>
              <div className="home-product-info">
                <h3 className="home-product-name">{product.name}</h3>
                <div className="flex items-center justify-between"><p className="home-product-price">{product.salePrice ? <><span className="line-through text-stone-400 mr-2">{formatMoney(product.price).replace(/JMD\s*/, "JMD $")}</span>{formatMoney(product.salePrice).replace(/JMD\s*/, "JMD $")}</> : formatMoney(product.price).replace(/JMD\s*/, "JMD $")}</p><div className="flex items-center gap-2"><WishlistButton productId={product.id} /><ShareButton url={`/shop/${product.id}`} title={product.name} /></div></div>
              </div>
            </Link>
            {product.colors.length > 0 ? <Link href={`/shop/${product.id}`} className="home-product-cta">Choose color</Link> : <button type="button" disabled={product.quantity <= 0} onClick={() => addProduct(product)} className="home-product-cta">{addedId === product.id ? "Added to cart" : product.quantity > 0 ? "Add to Cart" : "Unavailable"}</button>}
          </motion.article>)}
        </div>
      </div>
    </section>}
    {allProducts.filter((p) => p.salePrice).length > 0 && <section className="home-products home-arrivals">
      <div className="home-products-inner">
        <motion.div {...reveal} className="home-products-head">
          <div>
            <p className="home-products-eyebrow">Limited time</p>
            <h2 className="home-products-title">On Sale <span>Now</span></h2>
            <p className="home-products-copy">Grab these deals before they&apos;re gone.</p>
          </div>
          <Link href="/shop" className="home-products-link">Shop all sale items <ArrowRight size={16} aria-hidden="true" /></Link>
        </motion.div>
        <div className="home-products-grid">
          {allProducts.filter((p) => p.salePrice).slice(0, 3).map((product) => <motion.article key={product.id} {...reveal} className="home-product-card group">
            <Link href={`/shop/${product.id}`} className="home-product-link">
              <div className="home-product-media">
                <CatalogImage src={product.image} alt={product.imageAlt || product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />
                <span className="home-product-badge">{product.savingsPercent ?? 0}% OFF</span>
                {product.quantity <= 0 && <span className="home-product-badge home-product-badge-muted">Sold out</span>}
              </div>
              <div className="home-product-info">
                <h3 className="home-product-name">{product.name}</h3>
                <div className="flex items-center justify-between"><p className="home-product-price"><span className="line-through text-stone-400 mr-2">{formatMoney(product.price).replace(/JMD\s*/, "JMD $")}</span>{formatMoney(product.salePrice!).replace(/JMD\s*/, "JMD $")}</p><div className="flex items-center gap-2"><WishlistButton productId={product.id} /><ShareButton url={`/shop/${product.id}`} title={product.name} /></div></div>
              </div>
            </Link>
            {product.colors.length > 0 ? <Link href={`/shop/${product.id}`} className="home-product-cta">Choose color</Link> : <button type="button" disabled={product.quantity <= 0} onClick={() => addProduct(product)} className="home-product-cta">{addedId === product.id ? "Added to cart" : product.quantity > 0 ? "Add to Cart" : "Unavailable"}</button>}
          </motion.article>)}
        </div>
      </div>
    </section>}
    {categories.length > 0 && campaignConfig?.showCategories !== false && <section className="home-categories">
      <div className="home-categories-inner">
        <motion.div {...reveal} className="home-categories-head">
          <div>
            <p className="home-categories-eyebrow">Explore the collection</p>
            <h2 className="home-categories-title">Shop by <span>Category</span></h2>
          </div>
          <Link href="/shop" className="home-categories-link">View all categories <ArrowRight size={16} aria-hidden="true" /></Link>
        </motion.div>
        <div className="home-categories-grid">
          {categories.slice(0, 8).map((category) => <motion.div key={category.name} {...reveal}>
            <Link href={`/shop?category=${encodeURIComponent(category.name)}`} className="home-category-card group">
              <div className="home-category-media">
                <CatalogImage src={category.image} alt={category.alt} fill sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.06]" />
                <span className="home-category-shade" aria-hidden="true" />
                <span className="home-category-label">
                  <span className="home-category-name">{category.name}</span>
                  <span className="home-category-more">Explore <ArrowRight size={14} aria-hidden="true" /></span>
                </span>
              </div>
            </Link>
          </motion.div>)}
        </div>
      </div>
    </section>}
    <section className="home-gallery-preview">
      <div className="home-gallery-heading"><div><p className="gallery-eyebrow">THE SHANTYMAC EXPERIENCE</p><h2>A World of <span>Intimate Elegance</span></h2><p>Explore a collection of moments, inspiration, and thoughtfully selected essentials that celebrate confidence, self-expression, and personal wellness.</p></div><Link href="/gallery" className="gallery-shop-link">Explore Our Gallery <span aria-hidden="true">→</span></Link></div>
      <div className="home-gallery-grid">{galleryItems.filter((item) => item.featured).slice(0, 5).map((item, index) => <Link key={item.id} href="/gallery" className={`home-gallery-tile home-gallery-tile-${index + 1}`} aria-label={`Explore gallery: ${item.title}`}>{item.mediaType === "video" ? <GalleryVideoPreview item={item} /> : <Image src={item.thumbnailUrl || item.imageUrl} alt={item.alt} fill sizes="(max-width: 700px) 50vw, 32vw" loading="lazy" unoptimized={/^https?:\/\//i.test(item.thumbnailUrl || item.imageUrl)} className="object-cover transition-transform duration-700 group-hover:scale-105" />}{item.mediaType === "video" && <span className="home-gallery-play" aria-hidden="true">▶</span>}<span>{item.title}</span></Link>)}</div>
    </section>
    <section className="home-discover">
      <motion.div {...reveal} className="home-discover-panel">
        <div className="home-discover-inner">
          <p className="home-discover-eyebrow">The ShantyMac Edit</p>
          <h2 className="home-discover-title">Discover What You&apos;ve <span>Been Missing</span></h2>
          <p className="home-discover-copy">Thoughtfully chosen essentials, delivered with care and complete discretion.</p>
          <Link href="/shop" className="home-discover-cta">Start Exploring <ArrowRight size={18} aria-hidden="true" /></Link>
          <ul className="home-discover-meta">
            <li>Curated for you</li>
            <li>Discreet packaging</li>
            <li>Secure checkout</li>
          </ul>
        </div>
      </motion.div>
    </section>
  </main>;
}
