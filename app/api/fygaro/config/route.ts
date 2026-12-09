export async function GET() {
  let enabled = false;
  try {
    const { fygaroConfig } = await import("@/server/lib/fygaro");
    fygaroConfig();
    enabled = true;
  } catch { /* Keep unavailable when not fully approved and configured. */ }
  return Response.json({ enabled }, { headers: { "Cache-Control": "no-store" } });
}
