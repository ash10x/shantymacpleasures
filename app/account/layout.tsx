import { redirect } from "next/navigation";
import { getCustomerSession } from "@/server/lib/customerAuth";
import AccountFrame from "./AccountFrame";
import AccountSidebar from "./AccountSidebar";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await getCustomerSession();
  if (!session) redirect("/login?next=/account");

  return (
    <AccountFrame>
      <AccountSidebar />
      <section>{children}</section>
    </AccountFrame>
  );
}