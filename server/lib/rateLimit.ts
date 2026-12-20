import db from "@/server/index";
import { sql } from "drizzle-orm";

type WindowEntry = { startedAt: number; count: number };
const shared = globalThis as typeof globalThis & { shantyRateLimits?: Map<string, WindowEntry> };
const windows = shared.shantyRateLimits ?? new Map<string, WindowEntry>();
if (process.env.NODE_ENV !== "production") shared.shantyRateLimits = windows;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}

function inMemoryCheck(key: string, limit: number, windowMs: number): Response | null {
  const now = Date.now();
  let entry = windows.get(key);
  if (!entry || now - entry.startedAt >= windowMs) {
    entry = { startedAt: now, count: 0 };
    windows.set(key, entry);
  }
  if (windows.size > 5000) {
    for (const [entryKey, value] of windows) if (now - value.startedAt >= windowMs) windows.delete(entryKey);
  }
  if (entry.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - entry.startedAt)) / 1000));
    return Response.json({ error: "Too many requests. Please wait and try again." }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
  }
  entry.count += 1;
  return null;
}

/** Distributed limiter backed by Postgres (shared across instances); falls back to in-memory if the database is unavailable. */
export async function checkRateLimit(request: Request, bucket: string, limit: number, windowMs = 60_000) {
  const key = `${bucket}:${clientIp(request)}`;
  try {
    const threshold = new Date(Date.now() - windowMs);
    const result = await db.execute(sql`
      INSERT INTO rate_limits (key, window_start, count)
      VALUES (${key}, now(), 1)
      ON CONFLICT (key) DO UPDATE SET
        window_start = CASE WHEN rate_limits.window_start <= ${threshold} THEN now() ELSE rate_limits.window_start END,
        count = CASE WHEN rate_limits.window_start <= ${threshold} THEN 1 ELSE rate_limits.count + 1 END
      RETURNING window_start, count
    `);
    const rows = (result as { rows?: unknown[] })?.rows ?? (Array.isArray(result) ? result : []);
    const row = rows[0] as { window_start: string | Date; count: number | string } | undefined;
    if (!row) throw new Error("no row");
    const count = Number(row.count);
    const startedAt = new Date(row.window_start).getTime();
    if (count > limit) {
      const retryAfter = Math.max(1, Math.ceil((windowMs - (Date.now() - startedAt)) / 1000));
      return Response.json({ error: "Too many requests. Please wait and try again." }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
    }
    // occasional cleanup of stale rows
    if (Math.random() < 0.005) {
      await db.execute(sql`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`).catch(() => {});
    }
    return null;
  } catch {
    return inMemoryCheck(key, limit, windowMs);
  }
}
