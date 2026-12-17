"use client";

import { useState } from "react";
import Image from "next/image";

type CatalogImageProps = {
  src: string;
  alt: string;
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
};

export default function CatalogImage({
  src,
  alt,
  fill = false,
  width,
  height,
  sizes,
  priority = false,
  className,
}: CatalogImageProps) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const failed = failedSource === src;
  const cloudinaryAsset = /^https:\/\/res\.cloudinary\.com\/dzwn2lwdz\/image\/upload\//i.test(src);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={`${alt} (image unavailable)`}
        className={`${fill ? "absolute inset-0" : ""} flex flex-col items-center justify-center gap-2 bg-[var(--cp-surface)] p-4 text-center text-xs text-[var(--cp-muted)]`}
        style={!fill ? { width, height } : undefined}
      >
        <span aria-hidden="true" className="text-2xl">◇</span>
        <span>Product image unavailable</span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill={fill}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      priority={priority}
      unoptimized={/^https?:\/\//i.test(src) && !cloudinaryAsset}
      onError={() => setFailedSource(src)}
      className={className}
    />
  );
}
