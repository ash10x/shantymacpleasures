import { eq } from "drizzle-orm";
import db from "@/server/index";
import { coupons, products, discounts } from "@/server/schema";
import { checkRateLimit } from "@/server/lib/rateLimit";
import { resolveShippingOption } from "@/server/lib/shipping";
import { resolveCartDiscounts } from "@/server/lib/pricing";
import { isDiscountActiveNow } from "@/server/lib/discounts";

export async function POST(request: Request) {
  try {
    const limited = await checkRateLimit(request, "paypal-quote", 40, 60_000);
    if (limited) return limited;
    const body = await request.json();
    if (!Array.isArray(body.cart) || body.cart.length < 1 || body.cart.length > 50) return Response.json({ error: "Cart is empty or invalid." }, { status: 400 });
    const quantities = new Map<string, { id: number; quantity: number; color: string }>();
    for (const item of body.cart as Array<{ id: number; quantity: number; color?: string }>) {
      if (!Number.isSafeInteger(item.id) || item.id < 1 || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 || (item.color !== undefined && (typeof item.color !== "string" || item.color.length > 80))) {
        return Response.json({ error: "Invalid product or quantity." }, { status: 400 });
      }
      const color = item.color?.trim() ?? "";
      const key = `${item.id}:${color}`;
      const previous = quantities.get(key);
      quantities.set(key, { id: item.id, color, quantity: (previous?.quantity ?? 0) + item.quantity });
    }
    const productRows = await db.select().from(products);
    const byId = new Map(productRows.map((product) => [product.id, product]));
    const lines = [...quantities.values()].map(({ id, quantity, color }) => {
      const product = byId.get(id);
      if (!product || product.quantity < quantity) throw new Error(`${product?.name ?? "A product"} is no longer available in that quantity.`);
      if (!Number.isSafeInteger(product.price) || product.price < 0) throw new Error("A product price is invalid.");
      if (product.colors.length ? !product.colors.includes(color) : Boolean(color)) throw new Error(`Choose an available color for ${product.name}.`);
      return { id, name: product.name, color, quantity, unitPrice: product.price, lineTotal: product.price * quantity };
    });
    const totals = new Map<number, number>();
    for (const line of lines) totals.set(line.id, (totals.get(line.id) ?? 0) + line.quantity);
    for (const [id, quantity] of totals) if ((byId.get(id)?.quantity ?? 0) < quantity) throw new Error(`${byId.get(id)?.name ?? "A product"} is no longer available in that quantity.`);
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const code = typeof body.couponCode === "string" ? body.couponCode.trim().toUpperCase() : "";
    if (code) {
      const [discountRow] = await db.select().from(discounts).where(eq(discounts.code, code));
      if (discountRow) {
        if (!discountRow.active || !isDiscountActiveNow(discountRow) || (discountRow.maxUses !== null && (discountRow.uses ?? 0) >= (discountRow.maxUses ?? 0))) throw new Error("That discount code is not available.");
        if (subtotal * 100 < (discountRow.minOrder ?? 0)) throw new Error("Your order does not meet that discount code's minimum.");
      } else {
        const [coupon] = await db.select().from(coupons).where(eq(coupons.code, code));
        if (!coupon || !coupon.active || (coupon.expiresAt && coupon.expiresAt < new Date()) || (coupon.maxUses !== null && coupon.uses >= coupon.maxUses)) throw new Error("That discount code is not available.");
        if (subtotal * 100 < coupon.minOrder) throw new Error("Your order does not meet that discount code's minimum.");
      }
    }
    const customerId = typeof body.customerId === "number" ? body.customerId : null;
    const customerEmail = typeof body.customerEmail === "string" ? body.customerEmail : null;
    const resolved = await resolveCartDiscounts([...quantities.values()].map((q) => ({ id: q.id, quantity: q.quantity, color: q.color })), code || undefined, undefined, { customerId, customerEmail });
    const discount = resolved.totalDiscount;
    const shippingOptionId = typeof body.shippingOptionId === "number" ? body.shippingOptionId : null;
    const shipping = await resolveShippingOption(shippingOptionId);
    return Response.json({ lines, subtotal, discount, shipping: shipping.price, shippingName: shipping.name, total: subtotal - discount + shipping.price, currency: process.env.PAYPAL_CURRENCY ?? "JMD" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not calculate your order." }, { status: 400 });
  }
}
