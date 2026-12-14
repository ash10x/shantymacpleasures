import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Review your ShantyMac Pleasures order.",
  robots: { index: false, follow: false },
};

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
