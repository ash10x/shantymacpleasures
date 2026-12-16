"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import type { products } from "@/server/schema";
import { formatMoney } from "@/server/lib/money";
import { useCart } from "@/app/context/cartContext";
import CatalogImage from "@/app/components/CatalogImage";
import type { GalleryItem } from "@/app/gallery/galleryData";

type Product = typeof products.$inferSelect;
type Category = { name: string; image: string; alt: string };
export default function HomeClient({ featuredProducts, newArrivals, categories, galleryItems }: { featuredProducts: Product[]; newArrivals: Product[]; categories: Category[]; galleryItems: GalleryItem[] }) {
  const { addToCart } = useCart();
  const reduceMotion = useReducedMotion();
  const [addedId, setAddedId] = useState<number | null>(null);
  const reveal = reduceMotion ? {} : { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.15 }, transition: { duration: 0.55 } };

  const addProduct = (item: Product) => {
    if (item.quantity <= 0) return;
    addToCart({ id: item.id, name: item.name, price: item.price, image: item.image, color: "" });
    setAddedId(item.id);
    window.dispatchEvent(new Event("open-cart"));
    window.setTimeout(() => setAddedId(null), 1600);
  };

  return <main className="overflow-hidden bg-white text-[#20202b]">
    <section className="relative mt-24 flex min-h-[calc(100svh-6rem)] items-center justify-center overflow-hidden bg-white px-6 py-20 text-center text-[#171717]">
      <div className="absolute inset-0">
        <Image src="/images/bg1.jpg" alt="A woman in white lingerie reclining on a bed" fill priority sizes="100vw" className="object-cover object-center" />
        <div className="absolute inset-0 bg-white/65" />
      </div>
      <motion.div {...(reduceMotion ? {} : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8 } })} className="relative z-10 mx-auto max-w-4xl">
        <h1 className="text-5xl font-bold leading-[1.1] tracking-tight text-black sm:text-6xl lg:text-7xl">Elevate Your <span className="bg-gradient-to-r from-[#ed2f9d] to-[#ae22df] bg-clip-text text-transparent">Pleasure</span><br /><span className="bg-gradient-to-r from-[#ce31bd] to-[#9228e7] bg-clip-text text-transparent">Experience</span></h1>
        <p className="mx-auto mt-8 max-w-2xl text-base leading-7 text-[#414141] sm:text-lg">Premium toys designed for comfort, confidence, and unforgettable moments.</p>
        <Link href="/shop" className="mt-10 inline-flex min-h-[60px] items-center rounded-full bg-gradient-to-r from-[#ec319f] to-[#9b20ed] px-10 text-base font-semibold text-white shadow-sm transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9228e7]">Explore Collection</Link>
      </motion.div>
    </section>
    {featuredProducts.length > 0 && <section className="mx-auto max-w-[1380px] px-6 pb-20 pt-24 md:px-10 md:pb-28 md:pt-28">
      <motion.h2 {...reveal} className="mb-14 text-3xl font-bold text-black sm:text-4xl">Featured Products</motion.h2>
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-12">
        {featuredProducts.slice(0, 3).map((product) => <motion.article key={product.id} {...reveal} className="group min-w-0 overflow-hidden rounded-[20px] border border-[#e3e3e3] bg-white shadow-sm transition-shadow hover:shadow-lg">
          <Link href={`/shop/${product.id}`} className="block">
            <div className="relative aspect-[4/5] overflow-hidden bg-white">
              <CatalogImage src={product.image} alt={product.imageAlt || product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-contain p-7 transition-transform duration-500 group-hover:scale-[1.03]" />
              {(product.bestseller || product.featured) && <span className="absolute left-4 top-4 rounded-full bg-[#ec319f] px-3 py-1.5 text-xs text-white">{product.bestseller ? "Bestseller" : "Featured"}</span>}
              {product.quantity <= 0 && <span className="absolute bottom-4 left-4 rounded-full bg-black/80 px-3 py-1.5 text-xs text-white">Sold out</span>}
            </div>
            <div className="px-5 pb-2 pt-4"><h3 className="truncate text-lg font-bold text-[#171717]">{product.name}</h3><p className="mt-1 text-base text-[#4b4b4b]">{formatMoney(product.price)}</p></div>
          </Link>
          {product.colors.length > 0 ? <Link href={`/shop/${product.id}`} className="mx-5 mb-5 mt-3 flex min-h-12 items-center justify-center rounded-lg bg-gradient-to-r from-[#ec319f] to-[#9b20ed] text-sm font-semibold text-white">Choose color</Link> : <button type="button" disabled={product.quantity <= 0} onClick={() => addProduct(product)} className="mx-5 mb-5 mt-3 flex min-h-12 w-[calc(100%-2.5rem)] items-center justify-center rounded-lg bg-gradient-to-r from-[#ec319f] to-[#9b20ed] text-sm font-semibold text-white disabled:opacity-50">{addedId === product.id ? "Added to cart" : product.quantity > 0 ? "Add to Cart" : "Unavailable"}</button>}
        </motion.article>)}
      </div>
    </section>}
    {featuredProducts.length === 0 && <section className="mx-auto max-w-[1380px] px-6 py-20 text-center md:px-10">
      <h2 className="text-3xl font-bold text-black sm:text-4xl">Featured Products</h2>
      <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[#5d5961]">No products are currently available. Contact us for assistance or browse the full collection.</p>
      <Link href="/shop" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#2b1238] px-6 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8d287b]">Browse the collection</Link>
    </section>}
    {newArrivals.length > 0 && <section className="bg-[#fff7fc] px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1380px] md:px-4">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-5"><h2 className="text-3xl font-bold text-black sm:text-4xl">New Arrivals</h2><Link href="/shop" className="text-sm font-medium text-[#8d287b] underline underline-offset-4">Shop all new arrivals</Link></div>
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-12">
          {newArrivals.slice(0, 3).map((product) => <motion.article key={product.id} {...reveal} className="group min-w-0 overflow-hidden rounded-[20px] border border-[#e3e3e3] bg-white shadow-sm transition-shadow hover:shadow-lg">
            <Link href={`/shop/${product.id}`} className="block"><div className="relative aspect-[4/5] overflow-hidden bg-white"><CatalogImage src={product.image} alt={product.imageAlt || product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-contain p-7 transition-transform duration-500 group-hover:scale-[1.03]" />{product.quantity <= 0 && <span className="absolute bottom-4 left-4 rounded-full bg-black/80 px-3 py-1.5 text-xs text-white">Sold out</span>}</div><div className="px-5 pb-2 pt-4"><h3 className="truncate text-lg font-bold text-[#171717]">{product.name}</h3><p className="mt-1 text-base text-[#4b4b4b]">{formatMoney(product.price)}</p></div></Link>
            {product.colors.length > 0 ? <Link href={`/shop/${product.id}`} className="mx-5 mb-5 mt-3 flex min-h-12 items-center justify-center rounded-lg bg-gradient-to-r from-[#ec319f] to-[#9b20ed] text-sm font-semibold text-white">Choose color</Link> : <button type="button" disabled={product.quantity <= 0} onClick={() => addProduct(product)} className="mx-5 mb-5 mt-3 flex min-h-12 w-[calc(100%-2.5rem)] items-center justify-center rounded-lg bg-gradient-to-r from-[#ec319f] to-[#9b20ed] text-sm font-semibold text-white disabled:opacity-50">{addedId === product.id ? "Added to cart" : product.quantity > 0 ? "Add to Cart" : "Unavailable"}</button>}
          </motion.article>)}
        </div>
      </div>
    </section>}
    {categories.length > 0 && <section className="mx-auto max-w-[1380px] px-6 py-20 md:px-10 md:py-24">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-5"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b32c9e]">Explore the collection</p><h2 className="mt-2 text-3xl font-bold text-black sm:text-4xl">Shop by Category</h2></div><Link href="/shop" className="text-sm font-medium text-[#8d287b] underline underline-offset-4">View all categories</Link></div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">{categories.slice(0, 8).map((category) => <motion.div key={category.name} {...reveal}><Link href={`/shop?category=${encodeURIComponent(category.name)}`} className="group block overflow-hidden rounded-[20px] border border-[#e8e3e8] bg-white shadow-sm"><div className="relative aspect-[4/5] overflow-hidden bg-[#f8f4f7]"><CatalogImage src={category.image} alt={category.alt} fill sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" /><div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent" /><h3 className="absolute bottom-5 left-5 right-4 text-xl font-bold text-white sm:text-2xl">{category.name}</h3></div></Link></motion.div>)}</div>
    </section>}
    <section className="home-gallery-preview">
      <div className="home-gallery-heading"><div><p className="gallery-eyebrow">THE SHANTYMAC EXPERIENCE</p><h2>A World of <span>Intimate Elegance</span></h2><p>Explore a collection of moments, inspiration, and thoughtfully selected essentials that celebrate confidence, self-expression, and personal wellness.</p></div><Link href="/gallery" className="gallery-shop-link">Explore Our Gallery <span aria-hidden="true">→</span></Link></div>
      <div className="home-gallery-grid">{galleryItems.filter((item) => item.featured).slice(0, 5).map((item, index) => <Link key={item.id} href="/gallery" className={`home-gallery-tile home-gallery-tile-${index + 1}`} aria-label={`Explore gallery: ${item.title}`}>{item.mediaType === "image" || item.thumbnailUrl ? <Image src={item.thumbnailUrl || item.imageUrl} alt={item.alt} fill sizes="(max-width: 700px) 50vw, 32vw" loading="lazy" unoptimized={/^https?:\/\//i.test(item.thumbnailUrl || item.imageUrl)} className="object-cover transition-transform duration-700 group-hover:scale-105" /> : <span className="home-gallery-video-placeholder" aria-hidden="true">▶ VIDEO</span>}{item.mediaType === "video" && <span className="home-gallery-play" aria-hidden="true">▶</span>}<span>{item.title}</span></Link>)}</div>
    </section>
    <section className="bg-gradient-to-br from-[#fff7fc] to-[#f8f0ff] px-6 py-24 md:py-32">
      <div className="mx-auto max-w-5xl">
        <motion.h2 {...reveal} className="mb-16 text-center text-3xl font-bold text-black sm:text-4xl">Curated Bundles</motion.h2>
        <div className="grid gap-8 md:grid-cols-2 md:gap-12">
          {[
            { name: "Starter Kit", description: "Perfect introduction to premium pleasure.", price: "$89" },
            { name: "Couples Kit", description: "Designed for shared experiences.", price: "$129" },
          ].map((bundle) => <motion.article key={bundle.name} {...reveal} className="rounded-[22px] border border-[#e6e1e8] bg-white p-8 shadow-sm sm:p-10">
            <h3 className="text-xl font-bold text-black">{bundle.name}</h3>
            <p className="mt-3 text-base text-[#66616b]">{bundle.description}</p>
            <p className="mt-6 text-xl font-bold text-black">{bundle.price}</p>
            <Link href="/shop" className="mt-8 flex min-h-[60px] items-center justify-center rounded-lg bg-gradient-to-r from-[#ec319f] to-[#9b20ed] text-base font-medium text-white shadow-sm transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9228e7]">Get Bundle</Link>
          </motion.article>)}
        </div>
      </div>
    </section>

    <section className="flex min-h-[610px] flex-col items-center justify-center bg-white px-6 py-28 text-center">
      <motion.h2 {...reveal} className="max-w-5xl text-4xl font-bold leading-tight text-black sm:text-5xl lg:text-6xl">Discover What You&apos;ve Been Missing</motion.h2>
      <Link href="/shop" className="mt-12 inline-flex min-h-[70px] items-center rounded-full bg-gradient-to-r from-[#ec319f] to-[#9b20ed] px-12 text-lg font-medium text-white shadow-lg transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9228e7]">Start Exploring</Link>
    </section>
  </main>;
}
