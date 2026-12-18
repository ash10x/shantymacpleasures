import type { Metadata } from "next";
import { Inter } from "next/font/google";
import PublicShell from "./components/PublicShell";
import { getActiveCampaignVisuals } from "@/server/lib/activeCampaign";
import { getCookieBannerSettings } from "@/server/lib/cookieBanner";
import { getWhatsAppContactSettings } from "@/server/lib/whatsappContact";
import { CartProvider } from "./context/cartContext";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.shantymacpleasures.com"),
  title: { default: "ShantyMac Pleasures | Montego Bay, Jamaica", template: "%s | ShantyMac Pleasures" },
  description: "Discover a curated collection of intimate products from ShantyMac Pleasures in Montego Bay, Jamaica.",
  openGraph: { type: "website", siteName: "ShantyMac Pleasures", locale: "en_JM", images: ["/images/about.jpeg"] },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
  icons: {
    icon: "/logo/logo.png",
  },
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "ShantyMac Pleasures",
  url: "https://www.shantymacpleasures.com",
  logo: "https://www.shantymacpleasures.com/logo/logo.png",
  email: "shantymacpleasures@yahoo.com",
  telephone: "+18763121862",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Montego Bay",
    addressCountry: "JM",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const campaign = await getActiveCampaignVisuals();
  const cookieBanner = await getCookieBannerSettings();
  const whatsAppContact = await getWhatsAppContactSettings();
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationSchema).replace(/</g, "\\u003c"),
          }}
        />
        <CartProvider>
          <PublicShell campaign={campaign} cookieBanner={cookieBanner} whatsAppContact={whatsAppContact}>{children}</PublicShell>
        </CartProvider>
      </body>
    </html>
  );
}
