"use client";

import { useState } from "react";
import CatalogImage from "@/app/components/CatalogImage";

export default function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const galleryImages = images.length > 0 ? images : [""];
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedImage = galleryImages[selectedIndex] ?? galleryImages[0];

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--cp-surface)] via-[var(--cp-card)] to-[var(--cp-surface-2)] shadow-inner">
        {selectedImage ? (
          <CatalogImage
            src={selectedImage}
            alt={alt}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-contain p-6 transition-transform duration-500 ease-out"
            priority
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-[var(--cp-muted)]">No image available</div>
        )}
      </div>

      {galleryImages.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {galleryImages.map((imageUrl, index) => (
            <button
              key={`${imageUrl}-${index}`}
              type="button"
              onClick={() => setSelectedIndex(index)}
              aria-label={`View image ${index + 1}`}
              aria-current={index === selectedIndex}
              className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border bg-[var(--cp-surface)] transition-all ${
                index === selectedIndex
                  ? "border-[var(--cp-primary)] ring-2 ring-[var(--cp-primary)]/30"
                  : "border-[var(--cp-border)] opacity-75 hover:opacity-100"
              }`}
            >
              <CatalogImage src={imageUrl} alt={`${alt} thumbnail ${index + 1}`} fill sizes="80px" className="object-cover p-2" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
