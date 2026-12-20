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

function cloudinaryDisplayUrl(src: string) {
  if (!/^https:\/\/res\.cloudinary\.com\/dzwn2lwdz\/image\/upload\//i.test(src)) return src;
  // Ask Cloudinary for a web-ready size so large uploads do not depend on the
  // Next.js image optimizer (which can fail for very large source images).
  return src.replace(/\/image\/upload\//i, "/image/upload/f_auto,q_auto,w_1200,c_limit/");
}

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
  const displaySrc = cloudinaryDisplayUrl(src);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const failed = failedSource === displaySrc;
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
      src={displaySrc}
      alt={alt}
      fill={fill}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      priority={priority}
      unoptimized={/^https?:\/\//i.test(displaySrc)}
      onError={() => setFailedSource(displaySrc)}
      className={className}
    />
  );
}
