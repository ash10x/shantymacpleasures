"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatus, deleteOrder } from "@/server/actions/adminOrders";
import { getShipmentsForOrder, createShipment, updateShipment, addTrackingEvent, deleteShipment } from "@/server/actions/adminTracking";
import type { ShipmentInput } from "@/server/actions/adminTracking";
import type { getShipmentsForOrder as GetShipmentsForOrder } from "@/server/actions/adminTracking";

type ShipmentRow = Awaited<ReturnType<typeof GetShipmentsForOrder>>[number];
type ShipmentEventRow = ShipmentRow["events"][number];
type ShipmentPatch = Partial<ShipmentInput> & { customerVisibleMessage?: string; notifyCustomer?: boolean };
import { ShoppingCart, ChevronDown, Trash2, Check, X, Loader2, Package, Truck } from "lucide-react";
import { formatMoney } from "@/server/lib/money";

type Order = {
  id: number;
  orderNumber: string;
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
  const [trackingOrderId, setTrackingOrderId] = useState<number | null>(null);
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [loadingShipments, setLoadingShipments] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [newShipment, setNewShipment] = useState({ carrierName: "", trackingNumber: "", trackingUrl: "", shipmentStatus: "pending", shippedAt: "", estimatedDeliveryAt: "", deliveredAt: "", internalNotes: "", customerVisibleMessage: "", notifyCustomer: false });
  const [editingShipmentId, setEditingShipmentId] = useState<number | null>(null);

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

  const openTracking = async (id: number) => {
    setTrackingOrderId(id);
    setTrackingError("");
    setLoadingShipments(true);
    try {
      const rows = await getShipmentsForOrder(id);
      setShipments(rows);
    } catch (e) {
      setTrackingError(getErrorMessage(e));
    } finally {
      setLoadingShipments(false);
    }
  };

  const closeTracking = () => {
    setTrackingOrderId(null);
    setShipments([]);
    setEditingShipmentId(null);
  };

  const handleCreateShipment = () => {
    if (trackingOrderId === null) return;
    setTrackingError("");
    startTransition(async () => {
      try {
        await createShipment({ orderId: trackingOrderId, ...newShipment });
        const rows = await getShipmentsForOrder(trackingOrderId);
        setShipments(rows);
        setNewShipment({ carrierName: "", trackingNumber: "", trackingUrl: "", shipmentStatus: "pending", shippedAt: "", estimatedDeliveryAt: "", deliveredAt: "", internalNotes: "", customerVisibleMessage: "", notifyCustomer: false });
      } catch (e) {
        setTrackingError(getErrorMessage(e));
      }
    });
  };

  const handleUpdateShipment = (shipmentId: number, patch: ShipmentPatch) => {
    setTrackingError("");
    startTransition(async () => {
      try {
        await updateShipment(shipmentId, patch);
        if (trackingOrderId !== null) {
          const rows = await getShipmentsForOrder(trackingOrderId);
          setShipments(rows);
        }
        setEditingShipmentId(null);
      } catch (e) {
        setTrackingError(getErrorMessage(e));
      }
    });
  };

  const handleDeleteShipment = (shipmentId: number) => {
    setTrackingError("");
    startTransition(async () => {
      try {
        await deleteShipment(shipmentId);
        if (trackingOrderId !== null) {
          const rows = await getShipmentsForOrder(trackingOrderId);
          setShipments(rows);
        }
      } catch (e) {
        setTrackingError(getErrorMessage(e));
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
                    <td className="font-mono text-xs text-slate-400">#{order.orderNumber ?? order.id}</td>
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
                      <div className="flex items-center gap-1">
                        <button onClick={() => openTracking(order.id)} aria-label="Manage tracking" className="rounded-lg p-1.5 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600" title="Tracking">
                          <Package size={14} />
                        </button>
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
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {trackingOrderId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Shipment & Tracking — Order #{trackingOrderId}</h2>
              <button onClick={closeTracking} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
            </div>
            {trackingError && <div className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-600">{trackingError}</div>}
            {loadingShipments ? (
              <p className="mt-4 text-sm text-slate-500">Loading…</p>
            ) : (
              <div className="mt-4 space-y-6">
                {shipments.length === 0 && <p className="text-sm text-slate-500">No shipments yet.</p>}
                {shipments.map((sh: ShipmentRow) => (
                  <div key={sh.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-medium">Shipment #{sh.id}</p>
                      <button onClick={() => handleDeleteShipment(sh.id)} className="text-xs text-red-500 hover:underline">Delete</button>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 text-sm">
                      <input defaultValue={sh.carrierName} placeholder="Carrier" className="rounded-lg border border-slate-200 px-3 py-2" onBlur={(e) => handleUpdateShipment(sh.id, { carrierName: e.target.value })} />
                      <input defaultValue={sh.trackingNumber} placeholder="Tracking number" className="rounded-lg border border-slate-200 px-3 py-2" onBlur={(e) => handleUpdateShipment(sh.id, { trackingNumber: e.target.value })} />
                      <input defaultValue={sh.trackingUrl} placeholder="Tracking URL" className="rounded-lg border border-slate-200 px-3 py-2 sm:col-span-2" onBlur={(e) => handleUpdateShipment(sh.id, { trackingUrl: e.target.value })} />
                      <select defaultValue={sh.shipmentStatus} className="rounded-lg border border-slate-200 px-3 py-2" onChange={(e) => handleUpdateShipment(sh.id, { shipmentStatus: e.target.value, customerVisibleMessage: `Status updated to ${e.target.value}` })}>
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="packaged">Packaged</option>
                        <option value="shipped">Shipped</option>
                        <option value="in_transit">In Transit</option>
                        <option value="out_for_delivery">Out for Delivery</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="returned_to_sender">Returned to Sender</option>
                      </select>
                      <input type="datetime-local" defaultValue={sh.estimatedDeliveryAt ? new Date(sh.estimatedDeliveryAt).toISOString().slice(0,16) : ""} className="rounded-lg border border-slate-200 px-3 py-2" onBlur={(e) => handleUpdateShipment(sh.id, { estimatedDeliveryAt: e.target.value || null })} placeholder="Estimated delivery" />
                    </div>
                    <div className="mt-3">
                      <p className="text-xs font-semibold text-slate-500">Add tracking event</p>
                      <div className="mt-1 flex gap-2">
                        <input id={`evt-${sh.id}`} placeholder="Status (e.g. in_transit)" className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                        <input id={`evtd-${sh.id}`} placeholder="Description" className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                        <button onClick={async () => {
                          const s = (document.getElementById(`evt-${sh.id}`) as HTMLInputElement)?.value;
                          const d = (document.getElementById(`evtd-${sh.id}`) as HTMLInputElement)?.value;
                          if (!s) return;
                          await addTrackingEvent(sh.id, { status: s, description: d });
                          if (trackingOrderId !== null) setShipments(await getShipmentsForOrder(trackingOrderId));
                        }} className="rounded-lg bg-[var(--cp-primary)] px-3 py-2 text-sm text-white">Add</button>
                      </div>
                    </div>
                    {sh.events?.length > 0 && (
                      <ul className="mt-3 space-y-1 text-xs text-slate-500">
                        {sh.events.map((ev: ShipmentEventRow) => (
                          <li key={ev.id}>{ev.status} — {ev.description} ({ev.eventTimestamp ? new Date(ev.eventTimestamp).toLocaleString() : ""})</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}

                <div className="rounded-xl border border-dashed border-slate-300 p-4">
                  <p className="font-medium">Add new shipment</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 text-sm">
                    <input value={newShipment.carrierName} onChange={(e) => setNewShipment({ ...newShipment, carrierName: e.target.value })} placeholder="Carrier" className="rounded-lg border border-slate-200 px-3 py-2" />
                    <input value={newShipment.trackingNumber} onChange={(e) => setNewShipment({ ...newShipment, trackingNumber: e.target.value })} placeholder="Tracking number" className="rounded-lg border border-slate-200 px-3 py-2" />
                    <input value={newShipment.trackingUrl} onChange={(e) => setNewShipment({ ...newShipment, trackingUrl: e.target.value })} placeholder="Tracking URL" className="rounded-lg border border-slate-200 px-3 py-2 sm:col-span-2" />
                    <select value={newShipment.shipmentStatus} onChange={(e) => setNewShipment({ ...newShipment, shipmentStatus: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2">
                      <option value="pending">Pending</option>
                      <option value="processing">Processing</option>
                      <option value="packaged">Packaged</option>
                      <option value="shipped">Shipped</option>
                      <option value="in_transit">In Transit</option>
                      <option value="out_for_delivery">Out for Delivery</option>
                      <option value="delivered">Delivered</option>
                    </select>
                    <input type="datetime-local" value={newShipment.estimatedDeliveryAt} onChange={(e) => setNewShipment({ ...newShipment, estimatedDeliveryAt: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
                    <textarea value={newShipment.internalNotes} onChange={(e) => setNewShipment({ ...newShipment, internalNotes: e.target.value })} placeholder="Internal notes" className="rounded-lg border border-slate-200 px-3 py-2 sm:col-span-2" />
                    <input value={newShipment.customerVisibleMessage} onChange={(e) => setNewShipment({ ...newShipment, customerVisibleMessage: e.target.value })} placeholder="Customer-visible message" className="rounded-lg border border-slate-200 px-3 py-2 sm:col-span-2" />
                    <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={newShipment.notifyCustomer} onChange={(e) => setNewShipment({ ...newShipment, notifyCustomer: e.target.checked })} /> Notify customer</label>
                  </div>
                  <button onClick={handleCreateShipment} disabled={isPending} className="mt-3 rounded-lg bg-[var(--cp-primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Create Shipment</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
