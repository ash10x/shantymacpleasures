import db from "@/server/index";
import { products, seasonalCampaigns } from "@/server/schema";
import { asc, desc } from "drizzle-orm";
/* eslint-disable @typescript-eslint/no-explicit-any */
import CampaignManager, { type CampaignView } from "./CampaignManager";

const views = ["dashboard", "campaigns", "templates", "banners", "scheduling"] as const;

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const params = await searchParams;
  const requested = Array.isArray(params.view) ? params.view[0] : params.view;
  const view: CampaignView = (views as readonly string[]).includes(requested ?? "") ? (requested as CampaignView) : "dashboard";
  const [campaigns, catalog] = await Promise.all([
    db.select().from(seasonalCampaigns).orderBy(desc(seasonalCampaigns.updatedAt)),
    db.select({ id: products.id, name: products.name, image: products.image, price: products.price, quantity: products.quantity, category: products.category }).from(products).orderBy(asc(products.name)),
  ]);
  return <CampaignManager view={view} campaigns={campaigns.map((item) => ({ ...item, config: item.config as Record<string, any>, createdAt: item.createdAt?.toISOString() ?? null, updatedAt: item.updatedAt?.toISOString() ?? null, startsAt: item.startsAt?.toISOString() ?? null, endsAt: item.endsAt?.toISOString() ?? null }))} products={catalog} categories={[...new Set(catalog.map((item) => item.category))].sort()} />;
}
