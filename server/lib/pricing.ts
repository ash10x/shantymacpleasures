// Centralized server-side pricing and discount calculation service.
// All pricing/discount calculations should go through this module.
import { resolveProductDiscount, resolveCartDiscounts, computeLineDiscountAmount, isDiscountActiveNow } from "./discounts";

export { resolveProductDiscount, resolveCartDiscounts, computeLineDiscountAmount, isDiscountActiveNow };

export async function calculateProductPrice(product: Parameters<typeof resolveProductDiscount>[0], now?: Date) {
  return resolveProductDiscount(product, now);
}

export async function calculateCartPricing(
  lines: Parameters<typeof resolveCartDiscounts>[0],
  couponCode?: string,
  now?: Date,
  context?: Parameters<typeof resolveCartDiscounts>[3],
) {
  return resolveCartDiscounts(lines, couponCode, now, context);
}

export function calculateLineDiscount(
  discount: Parameters<typeof computeLineDiscountAmount>[0],
  product: Parameters<typeof computeLineDiscountAmount>[1],
  quantity: number,
) {
  return computeLineDiscountAmount(discount, product, quantity);
}
