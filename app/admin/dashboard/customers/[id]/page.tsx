import { getCustomerDetail } from "@/server/actions/adminCustomers";
import type { getCustomerDetail as GetCustomerDetail } from "@/server/actions/adminCustomers";

type CustomerDetail = Awaited<ReturnType<typeof GetCustomerDetail>>;
type OrderRow = CustomerDetail["orders"][number];
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { customer, orders } = await getCustomerDetail(Number(id));
  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div><h1 className="admin-page-title">{customer.firstName} {customer.lastName}</h1><p className="admin-page-copy">{customer.email}</p></div>
        <Link href="/admin/dashboard/customers" className="admin-btn">Back</Link>
      </div>
      <div className="admin-panel p-6 space-y-2 text-sm">
        <p>Phone: {customer.phoneNumber || "—"}</p>
        <p>Status: {customer.accountStatus}</p>
        <p>Verified: {customer.emailVerifiedAt ? "Yes" : "No"}</p>
        <p>Registered: {customer.createdAt ? new Date(customer.createdAt).toLocaleString() : "—"}</p>
        <p>Total orders: {orders.length}</p>
      </div>
      <div className="admin-panel p-6">
        <h2 className="font-semibold mb-3">Orders</h2>
        <ul className="space-y-2 text-sm">
          {orders.map((o: OrderRow) => (
            <li key={o.id} className="flex justify-between">
              <span>#{o.id} · {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}</span>
              <span>{formatMoney(o.totalPrice)} · {o.status}</span>
            </li>
          ))}
          {orders.length === 0 && <li className="text-slate-400">No orders.</li>}
        </ul>
      </div>
    </div>
  );
}
