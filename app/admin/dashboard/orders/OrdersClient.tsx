"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatus, deleteOrder } from "@/server/actions/adminOrders";
import { ShoppingCart, ChevronDown, Trash2, Check, X, Loader2 } from "lucide-react";
import { formatMoney } from "@/server/lib/money";

type Order = {
  id: number;
  productId: number;
  productColor: string;
  quantity: number;
  totalPrice: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  customerAddress: string | null;
  customerCity: string | null;
  couponCode: string | null;
  discountAmount: number;
  shippingOptionName: string | null;
  shippingCost: number;
  status: string;
  paymentMethod: string | null;
  paypalOrderId: string | null;
  paypalCaptureId: string | null;
  fygaroReference: string | null;
  fygaroPaymentReference: string | null;
  fygaroTransactionId: string | null;
  fygaroAuthCode: string | null;
  paymentStatus: string | null;
  paymentAmount: number | null;
  paymentCurrency: string | null;
  paymentDate: Date | null;
  createdAt: Date | null;
};

const STATUSES = ["pending", "inventory_review", "processing", "shipped", "delivered", "cancelled"] as const;
const NEXT_STATUSES: Record<string, readonly string[]> = {
  pending: ["processing", "cancelled"],
  inventory_review: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const STATUS_COLORS: Record<string, string> = {
  pending:    "bg-amber-100 text-amber-700",
  processing: "bg-blue-100 text-blue-700",
  shipped:    "bg-purple-100 text-purple-700",
  delivered:  "bg-green-100 text-green-700",
  cancelled:  "bg-slate-100 text-slate-500",
};

function getErrorMessage(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong.";
}

export default function OrdersClient({ orders }: { orders: Order[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const handleDelete = (id: number) => {
    if (deleteId !== id) { setDeleteId(id); return; }
    setError("");
    startTransition(async () => {
      try {
        await deleteOrder(id);
        setDeleteId(null);
        router.refresh();
      } catch (e) {
        setError(getErrorMessage(e));
        setDeleteId(null);
      }
    });
  };

  const handleStatus = (id: number, status: string) => {
    setError("");
    startTransition(async () => {
      try {
        await updateOrderStatus(id, status);
        router.refresh();
      } catch (e) {
        setError(getErrorMessage(e));
      }
    });
  };

  const visible = orders.filter((order) =>
    (filter === "all" || order.status === filter) &&
    (paymentFilter === "all" || (paymentFilter === "paid" ? order.paymentStatus === "paid" : order.paymentMethod === paymentFilter)),
  );

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Orders</h1>
          <p className="admin-page-copy">{orders.length} total orders</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="admin-select"
          >
            <option value="all">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
          <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} className="admin-select" aria-label="Filter payments">
            <option value="all">All payments</option>
            <option value="paid">Paid</option>
            <option value="fygaro">Fygaro</option>
            <option value="manual">Manual</option>
          </select>
        </div>
      </div>

      {error && <div className="admin-banner-error">{error}</div>}

      <div className="admin-panel overflow-hidden">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-slate-400">
            <ShoppingCart size={32} strokeWidth={1.5} />
            <p className="text-sm">No orders yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table admin-table-compact">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Product ID</th>
                  <th>Color</th>
                  <th>Qty</th>
                  <th>Total</th>
                  <th>Coupon</th>
                  <th>Shipping</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((order) => (
                  <tr key={order.id}>
                    <td className="font-mono text-xs text-slate-400">#{order.id}</td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "—"}
                    </td>
                    <td>
                      <p className="font-medium text-slate-800">{order.customerName}</p>
                      <p className="text-xs text-slate-400">{order.customerEmail}</p>
                      {order.customerPhone && (
                        <p className="text-xs text-slate-400">{order.customerPhone}</p>
                      )}
                      {!order.customerPhone && order.customerCity && (
                        <p className="text-xs text-slate-400">{order.customerCity}</p>
                      )}
                    </td>
                    <td className="font-mono text-xs">{order.productId}</td>
                    <td>{order.productColor || <span className="text-slate-400">—</span>}</td>
                    <td>{order.quantity}</td>
                    <td className="font-semibold text-slate-800">
                      {formatMoney(order.totalPrice)}
                      {order.discountAmount > 0 && (
                        <span className="ml-1 text-xs text-green-600">
                          −{formatMoney(order.discountAmount)}
                        </span>
                      )}
                    </td>
                    <td>
                      {order.couponCode
                        ? <span className="admin-badge admin-badge-purple">{order.couponCode}</span>
                        : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="text-xs">
                      {order.shippingOptionName ? (
                        <>
                          <p className="font-medium text-slate-700">{order.shippingOptionName}</p>
                          <p className="text-slate-500">{order.shippingCost > 0 ? formatMoney(order.shippingCost) : "Free"}</p>
                        </>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="min-w-44 text-xs">
                      <p className="font-medium capitalize">{order.paymentMethod === "paypal" ? "PayPal (disabled)" : order.paymentMethod === "fygaro" ? "Fygaro" : "Manual"}</p>
                      <p className="capitalize text-slate-500">{order.paymentStatus ?? "Unknown (legacy)"}</p>
                      {order.paymentAmount !== null && <p>{formatMoney(order.paymentAmount)} {order.paymentCurrency}</p>}
                      {order.paymentDate && <p className="text-slate-500">Paid {new Date(order.paymentDate).toLocaleString()}</p>}
                      {order.paypalOrderId && <p className="break-all font-mono text-[10px] text-slate-400">Order: {order.paypalOrderId}</p>}
                      {order.paypalCaptureId && <p className="break-all font-mono text-[10px] text-slate-400">Capture: {order.paypalCaptureId}</p>}
                      {order.fygaroReference && <p className="break-all font-mono text-[10px] text-slate-400">Reference: {order.fygaroReference}</p>}
                      {order.fygaroPaymentReference && <p className="break-all font-mono text-[10px] text-slate-400">Fygaro reference: {order.fygaroPaymentReference}</p>}
                      {order.fygaroTransactionId && <p className="break-all font-mono text-[10px] text-slate-400">Fygaro transaction: {order.fygaroTransactionId}</p>}
                      {order.fygaroAuthCode && <p className="break-all font-mono text-[10px] text-slate-400">Auth: {order.fygaroAuthCode}</p>}
                    </td>
                    <td>
                      <div className="relative inline-flex items-center gap-1">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_COLORS[order.status] ?? "bg-slate-100 text-slate-600"}`}>
                          {order.status}
                        </span>
                        <div className="relative">
                          <select
                            disabled={isPending}
                            value={order.status}
                            onChange={(e) => handleStatus(order.id, e.target.value)}
                            className="absolute inset-0 w-full cursor-pointer opacity-0"
                            aria-label="Change status"
                          >
                            {[order.status, ...(NEXT_STATUSES[order.status] ?? [])].map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          <ChevronDown size={13} className="text-slate-400" />
                        </div>
                      </div>
                    </td>
                    <td>
                      {deleteId === order.id ? (
                        <div className="flex items-center gap-1">
                          <button onClick={() => handleDelete(order.id)} disabled={isPending} aria-label="Confirm delete order" className="rounded-lg p-1.5 text-red-500 transition hover:bg-red-50">
                            {isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                          </button>
                          <button onClick={() => setDeleteId(null)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <button onClick={() => setDeleteId(order.id)} aria-label="Delete order" className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-500">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
