import { getCustomers } from "@/server/actions/adminCustomers";
import CustomersClient from "./CustomersClient";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const customers = await getCustomers(q);
  return <CustomersClient customers={customers} />;
}
