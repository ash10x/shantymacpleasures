import { asc, eq } from "drizzle-orm";
import db from "@/server/index";
import { shippingOptions } from "@/server/schema";

export async function GET() {
  try {
    const rows = await db
      .select({ id: shippingOptions.id, parentId: shippingOptions.parentId, name: shippingOptions.name, description: shippingOptions.description, price: shippingOptions.price })
      .from(shippingOptions)
      .where(eq(shippingOptions.active, true))
      .orderBy(asc(shippingOptions.displayOrder), asc(shippingOptions.id));
    const mains = rows.filter((row) => row.parentId === null);
    const options = mains.map((main) => ({
      id: main.id,
      name: main.name,
      description: main.description,
      price: main.price,
      subOptions: rows
        .filter((row) => row.parentId === main.id)
        .map((sub) => ({ id: sub.id, name: sub.name, description: sub.description, price: sub.price })),
    }));
    return Response.json({ options }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Shipping options lookup failed", error);
    return Response.json({ options: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
