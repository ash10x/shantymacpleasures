import { getDiscounts, getDiscountStats } from "@/server/actions/adminDiscounts";
import DiscountsClient from "./DiscountsClient";

export default async function DiscountsPage() {
  const [discounts, stats] = await Promise.all([getDiscounts(), getDiscountStats()]);
  return <DiscountsClient discounts={discounts} stats={stats} />;
}