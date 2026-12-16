"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { GalleryItem } from "./galleryData";

function getMutedEmbedUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (host === "youtu.be" || host === "www.youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&mute=1&playsinline=1&controls=0&loop=1&playlist=${encodeURIComponent(id)}` : null;
    }
    if (["youtube.com", "www.youtube.com"].includes(host)) {
      const id = url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.split("/").filter(Boolean).at(-1);
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&mute=1&playsinline=1&controls=0&loop=1&playlist=${encodeURIComponent(id)}` : null;
    }
    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
      const id = url.pathname.split("/").filter(Boolean).at(-1);
      return id ? `https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1&muted=1&background=1&loop=1` : null;
    }
  } catch {
    return null;
  }
  return null;
}

export default function GalleryVideoPreview({ item }: { item: GalleryItem }) {
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const embedUrl = getMutedEmbedUrl(item.imageUrl);
  let isDirectVideo = false;
  try { isDirectVideo = /\.(?:mp4|webm|ogg)$/i.test(new URL(item.imageUrl).pathname); } catch { /* Invalid URLs are rejected by the gallery action. */ }

  const startPreview = (pointerType?: string) => {
    if (pointerType && pointerType !== "mouse" && pointerType !== "pen") return;
    setPlaying(true);
    if (isDirectVideo) void video.current?.play().catch(() => setPlaying(false));
  };
  const stopPreview = () => {
    setPlaying(false);
    if (video.current) {
      video.current.pause();
      video.current.currentTime = 0;
    }
  };

  return (
    <div className="absolute inset-0 overflow-hidden" onPointerEnter={(event) => startPreview(event.pointerType)} onPointerLeave={stopPreview} onFocus={() => startPreview()} onBlur={stopPreview}>
      {item.thumbnailUrl ? (
        <Image src={item.thumbnailUrl} alt={item.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 900px) 50vw, 33vw" loading="lazy" unoptimized={/^https?:\/\//i.test(item.thumbnailUrl)} className="gallery-image object-cover" />
      ) : (
        <div className="gallery-video-placeholder"><span aria-hidden="true">▶</span><small>{playing ? "PREVIEW" : "VIDEO"}</small></div>
      )}
      {isDirectVideo && (
        <video ref={video} src={item.imageUrl} poster={item.thumbnailUrl} muted loop playsInline preload="none" className={`gallery-video-player transition-opacity duration-200 ${playing ? "opacity-100" : "opacity-0"}`} />
      )}
      {playing && embedUrl && <iframe title={`${item.title} preview`} src={embedUrl} allow="autoplay; encrypted-media; picture-in-picture" className="gallery-video-embed pointer-events-none" />}
    </div>
  );
}
