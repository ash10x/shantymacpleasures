import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy", description: "Learn how ShantyMac Pleasures handles order, contact, and newsletter information.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return <main className="mx-auto max-w-4xl px-6 py-32"><h1 className="text-4xl font-semibold">Privacy Policy</h1><p className="mt-3 text-sm text-[var(--cp-text)]/60">Last reviewed: November 17, 2026.</p>
    <div className="mt-10 space-y-8 leading-7 text-[var(--cp-text)]/75">
      <section><h2 className="text-xl font-semibold text-[var(--cp-text)]">Information we collect</h2><p>When you contact us or place an order, the site may collect your name, email address, delivery address, city, message, selected products, quantities, and order details. The site stores product and order records in its database. Do not send payment card details through contact forms.</p></section>
      <section><h2 className="text-xl font-semibold text-[var(--cp-text)]">How information is used</h2><p>Information is used to respond to inquiries, process and fulfill order requests, communicate about orders, prevent misuse, and maintain business records. If you choose to subscribe to the newsletter, your email address and the time of consent are stored for occasional marketing updates. You may ask us to stop these messages at any time by contacting us.</p></section>
      <section><h2 className="text-xl font-semibold text-[var(--cp-text)]">Payments and service providers</h2><p>When PayPal checkout is enabled, payment details are processed by PayPal under its privacy terms; this website does not receive or store card numbers. The site stores order details and PayPal order and transaction references to fulfill purchases and reconcile payments. The site uses database hosting and an SMTP provider to deliver messages.</p></section>
      <section><h2 className="text-xl font-semibold text-[var(--cp-text)]">Cookies, analytics, and retention</h2><p>The shopping cart is saved in your browser storage. We do not use an analytics provider. Newsletter signup is optional and requires an affirmative consent checkbox; submitting an address does not place an order. Order and message records are kept only as long as needed to fulfill orders, respond to inquiries, and meet legal record-keeping duties.</p></section>
      <section><h2 className="text-xl font-semibold text-[var(--cp-text)]">Security and your choices</h2><p>Reasonable technical controls are used, but no online service can guarantee absolute security. You may contact us to request access to or correction/deletion of personal information, subject to records we must retain and applicable Jamaican data protection requirements.</p></section>
      <section><h2 className="text-xl font-semibold text-[var(--cp-text)]">Marketing and contact</h2><p>You may ask to stop marketing communications at any time. For privacy questions, contact <a className="underline" href="mailto:shantymacpleasures@yahoo.com">shantymacpleasures@yahoo.com</a> or +1 876 312 1862, Montego Bay, Jamaica.</p></section>
    </div>
  </main>;
}
