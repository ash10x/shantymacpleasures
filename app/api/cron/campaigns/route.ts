import { and, eq, lte, or, isNull, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import db from "@/server/index";
import { seasonalCampaigns } from "@/server/schema";
import { writeAuditLog } from "@/server/lib/audit";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const now = new Date();
  const due = await db.select().from(seasonalCampaigns).where(and(eq(seasonalCampaigns.status, "scheduled"), or(isNull(seasonalCampaigns.startsAt), lte(seasonalCampaigns.startsAt, now))));
  const expired = await db.select().from(seasonalCampaigns).where(and(eq(seasonalCampaigns.status, "active"), isNotNull(seasonalCampaigns.endsAt), lte(seasonalCampaigns.endsAt, now)));
  let activated = 0, ended = 0;
  for (const campaign of expired) {
    await db.update(seasonalCampaigns).set({ status: "expired", updatedAt: now }).where(eq(seasonalCampaigns.id, campaign.id));
    await writeAuditLog("EXPIRE_CAMPAIGN", "seasonal_campaign", campaign.id, `Expired campaign “${campaign.name}”`, undefined); ended++;
  }
  for (const campaign of due) {
    if (campaign.endsAt && campaign.endsAt <= now) {
      await db.update(seasonalCampaigns).set({ status: "expired", updatedAt: now }).where(eq(seasonalCampaigns.id, campaign.id)); ended++; continue;
    }
    const [active] = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(eq(seasonalCampaigns.status, "active")).limit(1);
    if (active) continue;
    await db.update(seasonalCampaigns).set({ status: "active", updatedAt: now }).where(eq(seasonalCampaigns.id, campaign.id));
    await writeAuditLog("ACTIVATE_CAMPAIGN", "seasonal_campaign", campaign.id, `Automatically activated “${campaign.name}”`, undefined); activated++;
  }
  return NextResponse.json({ activated, expired: ended, checkedAt: now.toISOString() });
}
