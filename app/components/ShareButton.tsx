"use client";

import { useState } from "react";
import { Share2, Copy, Check, X } from "lucide-react";

type Props = {
  url: string;
  title: string;
  className?: string;
};

export default function ShareButton({ url, title, className }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const absoluteUrl = (() => {
    if (typeof window === "undefined") return url;
    if (/^https?:\/\//i.test(url)) return url;
    try {
      return new URL(url, window.location.origin).toString();
    } catch {
      return url;
    }
  })();

  const encodedUrl = encodeURIComponent(absoluteUrl);
  const encodedTitle = encodeURIComponent(title);

  const options = [
    {
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`,
    },
    {
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      label: "X",
      href: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
    },
  ];

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url: absoluteUrl });
        return;
      } catch {
        // fall through to menu
      }
    }
    setOpen((value) => !value);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className={`relative inline-block ${className ?? ""}`}>
      <button
        type="button"
        onClick={handleNativeShare}
        aria-label="Share product"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--cp-border)] bg-[var(--cp-surface)] text-[var(--cp-text)] transition hover:bg-[var(--cp-border)]"
      >
        <Share2 size={16} />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-48 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-card)] p-2 shadow-lg">
          <div className="mb-1 flex items-center justify-between px-2">
            <span className="text-xs font-semibold text-[var(--cp-muted)]">Share</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close share menu" className="text-[var(--cp-muted)]">
              <X size={14} />
            </button>
          </div>
          {options.map((option) => (
            <a
              key={option.label}
              href={option.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm text-[var(--cp-text)] transition hover:bg-[var(--cp-surface)]"
            >
              {option.label}
            </a>
          ))}
          <button
            type="button"
            onClick={handleCopy}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--cp-text)] transition hover:bg-[var(--cp-surface)]"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      )}
    </div>
  );
}