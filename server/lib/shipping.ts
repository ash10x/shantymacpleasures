import { asc, eq } from "drizzle-orm";
import db from "../index";
import { shippingOptions } from "../schema";

export type ResolvedShipping = { id: number | null; name: string | null; price: number };

/** Validates the selected shipping option (main or sub-option) against active backoffice options. */
export async function resolveShippingOption(shippingOptionId?: number | null): Promise<ResolvedShipping> {
  const active = await db
    .select({ id: shippingOptions.id, parentId: shippingOptions.parentId, name: shippingOptions.name, price: shippingOptions.price })
    .from(shippingOptions)
    .where(eq(shippingOptions.active, true))
    .orderBy(asc(shippingOptions.displayOrder), asc(shippingOptions.id));
  const mains = active.filter((item) => item.parentId === null);
  const subsOf = (mainId: number) => active.filter((item) => item.parentId === mainId);

  if (shippingOptionId === undefined || shippingOptionId === null) {
    if (mains.length > 0) throw new Error("Choose a shipping option");
    return { id: null, name: null, price: 0 };
  }
  if (!Number.isSafeInteger(shippingOptionId) || shippingOptionId < 1) throw new Error("Invalid shipping option");

  const selected = active.find((item) => item.id === shippingOptionId);
  if (!selected) throw new Error("Choose an available shipping option");

  if (selected.parentId !== null) {
    const parent = mains.find((item) => item.id === selected.parentId);
    if (!parent) throw new Error("Choose an available shipping option");
    return { id: selected.id, name: `${parent.name} — ${selected.name}`, price: selected.price };
  }

  if (subsOf(selected.id).length > 0) throw new Error("Choose a shipping sub-option");
  return { id: selected.id, name: selected.name, price: selected.price };
}
