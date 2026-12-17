import { and, desc, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import db from "@/server/index";
import { seasonalCampaigns } from "@/server/schema";
import { getAdminSession } from "@/server/lib/adminSession";
import { writeAuditLog } from "@/server/lib/audit";

const types = ["christmas", "valentines", "easter", "mothers-day", "fathers-day", "summer", "black-friday", "cyber-monday", "new-year", "custom"];
const statuses = ["draft", "scheduled", "active", "paused", "expired"];
const color = /^#[0-9a-f]{6}$/i;
function validConfig(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const data = input as Record<string, unknown>;
  const theme = data.theme && typeof data.theme === "object" ? data.theme as Record<string, unknown> : {};
  for (const key of ["primary", "secondary", "accent", "background", "text"]) {
    if (theme[key] !== undefined && (typeof theme[key] !== "string" || !color.test(theme[key] as string))) throw new Error("Theme colors must be six-digit hex colors.");
  }
  return input;
}
function slugify(value: string) { return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 190); }

export async function GET() {
  if (!await getAdminSession()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const campaigns = await db.select().from(seasonalCampaigns).orderBy(desc(seasonalCampaigns.updatedAt));
  return NextResponse.json({ campaigns });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 180) throw new Error("Enter a campaign name (up to 180 characters).");
    const status = statuses.includes(body.status) ? body.status : "draft";
    const type = types.includes(body.type) ? body.type : "custom";
    const slug = slugify(typeof body.slug === "string" && body.slug.trim() ? body.slug : body.name);
    if (!slug) throw new Error("Enter a valid campaign slug.");
    const [duplicate] = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(eq(seasonalCampaigns.slug, slug)).limit(1);
    if (duplicate) throw new Error("That campaign slug is already in use.");
    const start = body.startsAt ? new Date(body.startsAt) : null;
    const end = body.endsAt ? new Date(body.endsAt) : null;
    if ((start && Number.isNaN(+start)) || (end && Number.isNaN(+end)) || (start && end && start >= end)) throw new Error("The end date must be after the start date.");
    if (status === "active" || status === "scheduled") {
      const [existing] = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(and(eq(seasonalCampaigns.status, status), ne(seasonalCampaigns.slug, slug))).limit(1);
      if (existing && status === "active") throw new Error("Another active campaign exists. Pause it before activating this campaign.");
    }
    const [campaign] = await db.insert(seasonalCampaigns).values({ name: body.name.trim(), slug, description: typeof body.description === "string" ? body.description.slice(0, 3000) : "", type, notes: typeof body.notes === "string" ? body.notes.slice(0, 5000) : "", status, timezone: typeof body.timezone === "string" && body.timezone.length < 80 ? body.timezone : "America/Jamaica", startsAt: start, endsAt: end, config: validConfig(body.config), createdBy: session.id }).returning();
    await writeAuditLog("CREATE_CAMPAIGN", "seasonal_campaign", campaign.id, `Created campaign "${campaign.name}"`, session.id);
    revalidatePath("/");
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create campaign." }, { status: 400 }); }
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    if (!Number.isSafeInteger(body.id) || body.id < 1) throw new Error("Choose a valid campaign.");
    const [before] = await db.select().from(seasonalCampaigns).where(eq(seasonalCampaigns.id, body.id)).limit(1);
    if (!before) throw new Error("Campaign not found.");
    if (body.action === "delete") {
      await db.delete(seasonalCampaigns).where(eq(seasonalCampaigns.id, body.id));
      await writeAuditLog("DELETE_CAMPAIGN", "seasonal_campaign", body.id, `Deleted campaign "${before.name}"`, session.id);
      revalidatePath("/"); return NextResponse.json({ ok: true });
    }
    const nextStatus = body.action === "activate" ? "active" : body.action === "schedule" ? "scheduled" : body.action === "pause" ? "paused" : body.action === "deactivate" ? "draft" : undefined;
    if (nextStatus === "active") {
      const [active] = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(and(eq(seasonalCampaigns.status, "active"), ne(seasonalCampaigns.id, body.id))).limit(1);
      if (active) throw new Error("Another campaign is active. Deactivate it before publishing this one.");
    }
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (nextStatus) update.status = nextStatus;
    if (body.action === "duplicate") { update.name = `${before.name} (Copy)`.slice(0, 180); update.slug = `${before.slug}-copy-${Date.now().toString(36)}`; update.status = "draft"; update.createdBy = session.id; update.createdAt = new Date(); }
    else if (body.action === "save") {
      if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 180) throw new Error("Enter a campaign name (up to 180 characters).");
      const slug = slugify(typeof body.slug === "string" && body.slug.trim() ? body.slug : body.name);
      const [duplicate] = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(and(eq(seasonalCampaigns.slug, slug), ne(seasonalCampaigns.id, body.id))).limit(1);
      if (duplicate) throw new Error("That campaign slug is already in use.");
      const start = body.startsAt ? new Date(body.startsAt) : null, end = body.endsAt ? new Date(body.endsAt) : null;
      if ((start && Number.isNaN(+start)) || (end && Number.isNaN(+end)) || (start && end && start >= end)) throw new Error("The end date must be after the start date.");
      update.name = body.name.trim(); update.slug = slug; update.type = types.includes(body.type) ? body.type : "custom"; update.description = String(body.description || "").slice(0, 3000); update.notes = String(body.notes || "").slice(0, 5000); update.timezone = String(body.timezone || "America/Jamaica").slice(0, 80); update.startsAt = start; update.endsAt = end; update.config = validConfig(body.config);
      if (statuses.includes(body.status) && body.status !== "active") update.status = body.status;
    }
    if (nextStatus && nextStatus !== "active" && nextStatus !== "scheduled") update.status = nextStatus;
    const [saved] = body.action === "duplicate" ? await db.insert(seasonalCampaigns).values({ ...before, ...update } as typeof seasonalCampaigns.$inferInsert).returning() : await db.update(seasonalCampaigns).set(update).where(eq(seasonalCampaigns.id, body.id)).returning();
    const event = body.action === "save" ? "EDIT_CAMPAIGN" : `${String(body.action).toUpperCase()}_CAMPAIGN`;
    await writeAuditLog(event, "seasonal_campaign", saved.id, `${event.replaceAll("_", " ").toLowerCase()} “${saved.name}”`, session.id);
    revalidatePath("/");
    return NextResponse.json({ campaign: saved });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not update campaign." }, { status: 400 }); }
}
