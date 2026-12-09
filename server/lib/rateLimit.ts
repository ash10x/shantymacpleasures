type WindowEntry = { startedAt: number; count: number };
const shared = globalThis as typeof globalThis & { shantyRateLimits?: Map<string, WindowEntry> };
const windows = shared.shantyRateLimits ?? new Map<string, WindowEntry>();
if (process.env.NODE_ENV !== "production") shared.shantyRateLimits = windows;

/** Small per-instance guard; deploy an edge/WAF limiter as the distributed outer limit. */
export function checkRateLimit(request: Request, bucket: string, limit: number, windowMs = 60_000) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "local";
  const key = `${bucket}:${ip}`;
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
    return Response.json({ error: "Too many checkout attempts. Please wait and try again." }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
  }
  entry.count += 1;
  return null;
}
