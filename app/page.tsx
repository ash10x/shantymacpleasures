import type { Metadata } from "next";
import { getProducts } from "@/server/actions/getProducts";
import HomeClient from "./HomeClient";
import { getGalleryItems } from "@/server/actions/galleryMedia";
import db from "@/server/index";
import { seasonalCampaigns } from "@/server/schema";
import { and, eq, isNull, gt, lte, or } from "drizzle-orm";
/* eslint-disable @typescript-eslint/no-explicit-any */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Intimate Essentials, Thoughtfully Chosen",
  description: "Explore ShantyMac Pleasures: a considered collection of intimate essentials from Montego Bay, Jamaica.",
  alternates: { canonical: "/" },
  openGraph: { title: "ShantyMac Pleasures | Pleasure, Reimagined", description: "A considered collection for confidence, connection, and the rituals that are entirely your own.", url: "/", images: [{ url: "/images/home-editorial.webp", width: 1200, height: 800, alt: "ShantyMac Pleasures editorial campaign" }] },
  twitter: { card: "summary_large_image", title: "ShantyMac Pleasures | Pleasure, Reimagined", description: "Discover intimate essentials from Montego Bay, Jamaica.", images: ["/images/home-editorial.webp"] },
};

export default async function HomePage() {
  const [catalog, galleryItems, activeRows] = await Promise.all([
    getProducts(), getGalleryItems(),
    db.select().from(seasonalCampaigns).where(and(eq(seasonalCampaigns.status, "active"), or(isNull(seasonalCampaigns.startsAt), lte(seasonalCampaigns.startsAt, new Date())), or(isNull(seasonalCampaigns.endsAt), gt(seasonalCampaigns.endsAt, new Date())))).limit(1),
  ]);
  const available = catalog.filter((product) => product.quantity > 0);
  const newestFirst = [...available].sort((a, b) => b.id - a.id);
  const featuredProducts = [
    ...available.filter((product) => product.featured).sort((a, b) => b.id - a.id),
    ...available.filter((product) => product.bestseller).sort((a, b) => b.id - a.id),
    ...newestFirst,
  ].filter((product, index, list) => list.findIndex((candidate) => candidate.id === product.id) === index).slice(0, 3);
  const newArrivals = newestFirst.slice(0, 3);
  const categories = [...new Set(available.map((product) => product.category))].sort().map((name) => {
    const product = available.find((item) => item.category === name)!;
    return { name, image: product.image, alt: product.imageAlt || `${name} collection` };
  });
  return <HomeClient featuredProducts={featuredProducts} newArrivals={newArrivals} allProducts={catalog} categories={categories} galleryItems={galleryItems} campaign={activeRows[0] ? { name: activeRows[0].name, config: activeRows[0].config as Record<string, any> } : null} />;
}
