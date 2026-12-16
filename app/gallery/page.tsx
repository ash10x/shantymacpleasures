import type { Metadata } from "next";
import { getGalleryItems } from "@/server/actions/galleryMedia";
import GalleryExperience from "./GalleryExperience";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ShantyMac Pleasures Gallery | Intimate Lifestyle & Inspiration",
  description: "Explore the ShantyMac Pleasures gallery featuring intimate lifestyle inspiration, elegant lingerie, wellness essentials, and thoughtfully curated photography.",
  alternates: { canonical: "/gallery" },
  openGraph: {
    type: "website",
    title: "ShantyMac Pleasures Gallery | Intimate Lifestyle & Inspiration",
    description: "Explore intimate lifestyle inspiration, elegant lingerie, wellness essentials, and thoughtfully curated photography.",
    url: "/gallery",
    images: [{ url: "/images/home-editorial.webp", width: 1200, height: 800, alt: "ShantyMac Pleasures editorial gallery" }],
  },
  twitter: { card: "summary_large_image", images: ["/images/home-editorial.webp"] },
};

export default async function GalleryPage() {
  const items = await getGalleryItems();
  return <GalleryExperience items={items} />;
}
