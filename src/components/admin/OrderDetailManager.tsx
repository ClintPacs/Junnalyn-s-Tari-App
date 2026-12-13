"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  QrCode,
  RotateCcw,
  Save,
  ShieldCheck,
  Truck,
  X,
  ZoomIn,
} from "lucide-react";
import { AdminStatusFeedback } from "@/components/admin/AdminStatusFeedback";
import {
  formatManilaDateTime,
  getOrderStatusBadgeClasses,
  getPaymentStatusBadgeClasses,
} from "@/components/admin/order-badges";
import { normalizePhPhone } from "@/lib/domain/phone";
import { recalculateOrderTotals } from "@/lib/domain/pricing";
import {
  FULFILLMENT_METHOD_LABELS,
  formatPhp,
  ORDER_STATUS_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_LABELS,
  SHIPPING_PAYER_LABELS,
} from "@/lib/domain/tagalog";
import type { AdminOrderUpdatePayload } from "@/lib/domain/validation";
import type {
  Order,
  OrderItem,
  OrderStatus,
  ShippingPayer,
} from "@/types/store";

const ALL_ORDER_STATUSES: OrderStatus[] = [
  "new",
  "confirmed",
  "crafting",
  "ready_for_pickup",
  "shipped",
  "completed",
  "cancelled",
];

export function OrderDetailManager({
  initialOrder,
  initialItems,
  receiptSignedUrl,
  itemReferenceSignedUrls,
}: {
  initialOrder: Order;
  initialItems: OrderItem[];
  receiptSignedUrl: string | null;
  itemReferenceSignedUrls: Record<string, string>;
}) {
  const router = useRouter();
  const [order, setOrder] = useState<Order>(initialOrder);
  const [items, setItems] = useState<OrderItem[]>(initialItems);

  const [quotePrices, setQuotePrices] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const item of initialItems) {
      map[item.id] =
        item.unit_price_snapshot !== null ? String(item.unit_price_snapshot) : "";
    }
    return map;
  });
  const [depositInput, setDepositInput] = useState<string>(
    initialOrder.deposit_required !== null
      ? String(initialOrder.deposit_required)
      : ""
  );
  const [savingQuote, setSavingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteSuccess, setQuoteSuccess] = useState<string | null>(null);

  const [shippingPayer, setShippingPayer] = useState<ShippingPayer>(
    initialOrder.shipping_payer
  );
  const [deliveryFeeInput, setDeliveryFeeInput] = useState<string>(
    initialOrder.delivery_fee !== null ? String(initialOrder.delivery_fee) : ""
  );
  const [trackingNumberInput, setTrackingNumberInput] = useState<string>(
    initialOrder.tracking_number ?? ""
  );
  const [savingShipping, setSavingShipping] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [shippingSuccess, setShippingSuccess] = useState<string | null>(null);

  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);

  const [statusInput, setStatusInput] = useState<OrderStatus>(
    initialOrder.status
  );
  const [sellerNoteInput, setSellerNoteInput] = useState<string>(
    initialOrder.seller_note ?? ""
  );
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const [enlargedImage, setEnlargedImage] = useState<{
    src: string;
    alt: string;
    title: string;
  } | null>(null);
  const [copiedUpdateMessage, setCopiedUpdateMessage] = useState(false);
  const [copyUpdateError, setCopyUpdateError] = useState<string | null>(null);
  const [showCopyUpdateFallback, setShowCopyUpdateFallback] = useState(false);
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!enlargedImage) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEnlargedImage(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enlargedImage]);

  const normalizedPhone = useMemo(
    () => normalizePhPhone(order.buyer_phone),
    [order.buyer_phone]
  );

  const buildSmsHref = (body: string) => {
    if (normalizedPhone) {
      return normalizedPhone.buildSmsHref(body);
    }
    const cleanBody = body.trim();
    return cleanBody
      ? `sms:${order.buyer_phone}?body=${encodeURIComponent(cleanBody)}`
      : `sms:${order.buyer_phone}`;
  };

  const telHref = normalizedPhone
    ? normalizedPhone.telHref
    : `tel:${order.buyer_phone}`;

  const effectiveDeliveryFee = useMemo(() => {
    const trimmedFee = deliveryFeeInput.trim();
    if (trimmedFee === "") {
      return null;
    }
    const parsed = Number(trimmedFee);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : order.delivery_fee;
  }, [deliveryFeeInput, order.delivery_fee]);

  const liveLbcPreview = useMemo(
    () =>
      recalculateOrderTotals({
        itemsSubtotal: order.items_subtotal,
        deliveryFee: effectiveDeliveryFee,
        shippingPayer,
        amountPaid: order.amount_paid,
      }),
    [effectiveDeliveryFee, order.amount_paid, order.items_subtotal, shippingPayer]
  );

  const smsQuoteBody = useMemo(() => {
    if (order.items_subtotal === null) {
      return `Magandang araw po ${order.buyer_name}! Sinusuri na namin ang iyong custom order (${order.order_code}) at ipapadala agad ang final quote. Salamat po!`;
    }
    const depositText =
      order.deposit_required !== null && order.deposit_required > 0
        ? ` Kailangang Downpayment: ${formatPhp(order.deposit_required)}.`
        : "";
    return `Magandang araw po ${order.buyer_name}! Handa na ang quote para sa order ${order.order_code}. Subtotal ng mga talim: ${formatPhp(order.items_subtotal)}.${depositText} Kabuuang total: ${formatPhp(order.final_total)}. Paki-reply po kung tuloy na at magse-send ng bayad. Salamat po!`;
  }, [order]);

  const smsLbcBody = useMemo(() => {
    const tracking = trackingNumberInput.trim();
    const trackingPart = tracking ? ` LBC Tracking: ${tracking}.` : "";
    const feeValue = effectiveDeliveryFee;
    const balanceDisplay = formatPhp(liveLbcPreview.balanceDue);
    const branch = order.pickup_note?.trim() || "";
    if (order.fulfillment_method === "cop") {
      const branchPart = branch ? ` LBC Branch (COP): ${branch}.` : "";
      const feePart =
        shippingPayer === "seller_paid_lbc"
          ? feeValue !== null
            ? ` LBC Fee: ${formatPhp(feeValue)} (kasama sa balanse).`
            : " LBC Fee: Seller ang nagbayad sa LBC (kasama sa balanse)."
          : feeValue !== null
            ? ` LBC Fee: ${formatPhp(feeValue)} (babayaran sa LBC branch pag-claim).`
            : "";
      return `Magandang araw po ${order.buyer_name}! Update sa iyong LBC Cash on Pickup (COP) order ${order.order_code}:${branchPart}${trackingPart}${feePart} Natitirang balanse: ${balanceDisplay}. Pakidala ang valid ID pag-claim sa LBC branch. Salamat po!`;
    }
    const feePart =
      shippingPayer === "seller_paid_lbc"
        ? feeValue !== null
          ? ` LBC Fee: ${formatPhp(feeValue)} (idagdag sa balanse).`
          : " LBC Fee: Seller ang nagbayad sa LBC (idagdag sa balanse)."
        : feeValue !== null
          ? ` LBC Fee: ${formatPhp(feeValue)} (direkta babayaran sa courier).`
          : "";
    return `Magandang araw po ${order.buyer_name}! Update sa iyong LBC Cash on Delivery order ${order.order_code}:${trackingPart}${feePart} Natitirang balanse: ${balanceDisplay}. Salamat po!`;
  }, [
    effectiveDeliveryFee,
    liveLbcPreview.balanceDue,
    order.buyer_name,
    order.fulfillment_method,
    order.order_code,
    order.pickup_note,
    shippingPayer,
    trackingNumberInput,
  ]);

  const smsCopReadyBody = useMemo(() => {
    const branch = order.pickup_note?.trim() || "napiling LBC Branch";
    const tracking = trackingNumberInput.trim();
    const trackingPart = tracking ? ` LBC Tracking: ${tracking}.` : "";
    const feeValue = effectiveDeliveryFee;
    const feePart =
      shippingPayer === "seller_paid_lbc"
        ? feeValue !== null
          ? ` LBC Fee: ${formatPhp(feeValue)} (kasama sa balanse).`
          : ""
        : feeValue !== null
          ? ` LBC Fee: ${formatPhp(feeValue)} (babayaran sa LBC branch pag-claim).`
          : "";
    return `Magandang araw po ${order.buyer_name}! Handa na para i-claim sa LBC Branch (COP) — ${branch} ang order ${order.order_code}.${trackingPart}${feePart} Balanse pag-claim: ${formatPhp(liveLbcPreview.balanceDue)}. Dalhin ang valid ID at tracking number sa LBC. Salamat po!`;
  }, [
    effectiveDeliveryFee,
    liveLbcPreview.balanceDue,
    order.buyer_name,
    order.order_code,
    order.pickup_note,
    shippingPayer,
    trackingNumberInput,
  ]);

  async function handleCopyUpdateMessage() {
    setCopyUpdateError(null);
    if (copyTimeoutRef.current !== null) {
      window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = null;
    }
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(smsLbcBody);
      setCopiedUpdateMessage(true);
      setShowCopyUpdateFallback(false);
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopiedUpdateMessage(false);
        copyTimeoutRef.current = null;
      }, 2500);
    } catch {
      setCopiedUpdateMessage(false);
      setCopyUpdateError(
        "Hindi awtomatikong nakopya ang mensahe sa browser na ito. Puwede mong i-select at kopyahin nang mano-mano ang teksto sa ibaba."
      );
      setShowCopyUpdateFallback(true);
    }
  }

  const smsReuploadBody = useMemo(
    () =>
      `Magandang araw po ${order.buyer_name}! Para sa order ${order.order_code}, paki-send po ulit ang mas malinaw na screenshot ng iyong QR receipt o reference number sa Messenger/SMS para ma-verify namin agad. Salamat po!`,
    [order.buyer_name, order.order_code]
  );

  const editableQuoteItems = useMemo(
    () =>
      items.filter(
        (item) => item.is_for_quote || item.item_type === "custom_tari"
      ),
    [items]
  );

  const hasSavedDeposit =
    order.deposit_required !== null && order.deposit_required > 0;

  const showQuoteEditor =
    editableQuoteItems.length > 0 ||
    order.payment_mode === "for_quote_pending" ||
    order.items_subtotal === null;

  async function submitOrderPatch(
    payload: AdminOrderUpdatePayload,
    section: "quote" | "shipping" | "payment" | "status"
  ): Promise<
    | { ok: true; order: Order; items: OrderItem[] }
    | { ok: false; error: string }
  > {
    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as
        | { order?: Order; items?: OrderItem[]; error?: string }
        | null;

      if (!response.ok || !data?.order) {
        return {
          ok: false,
          error:
            data?.error ??
            "Hindi na-save ang pagbabago sa order. Pakisubukan muli.",
        };
      }

      const nextOrder = data.order;
      const nextItems = Array.isArray(data.items) ? data.items : items;

      setOrder(nextOrder);
      setItems(nextItems);

      if (section === "status") {
        setStatusInput(nextOrder.status);
        setSellerNoteInput(nextOrder.seller_note ?? "");
      } else if (section === "shipping") {
        setShippingPayer(nextOrder.shipping_payer);
        setDeliveryFeeInput(
          nextOrder.delivery_fee !== null ? String(nextOrder.delivery_fee) : ""
        );
        setTrackingNumberInput(nextOrder.tracking_number ?? "");
      } else if (section === "quote") {
        setDepositInput(
          nextOrder.deposit_required !== null
            ? String(nextOrder.deposit_required)
            : ""
        );
        setQuotePrices(() => {
          const nextMap: Record<string, string> = {};
          for (const item of nextItems) {
            nextMap[item.id] =
              item.unit_price_snapshot !== null
                ? String(item.unit_price_snapshot)
                : "";
          }
          return nextMap;
        });
      } else if (section === "payment") {
        setDepositInput(
          nextOrder.deposit_required !== null
            ? String(nextOrder.deposit_required)
            : ""
        );
      }

      router.refresh();
      return { ok: true, order: nextOrder, items: nextItems };
    } catch {
      return {
        ok: false,
        error: "Nagkaroon ng problema sa koneksyon. Pakisubukan muli.",
      };
    }
  }

  async function handleSaveQuote(event: React.FormEvent) {
    event.preventDefault();
    setQuoteError(null);
    setQuoteSuccess(null);

    const quotedItemsPayload: Array<{ orderItemId: string; unitPrice: number }> =
      [];

    for (const item of editableQuoteItems) {
      const rawVal = (quotePrices[item.id] ?? "").trim();
      if (rawVal === "") {
        if (item.is_for_quote) {
          setQuoteError(
            `Ilagay ang presyo bawat piraso para sa "${item.title_snapshot}".`
          );
          return;
        }
        continue;
      }

      const parsed = Number(rawVal);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setQuoteError(
          `Maglagay ng tamang numero (hindi negatibo) para sa "${item.title_snapshot}".`
        );
        return;
      }

      quotedItemsPayload.push({
        orderItemId: item.id,
        unitPrice: parsed,
      });
    }

    let depositRequiredValue: number | null;
    const trimmedDeposit = depositInput.trim();
    if (trimmedDeposit === "") {
      depositRequiredValue = null;
    } else {
      const parsedDeposit = Number(trimmedDeposit);
      if (!Number.isFinite(parsedDeposit) || parsedDeposit < 0) {
        setQuoteError("Maglagay ng tamang halaga para sa downpayment.");
        return;
      }
      depositRequiredValue = parsedDeposit;
    }

    setSavingQuote(true);
    const res = await submitOrderPatch(
      {
        quotedItems: quotedItemsPayload,
        depositRequired: depositRequiredValue,
      },
      "quote"
    );
    setSavingQuote(false);

    if (!res.ok) {
      setQuoteError(res.error);
      return;
    }

    setQuoteSuccess(
      "Na-save na ang quote at na-recalculate ang subtotal at balanse ng order."
    );
  }

  async function handleSaveShipping(event: React.FormEvent) {
    event.preventDefault();
    setShippingError(null);
    setShippingSuccess(null);

    const trimmedFee = deliveryFeeInput.trim();
    let parsedFee: number | null = null;
    if (trimmedFee !== "") {
      const num = Number(trimmedFee);
      if (!Number.isFinite(num) || num < 0) {
        setShippingError(
          "Maglagay ng tamang halaga (₱0 o pataas) para sa LBC / shipping fee."
        );
        return;
      }
      parsedFee = num;
    }

    setSavingShipping(true);
    const res = await submitOrderPatch(
      {
        shippingPayer,
        deliveryFee: parsedFee,
        trackingNumber: trackingNumberInput.trim() || null,
      },
      "shipping"
    );
    setSavingShipping(false);

    if (!res.ok) {
      setShippingError(res.error);
      return;
    }

    setShippingSuccess("Na-save na ang LBC shipping fee at tracking number.");
  }

  async function handlePaymentAction(
    action: "verify_deposit" | "mark_paid" | "request_reupload" | "mark_unpaid"
  ) {
    setPaymentError(null);
    setPaymentSuccess(null);

    if (action === "verify_deposit" && !hasSavedDeposit) {
      setPaymentError(
        "Mag-save muna ng halaga ng downpayment (> ₱0) bago kumpirmahin ang deposit."
      );
      return;
    }

    const payload: AdminOrderUpdatePayload = { paymentAction: action };

    setSavingPayment(true);
    const res = await submitOrderPatch(payload, "payment");
    setSavingPayment(false);

    if (!res.ok) {
      setPaymentError(res.error);
      return;
    }

    const actionSuccessLabel: Record<typeof action, string> = {
      verify_deposit: "Nakumpirma ang downpayment at na-update ang balanse.",
      mark_paid: "Namarkahang Bayad na (Full) ang order.",
      request_reupload:
        "Na-update ang status: hihingi ng panibagong QR receipt mula sa buyer.",
      mark_unpaid: "Ibinalik sa Unpaid ang payment status at ₱0 ang bayad.",
    };
    setPaymentSuccess(actionSuccessLabel[action]);
  }

  async function handleSaveStatus(event: React.FormEvent) {
    event.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);

    setSavingStatus(true);
    const res = await submitOrderPatch(
      {
        status: statusInput,
        sellerNote: sellerNoteInput.trim() || null,
      },
      "status"
    );
    setSavingStatus(false);

    if (!res.ok) {
      setStatusError(res.error);
      return;
    }

    setStatusSuccess("Na-save na ang status ng order at note ng seller.");
  }

  return (
    <div className="space-y-6">
      {/* Top Bar & Order Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/orders"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden={true} />
          <span>Bumalik sa Mga Order</span>
        </Link>
      </div>

      <section className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-4 md:flex-row md:items-center">
          <div className="space-y-1">
            <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-accent)]">
              Detalye ng Order (Admin)
            </p>
            <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold tracking-wide text-[var(--color-foreground)] tabular-nums sm:text-3xl">
              {order.order_code}
            </h1>
            <p className="text-sm text-[var(--color-muted-foreground)]">
              Ginawa: {formatManilaDateTime(order.created_at)} • Huling update:{" "}
              {formatManilaDateTime(order.updated_at)}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <span
              className={`inline-flex min-h-[36px] items-center rounded-lg px-3.5 py-1.5 text-sm font-bold ${getOrderStatusBadgeClasses(
                order.status
              )}`}
            >
              {ORDER_STATUS_LABELS[order.status]}
            </span>
            <span
              className={`inline-flex min-h-[36px] items-center rounded-lg px-3.5 py-1.5 text-sm font-bold ${getPaymentStatusBadgeClasses(
                order.payment_status
              )}`}
            >
              {PAYMENT_STATUS_LABELS[order.payment_status]}
            </span>
          </div>
        </div>

        {/* High-Contrast Financial Totals Strip */}
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3.5">
            <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
              Subtotal ng Talim
            </dt>
            <dd className="mt-0.5 text-xl font-bold text-[var(--color-foreground)] tabular-nums">
              {formatPhp(order.items_subtotal)}
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3.5">
            <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
              Kabuuang Total
            </dt>
            <dd className="mt-0.5 text-xl font-bold text-[var(--color-foreground)] tabular-nums">
              {formatPhp(order.final_total)}
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3.5">
            <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
              Bayad na
            </dt>
            <dd className="mt-0.5 text-xl font-bold text-[var(--color-success)] tabular-nums">
              {formatPhp(order.amount_paid)}
            </dd>
          </div>
          <div className="rounded-xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-3.5">
            <dt className="text-sm font-bold text-[#78350F]">
              Natitirang Balanse
            </dt>
            <dd className="mt-0.5 text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
              {formatPhp(order.balance_due)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Buyer Contact & 1-Tap Tawag / SMS Templates */}
      <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
          <Phone className="h-5 w-5 text-[var(--color-accent)]" aria-hidden={true} />
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
            Impormasyon at Pakikipag-ugnayan sa Buyer
          </h2>
        </div>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
              Pangalan ng Buyer
            </dt>
            <dd className="text-lg font-bold text-[var(--color-foreground)]">
              {order.buyer_name}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
              Mobile Number &amp; Messenger
            </dt>
            <dd className="text-base font-bold text-[var(--color-foreground)] tabular-nums">
              {order.buyer_phone}
              {order.buyer_messenger ? (
                <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-muted-foreground)]">
                  <MessageCircle className="h-4 w-4" aria-hidden={true} />
                  <span>Messenger: {order.buyer_messenger}</span>
                </span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
              Paraan ng Pagkuha at Bayad
            </dt>
            <dd className="text-base font-bold text-[var(--color-foreground)]">
              {FULFILLMENT_METHOD_LABELS[order.fulfillment_method]}
              <span className="block text-sm font-medium text-[var(--color-muted-foreground)]">
                {PAYMENT_MODE_LABELS[order.payment_mode]}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
              {order.fulfillment_method === "cod"
                ? "Delivery Address (LBC COD)"
                : "LBC Branch (COP)"}
            </dt>
            <dd className="flex items-start gap-2 text-base font-semibold text-[var(--color-foreground)]">
              <MapPin
                className="mt-1 h-4 w-4 shrink-0 text-[var(--color-muted-foreground)]"
                aria-hidden={true}
              />
              <span>
                {order.fulfillment_method === "cod"
                  ? order.delivery_address || "Walang nilagay na address"
                  : order.pickup_note || "Walang nilagay na LBC Branch"}
              </span>
            </dd>
          </div>
        </dl>

        <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
          <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-muted-foreground)]">
            Mabilisang Tawag, SMS, at Copy Templates
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={telHref}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
            >
              <Phone className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Tawag ({normalizedPhone?.normalized ?? order.buyer_phone})</span>
            </a>

            <a
              href={buildSmsHref(smsQuoteBody)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
            >
              <MessageSquare className="h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden={true} />
              <span>I-send ang Quote</span>
            </a>

            <a
              href={buildSmsHref(smsLbcBody)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
            >
              <Truck className="h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden={true} />
              <span>I-send ang LBC Tracking &amp; Fee</span>
            </a>

            {order.fulfillment_method === "cop" ? (
              <a
                href={buildSmsHref(smsCopReadyBody)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] px-4 text-base font-bold text-[#78350F] transition-colors hover:bg-[#FDE68A]"
              >
                <MapPin className="h-5 w-5 shrink-0 text-[var(--color-gold)]" aria-hidden={true} />
                <span>I-send ang LBC COP Branch Notice</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={handleCopyUpdateMessage}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
            >
              {copiedUpdateMessage ? (
                <Check className="h-5 w-5 shrink-0 text-[var(--color-success)]" aria-hidden={true} />
              ) : (
                <Copy className="h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden={true} />
              )}
              <span>
                {copiedUpdateMessage
                  ? "Nakopya na!"
                  : "Kopyahin ang Update Message"}
              </span>
            </button>

            <a
              href={buildSmsHref(smsReuploadBody)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-destructive)] bg-[#FEF2F2] px-4 text-base font-bold text-[#991B1B] transition-colors hover:bg-[#FEE2E2]"
            >
              <RotateCcw className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Paki-send Ulit ng Receipt</span>
            </a>
          </div>

          {copyUpdateError ? (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-[var(--color-destructive)] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
            >
              <p className="font-bold">{copyUpdateError}</p>
              {showCopyUpdateFallback ? (
                <textarea
                  readOnly
                  rows={4}
                  aria-label="Mensahe ng update na puwedeng kopyahin"
                  value={smsLbcBody}
                  onFocus={(event) => event.currentTarget.select()}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 text-sm font-medium text-[var(--color-foreground)]"
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      {/* Order Items & Custom Tari Specs + Sample Photo */}
      <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
          <ClipboardList
            className="h-5 w-5 text-[var(--color-accent)]"
            aria-hidden={true}
          />
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
            Mga In-order na Talim ({items.length})
          </h2>
        </div>

        <ul className="divide-y divide-[var(--color-border)]">
          {items.map((item) => {
            const refSignedUrl = itemReferenceSignedUrls[item.id] ?? null;
            const lineTotal =
              item.is_for_quote || item.unit_price_snapshot === null
                ? null
                : item.unit_price_snapshot * item.quantity;

            return (
              <li key={item.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-foreground)]">
                        {item.item_type === "custom_tari"
                          ? "Custom Tari"
                          : "Catalog Item"}
                      </span>
                      {item.is_for_quote ? (
                        <span className="inline-flex items-center rounded-md bg-[var(--color-warning)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-on-warning)]">
                          Kailangan ng Quote
                        </span>
                      ) : null}
                    </div>

                    <p className="text-lg font-bold text-[var(--color-foreground)]">
                      {item.quantity} × {item.title_snapshot}
                    </p>

                    {item.custom_specs_json ? (
                      <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3 text-sm sm:grid-cols-2">
                        <p>
                          <span className="font-semibold text-[var(--color-muted-foreground)]">
                            Kurba:{" "}
                          </span>
                          <span className="font-bold text-[var(--color-foreground)]">
                            {item.custom_specs_json.curve}
                          </span>
                        </p>
                        <p>
                          <span className="font-semibold text-[var(--color-muted-foreground)]">
                            Haba:{" "}
                          </span>
                          <span className="font-bold text-[var(--color-foreground)]">
                            {item.custom_specs_json.length}
                          </span>
                        </p>
                        <p>
                          <span className="font-semibold text-[var(--color-muted-foreground)]">
                            Bakal:{" "}
                          </span>
                          <span className="font-bold text-[var(--color-foreground)]">
                            {item.custom_specs_json.steel}
                          </span>
                        </p>
                        <p>
                          <span className="font-semibold text-[var(--color-muted-foreground)]">
                            Ring:{" "}
                          </span>
                          <span className="font-bold text-[var(--color-foreground)]">
                            {item.custom_specs_json.ring}
                          </span>
                        </p>
                        <p className="sm:col-span-2">
                          <span className="font-semibold text-[var(--color-muted-foreground)]">
                            Finish:{" "}
                          </span>
                          <span className="font-bold text-[var(--color-foreground)]">
                            {item.custom_specs_json.finish}
                          </span>
                        </p>
                        {item.custom_specs_json.notes ? (
                          <p className="sm:col-span-2">
                            <span className="font-semibold text-[var(--color-muted-foreground)]">
                              Note ng Buyer:{" "}
                            </span>
                            <span className="font-bold text-[var(--color-foreground)]">
                              {item.custom_specs_json.notes}
                            </span>
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-sm font-semibold text-[var(--color-muted-foreground)]">
                      Bawat piraso: {formatPhp(item.unit_price_snapshot)}
                    </p>
                    <p className="text-xl font-bold text-[var(--color-foreground)] tabular-nums">
                      {lineTotal === null ? "Pa-quote pa" : formatPhp(lineTotal)}
                    </p>
                  </div>
                </div>

                {refSignedUrl ? (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <img
                      src={refSignedUrl}
                      alt={`Sample photo para sa ${item.title_snapshot}`}
                      className="h-20 w-20 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEnlargedImage({
                          src: refSignedUrl,
                          alt: `Sample photo para sa ${item.title_snapshot}`,
                          title: `Sample Photo — ${item.title_snapshot}`,
                        })
                      }
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
                    >
                      <ImageIcon className="h-5 w-5" aria-hidden={true} />
                      <span>Tingnan ang Sample Photo</span>
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Quote Editor Card */}
        {showQuoteEditor ? (
          <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
              <Calculator
                className="h-5 w-5 text-[var(--color-accent)]"
                aria-hidden={true}
              />
              <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
                Quote Editor (Presyo ng Custom Tari)
              </h2>
            </div>

            <form onSubmit={handleSaveQuote} noValidate className="space-y-4">
              {editableQuoteItems.map((item) => {
                const inputId = `quote-price-${item.id}`;
                return (
                  <div key={item.id} className="space-y-1.5">
                    <label
                      htmlFor={inputId}
                      className="block text-base font-bold text-[var(--color-foreground)]"
                    >
                      Presyo Bawat Piraso (₱) — {item.title_snapshot} (Qty:{" "}
                      {item.quantity})
                    </label>
                    <input
                      id={inputId}
                      type="number"
                      min={0}
                      step="0.01"
                      inputMode="decimal"
                      value={quotePrices[item.id] ?? ""}
                      onChange={(event) => {
                        setQuotePrices((prev) => ({
                          ...prev,
                          [item.id]: event.target.value,
                        }));
                        setQuoteError(null);
                        setQuoteSuccess(null);
                      }}
                      placeholder="Hal. 1500"
                      className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold text-[var(--color-foreground)] tabular-nums"
                    />
                  </div>
                );
              })}

              <div className="space-y-1.5">
                <label
                  htmlFor="quote-deposit-required"
                  className="block text-base font-bold text-[var(--color-foreground)]"
                >
                  Kailangang Downpayment (₱) (Optional)
                </label>
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  Iwanang blangko kung walang required QR downpayment.
                </p>
                <input
                  id="quote-deposit-required"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={depositInput}
                  onChange={(event) => {
                    setDepositInput(event.target.value);
                    setQuoteError(null);
                    setQuoteSuccess(null);
                  }}
                  placeholder="Hal. 500"
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold text-[var(--color-foreground)] tabular-nums"
                />
              </div>

              <AdminStatusFeedback error={quoteError} success={quoteSuccess} />

              <button
                type="submit"
                disabled={savingQuote}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-base font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-5 w-5" aria-hidden={true} />
                <span>{savingQuote ? "Sine-save..." : "I-save ang Quote"}</span>
              </button>
            </form>
          </section>
        ) : null}

        {/* LBC / Shipping Fee & Tracking Card */}
        <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
            <Truck
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              LBC / Shipping Fee at Tracking
            </h2>
          </div>

          {order.fulfillment_method === "cop" ? (
            <div className="rounded-xl border border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-3.5 text-sm text-[#78350F]">
              <p className="font-bold">
                LBC Cash on Pickup (COP) —{" "}
                {order.pickup_note || "Walang nilagay na LBC Branch"}
              </p>
              <p className="mt-0.5 font-medium">
                Ilagay ang LBC shipping fee at LBC Tracking Number kapag
                naipadala na sa branch.
              </p>
            </div>
          ) : null}

          <form onSubmit={handleSaveShipping} noValidate className="space-y-4">
            <fieldset className="space-y-3">
              <legend className="text-base font-bold text-[var(--color-foreground)]">
                Sino ang Magbabayad ng Shipping / LBC?
              </legend>

              <label
                className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-colors ${
                  shippingPayer === "buyer_direct"
                    ? "border-[var(--color-primary)] bg-[var(--color-muted)]"
                    : "border-[var(--color-border)] bg-[var(--color-card)]"
                }`}
              >
                <input
                  type="radio"
                  name="shippingPayer"
                  value="buyer_direct"
                  checked={shippingPayer === "buyer_direct"}
                  onChange={() => {
                    setShippingPayer("buyer_direct");
                    setShippingError(null);
                    setShippingSuccess(null);
                  }}
                  className="mt-1 h-5 w-5 shrink-0 accent-[#1C1917]"
                />
                <span className="text-base font-bold text-[var(--color-foreground)]">
                  Buyer ang magbabayad sa courier
                  <span className="block text-sm font-normal text-[var(--color-muted-foreground)]">
                    {SHIPPING_PAYER_LABELS.buyer_direct}
                  </span>
                </span>
              </label>

              <label
                className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-colors ${
                  shippingPayer === "seller_paid_lbc"
                    ? "border-[var(--color-primary)] bg-[var(--color-muted)]"
                    : "border-[var(--color-border)] bg-[var(--color-card)]"
                }`}
              >
                <input
                  type="radio"
                  name="shippingPayer"
                  value="seller_paid_lbc"
                  checked={shippingPayer === "seller_paid_lbc"}
                  onChange={() => {
                    setShippingPayer("seller_paid_lbc");
                    setShippingError(null);
                    setShippingSuccess(null);
                  }}
                  className="mt-1 h-5 w-5 shrink-0 accent-[#1C1917]"
                />
                <span className="text-base font-bold text-[var(--color-foreground)]">
                  Seller ang nagbayad sa LBC — idagdag sa balanse
                  <span className="block text-sm font-normal text-[var(--color-muted-foreground)]">
                    {SHIPPING_PAYER_LABELS.seller_paid_lbc}
                  </span>
                </span>
              </label>
            </fieldset>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-delivery-fee"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                LBC / Shipping Fee (₱)
              </label>
              <input
                id="admin-delivery-fee"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={deliveryFeeInput}
                onChange={(event) => {
                  setDeliveryFeeInput(event.target.value);
                  setShippingError(null);
                  setShippingSuccess(null);
                }}
                placeholder="Hal. 250"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-tracking-number"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                LBC Tracking Number
              </label>
              <input
                id="admin-tracking-number"
                type="text"
                value={trackingNumberInput}
                onChange={(event) => {
                  setTrackingNumberInput(event.target.value);
                  setShippingError(null);
                  setShippingSuccess(null);
                }}
                placeholder="Hal. LBC-998877"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>

            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3.5 text-sm">
              <p className="font-bold text-[var(--color-foreground)]">
                Preview pagkatapos i-save:
              </p>
              <p className="mt-1 text-base font-semibold text-[var(--color-foreground)] tabular-nums">
                Total: {formatPhp(liveLbcPreview.finalTotal)} • Balanse:{" "}
                {formatPhp(liveLbcPreview.balanceDue)}
              </p>
            </div>

            <AdminStatusFeedback error={shippingError} success={shippingSuccess} />

            <button
              type="submit"
              disabled={savingShipping}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-5 w-5" aria-hidden={true} />
              <span>
                {savingShipping
                  ? "Sine-save..."
                  : "I-save ang LBC at Tracking"}
              </span>
            </button>
          </form>
        </section>

        {/* QR Receipt & Payment Verification Card */}
        <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
            <QrCode
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              QR Receipt at Beripikasyon ng Bayad
            </h2>
          </div>

          <dl className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4 text-base sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
                Wallet / QR na Pinili
              </dt>
              <dd className="font-bold text-[var(--color-foreground)]">
                {order.qr_code_label || "Hindi tinukoy"}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
                Reference Number
              </dt>
              <dd className="font-bold text-[var(--color-foreground)] tabular-nums">
                {order.payment_reference || "Walang reference number"}
              </dd>
            </div>
            {order.deposit_required !== null ? (
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-[var(--color-muted-foreground)]">
                  Kailangang Downpayment
                </dt>
                <dd className="text-lg font-bold text-[var(--color-accent)] tabular-nums">
                  {formatPhp(order.deposit_required)}
                </dd>
              </div>
            ) : null}
          </dl>

          {receiptSignedUrl ? (
            <div className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
              <p className="text-sm font-bold text-[var(--color-foreground)]">
                Uploaded Receipt Screenshot (Pribadong Signed Link)
              </p>
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                <img
                  src={receiptSignedUrl}
                  alt={`QR receipt para sa order ${order.order_code}`}
                  className="max-h-48 w-auto rounded-xl border border-[var(--color-border)] bg-white object-contain"
                />
                <button
                  type="button"
                  onClick={() =>
                    setEnlargedImage({
                      src: receiptSignedUrl,
                      alt: `QR receipt para sa order ${order.order_code}`,
                      title: `QR Receipt — ${order.order_code}`,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]"
                >
                  <ZoomIn className="h-5 w-5" aria-hidden={true} />
                  <span>Palakihin ang Receipt</span>
                </button>
              </div>
            </div>
          ) : order.receipt_image_path?.trim() ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-3.5 text-base font-semibold text-[#78350F]"
            >
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-gold)]"
                aria-hidden={true}
              />
              <span>
                May naka-upload na receipt, ngunit hindi ma-load ang preview link
                ngayon. Paki-refresh ang pahina.
              </span>
            </div>
          ) : (
            <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3.5 text-base font-medium text-[var(--color-muted-foreground)]">
              Walang naka-upload na screenshot ng QR receipt sa order na ito.
            </p>
          )}

          <AdminStatusFeedback error={paymentError} success={paymentSuccess} />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={savingPayment || !hasSavedDeposit}
              onClick={() => handlePaymentAction("verify_deposit")}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-success)] px-4 text-base font-bold text-[var(--color-on-success)] transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Kumpirmahin ang Downpayment</span>
            </button>

            <button
              type="button"
              disabled={savingPayment}
              onClick={() => handlePaymentAction("mark_paid")}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Bayad na (Full)</span>
            </button>

            <button
              type="button"
              disabled={savingPayment}
              onClick={() => handlePaymentAction("request_reupload")}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] px-4 text-base font-bold text-[#991B1B] transition-colors hover:bg-[#FEE2E2] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Magpa-send Ulit ng Receipt</span>
            </button>

            <button
              type="button"
              disabled={savingPayment}
              onClick={() => handlePaymentAction("mark_unpaid")}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>Markahan Unpaid</span>
            </button>
          </div>

          {!hasSavedDeposit ? (
            <p className="text-sm font-medium text-[var(--color-muted-foreground)]">
              {showQuoteEditor
                ? "Paalala: I-save muna ang Kailangang Downpayment (> ₱0) sa Quote Editor bago makumpirma ang downpayment."
                : "Walang naka-set na downpayment sa order na ito; gamitin ang 'Bayad na (Full)' kung buo ang bayad."}
            </p>
          ) : null}
        </section>

        {/* Order Status & Seller Note Card */}
        <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
            <ClipboardList
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              Status ng Order at Note ng Seller
            </h2>
          </div>

          <form onSubmit={handleSaveStatus} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-order-status"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Status ng Order
              </label>
              <select
                id="admin-order-status"
                value={statusInput}
                onChange={(event) => {
                  setStatusInput(event.target.value as OrderStatus);
                  setStatusError(null);
                  setStatusSuccess(null);
                }}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-bold text-[var(--color-foreground)]"
              >
                {ALL_ORDER_STATUSES.map((statusKey) => (
                  <option key={statusKey} value={statusKey}>
                    {ORDER_STATUS_LABELS[statusKey]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-seller-note"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Note ng Seller (Makikita ng Buyer sa /track)
              </label>
              <textarea
                id="admin-seller-note"
                rows={3}
                value={sellerNoteInput}
                onChange={(event) => {
                  setSellerNoteInput(event.target.value);
                  setStatusError(null);
                  setStatusSuccess(null);
                }}
                placeholder="Hal. Ginagawa na po ang talim, ipapadala sa LBC bukas ng umaga."
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-base text-[var(--color-foreground)] placeholder:text-[#78716C]"
              />
            </div>

            <AdminStatusFeedback error={statusError} success={statusSuccess} />

            <button
              type="submit"
              disabled={savingStatus}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-5 w-5" aria-hidden={true} />
              <span>
                {savingStatus ? "Sine-save..." : "I-save ang Status at Note"}
              </span>
            </button>
          </form>
        </section>
      </div>

      {/* Private Image Lightbox Modal */}
      {enlargedImage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75"
            aria-hidden="true"
            onClick={() => setEnlargedImage(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={enlargedImage.title}
            className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
              <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--color-foreground)]">
                {enlargedImage.title}
              </h3>
              <button
                type="button"
                onClick={() => setEnlargedImage(null)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
              >
                <X className="h-5 w-5" aria-hidden={true} />
                <span>Isara</span>
              </button>
            </div>
            <div className="overflow-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-2">
              <img
                src={enlargedImage.src}
                alt={enlargedImage.alt}
                className="mx-auto max-h-[70vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
