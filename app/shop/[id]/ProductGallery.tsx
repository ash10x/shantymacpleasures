"use client";

import { useEffect, useState } from "react";
import CatalogImage from "@/app/components/CatalogImage";

type MediaItem = { type: "image" | "video"; url: string };

export default function ProductGallery({ images, videos = [], alt, colorImages = {} }: { images: string[]; videos?: string[]; alt: string; colorImages?: Record<string, string> }) {
  const media: MediaItem[] = [
    ...images.map((url) => ({ type: "image" as const, url })),
    ...videos.map((url) => ({ type: "video" as const, url })),
  ];
  const galleryMedia = media.length > 0 ? media : [{ type: "image" as const, url: "" }];
  const [selectedIndex, setSelectedIndex] = useState(0);
  useEffect(() => {
    const handler = (event: Event) => {
      const color = (event as CustomEvent<string>).detail;
      const url = colorImages?.[color];
      if (typeof url !== "string") return;
      const index = galleryMedia.findIndex((item) => item.type === "image" && item.url === url);
      if (index >= 0) setSelectedIndex(index);
    };
    window.addEventListener("product-color-change", handler);
    return () => window.removeEventListener("product-color-change", handler);
  }, [colorImages, galleryMedia]);
  const selected = galleryMedia[selectedIndex] ?? galleryMedia[0];

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--cp-surface)] via-[var(--cp-card)] to-[var(--cp-surface-2)] shadow-inner">
        {selected.type === "video" && selected.url ? (
          <video
            src={selected.url}
            controls
            muted
            playsInline
            className="h-full w-full object-contain p-6"
          />
        ) : selected.url ? (
          <CatalogImage
            src={selected.url}
            alt={alt}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-contain p-6 transition-transform duration-500 ease-out"
            priority
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-[var(--cp-muted)]">No media available</div>
        )}
      </div>

      {galleryMedia.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {galleryMedia.map((item, index) => (
            <button
              key={`${item.type}-${item.url}-${index}`}
              type="button"
              onClick={() => setSelectedIndex(index)}
              aria-label={`View ${item.type} ${index + 1}`}
              aria-current={index === selectedIndex}
              className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border bg-[var(--cp-surface)] transition-all ${
                index === selectedIndex
                  ? "border-[var(--cp-primary)] ring-2 ring-[var(--cp-primary)]/30"
                  : "border-[var(--cp-border)] opacity-75 hover:opacity-100"
              }`}
            >
              {item.type === "video" ? (
                <>
                  <video src={item.url} muted className="h-full w-full object-cover" />
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30 text-white">
                    ▶
                  </span>
                </>
              ) : (
                <CatalogImage src={item.url} alt={`${alt} thumbnail ${index + 1}`} fill sizes="80px" className="object-cover p-2" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
