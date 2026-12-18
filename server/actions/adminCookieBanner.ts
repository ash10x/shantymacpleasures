"use server";

import db from "../index";
import { cookieBanner } from "../schema";
import { getAdminSession } from "../lib/adminSession";
import { writeAuditLog } from "../lib/audit";
import { asc, eq } from "drizzle-orm";

export type CookieBannerInput = {
  enabled: boolean;
  message: string;
  acceptLabel: string;
  declineLabel: string;
  privacyLabel: string;
  privacyUrl: string;
  position: string;
  showDecline: boolean;
};

function validateInput(input: CookieBannerInput) {
  const enabled = input.enabled === true;
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const acceptLabel = typeof input.acceptLabel === "string" ? input.acceptLabel.trim() : "";
  const declineLabel = typeof input.declineLabel === "string" ? input.declineLabel.trim() : "";
  const privacyLabel = typeof input.privacyLabel === "string" ? input.privacyLabel.trim() : "";
  const privacyUrl = typeof input.privacyUrl === "string" ? input.privacyUrl.trim() : "";
  const position = input.position === "top" ? "top" : "bottom";
  const showDecline = input.showDecline === true;

  if (message.length < 1 || message.length > 1000) throw new Error("Message must be 1–1000 characters");
  if (acceptLabel.length < 1 || acceptLabel.length > 40) throw new Error("Accept label must be 1–40 characters");
  if (declineLabel.length < 1 || declineLabel.length > 40) throw new Error("Decline label must be 1–40 characters");
  if (privacyLabel.length < 1 || privacyLabel.length > 80) throw new Error("Privacy label must be 1–80 characters");
  if (privacyUrl.length < 1 || privacyUrl.length > 255) throw new Error("Privacy link must be 1–255 characters");

  return { enabled, message, acceptLabel, declineLabel, privacyLabel, privacyUrl, position, showDecline };
}

export async function getCookieBanner() {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const rows = await db.select().from(cookieBanner).orderBy(asc(cookieBanner.id)).limit(1);
  if (rows.length === 0) {
    const [created] = await db
      .insert(cookieBanner)
      .values({
        enabled: true,
        message: "We use cookies to keep your cart and improve your experience. You can accept or decline non-essential cookies.",
        acceptLabel: "Accept",
        declineLabel: "Decline",
        privacyLabel: "Privacy Policy",
        privacyUrl: "/privacy",
        position: "bottom",
        showDecline: true,
      })
      .returning();
    return created;
  }
  return rows[0];
}

export async function updateCookieBanner(input: CookieBannerInput) {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const values = validateInput(input);
  const existing = await db.select({ id: cookieBanner.id }).from(cookieBanner).orderBy(asc(cookieBanner.id)).limit(1);
  let row;
  if (existing.length === 0) {
    [row] = await db
      .insert(cookieBanner)
      .values({ ...values, updatedAt: new Date() })
      .returning();
  } else {
    [row] = await db
      .update(cookieBanner)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(cookieBanner.id, existing[0].id))
      .returning();
  }
  await writeAuditLog("UPDATE_COOKIE_BANNER", "cookie_banner", row.id, `Updated cookie banner (${values.enabled ? "enabled" : "disabled"})`, session.id);
  return row;
}

