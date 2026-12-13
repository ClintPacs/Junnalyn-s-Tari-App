"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Info,
  PackageCheck,
  PackageSearch,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { SellerContactButtons } from "@/components/order/SellerContactButtons";
import {
  FULFILLMENT_METHOD_LABELS,
  formatPhp,
  ORDER_STATUS_LABELS,
} from "@/lib/domain/tagalog";
import {
  loadRecentOrders,
  removeRecentOrder,
  saveRecentOrder,
  type RecentOrderEntry,
} from "@/lib/orders/recent-orders";
import type {
  OrderStatus,
  PaymentStatus,
  PublicStoreSettings,
  TrackedOrderDTO,
} from "@/types/store";

function formatManilaDate(isoString: string): string {
  if (!isoString) {
    return "-";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function getProgressStepIndex(status: OrderStatus): number {
  switch (status) {
    case "new":
      return 0;
    case "confirmed":
      return 1;
    case "crafting":
      return 2;
    case "ready_for_pickup":
    case "shipped":
      return 3;
    case "completed":
      return 4;
    case "cancelled":
    default:
      return -1;
  }
}

function getPaymentBadgeClasses(status: PaymentStatus): string {
  switch (status) {
    case "paid":
    case "deposit_verified":
      return "bg-[var(--color-success)] text-[var(--color-on-success)]";
    case "pending_qr_verification":
      return "bg-[var(--color-gold)] text-[var(--color-on-warning)]";
    case "reupload_requested":
      return "bg-[var(--color-destructive)] text-[var(--color-on-destructive)]";
    case "unpaid":
    default:
      return "bg-[var(--color-secondary)] text-[var(--color-on-secondary)]";
  }
}

export function OrderTracker({
  initialCode = "",
  settings,
}: {
  initialCode?: string;
  settings: PublicStoreSettings;
}) {
  const [orderCode, setOrderCode] = useState(() =>
    initialCode.trim().toUpperCase()
  );
  const [last4, setLast4] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrderDTO | null>(
    null
  );
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [recentOrders, setRecentOrders] = useState<RecentOrderEntry[]>([]);
  const last4InputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setRecentOrders(loadRecentOrders());
  }, []);

  const handleSelectRecentOrder = (entry: RecentOrderEntry) => {
    setOrderCode(entry.orderCode);
    setError(null);
    last4InputRef.current?.focus();
  };

  const handleRemoveRecentOrder = (codeToRemove: string) => {
    const updated = removeRecentOrder(codeToRemove);
    setRecentOrders(updated);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const normalizedCode = orderCode.trim().toUpperCase();
    const trimmedLast4 = last4.trim();

    if (normalizedCode.length < 4) {
      setError("Ilagay ang iyong Order Code (hal. GG-2612-AB12).");
      return;
    }

    if (!/^\d{4}$/.test(trimmedLast4)) {
      setError(
        "Ilagay ang huling 4 na numero ng iyong mobile number (hal. 4567)."
      );
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/track", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderCode: normalizedCode,
          last4: trimmedLast4,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (TrackedOrderDTO & { error?: undefined })
        | { error?: string }
        | null;

      if (!response.ok || !payload || "error" in payload) {
        setTrackedOrder(null);
        setError(
          (payload && "error" in payload ? payload.error : undefined) ??
            "Hindi mahanap ang order. Paki-check ang Order Code at huling 4 na numero ng iyong mobile."
        );
        return;
      }

      const dto = payload as TrackedOrderDTO;
      setOrderCode(normalizedCode);
      setTrackedOrder(dto);
      setRecentOrders(
        saveRecentOrder({
          orderCode: dto.order_code,
          buyerName: dto.buyer_name,
          createdAt: dto.created_at,
          fulfillmentMethod: dto.fulfillment_method,
          statusLabel: dto.status_label,
          finalTotal: dto.final_total,
        })
      );
    } catch {
      setError(
        "Nagkaroon ng problema sa koneksyon habang hinahanap ang order. Pakisubukan muli."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyTrackingNumber = async (trackingNumber: string) => {
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopiedTracking(true);
      window.setTimeout(() => setCopiedTracking(false), 2500);
    } catch {
      // Clipboard may be unavailable; tracking number stays cleanly readable.
    }
  };

  const progressSteps = trackedOrder
    ? [
        { key: "new", label: "Bago" },
        { key: "confirmed", label: "Nakumpirma" },
        { key: "crafting", label: "Ginagawa" },
        {
          key: "ready_or_shipped",
          label:
            trackedOrder.fulfillment_method === "cop"
              ? "Sa LBC Branch (COP)"
              : "Ipinadala (LBC)",
        },
        { key: "completed", label: "Kumpleto" },
      ]
    : [];

  const activeStepIndex = trackedOrder
    ? getProgressStepIndex(trackedOrder.status)
    : -1;

  const isCancelled = trackedOrder?.status === "cancelled";
  const isCompleted = trackedOrder?.status === "completed";

  const isAwaitingQuote = Boolean(
    trackedOrder &&
      !isCancelled &&
      trackedOrder.payment_mode === "for_quote_pending" &&
      trackedOrder.items_subtotal === null
  );

  const isQuoteAwaitingPayment = Boolean(
    trackedOrder &&
      !isCancelled &&
      !isCompleted &&
      trackedOrder.payment_mode === "for_quote_pending" &&
      trackedOrder.items_subtotal !== null &&
      trackedOrder.payment_status === "unpaid"
  );

  const isReuploadRequested = Boolean(
    trackedOrder &&
      !isCancelled &&
      trackedOrder.payment_status === "reupload_requested"
  );

  const highlightFollowUp = Boolean(
    isReuploadRequested || isQuoteAwaitingPayment
  );

  const followUpSmsText = trackedOrder
    ? isReuploadRequested
      ? `Magandang araw po! Ise-send ko po ulit ang screenshot ng receipt para sa order ${trackedOrder.order_code}.`
      : isQuoteAwaitingPayment
        ? `Magandang araw po! Nakita ko na ang quote para sa order ${trackedOrder.order_code}. Magtatanong o magse-send po ng bayad.`
        : `Magandang araw po! Follow-up po para sa order ${trackedOrder.order_code}.`
    : "Magandang araw po! Magtatanong po tungkol sa aking order.";

  return (
    <div className="space-y-6">
      {/* Recent Orders Shortcut Card (zero PII) */}
      {recentOrders.length > 0 ? (
        <section
          aria-label="Mga Kamakailang Order Mo"
          className="space-y-3 rounded-2xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-4 sm:p-5"
        >
          <div className="flex items-start gap-2.5">
            <Clock
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-gold)]"
              aria-hidden={true}
            />
            <div>
              <h2 className="text-lg font-bold text-[var(--color-foreground)]">
                Mga Kamakailang Order Mo
              </h2>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                I-tap ang Order Code para mapunan agad, tapos ilagay ang huling
                4 na numero ng iyong mobile.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {recentOrders.map((entry) => {
              const isSelected = orderCode === entry.orderCode;
              return (
                <div
                  key={entry.orderCode}
                  className={`inline-flex items-stretch overflow-hidden rounded-xl border-2 bg-[var(--color-card)] ${
                    isSelected
                      ? "border-[var(--color-accent)]"
                      : "border-[var(--color-border)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectRecentOrder(entry)}
                    className="flex min-h-[48px] flex-col items-start justify-center px-3.5 py-2 text-left transition-colors hover:bg-[var(--color-muted)]"
                  >
                    <span className="text-base font-bold tracking-wide text-[var(--color-foreground)] tabular-nums">
                      {entry.orderCode}
                    </span>
                    <span className="text-xs font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                      {entry.fulfillmentMethod === "cop" ? "LBC COP" : "LBC COD"}
                      {entry.finalTotal !== null
                        ? ` • ${formatPhp(entry.finalTotal)}`
                        : ""}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveRecentOrder(entry.orderCode)}
                    aria-label={`Alisin ang ${entry.orderCode} sa listahan`}
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center border-l border-[var(--color-border)] text-[var(--color-muted-foreground)] transition-colors hover:bg-[#FEF2F2] hover:text-[var(--color-destructive)]"
                  >
                    <X className="h-4 w-4" aria-hidden={true} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Lookup Form Card */}
      <section className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-7">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="track-order-code"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Order Code
              </label>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Halimbawa: GG-2612-AB12
              </p>
              <input
                id="track-order-code"
                name="orderCode"
                type="text"
                autoCapitalize="characters"
                required
                value={orderCode}
                onChange={(event) => {
                  setOrderCode(event.target.value.toUpperCase());
                  setError(null);
                }}
                placeholder="GG-2612-AB12"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold tracking-wide text-[var(--color-foreground)] tabular-nums placeholder:font-normal placeholder:text-[#78716C]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="track-phone-last4"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Huling 4 na Numero ng Mobile
              </label>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Halimbawa: kung 0917 123 4567, ilagay ang 4567
              </p>
              <input
                ref={last4InputRef}
                id="track-phone-last4"
                name="last4"
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                value={last4}
                onChange={(event) => {
                  const digits = event.target.value
                    .replace(/\D+/g, "")
                    .slice(0, 4);
                  setLast4(digits);
                  setError(null);
                }}
                placeholder="4567"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold tracking-widest text-[var(--color-foreground)] tabular-nums placeholder:font-normal placeholder:tracking-normal placeholder:text-[#78716C]"
              />
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-4 text-base font-semibold text-[var(--color-destructive)]"
            >
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden={true}
              />
              <span>{error}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-[var(--color-primary)] px-6 text-lg font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            <PackageSearch className="h-5 w-5" aria-hidden={true} />
            <span>{loading ? "Hinahanap ang order..." : "Hanapin ang Order"}</span>
          </button>
        </form>
      </section>

      {/* Read-Only Tracked Order Details */}
      {trackedOrder ? (
        <div className="space-y-6">
          {/* Header & Progress Steps */}
          <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-7">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-accent)]">
                  Detalye ng Order (Read-Only)
                </p>
                <h2 className="text-2xl font-bold tracking-wider text-[var(--color-foreground)] tabular-nums sm:text-3xl">
                  {trackedOrder.order_code}
                </h2>
                <p className="text-base font-semibold text-[var(--color-muted-foreground)]">
                  {trackedOrder.buyer_name} •{" "}
                  {FULFILLMENT_METHOD_LABELS[trackedOrder.fulfillment_method]}
                </p>
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  Ginawa: {formatManilaDate(trackedOrder.created_at)} • Huling
                  update: {formatManilaDate(trackedOrder.updated_at)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <span
                  className={`inline-flex items-center rounded-lg px-3.5 py-1.5 text-sm font-bold ${getPaymentBadgeClasses(
                    trackedOrder.payment_status
                  )}`}
                >
                  {trackedOrder.payment_status_label}
                </span>
              </div>
            </div>

            {trackedOrder.status === "cancelled" ? (
              <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-4">
                <XCircle
                  className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-destructive)]"
                  aria-hidden={true}
                />
                <div>
                  <p className="text-lg font-bold text-[var(--color-destructive)]">
                    {ORDER_STATUS_LABELS.cancelled}
                  </p>
                  <p className="text-base text-[var(--color-foreground)]">
                    Ang order na ito ay nakansela. Mag-message o mag-text sa
                    seller kung may katanungan.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-[var(--color-foreground)]">
                    Status ng Order: {trackedOrder.status_label}
                  </h3>
                </div>

                <ol className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                  {progressSteps.map((step, index) => {
                    const isDone = index < activeStepIndex;
                    const isCurrent = index === activeStepIndex;
                    return (
                      <li
                        key={step.key}
                        className={`flex items-center gap-2.5 rounded-xl border-2 px-3.5 py-3 sm:flex-col sm:items-start sm:gap-1.5 ${
                          isCurrent
                            ? "border-[var(--color-accent)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                            : isDone
                              ? "border-[var(--color-success)] bg-[#F0FDF4] text-[#14532D]"
                              : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-muted-foreground)]"
                        }`}
                      >
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current text-sm font-bold tabular-nums">
                          {isDone ? (
                            <Check className="h-4 w-4" aria-hidden={true} />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <div className="min-w-0">
                          <span className="block text-sm font-bold leading-snug">
                            {step.label}
                          </span>
                          {isCurrent ? (
                            <span className="block text-xs font-semibold text-[#FEF3C7]">
                              Kasalukuyan
                            </span>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* Status / Reupload / Quote Alerts */}
            {isReuploadRequested ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-4"
              >
                <AlertCircle
                  className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-destructive)]"
                  aria-hidden={true}
                />
                <div className="space-y-1">
                  <p className="text-base font-bold text-[var(--color-destructive)]">
                    Paki-send ulit ng QR Receipt Screenshot
                  </p>
                  <p className="text-base text-[var(--color-foreground)]">
                    Hiniling ng seller na magpadala ng mas malinaw na screenshot
                    ng bayad. I-tap ang Facebook o SMS button sa ibaba at ilakip
                    ang iyong Order Code ({trackedOrder.order_code}).
                  </p>
                </div>
              </div>
            ) : isAwaitingQuote ? (
              <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-4">
                <Info
                  className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-gold)]"
                  aria-hidden={true}
                />
                <div className="space-y-1">
                  <p className="text-base font-bold text-[var(--color-foreground)]">
                    Hinihintay pa ang Quote ng Seller
                  </p>
                  <p className="text-base text-[var(--color-foreground)]">
                    Sinusuri pa ng panday ang iyong custom request. I-check ulit
                    dito o mag-message sa seller para sa final na presyo.
                  </p>
                </div>
              </div>
            ) : isQuoteAwaitingPayment ? (
              <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-success)] bg-[#F0FDF4] p-4">
                <PackageCheck
                  className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-success)]"
                  aria-hidden={true}
                />
                <div className="space-y-1">
                  <p className="text-base font-bold text-[#14532D]">
                    May Final Presyo na ang Iyong Quote!
                  </p>
                  <p className="text-base text-[var(--color-foreground)]">
                    Makikita na ang presyo sa ibaba. Kung magpapadala ng
                    downpayment o bayad via QR, i-send ang receipt sa Facebook
                    o SMS gamit ang mga button sa ibaba.
                  </p>
                </div>
              </div>
            ) : null}

            {/* LBC Tracking Badge & Seller Note */}
            {trackedOrder.tracking_number || trackedOrder.seller_note ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {trackedOrder.tracking_number ? (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-muted)] p-4">
                    <div className="space-y-1">
                      <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[var(--color-accent)]">
                        <Truck className="h-4 w-4" aria-hidden={true} />
                        <span>LBC Tracking Number</span>
                      </p>
                      <p className="text-xl font-bold tracking-wide text-[var(--color-foreground)] tabular-nums">
                        {trackedOrder.tracking_number}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyTrackingNumber(trackedOrder.tracking_number!)
                      }
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-sm font-bold text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                    >
                      {copiedTracking ? (
                        <>
                          <Check
                            className="h-4 w-4 text-[var(--color-success)]"
                            aria-hidden={true}
                          />
                          <span>Nakopya na!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden={true} />
                          <span>Kopyahin ang Tracking Number</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : null}

                {trackedOrder.seller_note ? (
                  <div className="space-y-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
                    <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[var(--color-muted-foreground)]">
                      <FileText className="h-4 w-4" aria-hidden={true} />
                      <span>Note mula sa Seller</span>
                    </p>
                    <p className="text-base font-medium leading-relaxed text-[var(--color-foreground)]">
                      {trackedOrder.seller_note}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Price Breakdown & Items */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6 lg:col-span-6">
              <h3 className="border-b border-[var(--color-border)] pb-3 text-xl font-bold text-[var(--color-foreground)]">
                Buod ng Presyo at Balanse
              </h3>

              <dl className="space-y-3 text-base">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="font-semibold text-[var(--color-muted-foreground)]">
                    Paraan ng Bayad:
                  </dt>
                  <dd className="text-right font-bold text-[var(--color-foreground)]">
                    {trackedOrder.payment_mode_label}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-3">
                  <dt className="font-semibold text-[var(--color-muted-foreground)]">
                    Subtotal ng mga Talim:
                  </dt>
                  <dd className="text-lg font-bold text-[var(--color-foreground)] tabular-nums">
                    {formatPhp(trackedOrder.items_subtotal)}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <dt className="font-semibold text-[var(--color-muted-foreground)]">
                    Shipping / LBC Fee:
                  </dt>
                  <dd className="text-right font-bold text-[var(--color-foreground)] tabular-nums">
                    {trackedOrder.shipping_payer === "seller_paid_lbc" ? (
                      <span>
                        {trackedOrder.delivery_fee !== null
                          ? formatPhp(trackedOrder.delivery_fee)
                          : "Kasama na / Iu-update pa"}
                        <span className="block text-xs font-semibold text-[var(--color-muted-foreground)]">
                          Seller ang nagbayad sa LBC (kasama sa total)
                        </span>
                      </span>
                    ) : (
                      <span>
                        {trackedOrder.delivery_fee !== null
                          ? formatPhp(trackedOrder.delivery_fee)
                          : trackedOrder.fulfillment_method === "cop"
                            ? "Sa LBC Branch"
                            : "Sa LBC courier"}
                        <span className="block text-xs font-semibold text-[var(--color-muted-foreground)]">
                          {trackedOrder.fulfillment_method === "cop"
                            ? "Buyer ang magbabayad direkta sa LBC Branch (hindi dagdag sa total)"
                            : "Buyer ang magbabayad direkta sa courier (hindi dagdag sa total)"}
                        </span>
                      </span>
                    )}
                  </dd>
                </div>

                {trackedOrder.deposit_required !== null ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="font-semibold text-[var(--color-muted-foreground)]">
                      Kailangang Downpayment (QR):
                    </dt>
                    <dd className="text-lg font-bold text-[var(--color-accent)] tabular-nums">
                      {formatPhp(trackedOrder.deposit_required)}
                    </dd>
                  </div>
                ) : null}

                <div className="flex items-baseline justify-between gap-3 border-t border-[var(--color-border)] pt-2.5">
                  <dt className="font-bold text-[var(--color-foreground)]">
                    Kabuuang Total:
                  </dt>
                  <dd className="text-xl font-bold text-[var(--color-foreground)] tabular-nums">
                    {formatPhp(trackedOrder.final_total)}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-3">
                  <dt className="font-semibold text-[var(--color-muted-foreground)]">
                    Bayad na:
                  </dt>
                  <dd className="text-lg font-bold text-[var(--color-success)] tabular-nums">
                    {formatPhp(trackedOrder.amount_paid)}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-3 border-t border-[var(--color-border)] pt-2.5">
                  <dt className="text-base font-bold text-[var(--color-foreground)]">
                    Natitirang Balanse:
                  </dt>
                  <dd className="text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
                    {formatPhp(trackedOrder.balance_due)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6 lg:col-span-6">
              <h3 className="border-b border-[var(--color-border)] pb-3 text-xl font-bold text-[var(--color-foreground)]">
                Mga Item sa Order
              </h3>

              <ul className="divide-y divide-[var(--color-border)]">
                {trackedOrder.items.map((item) => {
                  const linePrice =
                    item.is_for_quote || item.unit_price_snapshot === null
                      ? null
                      : item.unit_price_snapshot * item.quantity;
                  return (
                    <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="text-base font-bold text-[var(--color-foreground)]">
                            {item.quantity} × {item.title_snapshot}
                          </p>
                          {item.custom_specs_json ? (
                            <p className="text-sm text-[var(--color-muted-foreground)]">
                              {item.custom_specs_json.curve} •{" "}
                              {item.custom_specs_json.length} •{" "}
                              {item.custom_specs_json.steel} •{" "}
                              {item.custom_specs_json.ring} •{" "}
                              {item.custom_specs_json.finish}
                            </p>
                          ) : null}
                          {item.custom_specs_json?.notes ? (
                            <p className="text-sm font-medium text-[var(--color-foreground)]">
                              Note: {item.custom_specs_json.notes}
                            </p>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-base font-bold text-[var(--color-foreground)] tabular-nums">
                          {linePrice === null
                            ? "Pa-quote pa"
                            : formatPhp(linePrice)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          {/* 1-Tap Follow-Up Seller Contact Card */}
          <section
            className={`space-y-3 rounded-2xl border-2 p-5 sm:p-6 ${
              highlightFollowUp
                ? "border-[var(--color-gold-border)] bg-[var(--color-gold-soft)]"
                : "border-[var(--color-border)] bg-[var(--color-card)]"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-1 h-5 w-5 shrink-0 text-[var(--color-accent)]"
                aria-hidden={true}
              />
              <div>
                <h3 className="text-lg font-bold text-[var(--color-foreground)]">
                  Mag-send ng Receipt o Mag-follow Up sa Seller
                </h3>
                <p className="mt-0.5 text-base text-[var(--color-muted-foreground)]">
                  Puwede kang magpadala ng follow-up receipt screenshot sa
                  Facebook o mag-text direkta sa Mollaneda Tari kasama ang Order
                  Code (
                  <span className="font-bold text-[var(--color-foreground)] tabular-nums">
                    {trackedOrder.order_code}
                  </span>
                  ).
                </p>
              </div>
            </div>

            <SellerContactButtons
              messengerUrl={settings.messenger_url}
              smsNumber={settings.sms_number}
              smsNumberSecondary={settings.sms_number_secondary}
              smsMessage={followUpSmsText}
              highlight={highlightFollowUp}
            />
          </section>
        </div>
      ) : null}
    </div>
  );
}
