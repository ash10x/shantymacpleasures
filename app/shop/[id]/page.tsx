import { notFound } from "next/navigation";
import Link from "next/link";
import CatalogImage from "@/app/components/CatalogImage";
import { getProductById } from "../../../server/actions/getProducts";
import AddToCartButton from "./AddToCartButton";
import ProductPrice from "./ProductPrice";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isSafeInteger(productId) || productId < 1) return { title: "Product not found", robots: { index: false, follow: false } };
  const product = await getProductById(productId);
  if (!product) return { title: "Product not found" };
  return { title: product.name, description: product.description, alternates: { canonical: `/shop/${product.id}` }, openGraph: { title: product.name, description: product.description, images: [product.image], type: "website" } };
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
    <div className="relative max-w-5xl mx-auto px-6 py-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, "\\u003c") }} />
      {/* Back link */}
      <Link
        href="/shop"
        className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-[var(--cp-primary)] transition-colors mb-8 group"
      >
        <span className="group-hover:-translate-x-1 transition-transform">←</span>
        Back to Shop
      </Link>

      {/* Ambient glow */}
      <div className="absolute w-md h-112 bg-[var(--cp-secondary)]/20 blur-[120px] rounded-full top-10 -left-32 pointer-events-none" />
      <div className="absolute w-md h-112 bg-[var(--cp-accent)]/20 blur-[120px] rounded-full bottom-0 -right-32 pointer-events-none" />

      <div className="relative bg-[var(--cp-card)]/90 backdrop-blur rounded-3xl border border-[var(--cp-border)] shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-2 gap-0">
        {/* Product image */}
        <div className="flex items-center justify-center bg-[var(--cp-surface)] p-10">
          <div className="relative aspect-square w-full max-w-sm">
            <CatalogImage
              src={product.image}
              alt={product.imageAlt?.trim() || product.name}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-contain"
            />
          </div>
        </div>

        {/* Product details */}
        <div className="flex flex-col justify-between p-10">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[var(--cp-primary)]">
              {product.category}
            </span>
            <h1 className="mt-2 text-3xl font-semibold text-[var(--cp-heading)]">
              {product.name}
            </h1>
            {product.colors.length > 0 && <p className="mt-3 text-sm text-gray-600">Available colors: {product.colors.join(", ")}</p>}
            <p className="mt-4 text-gray-500 text-sm leading-relaxed">
              {product.description}
            </p>
            <p className="mt-6 text-2xl font-bold bg-linear-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] bg-clip-text text-transparent">
              <ProductPrice amountJmd={product.price} />
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {product.quantity > 0 ? `${product.quantity} in stock` : "Out of stock"}
            </p>
          </div>

          <div className="mt-8">
            <AddToCartButton
              id={product.id}
              name={product.name}
              price={product.price}
              image={product.image}
              quantity={product.quantity}
              colors={product.colors}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
