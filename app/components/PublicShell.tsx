"use client";

import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import Navbar from "./navigation";
import Footer from "./footer";
import CampaignDecor from "./CampaignDecor";
import CookieBanner from "./CookieBanner";
import WhatsAppButton from "./WhatsAppButton";
import type { CampaignTheme, CampaignVisuals } from "@/server/lib/activeCampaign";
import type { CookieBannerSettings } from "@/server/lib/cookieBanner";
import type { WhatsAppContactSettings } from "@/server/lib/whatsappContact";

function themeStyle(theme: CampaignTheme | null): CSSProperties | undefined {
  if (!theme) return undefined;
  const style: Record<string, string> = {};
  if (theme.primary) style["--cp-primary"] = theme.primary;
  if (theme.secondary) style["--cp-secondary"] = theme.secondary;
  if (theme.accent) style["--cp-accent"] = theme.accent;
  if (theme.background) style["--cp-bg"] = theme.background;
  if (theme.text) style["--cp-text"] = theme.text;
  return style as CSSProperties;
}

export default function PublicShell({
  children,
  campaign = null,
  cookieBanner = null,
  whatsAppContact = null,
}: {
  children: React.ReactNode;
  campaign?: CampaignVisuals | null;
  cookieBanner?: CookieBannerSettings | null;
  whatsAppContact?: WhatsAppContactSettings | null;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const hideChrome = false;

  const theme =
    campaign && Object.keys(campaign.theme).length > 0 ? campaign.theme : null;
  if (isAdmin) {
    return (
      <div style={themeStyle(theme)} className="min-h-screen">
        {campaign?.decorations && <CampaignDecor type={campaign.type} />}
        {children}
      </div>
    );
  }

  const showDecor = true;
  const decorType = campaign && campaign.decorations ? campaign.type : "default";

  return (
    <div
      data-campaign-theme={theme ? "true" : undefined}
      style={themeStyle(theme)}
      className="min-h-screen"
    >
      {showDecor && <CampaignDecor type={decorType} />}
      {!hideChrome && <Navbar />}
      {children}
      {!hideChrome && <Footer />}
      <CookieBanner settings={cookieBanner ?? null} />
      <WhatsAppButton settings={whatsAppContact ?? null} />
    </div>
  );
}
