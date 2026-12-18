import type { Metadata } from "next";
import { getPublicFaqs } from "@/server/lib/faqs";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers to common questions about ShantyMac Pleasures orders, shipping, and payments.",
  alternates: { canonical: "/faq" },
};

export default async function FaqPage() {
  const items = await getPublicFaqs();
  return (
    <main className="mx-auto max-w-4xl px-6 py-32">
      <h1 className="text-4xl font-semibold">Frequently Asked Questions</h1>
      <p className="mt-3 text-sm text-[var(--cp-text)]/60">Last reviewed: November 17, 2026.</p>
      <div className="mt-10 space-y-6">
        {items.length === 0 ? (
          <p className="text-[var(--cp-text)]/60">No questions have been added yet. Contact us for help.</p>
        ) : (
          items.map((item) => (
            <section key={item.id} className="rounded-2xl border border-[var(--cp-border)]/10 bg-[var(--cp-card)]/60 p-6">
              <h2 className="text-lg font-semibold text-[var(--cp-text)]">{item.question}</h2>
              <p className="mt-3 leading-7 text-[var(--cp-text)]/75 whitespace-pre-line">{item.answer}</p>
            </section>
          ))
        )}
      </div>
    </main>
  );
}
