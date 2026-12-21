export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import { getProductById } from "../../../server/actions/getProducts";
import ProductGallery from "./ProductGallery";
import AddToCartButton from "./AddToCartButton";
import WishlistButton from "@/app/components/WishlistButton";
import ProductPrice from "./ProductPrice";
import { formatMoney } from "@/server/lib/money";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isSafeInteger(productId) || productId < 1) return { title: "Product not found", robots: { index: false, follow: false } };
  const product = await getProductById(productId);
  if (!product) return { title: "Product not found" };
  const images = [product.image, ...(Array.isArray(product.images) ? product.images : [])].filter((url, index, list) => Boolean(url) && list.indexOf(url) === index);
  return { title: product.name, description: product.description, alternates: { canonical: `/shop/${product.id}` }, openGraph: { title: product.name, description: product.description, images, type: "website" } };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isSafeInteger(productId) || productId < 1) notFound();
  const product = await getProductById(productId);

  if (!product) notFound();

  const colorImageUrls = Object.values(product.colorImages ?? {}).filter((url): url is string => typeof url === "string" && url.trim() !== "");
  const galleryImages = [product.image, ...(Array.isArray(product.images) ? product.images : []), ...colorImageUrls].filter((url, index, list) => Boolean(url) && list.indexOf(url) === index);

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.image,
    category: product.category,
    sku: String(product.id),
    offers: {
      "@type": "Offer",
      url: `https://www.shantymacpleasures.com/shop/${product.id}`,
      priceCurrency: "JMD",
      price: product.price.toFixed(0),
      availability: product.quantity > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.shantymacpleasures.com/" },
      { "@type": "ListItem", position: 2, name: "Shop", item: "https://www.shantymacpleasures.com/shop" },
      { "@type": "ListItem", position: 3, name: product.name, item: `https://www.shantymacpleasures.com/shop/${product.id}` },
    ],
  };

  return (
    <div className="relative mx-auto max-w-5xl overflow-x-clip px-4 pb-20 pt-28 sm:px-6 sm:pb-24 sm:pt-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, "\\u003c") }} />
      {/* Back link */}
      <Link
        href="/shop"
        className="group mb-5 inline-flex min-h-11 items-center gap-2 text-sm text-[var(--cp-muted)] transition-colors hover:text-[var(--cp-primary)] sm:mb-8"
      >
        <span className="group-hover:-translate-x-1 transition-transform">←</span>
        Back to Shop
      </Link>

      {/* Ambient glow */}
      <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-[var(--cp-secondary)]/20 blur-[80px] sm:-left-32 sm:h-112 sm:w-md sm:blur-[120px]" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-64 w-64 rounded-full bg-[var(--cp-accent)]/20 blur-[80px] sm:-right-32 sm:h-112 sm:w-md sm:blur-[120px]" />

      <div className="relative grid grid-cols-1 gap-0 overflow-hidden rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-card)]/90 shadow-xl backdrop-blur sm:rounded-3xl md:grid-cols-2">
        <div className="absolute right-3 top-3 z-20">
          <WishlistButton productId={product.id} />
        </div>
        {/* Product image gallery */}
        <div className="bg-[var(--cp-surface)] p-4 sm:p-8 md:p-10">
          <ProductGallery images={galleryImages} videos={Array.isArray(product.videos) ? product.videos : []} alt={product.imageAlt?.trim() || product.name} colorImages={product.colorImages ?? {}} />
        </div>

        {/* Product details */}
        <div className="flex min-w-0 flex-col justify-between p-5 sm:p-8 md:p-10">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--cp-primary)] sm:text-xs">
              {product.category}
            </span>
            <h1 className="mt-2 break-words text-2xl font-semibold leading-tight text-[var(--cp-heading)] sm:text-3xl">
              {product.name}
            </h1>
            {product.colors.length > 0 && <p className="mt-3 break-words text-sm text-[var(--cp-muted)]">Available colors: {product.colors.join(", ")}</p>}
            <p className="mt-3 break-words text-sm leading-relaxed text-[var(--cp-muted)] sm:mt-4">
              {product.description}
            </p>
            <p className="mt-5 bg-linear-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-2xl font-bold text-transparent sm:mt-6">
              {product.salePrice ? <><span className="text-stone-400 line-through mr-2 text-base">{formatMoney(product.price).replace(/JMD\s*/, "$")}</span><ProductPrice amountJmd={product.salePrice} /></> : <ProductPrice amountJmd={product.price} />}
            </p>
            {product.savingsPercent ? <p className="mt-1 text-xs font-semibold text-red-600">{product.savingsPercent}% OFF</p> : null}
            <p className="mt-1 text-xs text-[var(--cp-muted)]">
              {product.quantity > 0 ? `${product.quantity} in stock` : "Out of stock"}
            </p>
          </div>

          <div className="mt-6 flex items-center gap-3 sm:mt-8">
            <AddToCartButton
              id={product.id}
              name={product.name}
              price={product.salePrice ?? product.price}
              image={product.image}
              quantity={product.quantity}
              colors={product.colors}
              colorImages={product.colorImages ?? {}}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
