"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart } from "../context/cartContext";
import { placeOrder, validateCoupon } from "@/server/actions/addOrder";
import { motion } from "framer-motion";
import { Loader2, Tag, Check, AlertCircle, CreditCard } from "lucide-react";
import { formatMoney } from "@/server/lib/money";
import CatalogImage from "../components/CatalogImage";

type ShippingSubOption = { id: number; name: string; description: string; price: number };
type ShippingOption = { id: number; name: string; description: string; price: number; subOptions: ShippingSubOption[] };

function getErrMsg(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong.";
}

export default function CheckoutPage() {
  const { cart, clearCart } = useCart();
  useEffect(() => { fetch("/api/customer/me").then((r) => r.ok ? r.json() : null).then((d) => { if (d?.customer?.id) setCustomerId(d.customer.id); }).catch(() => {}); }, []);
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
  });
  const [couponCode, setCouponCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState<{
    text: string;
    ok: boolean;
  } | null>(null);
  const [couponPending, startCouponTransition] = useTransition();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"manual" | "fygaro">("manual");
  const [fygaroEnabled, setFygaroEnabled] = useState(false);
  const [fygaroPending, setFygaroPending] = useState(false);
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [quote, setQuote] = useState<null | { key: string; data: { lines: Array<{ id: number; name: string; color: string; quantity: number; lineTotal: number }>; subtotal: number; discount: number; shipping: number; shippingName: string | null; total: number } }>(null);
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [shippingOptionsLoaded, setShippingOptionsLoaded] = useState(false);
  const [shippingMainId, setShippingMainId] = useState<number | null>(null);
  const [shippingSubId, setShippingSubId] = useState<number | null>(null);
  const [quoteErrorState, setQuoteError] = useState<null | { key: string; message: string }>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    void fetch("/api/shipping-options", { cache: "no-store" })
      .then((response) => response.json())
      .then((result: { options?: ShippingOption[] }) => {
        const options = Array.isArray(result.options) ? result.options : [];
        setShippingOptions(options);
        setShippingMainId(options.length > 0 ? options[0].id : null);
        setShippingSubId(options.length > 0 ? (options[0].subOptions?.[0]?.id ?? null) : null);
      })
      .catch(() => setShippingOptions([]))
      .finally(() => setShippingOptionsLoaded(true));
  }, []);
  useEffect(() => {
    void fetch("/api/fygaro/config", { cache: "no-store" })
      .then((response) => response.json())
      .then((result: { enabled?: boolean }) => {
        const enabled = result.enabled === true;
        setFygaroEnabled(enabled);
        if (enabled) setPaymentMethod("fygaro");
      })
      .catch(() => setFygaroEnabled(false));
  }, []);

  const subtotal = cart.reduce(
    (s, i) => s + i.price * i.quantity,
    0,
  );
  const cartInput = cart.map((item) => ({ id: item.id, quantity: item.quantity, color: item.color }));
  const cartSignature = JSON.stringify(cartInput);
  const selectedMainShipping = shippingOptions.find((option) => option.id === shippingMainId) ?? null;
  const selectedSubShipping = selectedMainShipping?.subOptions.find((option) => option.id === shippingSubId) ?? null;
  const shippingOptionId = selectedMainShipping
    ? selectedMainShipping.subOptions.length > 0
      ? (selectedSubShipping?.id ?? null)
      : selectedMainShipping.id
    : null;
  const selectedShipping = selectedMainShipping
    ? {
        name: selectedSubShipping ? `${selectedMainShipping.name} — ${selectedSubShipping.name}` : selectedMainShipping.name,
        price: selectedSubShipping ? selectedSubShipping.price : selectedMainShipping.price,
      }
    : null;
  const quoteKey = JSON.stringify([cartSignature, couponCode, shippingOptionId]);
  const currentQuote = quote?.key === quoteKey ? quote.data : null;
  const quoteError = quoteErrorState?.key === quoteKey ? quoteErrorState.message : "";

  const cartImage = (id: number, color: string) => cart.find((item) => item.id === id && item.color === color)?.image ?? "";

  const handleFygaroCheckout = async () => {
    if (!formRef.current?.reportValidity()) return;
    if (!fygaroEnabled) { setError("Fygaro checkout is not available until merchant and product approval is confirmed."); return; }
    if (shippingOptions.length > 0 && shippingOptionId === null) { setError("Choose a shipping option."); return; }
    setError("");
    setFygaroPending(true);
    try {
      const checkoutFingerprint = JSON.stringify([cartSignature, form, couponCode, shippingOptionId]);
      const savedAttempt = sessionStorage.getItem("shantymac-fygaro-attempt");
      let requestKey = "";
      try {
        const parsed = savedAttempt ? JSON.parse(savedAttempt) as { fingerprint?: string; requestKey?: string } : null;
        if (parsed?.fingerprint === checkoutFingerprint && parsed.requestKey) requestKey = parsed.requestKey;
      } catch { /* Replace a malformed local retry record. */ }
      if (!requestKey) {
        requestKey = crypto.randomUUID();
        sessionStorage.setItem("shantymac-fygaro-attempt", JSON.stringify({ fingerprint: checkoutFingerprint, requestKey }));
      }
      const response = await fetch("/api/fygaro/create-checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: form.name, customerEmail: form.email, customerPhone: form.phone,
          customerAddress: form.address || undefined, customerId: customerId ?? undefined, couponCode: couponCode || undefined, shippingOptionId: shippingOptionId ?? undefined, requestKey,
          cart: cart.map((item) => ({ id: item.id, quantity: item.quantity, color: item.color })),
        }),
      });
      const result = await response.json();
      if (!response.ok || typeof result.checkoutUrl !== "string") throw new Error(result.error ?? "Unable to start Fygaro checkout.");
      window.location.assign(result.checkoutUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to start secure checkout.");
      setFygaroPending(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    if (!cartSignature || cartSignature === "[]" || !shippingOptionsLoaded) return () => controller.abort();
    void fetch("/api/paypal/quote", {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
      body: JSON.stringify({ cart: JSON.parse(cartSignature), couponCode: couponCode || undefined, shippingOptionId: shippingOptionId ?? undefined, customerId: customerId ?? undefined, customerEmail: form.email || undefined }),
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not calculate your order.");
      setQuote({ key: quoteKey, data: result });
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setQuoteError({ key: quoteKey, message: reason instanceof Error ? reason.message : "Could not calculate your order." });
    });
    return () => controller.abort();
  }, [cartSignature, couponCode, quoteKey, shippingOptionId, shippingOptionsLoaded]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleApplyCoupon = () => {
    if (!couponCode.trim()) return;
    setCouponMsg(null);
    setDiscount(0);
    startCouponTransition(async () => {
      try {
        const result = await validateCoupon(couponCode, subtotal, { customerId: customerId ?? null, customerEmail: form.email });
        setDiscount(result.discount);
        setCouponMsg({
          text: `Coupon applied! You save ${formatMoney(result.discount)}`,
          ok: true,
        });
      } catch (e) {
        setCouponMsg({ text: getErrMsg(e), ok: false });
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (shippingOptions.length > 0 && shippingOptionId === null) { setError(selectedMainShipping ? "Choose a shipping sub-option." : "Choose a shipping option."); return; }
    setError("");
    startTransition(async () => {
      try {
        const { orderIds } = await placeOrder({
          customerName: form.name,
          customerEmail: form.email,
          customerPhone: form.phone,
          customerAddress: form.address || undefined,
          customerId: customerId ?? undefined,
          couponCode: couponCode || undefined,
          shippingOptionId: shippingOptionId ?? undefined,
          paymentMethod: "manual" as const,
          cart: cart.map((i) => ({
            id: i.id,
            name: i.name,
            price: i.price,
            quantity: i.quantity,
            color: i.color,
          })),
        });
        clearCart();
        router.push(
          `/checkout/confirmation?ids=${orderIds.join(",")}&email=${encodeURIComponent(form.email)}`,
        );
      } catch (e) {
        setError(getErrMsg(e));
      }
    });
  };

  return (
    <div className="min-h-screen bg-[var(--cp-bg)] py-28 sm:py-32 px-4 sm:px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-linear-to-br from-[var(--cp-surface-2)] via-[var(--cp-surface)] to-[var(--cp-bg)] blur-3xl" />

      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-12 relative z-10">
        {/* Form */}
        <motion.div
          className="w-full min-w-0 backdrop-blur-xl bg-[var(--cp-card)]/80 border border-[var(--cp-border)]/10 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-xl"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h2 className="text-xl sm:text-2xl font-semibold mb-5 sm:mb-6">Checkout Details</h2>

          <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
            <label htmlFor="checkout-name" className="sr-only">Full name</label>
            <input
              id="checkout-name"
              type="text"
              name="name"
              placeholder="Full Name"
              required
              value={form.name}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-[var(--cp-border)]/10 focus:border-[var(--cp-primary)] focus:ring-1 focus:ring-[var(--cp-primary)] outline-none"
            />
            <label htmlFor="checkout-email" className="sr-only">Email address</label>
            <input
              id="checkout-email"
              type="email"
              name="email"
              placeholder="Email Address"
              required
              value={form.email}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-[var(--cp-border)]/10 focus:border-[var(--cp-primary)] focus:ring-1 focus:ring-[var(--cp-primary)] outline-none"
            />
            <label htmlFor="checkout-phone" className="sr-only">Phone number</label>
            <input
              id="checkout-phone"
              type="tel"
              name="phone"
              placeholder="Phone Number"
              required
              autoComplete="tel"
              minLength={7}
              maxLength={30}
              pattern="[+0-9][0-9\\s().-]{6,28}"
              title="Enter a valid phone number, for example +1 876 555 0123"
              value={form.phone}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-[var(--cp-border)]/10 focus:border-[var(--cp-primary)] focus:ring-1 focus:ring-[var(--cp-primary)] outline-none"
            />
            <label htmlFor="checkout-address" className="sr-only">Shipping address</label>
            <textarea
              id="checkout-address"
              name="address"
              placeholder="Shipping Address"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              rows={3}
              className="w-full px-4 py-3 rounded-lg border border-[var(--cp-border)]/10 focus:border-[var(--cp-primary)] focus:ring-1 focus:ring-[var(--cp-primary)] outline-none resize-y"
            />

            {/* Shipping */}
            <fieldset className="space-y-3">
              <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--cp-text)]/50">Shipping method</legend>
              {!shippingOptionsLoaded ? (
                <p className="text-sm text-[var(--cp-text)]/60">Loading shipping options…</p>
              ) : shippingOptions.length === 0 ? (
                <p className="text-sm text-[var(--cp-text)]/60">Shipping will be confirmed with your order.</p>
              ) : (
                shippingOptions.map((option) => {
                  const selected = shippingMainId === option.id;
                  return (
                    <div key={option.id} className="space-y-2">
                      <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${selected ? "border-[var(--cp-primary)] bg-[var(--cp-surface)]" : "border-[var(--cp-border)]/10 bg-[var(--cp-card)]/60"}`}>
                        <input type="radio" name="shippingOption" value={option.id} required checked={selected} onChange={() => { setShippingMainId(option.id); setShippingSubId(option.subOptions[0]?.id ?? null); }} className="mt-1 shrink-0" />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex items-start justify-between gap-3">
                            <span className="text-sm font-semibold">{option.name}</span>
                            <span className="shrink-0 text-sm font-semibold">{option.subOptions.length > 0 ? "From " + formatMoney(Math.min(...option.subOptions.map((sub) => sub.price))) : option.price === 0 ? "Free" : formatMoney(option.price)}</span>
                          </span>
                          {option.description && <span className="text-sm text-[var(--cp-text)]/60">{option.description}</span>}
                        </span>
                      </label>
                      {selected && option.subOptions.length > 0 && (
                        <div className="ml-6 space-y-2 border-l border-[var(--cp-border)]/15 pl-3">
                          {option.subOptions.map((sub) => (
                            <label key={sub.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition ${shippingSubId === sub.id ? "border-[var(--cp-primary)] bg-[var(--cp-surface)]" : "border-[var(--cp-border)]/10 bg-[var(--cp-card)]/60"}`}>
                              <input type="radio" name="shippingSubOption" value={sub.id} required checked={shippingSubId === sub.id} onChange={() => setShippingSubId(sub.id)} className="mt-1 shrink-0" />
                              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span className="flex items-start justify-between gap-3">
                                  <span className="text-sm font-medium">{sub.name}</span>
                                  <span className="shrink-0 text-sm font-semibold">{sub.price === 0 ? "Free" : formatMoney(sub.price)}</span>
                                </span>
                                {sub.description && <span className="text-xs text-[var(--cp-text)]/60">{sub.description}</span>}
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </fieldset>

            {/* Coupon */}
            <div className="rounded-xl border border-[var(--cp-border)]/10 bg-[var(--cp-card)]/60 p-4 space-y-2">
              <label htmlFor="checkout-coupon" className="text-xs font-semibold uppercase tracking-wide text-[var(--cp-text)]/50 flex items-center gap-1">
                <Tag size={13} /> Discount Code
              </label>
              <div className="flex gap-2">
                <input
                  id="checkout-coupon"
                  type="text"
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase());
                    setCouponMsg(null);
                    setDiscount(0);
                  }}
                  placeholder="ENTER CODE"
                  className="min-w-0 flex-1 px-4 py-2.5 rounded-lg border border-[var(--cp-border)]/10 font-mono text-sm uppercase focus:border-[var(--cp-primary)] focus:ring-1 focus:ring-[var(--cp-primary)] outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={couponPending || !couponCode.trim()}
                  className="shrink-0 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition disabled:opacity-50"
                >
                  {couponPending ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    "Apply"
                  )}
                </button>
              </div>
              {couponMsg && (
                <p
                  className={`text-xs font-medium flex items-center gap-1 ${couponMsg.ok ? "text-green-600" : "text-red-500"}`}
                >
                  {couponMsg.ok ? (
                    <Check size={13} />
                  ) : (
                    <AlertCircle size={13} />
                  )}
                  {couponMsg.text}
                </p>
              )}
            </div>

            <fieldset className="space-y-3">
              <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--cp-text)]/50">Payment method</legend>
              <label className={`flex items-start gap-3 rounded-xl border p-4 transition ${fygaroEnabled ? "cursor-pointer" : "cursor-not-allowed opacity-60"} ${paymentMethod === "fygaro" ? "border-[var(--cp-primary)] bg-[var(--cp-surface)]" : "border-[var(--cp-border)]/10 bg-[var(--cp-card)]/60"}`}>
                <input type="radio" name="paymentMethod" value="fygaro" disabled={!fygaroEnabled} checked={paymentMethod === "fygaro"} onChange={() => setPaymentMethod("fygaro")} className="mt-1 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-center gap-2 text-sm font-semibold"><CreditCard size={16} className="shrink-0" /> Debit / Credit Card (Fygaro)</span>
                  <span className="text-sm text-[var(--cp-text)]/60">{fygaroEnabled ? "Pay securely with your debit or credit card" : "Unavailable pending merchant approval"}</span>
                </span>
              </label>
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${paymentMethod === "manual" ? "border-[var(--cp-primary)] bg-[var(--cp-surface)]" : "border-[var(--cp-border)]/10 bg-[var(--cp-card)]/60"}`}>
                <input type="radio" name="paymentMethod" value="manual" checked={paymentMethod === "manual"} onChange={() => setPaymentMethod("manual")} className="mt-1 shrink-0" />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm font-semibold">Request order</span>
                  <span className="text-sm text-[var(--cp-text)]/60">Arrange payment after review</span>
                </span>
              </label>
            </fieldset>

            <p className="text-xs leading-5 text-[var(--cp-text)]/55">
              Shipping is added from the option you select. Taxes are not calculated here. Review our <Link className="underline underline-offset-2" href="/shipping">shipping and returns information</Link> and <Link className="underline underline-offset-2" href="/terms">terms</Link>; final charges are confirmed before payment.
            </p>

            <div className="rounded-xl border border-[var(--cp-primary)]/20 bg-[var(--cp-surface-2)]/70 p-4 text-sm">
              <p className="flex items-start gap-2 font-medium text-[var(--cp-text)]">
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-[var(--cp-primary)]" />
                <span>Please note: a representative will reach out to you once your order is confirmed.</span>
              </p>
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-500 flex items-start gap-2 break-words">
                <AlertCircle size={15} className="mt-0.5 shrink-0" /> <span className="min-w-0">{error}</span>
              </p>
            )}

            {paymentMethod === "manual" && <motion.button
              whileTap={{ scale: 0.96 }}
              whileHover={{ scale: 1.03 }}
              type="submit"
              disabled={isPending || cart.length === 0}
              className="w-full bg-linear-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] text-white py-3 rounded-lg shadow-md hover:shadow-[var(--cp-primary)]/30 transition disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {isPending && <Loader2 size={16} className="animate-spin" />}
              {isPending ? "Placing order…" : "Complete Order"}
            </motion.button>}
            {paymentMethod === "fygaro" && <div className="space-y-2">
              <motion.button type="button" onClick={handleFygaroCheckout} disabled={!fygaroEnabled || fygaroPending || cart.length === 0} whileTap={{ scale: 0.97 }} className="w-full rounded-lg bg-linear-to-r from-[var(--cp-cta-from)] to-[var(--cp-cta-to)] px-4 py-3 text-white shadow-md disabled:opacity-60">
                {fygaroPending ? "Preparing secure checkout…" : "Pay with card"}
              </motion.button>
              <p className="text-xs text-center text-[var(--cp-text)]/50">Payment is completed on Fygaro’s secure hosted checkout. The order is confirmed after its signed payment notification is verified.</p>
            </div>}
            {paymentMethod === "manual" && <p className="text-xs text-[var(--cp-text)]/50 text-center mt-2">Order requests are reviewed before payment is arranged.</p>}
          </form>
        </motion.div>

        {/* Order Summary */}
        <motion.div
          className="w-full min-w-0 bg-[var(--cp-card)] border border-[var(--cp-border)] rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-md"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h2 className="text-xl sm:text-2xl font-semibold mb-5 sm:mb-6">Your Order</h2>

          {cart.length === 0 ? (
            <p className="text-[var(--cp-text)]/60">Your cart is empty.</p>
          ) : (
            <div className="space-y-4">
              {(currentQuote?.lines ?? cart.map((item) => ({ ...item, lineTotal: item.price * item.quantity }))).map((item, index) => {
                const image = cartImage(item.id, item.color);
                return (
                  <div key={`${item.id}:${item.color}:${index}`} className="flex items-start justify-between gap-3 text-sm">
                    <div className="flex min-w-0 items-center gap-3">
                      {image ? (
                        <CatalogImage
                          src={image}
                          alt={`${item.name}${item.color ? ` (${item.color})` : ""}`}
                          width={48}
                          height={48}
                          className="h-12 w-12 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="h-12 w-12 shrink-0 rounded-lg bg-[var(--cp-surface-2)]" aria-hidden="true" />
                      )}
                      <span className="min-w-0 break-words">
                        {item.name}{item.color ? ` (${item.color})` : ""} × {item.quantity}
                      </span>
                    </div>
                    <span className="shrink-0">
                      {formatMoney(item.lineTotal)}
                    </span>
                  </div>
                );
              })}
              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between text-sm text-[var(--cp-text)]/60">
                  <span>Subtotal</span>
                  <span>{formatMoney(currentQuote?.subtotal ?? subtotal)}</span>
                </div>
                {(currentQuote?.discount ?? discount) > 0 && (
                  <div className="flex justify-between text-sm text-green-600 font-medium">
                    <span>Discount</span>
                    <span>−{formatMoney(currentQuote?.discount ?? discount)}</span>
                  </div>
                )}
                {(selectedShipping || (currentQuote && currentQuote.shipping > 0)) && (
                  <div className="flex justify-between gap-3 text-sm text-[var(--cp-text)]/60">
                    <span className="min-w-0 break-words">
                      Shipping{currentQuote?.shippingName ? ` (${currentQuote.shippingName})` : selectedShipping ? ` (${selectedShipping.name})` : ""}
                    </span>
                    <span className="shrink-0">
                      {(currentQuote?.shipping ?? selectedShipping?.price ?? 0) === 0 ? "Free" : formatMoney(currentQuote?.shipping ?? selectedShipping?.price ?? 0)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-3 font-semibold text-lg">
                  <span>Total</span>
                  <span className="text-right">{currentQuote ? formatMoney(currentQuote.total) : quoteError || "Updating…"}</span>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
