export async function GET() {
  return Response.json({ enabled: false, reason: "PayPal cannot process this Jamaica-based adult wellness catalog without an exception to its current Acceptable Use Policy." }, { headers: { "Cache-Control": "no-store" } });
}
