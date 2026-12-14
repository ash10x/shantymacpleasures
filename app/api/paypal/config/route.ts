export async function GET() {
  return Response.json({ enabled: false, reason: "PayPal checkout is disabled pending written confirmation of merchant and catalog eligibility for Jamaica." }, { headers: { "Cache-Control": "no-store" } });
}
