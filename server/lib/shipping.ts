import { asc, eq } from "drizzle-orm";
import db from "../index";
import { shippingOptions } from "../schema";

export type ResolvedShipping = { id: number | null; name: string | null; price: number };

/** Validates the selected shipping option against active backoffice options. */
export async function resolveShippingOption(shippingOptionId?: number | null): Promise<ResolvedShipping> {
  const active = await db
    .select({ id: shippingOptions.id, name: shippingOptions.name, price: shippingOptions.price })
    .from(shippingOptions)
    .where(eq(shippingOptions.active, true))
    .orderBy(asc(shippingOptions.displayOrder), asc(shippingOptions.id));

  if (shippingOptionId !== undefined && shippingOptionId !== null) {
    if (!Number.isSafeInteger(shippingOptionId) || shippingOptionId < 1) throw new Error("Invalid shipping option");
    const option = active.find((item) => item.id === shippingOptionId);
    if (!option) throw new Error("Choose an available shipping option");
    return { id: option.id, name: option.name, price: option.price };
  }

  if (active.length > 0) throw new Error("Choose a shipping option");
  return { id: null, name: null, price: 0 };
}
