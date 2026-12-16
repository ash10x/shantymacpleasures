"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { galleryCategories, type GalleryItem } from "./galleryData";

function getVideoEmbedUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (host === "youtu.be" || host === "www.youtu.be") return `https://www.youtube-nocookie.com/embed/${url.pathname.slice(1)}`;
    if (["youtube.com", "www.youtube.com"].includes(host)) {
      const id = url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.split("/").filter(Boolean).at(-1);
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
      const id = url.pathname.split("/").filter(Boolean).at(-1);
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch { return null; }
  return null;
}

function GalleryMedia({ item, large = false }: { item: GalleryItem; large?: boolean }) {
  if (item.mediaType === "video" && large) {
    const embedUrl = getVideoEmbedUrl(item.imageUrl);
    return embedUrl
      ? <iframe title={item.title} src={embedUrl} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="gallery-video-embed" />
      : <video src={item.imageUrl} poster={item.thumbnailUrl} controls playsInline autoPlay className="gallery-video-player" />;
  }
  if (item.mediaType === "video" && !item.thumbnailUrl) {
    return <div className="gallery-video-placeholder"><span aria-hidden="true">▶</span><small>VIDEO</small></div>;
  }
  return <Image src={large ? item.imageUrl : item.thumbnailUrl || item.imageUrl} alt={item.alt} fill sizes={large ? "90vw" : "(max-width: 640px) 100vw, (max-width: 900px) 50vw, 33vw"} loading={large ? undefined : "lazy"} priority={large} unoptimized={/^https?:\/\//i.test(large ? item.imageUrl : item.thumbnailUrl || item.imageUrl)} className={large ? "object-contain" : "gallery-image"} />;
}

export default function GalleryExperience({ items }: { items: GalleryItem[] }) {
  const [category, setCategory] = useState<(typeof galleryCategories)[number]>("All");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const touchStart = useRef<number | null>(null);
  const visibleItems = category === "All" ? items : items.filter((item) => item.category === category);
  const activeItem = activeIndex === null ? null : visibleItems[activeIndex];

  const close = useCallback(() => setActiveIndex(null), []);
  const step = useCallback((direction: number) => {
    setActiveIndex((index) => index === null ? null : (index + direction + visibleItems.length) % visibleItems.length);
  }, [visibleItems.length]);

  useEffect(() => {
    if (!activeItem) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
      if (event.key === "Tab") {
        const controls = Array.from(document.querySelectorAll<HTMLElement>(".gallery-lightbox button:not([disabled])"));
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      opener.current?.focus();
    };
  }, [activeItem, close, step]);

  return <main className="gallery-page">
    <section className="gallery-hero">
      <div className="gallery-hero-image">
        <Image src="/images/home-editorial.webp" alt="Warm, softly lit ShantyMac Pleasures editorial" fill priority sizes="100vw" className="object-cover" />
      </div>
      <div className="gallery-hero-shade" />
      <motion.div className="gallery-hero-copy" initial={reduceMotion ? false : { opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
        <p className="gallery-eyebrow">THE SHANTYMAC EXPERIENCE</p>
        <h1>The Art of Intimacy</h1>
        <p>An expression of confidence, self-discovery, and the beauty of feeling comfortable in your own skin. Explore the world of ShantyMac Pleasures.</p>
      </motion.div>
    </section>

    <section className="gallery-collection" aria-label="Gallery collection">
      <div className="gallery-intro"><p className="gallery-eyebrow">A PERSONAL POINT OF VIEW</p><h2>Moments made your own</h2><p>A collection of considered imagery, intimate details, and everyday rituals.</p></div>
      <div className="gallery-filters" role="group" aria-label="Filter gallery by category">
        {galleryCategories.map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => { setCategory(item); setActiveIndex(null); }} className={category === item ? "gallery-filter is-active" : "gallery-filter"}>{item}</button>)}
      </div>
      <motion.div layout className="gallery-grid">
        <AnimatePresence mode="popLayout">
          {visibleItems.map((item, index) => <motion.figure key={item.id} layout initial={reduceMotion ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97 }} transition={{ duration: reduceMotion ? 0 : 0.35 }} className={`gallery-card gallery-card-${item.shape}`}>
            <button type="button" className="gallery-image-button" aria-label={`Open ${item.mediaType}: ${item.title}`} onClick={(event) => { opener.current = event.currentTarget; setActiveIndex(index); }}>
              <GalleryMedia item={item} />
              {item.mediaType === "video" && <span className="gallery-video-play" aria-hidden="true">▶</span>}
              <span className="gallery-card-caption"><span>{item.category}</span><strong>{item.title}</strong></span>
            </button>
          </motion.figure>)}
        </AnimatePresence>
      </motion.div>
    </section>

    <section className="gallery-closing"><p className="gallery-eyebrow">SHANTYMAC PLEASURES</p><h2>Your Journey, Your Expression.</h2><p>Discover thoughtfully selected intimate essentials designed to celebrate confidence, connection, and personal expression.</p><Link href="/shop" className="gallery-shop-link">Discover the collection <ArrowRight size={17} aria-hidden="true" /></Link></section>

    <AnimatePresence>
      {activeItem && <motion.div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label="Image viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }} onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={(event) => { if (touchStart.current === null) return; const delta = event.changedTouches[0].clientX - touchStart.current; if (Math.abs(delta) > 45) step(delta < 0 ? 1 : -1); touchStart.current = null; }}>
        <button ref={closeButton} type="button" className="lightbox-close" onClick={close} aria-label="Close image viewer"><X /></button>
        <button type="button" className="lightbox-arrow lightbox-previous" onClick={() => step(-1)} aria-label="Previous image"><ArrowLeft /></button>
        <div className="lightbox-content"><div className="lightbox-image-wrap"><GalleryMedia key={activeItem.id} item={activeItem} large /></div><div className="lightbox-details"><div><p>{activeItem.category}</p><h2>{activeItem.title}</h2><span>{activeItem.description}</span></div><span className="lightbox-count">{activeIndex! + 1} / {visibleItems.length}</span></div></div>
        <button type="button" className="lightbox-arrow lightbox-next" onClick={() => step(1)} aria-label="Next image"><ArrowRight /></button>
      </motion.div>}
    </AnimatePresence>
  </main>;
}
