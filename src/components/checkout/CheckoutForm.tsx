"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Hammer,
  Info,
  MapPin,
  PackageCheck,
  QrCode,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
  Upload,
  Wallet,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { saveOrderConfirmationSnapshot } from "@/components/order/confirmation-snapshot";
import { SellerContactButtons } from "@/components/order/SellerContactButtons";
import type { CatalogCartItem, CustomTariCartItem } from "@/lib/cart/storage";
import { getPublicAssetUrl } from "@/lib/data/catalog-utils";
import { normalizePhPhone } from "@/lib/domain/phone";
import {
  calculateOrderFinancials,
  type RequestedPaymentChoice,
} from "@/lib/domain/pricing";
import { formatPhp, PRODUCT_CATEGORY_LABELS } from "@/lib/domain/tagalog";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type CreateOrderPayload,
} from "@/lib/domain/validation";
import { compressImageFile } from "@/lib/media/compress";
import type {
  FulfillmentMethod,
  Order,
  OrderItem,
  PaymentQrCode,
  PublicStoreSettings,
} from "@/types/store";

type FieldErrorKey =
  | "buyerName"
  | "buyerPhone"
  | "deliveryAddress"
  | "paymentProof";

const DEFAULT_LBC_NOTICE =
  "Hindi pa kasama ang shipping/LBC fee sa total. Puwedeng bayaran direkta sa courier o ia-update ng seller kapag naipadala na sa LBC.";

export function CheckoutForm({
  settings,
  paymentQrCodes,
}: {
  settings: PublicStoreSettings;
  paymentQrCodes: PaymentQrCode[];
}) {
  const router = useRouter();
  const {
    items,
    itemCount,
    fixedSubtotal,
    hasQuoteItems,
    isHydrated,
    openCart,
    clearCart,
  } = useCart();

  const activeQrCodes = useMemo(
    () =>
      paymentQrCodes
        .filter((qr) => qr.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [paymentQrCodes]
  );

  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerMessenger, setBuyerMessenger] = useState("");
  const [fulfillmentMethod, setFulfillmentMethod] =
    useState<FulfillmentMethod>("cod");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [pickupNote, setPickupNote] = useState("");
  const [requestedPaymentChoice, setRequestedPaymentChoice] =
    useState<RequestedPaymentChoice>("cash");
  const [selectedQrLabel, setSelectedQrLabel] = useState<string>(
    () => activeQrCodes[0]?.label ?? ""
  );
  const [paymentReference, setPaymentReference] = useState("");
  const [receiptImagePath, setReceiptImagePath] = useState<string | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(
    null
  );
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptUploadError, setReceiptUploadError] = useState<string | null>(
    null
  );
  const [copiedQrId, setCopiedQrId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldErrorKey, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOrderCode, setSubmittedOrderCode] = useState<string | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (receiptPreviewUrl) {
        URL.revokeObjectURL(receiptPreviewUrl);
      }
    };
  }, [receiptPreviewUrl]);

  useEffect(() => {
    if (!selectedQrLabel && activeQrCodes.length > 0) {
      setSelectedQrLabel(activeQrCodes[0].label);
    }
  }, [activeQrCodes, selectedQrLabel]);

  const catalogItems = useMemo(
    () =>
      items.filter(
        (item): item is CatalogCartItem => item.itemType === "catalog"
      ),
    [items]
  );

  const customItems = useMemo(
    () =>
      items.filter(
        (item): item is CustomTariCartItem => item.itemType === "custom_tari"
      ),
    [items]
  );

  const hasCustomItems = customItems.length > 0;
  const effectiveHasQuoteItems =
    hasQuoteItems || (settings.custom_tari_quote_only && hasCustomItems);
  const cashAllowed = !(settings.deposit_required_for_custom && hasCustomItems);
  const depositAllowed =
    settings.deposit_option_enabled &&
    hasCustomItems &&
    !effectiveHasQuoteItems;

  const effectivePaymentChoice: RequestedPaymentChoice = useMemo(() => {
    if (effectiveHasQuoteItems) {
      return "cash";
    }
    if (requestedPaymentChoice === "cash" && !cashAllowed) {
      return depositAllowed ? "qr_deposit" : "qr_full";
    }
    if (requestedPaymentChoice === "qr_deposit" && !depositAllowed) {
      return cashAllowed ? "cash" : "qr_full";
    }
    return requestedPaymentChoice;
  }, [
    effectiveHasQuoteItems,
    requestedPaymentChoice,
    cashAllowed,
    depositAllowed,
  ]);

  const financials = useMemo(() => {
    if (items.length === 0) {
      return null;
    }
    return calculateOrderFinancials({
      catalogItems: catalogItems.map((i) => ({
        unitPrice: i.unitPrice,
        quantity: i.quantity,
      })),
      customItems: customItems.map((i) => ({
        unitPrice: settings.custom_tari_quote_only ? null : i.unitPrice,
        quantity: i.quantity,
        isForQuote: Boolean(settings.custom_tari_quote_only || i.isForQuote),
      })),
      fulfillmentMethod,
      requestedPaymentChoice: effectivePaymentChoice,
      depositOptionEnabled: settings.deposit_option_enabled,
      depositRequiredForCustom: settings.deposit_required_for_custom,
      depositPercent: settings.deposit_percent,
    });
  }, [
    items.length,
    catalogItems,
    customItems,
    settings.custom_tari_quote_only,
    fulfillmentMethod,
    effectivePaymentChoice,
    settings.deposit_option_enabled,
    settings.deposit_required_for_custom,
    settings.deposit_percent,
  ]);

  const depositPreview = useMemo(() => {
    if (!depositAllowed || items.length === 0) {
      return null;
    }
    const result = calculateOrderFinancials({
      catalogItems: catalogItems.map((i) => ({
        unitPrice: i.unitPrice,
        quantity: i.quantity,
      })),
      customItems: customItems.map((i) => ({
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        isForQuote: i.isForQuote,
      })),
      fulfillmentMethod,
      requestedPaymentChoice: "qr_deposit",
      depositOptionEnabled: settings.deposit_option_enabled,
      depositRequiredForCustom: settings.deposit_required_for_custom,
      depositPercent: settings.deposit_percent,
    });
    return result.ok ? result : null;
  }, [
    depositAllowed,
    items.length,
    catalogItems,
    customItems,
    fulfillmentMethod,
    settings.deposit_option_enabled,
    settings.deposit_required_for_custom,
    settings.deposit_percent,
  ]);

  const isQrPaymentMode =
    !effectiveHasQuoteItems &&
    (effectivePaymentChoice === "qr_deposit" ||
      effectivePaymentChoice === "qr_full");

  const amountToTransferNow = useMemo(() => {
    if (!isQrPaymentMode || !financials || !financials.ok) {
      return null;
    }
    if (effectivePaymentChoice === "qr_deposit") {
      return financials.depositRequired;
    }
    return financials.itemsSubtotal;
  }, [isQrPaymentMode, financials, effectivePaymentChoice]);

  const clearFieldError = (key: FieldErrorKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleReceiptSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setReceiptUploadError(null);
    clearFieldError("paymentProof");

    const resetReceiptPreview = () => {
      setReceiptImagePath(null);
      setReceiptPreviewUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return null;
      });
    };

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
      )
    ) {
      resetReceiptPreview();
      setReceiptUploadError(
        "Larawan na JPG, PNG, o WebP lamang ang puwedeng i-upload."
      );
      return;
    }

    setUploadingReceipt(true);
    try {
      const compressed = await compressImageFile(file, 1600, 0.82);

      if (compressed.size > MAX_UPLOAD_BYTES) {
        resetReceiptPreview();
        setReceiptUploadError(
          "Masyadong malaki ang larawan (maximum 5 MB). Pumili ng mas maliit na screenshot."
        );
        return;
      }

      const localPreview = URL.createObjectURL(compressed);
      setReceiptPreviewUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return localPreview;
      });

      const body = new FormData();
      body.append("file", compressed);
      body.append("kind", "receipt");

      const response = await fetch("/api/uploads/order-file", {
        method: "POST",
        body,
      });

      const data = (await response.json().catch(() => null)) as {
        path?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.path) {
        resetReceiptPreview();
        setReceiptUploadError(
          data?.error ??
            "Hindi na-upload ang screenshot sa server. Puwedeng ilagay na lang muna ang Reference Number o i-send sa Messenger pagkatapos."
        );
        return;
      }

      setReceiptImagePath(data.path);
    } catch {
      resetReceiptPreview();
      setReceiptUploadError(
        "Nagkaroon ng problema sa pag-upload ng receipt. Pakisubukan muli o ilagay ang Reference Number."
      );
    } finally {
      setUploadingReceipt(false);
    }
  };

  const clearReceiptPhoto = () => {
    setReceiptPreviewUrl((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
      }
      return null;
    });
    setReceiptImagePath(null);
    setReceiptUploadError(null);
  };

  const handleCopyAccountNumber = async (qr: PaymentQrCode) => {
    try {
      await navigator.clipboard.writeText(qr.account_number);
      setCopiedQrId(qr.id);
      window.setTimeout(() => {
        setCopiedQrId((prev) => (prev === qr.id ? null : prev));
      }, 2500);
    } catch {
      // Clipboard may be unavailable on non-HTTPS previews; user can still read number cleanly.
    }
  };

  const handleDownloadQr = async (qr: PaymentQrCode) => {
    const url = getPublicAssetUrl(qr.image_path);
    if (!url) {
      return;
    }

    const baseName =
      qr.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
      "payment";
    const fileName = `${baseName}-qr.png`;

    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error("Download failed");
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const nextErrors: Partial<Record<FieldErrorKey, string>> = {};

    if (buyerName.trim().length < 2) {
      nextErrors.buyerName = "Ilagay ang iyong buong pangalan.";
    }

    if (!normalizePhPhone(buyerPhone)) {
      nextErrors.buyerPhone =
        "Maglagay ng tamang PH mobile number (hal. 0917 123 4567).";
    }

    if (fulfillmentMethod === "cod" && deliveryAddress.trim().length < 5) {
      nextErrors.deliveryAddress =
        "Ilagay ang kumpletong address at landmark para sa COD / LBC padala.";
    }

    if (
      isQrPaymentMode &&
      !receiptImagePath &&
      paymentReference.trim().length === 0
    ) {
      nextErrors.paymentProof =
        "Mag-upload ng screenshot ng receipt o maglagay ng Reference Number bago mag-submit.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSubmitError(
        "May kulang o mali sa mga detalye. Paki-check ang mga pulang paalala sa form."
      );
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    const payload: CreateOrderPayload = {
      buyerName: buyerName.trim(),
      buyerPhone: buyerPhone.trim(),
      buyerMessenger: buyerMessenger.trim() || null,
      fulfillmentMethod,
      deliveryAddress:
        fulfillmentMethod === "cod" ? deliveryAddress.trim() : null,
      pickupNote:
        fulfillmentMethod === "cop" ? pickupNote.trim() || null : null,
      requestedPaymentChoice: effectivePaymentChoice,
      qrCodeLabel: isQrPaymentMode ? selectedQrLabel.trim() || null : null,
      receiptImagePath: isQrPaymentMode ? receiptImagePath : null,
      paymentReference: isQrPaymentMode
        ? paymentReference.trim() || null
        : null,
      items: items.map((item) =>
        item.itemType === "catalog"
          ? {
              itemType: "catalog",
              productId: item.productId,
              quantity: item.quantity,
            }
          : {
              itemType: "custom_tari",
              quantity: item.quantity,
              optionIds: item.optionIds,
              specsSnapshot: item.specs,
              notes: item.notes ?? null,
              referenceImagePath: item.referenceImagePath ?? null,
              isForQuote: item.isForQuote,
            }
      ),
    };

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as {
        orderCode?: string;
        order?: Order;
        items?: OrderItem[];
        error?: string;
      } | null;

      if (!response.ok || !data?.orderCode || !data?.order || !data?.items) {
        setSubmitError(
          data?.error ??
            "Hindi na-save ang iyong order. Paki-check ang mga detalye at subukan ulit."
        );
        return;
      }

      saveOrderConfirmationSnapshot(data.order, data.items, settings);
      setSubmittedOrderCode(data.orderCode);
      clearCart();
      router.push(`/order/${encodeURIComponent(data.orderCode)}`);
    } catch {
      setSubmitError(
        "Nagkaroon ng problema sa koneksyon habang ipinapadala ang order. Pakisubukan muli."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
        <p className="text-lg font-bold text-[var(--color-foreground)]">
          Binabasa ang iyong cart...
        </p>
        <p className="mt-1 text-base text-[var(--color-muted-foreground)]">
          Sandali lang po, inihahanda ang checkout form.
        </p>
      </div>
    );
  }

  if (submittedOrderCode) {
    return (
      <section
        role="status"
        className="rounded-2xl border-2 border-[var(--color-success)] bg-[var(--color-card)] p-6 text-center sm:p-10"
      >
        <CheckCircle2
          className="mx-auto mb-3 h-12 w-12 text-[var(--color-success)]"
          aria-hidden={true}
        />
        <h2 className="text-2xl font-bold text-[var(--color-foreground)]">
          Natanggap ang order, binubuksan ang detalye...
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-[17px] text-[var(--color-muted-foreground)] tabular-nums">
          Order Code: <strong>{submittedOrderCode}</strong>. Sandali lang po,
          inihahanda ang iyong kumpirmasyon.
        </p>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-6 text-center sm:p-10">
        <ShoppingCart
          className="mx-auto mb-3 h-12 w-12 text-[var(--color-muted-foreground)]"
          aria-hidden={true}
        />
        <h2 className="text-2xl font-bold text-[var(--color-foreground)]">
          Walang laman ang iyong cart
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-[17px] text-[var(--color-muted-foreground)]">
          Magdagdag muna ng pre-cut garol, ready-made tari, o magpagawa ng
          custom tari bago mag-checkout.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
          >
            <Store className="h-5 w-5" aria-hidden={true} />
            <span>Tingnan ang mga Talim</span>
          </Link>

          {settings.custom_tari_enabled ? (
            <Link
              href="/custom-tari"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-card)] px-6 text-base font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-muted)]"
            >
              <Hammer className="h-5 w-5" aria-hidden={true} />
              <span>Pagawa ng Custom Tari</span>
            </Link>
          ) : null}

          <Link
            href="/track"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
          >
            <PackageCheck className="h-5 w-5" aria-hidden={true} />
            <span>I-track ang Existing Order</span>
          </Link>
        </div>
      </section>
    );
  }

  const lbcNoticeText = settings.lbc_checkout_note?.trim() || DEFAULT_LBC_NOTICE;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Step-numbered checkout sections */}
        <div className="space-y-6 lg:col-span-7">
          {/* Section 1: Buyer Details */}
          <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
            <div className="border-b border-[var(--color-border)] pb-3">
              <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                1. Detalye ng Umorder
              </h2>
              <p className="mt-1 text-base text-[var(--color-muted-foreground)]">
                Walang kailangang login. Isulat lang kung sino ang tatanggap ng
                order.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="buyer-name"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Buong Pangalan <span className="text-[var(--color-destructive)]">*</span>
              </label>
              <input
                id="buyer-name"
                name="buyerName"
                type="text"
                autoComplete="name"
                required
                value={buyerName}
                onChange={(event) => {
                  setBuyerName(event.target.value);
                  clearFieldError("buyerName");
                }}
                aria-invalid={Boolean(fieldErrors.buyerName)}
                aria-describedby={
                  fieldErrors.buyerName ? "buyer-name-error" : undefined
                }
                placeholder="Halimbawa: Ramon Dela Cruz"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-[17px] text-[var(--color-foreground)] placeholder:text-[#78716C]"
              />
              {fieldErrors.buyerName ? (
                <p
                  id="buyer-name-error"
                  role="alert"
                  className="flex items-center gap-2 text-base font-semibold text-[var(--color-destructive)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden={true} />
                  <span>{fieldErrors.buyerName}</span>
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="buyer-phone"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Mobile Number (PH) <span className="text-[var(--color-destructive)]">*</span>
              </label>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Halimbawa: 0917 123 4567 o +639171234567. Ang huling 4 na numero
                ay gagamitin mo sa pag-track ng order.
              </p>
              <input
                id="buyer-phone"
                name="buyerPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={buyerPhone}
                onChange={(event) => {
                  setBuyerPhone(event.target.value);
                  clearFieldError("buyerPhone");
                }}
                aria-invalid={Boolean(fieldErrors.buyerPhone)}
                aria-describedby={
                  fieldErrors.buyerPhone ? "buyer-phone-error" : undefined
                }
                placeholder="0917 123 4567"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-[17px] text-[var(--color-foreground)] tabular-nums placeholder:text-[#78716C]"
              />
              {fieldErrors.buyerPhone ? (
                <p
                  id="buyer-phone-error"
                  role="alert"
                  className="flex items-center gap-2 text-base font-semibold text-[var(--color-destructive)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden={true} />
                  <span>{fieldErrors.buyerPhone}</span>
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="buyer-messenger"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Pangalan sa Facebook / Messenger (Opsyonal)
              </label>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Para madali ka naming makilala kapag nag-chat ka sa Messenger.
              </p>
              <input
                id="buyer-messenger"
                name="buyerMessenger"
                type="text"
                value={buyerMessenger}
                onChange={(event) => setBuyerMessenger(event.target.value)}
                placeholder="Halimbawa: Ramon Cruz"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-[17px] text-[var(--color-foreground)] placeholder:text-[#78716C]"
              />
            </div>
          </section>

          {/* Section 2: Fulfillment Method */}
          <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
            <div className="border-b border-[var(--color-border)] pb-3">
              <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                2. Paraan ng Pagkuha (COD / Pickup)
              </h2>
              <p className="mt-1 text-base text-[var(--color-muted-foreground)]">
                Piliin kung ipapadala sa iyong lugar o kukunin nang personal.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setFulfillmentMethod("cod")}
                aria-pressed={fulfillmentMethod === "cod"}
                className={`flex min-h-[72px] items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                  fulfillmentMethod === "cod"
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
                }`}
              >
                <Truck className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
                <div>
                  <span className="block text-base font-bold">
                    Cash on Delivery / Padala (LBC)
                  </span>
                  <span
                    className={`mt-0.5 block text-sm ${
                      fulfillmentMethod === "cod"
                        ? "text-[#E7E5E4]"
                        : "text-[var(--color-muted-foreground)]"
                    }`}
                  >
                    Ipapadala sa bahay o LBC branch
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFulfillmentMethod("cop")}
                aria-pressed={fulfillmentMethod === "cop"}
                className={`flex min-h-[72px] items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                  fulfillmentMethod === "cop"
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
                }`}
              >
                <MapPin className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
                <div>
                  <span className="block text-base font-bold">
                    Cash on Pickup (COP)
                  </span>
                  <span
                    className={`mt-0.5 block text-sm ${
                      fulfillmentMethod === "cop"
                        ? "text-[#E7E5E4]"
                        : "text-[var(--color-muted-foreground)]"
                    }`}
                  >
                    Pick-up nang personal sa pandayan
                  </span>
                </div>
              </button>
            </div>

            {fulfillmentMethod === "cod" ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="delivery-address"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Kumpletong Delivery Address at Landmark{" "}
                    <span className="text-[var(--color-destructive)]">*</span>
                  </label>
                  <p className="text-sm text-[var(--color-muted-foreground)]">
                    Ilagay ang house number, kalye, barangay, bayan/lungsod,
                    probinsya, at malapit na landmark (o LBC branch kung pick-up sa
                    LBC).
                  </p>
                  <textarea
                    id="delivery-address"
                    name="deliveryAddress"
                    rows={3}
                    required
                    value={deliveryAddress}
                    onChange={(event) => {
                      setDeliveryAddress(event.target.value);
                      clearFieldError("deliveryAddress");
                    }}
                    aria-invalid={Boolean(fieldErrors.deliveryAddress)}
                    aria-describedby={
                      fieldErrors.deliveryAddress
                        ? "delivery-address-error"
                        : undefined
                    }
                    placeholder="Halimbawa: Brgy. San Isidro, Lipa City, Batangas (malapit sa simbahan)"
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-[17px] text-[var(--color-foreground)] placeholder:text-[#78716C]"
                  />
                  {fieldErrors.deliveryAddress ? (
                    <p
                      id="delivery-address-error"
                      role="alert"
                      className="flex items-center gap-2 text-base font-semibold text-[var(--color-destructive)]"
                    >
                      <AlertCircle
                        className="h-4 w-4 shrink-0"
                        aria-hidden={true}
                      />
                      <span>{fieldErrors.deliveryAddress}</span>
                    </p>
                  ) : null}
                </div>

                <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-accent)] bg-[#FFFBEB] p-4 text-base text-[var(--color-foreground)]">
                  <Info
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-accent)]"
                    aria-hidden={true}
                  />
                  <div className="space-y-1">
                    <p className="font-bold">Paalala sa LBC / Shipping Fee</p>
                    <p className="text-base leading-relaxed text-[var(--color-foreground)]">
                      {lbcNoticeText}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
                  <p className="text-base font-bold text-[var(--color-foreground)]">
                    Lokasyon at Oras ng Pickup
                  </p>
                  {settings.pickup_address ? (
                    <p className="flex items-start gap-2 text-base text-[var(--color-foreground)]">
                      <MapPin
                        className="mt-1 h-5 w-5 shrink-0 text-[var(--color-accent)]"
                        aria-hidden={true}
                      />
                      <span>{settings.pickup_address}</span>
                    </p>
                  ) : null}
                  {settings.pickup_hours ? (
                    <p className="flex items-start gap-2 text-base text-[var(--color-muted-foreground)]">
                      <Clock
                        className="mt-1 h-5 w-5 shrink-0 text-[var(--color-accent)]"
                        aria-hidden={true}
                      />
                      <span>{settings.pickup_hours}</span>
                    </p>
                  ) : null}
                  {settings.pickup_instructions ? (
                    <p className="text-base text-[var(--color-muted-foreground)]">
                      {settings.pickup_instructions}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pickup-note"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Kailan mo gustong kunin? / Note sa Pickup (Opsyonal)
                  </label>
                  <input
                    id="pickup-note"
                    name="pickupNote"
                    type="text"
                    value={pickupNote}
                    onChange={(event) => setPickupNote(event.target.value)}
                    placeholder="Halimbawa: Bukas ng hapon, mga 3:00 PM"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-[17px] text-[var(--color-foreground)] placeholder:text-[#78716C]"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Section 3: Payment Mode & QR Upload */}
          <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
            <div className="border-b border-[var(--color-border)] pb-3">
              <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                3. Paraan ng Pagbayad
              </h2>
              <p className="mt-1 text-base text-[var(--color-muted-foreground)]">
                {effectiveHasQuoteItems
                  ? "May custom item na pa-quote sa cart."
                  : "Piliin kung Cash sa pagkuha o magpapadala via QR Code."}
              </p>
            </div>

            {effectiveHasQuoteItems ? (
              <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-warning)] bg-[#FFFBEB] p-5">
                <Info
                  className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-warning)]"
                  aria-hidden={true}
                />
                <div className="space-y-1.5">
                  <p className="text-lg font-bold text-[var(--color-foreground)]">
                    Pa-quote muna sa Seller (Walang Bayad Ngayon)
                  </p>
                  <p className="text-base leading-relaxed text-[var(--color-foreground)]">
                    Ire-review muna ng seller ang iyong custom request at
                    magse-send ng final presyo bago magbayad.
                  </p>
                  <p className="text-sm font-semibold text-[var(--color-muted-foreground)]">
                    Makikita mo ang na-update na presyo sa Order Tracker gamit
                    ang iyong Order Code.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-3">
                  {/* Option 1: Full Cash */}
                  <button
                    type="button"
                    disabled={!cashAllowed}
                    onClick={() => {
                      setRequestedPaymentChoice("cash");
                      clearFieldError("paymentProof");
                    }}
                    aria-pressed={effectivePaymentChoice === "cash"}
                    className={`flex min-h-[64px] w-full items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                      !cashAllowed
                        ? "cursor-not-allowed border-[var(--color-border)] bg-[var(--color-muted)] opacity-75"
                        : effectivePaymentChoice === "cash"
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                          : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
                    }`}
                  >
                    <Wallet
                      className="mt-0.5 h-6 w-6 shrink-0"
                      aria-hidden={true}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-base font-bold">
                        {fulfillmentMethod === "cod"
                          ? "Cash on Delivery (Buong Cash sa Pag-deliver)"
                          : "Cash on Pickup (Buong Cash sa Pag-pickup)"}
                      </span>
                      {cashAllowed ? (
                        <span
                          className={`mt-0.5 block text-sm tabular-nums ${
                            effectivePaymentChoice === "cash"
                              ? "text-[#E7E5E4]"
                              : "text-[var(--color-muted-foreground)]"
                          }`}
                        >
                          Babayaran pagdating ng order: {formatPhp(fixedSubtotal)}
                        </span>
                      ) : depositAllowed ? (
                        <span className="mt-1 block text-sm font-semibold text-[var(--color-warning)]">
                          Hindi available ang buong cash dahil kailangan ng{" "}
                          {settings.deposit_percent}% QR downpayment para sa
                          custom tari. Pumili ng QR Downpayment o Full QR sa
                          ibaba.
                        </span>
                      ) : (
                        <span className="mt-1 block text-sm font-semibold text-[var(--color-warning)]">
                          Hindi available ang buong cash para sa custom tari.
                          Pumili ng Full Payment via Bank / E-Wallet QR sa ibaba.
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Option 2: Partial QR Deposit (Custom Tari only) */}
                  {depositAllowed && depositPreview ? (
                    <button
                      type="button"
                      onClick={() => setRequestedPaymentChoice("qr_deposit")}
                      aria-pressed={effectivePaymentChoice === "qr_deposit"}
                      className={`flex min-h-[64px] w-full items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                        effectivePaymentChoice === "qr_deposit"
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                          : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
                      }`}
                    >
                      <QrCode
                        className="mt-0.5 h-6 w-6 shrink-0"
                        aria-hidden={true}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="block text-base font-bold">
                          Partial QR Downpayment ({settings.deposit_percent}%) +{" "}
                          {fulfillmentMethod === "cod"
                            ? "COD Balance"
                            : "Cash on Pickup Balance"}
                        </span>
                        <div
                          className={`space-y-0.5 text-sm font-semibold tabular-nums ${
                            effectivePaymentChoice === "qr_deposit"
                              ? "text-[#E7E5E4]"
                              : "text-[var(--color-foreground)]"
                          }`}
                        >
                          <p>
                            Downpayment via QR ngayon:{" "}
                            {formatPhp(depositPreview.depositRequired)}
                          </p>
                          <p>
                            Natitirang balanse sa{" "}
                            {fulfillmentMethod === "cod" ? "COD" : "Pickup"}:{" "}
                            {formatPhp(depositPreview.balanceDue)}
                          </p>
                        </div>
                        {catalogItems.length > 0 ? (
                          <p
                            className={`text-xs ${
                              effectivePaymentChoice === "qr_deposit"
                                ? "text-[#D6D3D1]"
                                : "text-[var(--color-muted-foreground)]"
                            }`}
                          >
                            Ang {settings.deposit_percent}% downpayment ay
                            kinukwenta sa custom tari lang; ang ibang items ay
                            kasama sa balanse.
                          </p>
                        ) : null}
                      </div>
                    </button>
                  ) : null}

                  {/* Option 3: Full QR Transfer */}
                  <button
                    type="button"
                    onClick={() => setRequestedPaymentChoice("qr_full")}
                    aria-pressed={effectivePaymentChoice === "qr_full"}
                    className={`flex min-h-[64px] w-full items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                      effectivePaymentChoice === "qr_full"
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                        : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
                    }`}
                  >
                    <QrCode
                      className="mt-0.5 h-6 w-6 shrink-0"
                      aria-hidden={true}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-base font-bold">
                        Full Payment via Bank / E-Wallet QR
                      </span>
                      <span
                        className={`mt-0.5 block text-sm tabular-nums ${
                          effectivePaymentChoice === "qr_full"
                            ? "text-[#E7E5E4]"
                            : "text-[var(--color-muted-foreground)]"
                        }`}
                      >
                        Bayaran nang buo via QR ngayon:{" "}
                        {formatPhp(fixedSubtotal)}
                      </span>
                    </div>
                  </button>
                </div>

                {/* QR Transfer Details + Proof of Payment */}
                {isQrPaymentMode ? (
                  <div className="space-y-5 rounded-2xl border-2 border-[var(--color-accent)] bg-[var(--color-background)] p-4 sm:p-5">
                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
                      <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-accent)]">
                        Eksaktong Halagang Ipapadala Ngayon
                      </p>
                      <p className="mt-1 text-3xl font-bold text-[var(--color-foreground)] tabular-nums">
                        {formatPhp(amountToTransferNow)}
                      </p>
                      {effectivePaymentChoice === "qr_deposit" &&
                      financials?.ok ? (
                        <p className="mt-1 text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                          Natitirang balanse sa{" "}
                          {fulfillmentMethod === "cod" ? "delivery" : "pickup"}:{" "}
                          {formatPhp(financials.balanceDue)}
                        </p>
                      ) : null}
                    </div>

                    {activeQrCodes.length > 0 ? (
                      <div className="space-y-3">
                        <p className="text-base font-bold text-[var(--color-foreground)]">
                          Pumili at mag-scan sa alinman sa mga QR account:
                        </p>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          {activeQrCodes.map((qr) => {
                            const qrImageUrl = getPublicAssetUrl(qr.image_path);
                            const isSelected = selectedQrLabel === qr.label;
                            return (
                              <div
                                key={qr.id}
                                className={`flex flex-col justify-between gap-3 rounded-xl border-2 bg-[var(--color-card)] p-4 ${
                                  isSelected
                                    ? "border-[var(--color-primary)]"
                                    : "border-[var(--color-border)]"
                                }`}
                              >
                                <div className="space-y-3">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedQrLabel(qr.label)}
                                    aria-pressed={isSelected}
                                    className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-lg border px-3 text-left text-base font-bold ${
                                      isSelected
                                        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                                        : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)]"
                                    }`}
                                  >
                                    <span>{qr.label}</span>
                                    {isSelected ? (
                                      <CheckCircle2
                                        className="h-5 w-5 shrink-0"
                                        aria-hidden={true}
                                      />
                                    ) : null}
                                  </button>

                                  {qrImageUrl ? (
                                    <div className="flex justify-center rounded-xl border border-[var(--color-border)] bg-white p-3">
                                      <img
                                        src={qrImageUrl}
                                        alt={`QR Code para sa ${qr.label}`}
                                        className="h-44 w-44 object-contain"
                                      />
                                    </div>
                                  ) : null}

                                  <div className="space-y-1 text-sm">
                                    <p className="font-semibold text-[var(--color-muted-foreground)]">
                                      Pangalan:{" "}
                                      <span className="font-bold text-[var(--color-foreground)]">
                                        {qr.account_name}
                                      </span>
                                    </p>
                                    <p className="font-semibold text-[var(--color-muted-foreground)]">
                                      Account Number:{" "}
                                      <span className="font-bold text-[var(--color-foreground)] tabular-nums">
                                        {qr.account_number}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-col gap-3">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyAccountNumber(qr)}
                                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3 text-sm font-bold text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
                                  >
                                    {copiedQrId === qr.id ? (
                                      <>
                                        <Check
                                          className="h-4 w-4 text-[var(--color-success)]"
                                          aria-hidden={true}
                                        />
                                        <span>Nakopya ang Number!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy
                                          className="h-4 w-4"
                                          aria-hidden={true}
                                        />
                                        <span>Kopyahin ang Number</span>
                                      </>
                                    )}
                                  </button>

                                  {qrImageUrl ? (
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadQr(qr)}
                                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-sm font-bold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
                                    >
                                      <Download
                                        className="h-4 w-4"
                                        aria-hidden={true}
                                      />
                                      <span>I-download ang QR</span>
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
                        <p className="text-base font-bold text-[var(--color-foreground)]">
                          Wala pang naka-post na QR Code sa page na ito.
                        </p>
                        <p className="text-sm text-[var(--color-muted-foreground)]">
                          Mag-message sa Messenger o mag-text para hingin ang
                          GCash / Bank account ng seller, o pumili muna ng Cash
                          on Delivery / Pickup.
                        </p>
                        <SellerContactButtons
                          messengerUrl={settings.messenger_url}
                          smsNumber={settings.sms_number}
                          smsMessage="Magandang araw po, hihingi po ako ng QR / GCash number para sa bayad."
                        />
                      </div>
                    )}

                    {/* Receipt Upload & Reference Number */}
                    <div className="space-y-4 border-t border-[var(--color-border)] pt-4">
                      <div>
                        <p className="text-base font-bold text-[var(--color-foreground)]">
                          Patunay ng Bayad (Kailangan ng kahit ISA){" "}
                          <span className="text-[var(--color-destructive)]">
                            *
                          </span>
                        </p>
                        <p className="text-sm text-[var(--color-muted-foreground)]">
                          Mag-upload ng Screenshot ng Receipt O ilagay ang
                          Reference Number (puwede ring pareho).
                        </p>
                      </div>

                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <label
                            htmlFor="receipt-upload"
                            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]"
                          >
                            <Upload className="h-5 w-5" aria-hidden={true} />
                            <span>
                              {uploadingReceipt
                                ? "Ina-upload ang receipt..."
                                : receiptPreviewUrl
                                  ? "Palitan ang Receipt Screenshot"
                                  : "Mag-upload ng Screenshot ng Receipt"}
                            </span>
                          </label>
                          <input
                            id="receipt-upload"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleReceiptSelect}
                            disabled={uploadingReceipt}
                            className="sr-only"
                          />

                          {receiptPreviewUrl ? (
                            <button
                              type="button"
                              onClick={clearReceiptPhoto}
                              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-semibold text-[var(--color-destructive)] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="h-5 w-5" aria-hidden={true} />
                              <span>Alisin</span>
                            </button>
                          ) : null}
                        </div>

                        {receiptPreviewUrl ? (
                          <div className="flex items-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3">
                            <img
                              src={receiptPreviewUrl}
                              alt="Preview ng payment receipt"
                              className="h-20 w-20 rounded-lg border border-[var(--color-border)] object-cover"
                            />
                            <div className="text-sm font-semibold">
                              {receiptImagePath ? (
                                <p className="text-[var(--color-success)]">
                                  Na-upload na ang screenshot ng receipt.
                                </p>
                              ) : (
                                <p className="text-[var(--color-muted-foreground)]">
                                  {uploadingReceipt
                                    ? "Pinapaliit at ina-upload ang screenshot..."
                                    : "Nakahanda ang preview."}
                                </p>
                              )}
                            </div>
                          </div>
                        ) : null}

                        {receiptUploadError ? (
                          <p
                            role="alert"
                            className="flex items-start gap-2 rounded-xl border border-[var(--color-warning)] bg-[#FFFBEB] p-3 text-sm font-semibold text-[#92400E]"
                          >
                            <AlertCircle
                              className="mt-0.5 h-4 w-4 shrink-0"
                              aria-hidden={true}
                            />
                            <span>{receiptUploadError}</span>
                          </p>
                        ) : null}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="payment-reference"
                          className="block text-base font-bold text-[var(--color-foreground)]"
                        >
                          Reference Number ng Bayad
                        </label>
                        <p className="text-sm text-[var(--color-muted-foreground)]">
                          Halimbawa: Reference Number mula sa GCash, Maya, o
                          Bank transfer slip.
                        </p>
                        <input
                          id="payment-reference"
                          name="paymentReference"
                          type="text"
                          value={paymentReference}
                          onChange={(event) => {
                            setPaymentReference(event.target.value);
                            clearFieldError("paymentProof");
                          }}
                          aria-invalid={Boolean(fieldErrors.paymentProof)}
                          aria-describedby={
                            fieldErrors.paymentProof
                              ? "payment-proof-error"
                              : undefined
                          }
                          placeholder="Halimbawa: 100234567890"
                          className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-[17px] text-[var(--color-foreground)] tabular-nums placeholder:text-[#78716C]"
                        />
                      </div>

                      {fieldErrors.paymentProof ? (
                        <p
                          id="payment-proof-error"
                          role="alert"
                          className="flex items-start gap-2 rounded-xl border border-[var(--color-destructive)] bg-[#FEF2F2] p-3 text-base font-semibold text-[var(--color-destructive)]"
                        >
                          <AlertCircle
                            className="mt-0.5 h-5 w-5 shrink-0"
                            aria-hidden={true}
                          />
                          <span>{fieldErrors.paymentProof}</span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 cols: Order Summary & Submit */}
        <aside className="lg:col-span-5">
          <div className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6 lg:sticky lg:top-6">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
              <div>
                <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                  Buod ng Order
                </h2>
                <p className="text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                  {itemCount} piraso lahat
                </p>
              </div>
              <button
                type="button"
                onClick={openCart}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-sm font-bold text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
              >
                <ShoppingCart className="h-4 w-4" aria-hidden={true} />
                <span>I-edit ang Cart</span>
              </button>
            </div>

            <ul className="divide-y divide-[var(--color-border)]">
              {items.map((item) => {
                const itemRequiresQuote =
                  item.itemType === "custom_tari" &&
                  (item.isForQuote ||
                    settings.custom_tari_quote_only ||
                    item.unitPrice === null);
                const lineTotal =
                  itemRequiresQuote || item.unitPrice === null
                    ? null
                    : item.unitPrice * item.quantity;
                return (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="inline-block rounded bg-[var(--color-muted)] px-2 py-0.5 text-xs font-bold uppercase text-[var(--color-muted-foreground)]">
                          {item.itemType === "custom_tari"
                            ? itemRequiresQuote
                              ? "Custom Tari • Pa-quote"
                              : "Custom Tari"
                            : PRODUCT_CATEGORY_LABELS[item.category]}
                        </span>
                        <p className="mt-1 text-base font-bold text-[var(--color-foreground)]">
                          {item.quantity} × {item.title}
                        </p>
                        {item.itemType === "custom_tari" ? (
                          <p className="mt-0.5 text-sm text-[var(--color-muted-foreground)]">
                            {item.specs.curve} • {item.specs.length} •{" "}
                            {item.specs.steel} • {item.specs.ring} •{" "}
                            {item.specs.finish}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-sm text-[var(--color-muted-foreground)]">
                            {item.specsSummary}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-base font-bold text-[var(--color-foreground)] tabular-nums">
                        {lineTotal === null ? "Pa-quote" : formatPhp(lineTotal)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="space-y-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
              <div className="flex items-baseline justify-between gap-3 text-base">
                <span className="font-semibold text-[var(--color-muted-foreground)]">
                  Subtotal ng mga Talim:
                </span>
                <span className="text-xl font-bold text-[var(--color-foreground)] tabular-nums">
                  {effectiveHasQuoteItems ? "Pa-quote pa" : formatPhp(fixedSubtotal)}
                </span>
              </div>

              {fulfillmentMethod === "cod" ? (
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold text-[var(--color-muted-foreground)]">
                    LBC / Shipping Fee:
                  </span>
                  <span className="font-bold text-[var(--color-foreground)]">
                    Hindi pa kasama
                  </span>
                </div>
              ) : (
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold text-[var(--color-muted-foreground)]">
                    Pickup Fee:
                  </span>
                  <span className="font-bold text-[var(--color-success)]">
                    ₱0 (Pick-up)
                  </span>
                </div>
              )}

              {!effectiveHasQuoteItems && financials?.ok ? (
                <>
                  {financials.depositRequired !== null ? (
                    <div className="flex items-baseline justify-between gap-3 border-t border-[var(--color-border)] pt-2 text-base">
                      <span className="font-bold text-[var(--color-accent)]">
                        Downpayment via QR ngayon:
                      </span>
                      <span className="text-lg font-bold text-[var(--color-accent)] tabular-nums">
                        {formatPhp(financials.depositRequired)}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex items-baseline justify-between gap-3 border-t border-[var(--color-border)] pt-2">
                    <span className="text-base font-bold text-[var(--color-foreground)]">
                      {effectivePaymentChoice === "qr_full"
                        ? "Babayaran via QR ngayon:"
                        : fulfillmentMethod === "cod"
                          ? "Balanse sa COD:"
                          : "Balanse sa Pickup:"}
                    </span>
                    <span className="text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
                      {formatPhp(financials.balanceDue)}
                    </span>
                  </div>
                </>
              ) : null}
            </div>

            {submitError ? (
              <div
                role="alert"
                className="space-y-3 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-4 text-base font-semibold text-[var(--color-destructive)]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0"
                    aria-hidden={true}
                  />
                  <span>{submitError}</span>
                </div>
                <button
                  type="button"
                  onClick={openCart}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-destructive)] bg-white px-4 text-sm font-bold text-[var(--color-destructive)] hover:bg-[#FEF2F2]"
                >
                  <ShoppingCart className="h-4 w-4" aria-hidden={true} />
                  <span>Buksan ang Cart</span>
                </button>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting || uploadingReceipt}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-xl bg-[var(--color-primary)] px-6 text-lg font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {isSubmitting
                  ? "Ipinapadala ang iyong order..."
                  : uploadingReceipt
                    ? "Hinihintay ang receipt upload..."
                    : effectiveHasQuoteItems
                      ? "Ipadala ang Quote Request"
                      : "I-confirm at Ipadala ang Order"}
              </span>
              <ArrowRight className="h-5 w-5" aria-hidden={true} />
            </button>

            <p className="text-sm leading-relaxed text-[var(--color-muted-foreground)]">
              {settings.compliance_notice}
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
}
