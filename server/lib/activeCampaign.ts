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

export type CampaignVisuals = {
  theme: CampaignTheme;
  type: string;
  decorations: boolean;
};

const hex = /^#[0-9a-f]{6}$/i;

/** Return the live campaign's theme, type and decoration switch. */
export async function getActiveCampaignVisuals(): Promise<CampaignVisuals | null> {
  try {
    const now = new Date();
    const [row] = await db
      .select({ type: seasonalCampaigns.type, config: seasonalCampaigns.config })
      .from(seasonalCampaigns)
      .where(
        and(
          eq(seasonalCampaigns.status, "active"),
          or(isNull(seasonalCampaigns.startsAt), lte(seasonalCampaigns.startsAt, now)),
          or(isNull(seasonalCampaigns.endsAt), gt(seasonalCampaigns.endsAt, now)),
        ),
      )
      .limit(1);
    if (!row) return null;
    const config = row.config as { theme?: CampaignTheme; decorations?: { visible?: boolean } } | undefined;
    const theme = config?.theme;
    const clean: CampaignTheme = {};
    if (theme && typeof theme === "object") {
      for (const key of ["primary", "secondary", "accent", "background", "text"] as const) {
        const value = theme[key];
        if (typeof value === "string" && hex.test(value)) clean[key] = value;
      }
    }
    const decorations = config?.decorations?.visible !== false;
    if (Object.keys(clean).length === 0 && !decorations) return null;
    return { theme: clean, type: row.type || "custom", decorations };
  } catch {
    return null;
  }
}

/** Return the theme of the campaign that is live on the storefront right now. */
export async function getActiveCampaignTheme(): Promise<CampaignTheme | null> {
  const visuals = await getActiveCampaignVisuals();
  if (!visuals || Object.keys(visuals.theme).length === 0) return null;
  return visuals.theme;
}
