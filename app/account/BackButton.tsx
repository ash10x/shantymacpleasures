"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function BackButton({ label = "Back" }: { label?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.back()}
      className="group inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--cp-border)] bg-[var(--cp-card)]/80 px-4 py-2 text-sm font-medium text-[var(--cp-muted)] shadow-sm backdrop-blur transition hover:border-[var(--cp-primary)] hover:text-[var(--cp-primary)]"
    >
      <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-1" />
      {label}
    </button>
  );
}