export const dynamic = "force-dynamic";

import { getProducts } from "@/server/actions/getProducts";
import { getProductCategories } from "@/server/actions/adminCategories";
import ShopClient from "./ShopClient";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Shop Intimate Products", description: "Browse the ShantyMac Pleasures collection of intimate wellness products in Montego Bay, Jamaica.", alternates: { canonical: "/shop" } };

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const params = await searchParams;
  const [allProducts, categories] = await Promise.all([getProducts(), getProductCategories()]);
  const requestedCategory = Array.isArray(params.category) ? params.category[0] : params.category;
  const initialCategory = requestedCategory && categories.some((category) => category.name === requestedCategory) ? requestedCategory : "All";

  return <ShopClient products={allProducts} categories={categories} initialCategory={initialCategory} />;
}
