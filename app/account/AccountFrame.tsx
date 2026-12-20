"use client";

import { usePathname } from "next/navigation";

export default function AccountFrame({ children }: { children: React.ReactNode }) {
  const pad = "py-28 sm:py-32";
  return (
    <main className={`min-h-screen overflow-x-hidden bg-[var(--cp-bg)] px-4 ${pad} text-[var(--cp-text)]`}>
      <div className="mx-auto grid max-w-6xl min-w-0 gap-6 md:grid-cols-[220px_1fr]">
        {children}
      </div>
    </main>
  );
}
