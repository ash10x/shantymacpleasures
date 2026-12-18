import db from "@/server/index";
import { cookieBanner } from "@/server/schema";
import { asc } from "drizzle-orm";

export type CookieBannerSettings = {
  enabled: boolean;
  message: string;
  acceptLabel: string;
  declineLabel: string;
  privacyLabel: string;
  privacyUrl: string;
  position: "top" | "bottom";
  showDecline: boolean;
};

export async function getCookieBannerSettings(): Promise<CookieBannerSettings | null> {
  try {
    const [row] = await db.select().from(cookieBanner).orderBy(asc(cookieBanner.id)).limit(1);
    if (!row || !row.enabled) return null;
    return {
      enabled: row.enabled,
      message: row.message,
      acceptLabel: row.acceptLabel,
      declineLabel: row.declineLabel,
      privacyLabel: row.privacyLabel,
      privacyUrl: row.privacyUrl,
      position: row.position === "top" ? "top" : "bottom",
      showDecline: row.showDecline,
    };
  } catch {
    return null;
  }
}
