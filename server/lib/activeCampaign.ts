import { and, eq, gt, isNull, lte, or } from "drizzle-orm";
import db from "@/server/index";
import { seasonalCampaigns } from "@/server/schema";

export type CampaignTheme = {
  primary?: string;
  secondary?: string;
  accent?: string;
  background?: string;
  text?: string;
};

const hex = /^#[0-9a-f]{6}$/i;

/** Return the theme of the campaign that is live on the storefront right now. */
export async function getActiveCampaignTheme(): Promise<CampaignTheme | null> {
  try {
    const now = new Date();
    const [row] = await db
      .select({ config: seasonalCampaigns.config })
      .from(seasonalCampaigns)
      .where(
        and(
          eq(seasonalCampaigns.status, "active"),
          or(isNull(seasonalCampaigns.startsAt), lte(seasonalCampaigns.startsAt, now)),
          or(isNull(seasonalCampaigns.endsAt), gt(seasonalCampaigns.endsAt, now)),
        ),
      )
      .limit(1);
    const theme = (row?.config as { theme?: CampaignTheme } | undefined)?.theme;
    if (!theme || typeof theme !== "object") return null;
    const clean: CampaignTheme = {};
    for (const key of ["primary", "secondary", "accent", "background", "text"] as const) {
      const value = theme[key];
      if (typeof value === "string" && hex.test(value)) clean[key] = value;
    }
    return Object.keys(clean).length > 0 ? clean : null;
  } catch {
    return null;
  }
}
