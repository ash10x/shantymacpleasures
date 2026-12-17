import { asc, eq } from "drizzle-orm";
import db from "@/server/index";
import { shippingOptions } from "@/server/schema";

export async function GET() {
  try {
    const options = await db
      .select({ id: shippingOptions.id, name: shippingOptions.name, description: shippingOptions.description, price: shippingOptions.price })
      .from(shippingOptions)
      .where(eq(shippingOptions.active, true))
      .orderBy(asc(shippingOptions.displayOrder), asc(shippingOptions.id));
    return Response.json({ options }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Shipping options lookup failed", error);
    return Response.json({ options: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
