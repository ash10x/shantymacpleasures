"use client";

import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import Navbar from "./navigation";
import Footer from "./footer";
import type { CampaignTheme } from "@/server/lib/activeCampaign";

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
  campaignTheme = null,
}: {
  children: React.ReactNode;
  campaignTheme?: CampaignTheme | null;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  if (isAdmin) return <>{children}</>;

  const themed = !!campaignTheme && Object.keys(campaignTheme).length > 0;

  return (
    <div
      data-campaign-theme={themed ? "true" : undefined}
      style={themeStyle(themed ? campaignTheme : null)}
      className="min-h-screen"
    >
      <Navbar />
      {children}
      <Footer />
    </div>
  );
}
