import { getShippingOptions } from "@/server/actions/adminShipping";
import ShippingClient from "./ShippingClient";

export default async function ShippingPage() {
  const options = await getShippingOptions();
  return <ShippingClient options={options} />;
}
