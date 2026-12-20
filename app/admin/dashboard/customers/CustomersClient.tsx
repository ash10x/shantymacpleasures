"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCustomerStatus } from "@/server/actions/adminCustomers";
import type { getCustomers } from "@/server/actions/adminCustomers";

type CustomerRow = Awaited<ReturnType<typeof getCustomers>>[number];
import { formatMoney } from "@/server/lib/money";
import Link from "next/link";

export default function CustomersClient({ customers }: { customers: CustomerRow[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div><h1 className="admin-page-title">Customers</h1><p className="admin-page-copy">{customers.length} total</p></div>
        <form onSubmit={(e) => { e.preventDefault(); router.push(`/admin/dashboard/customers?q=${encodeURIComponent(q)}`); }} className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="admin-input" />
          <button type="submit" className="admin-btn">Search</button>
        </form>
      </div>
      <div className="admin-panel overflow-hidden">
        <table className="admin-table admin-table-compact">
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Registered</th><th>Verified</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td>{c.firstName} {c.lastName}</td>
                <td className="text-xs">{c.email}</td>
                <td className="text-xs">{c.phoneNumber || "—"}</td>
                <td className="text-xs">{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "—"}</td>
                <td className="text-xs">{c.emailVerifiedAt ? "Yes" : "No"}</td>
                <td>
                  <select value={c.accountStatus} onChange={(e) => startTransition(async () => { await updateCustomerStatus(c.id, e.target.value); router.refresh(); })} className="admin-select">
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </td>
                <td><Link href={`/admin/dashboard/customers/${c.id}`} className="text-xs text-[var(--cp-primary)] underline">View</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
