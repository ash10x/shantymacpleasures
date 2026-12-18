"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { CookieBannerSettings } from "@/server/lib/cookieBanner";

const STORAGE_KEY = "shantymac-cookie-consent";

export default function CookieBanner({ settings }: { settings: CookieBannerSettings | null }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!settings?.enabled) return;
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (!stored) setVisible(true);
      } catch {
        setVisible(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [settings]);

  if (!settings?.enabled || !visible) return null;

  const store = (value: "accepted" | "declined") => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  const positionClass =
    settings.position === "top"
      ? "top-0 left-0 right-0"
      : "bottom-0 left-0 right-0";

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie consent"
      className={`fixed ${positionClass} z-50 border-t border-slate-200 bg-white/95 px-4 py-4 shadow-lg backdrop-blur md:px-6`}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="text-sm leading-6 text-slate-700">
          {settings.message}{" "}
          <Link href={settings.privacyUrl} className="font-medium text-pink-600 underline underline-offset-2 hover:text-pink-700">
            {settings.privacyLabel}
          </Link>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {settings.showDecline && (
            <button
              type="button"
              onClick={() => store("declined")}
              className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            >
              {settings.declineLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => store("accepted")}
            className="rounded-full bg-pink-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-pink-700"
          >
            {settings.acceptLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
