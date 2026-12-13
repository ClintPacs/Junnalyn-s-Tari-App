"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Hammer,
  Info,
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
import {
  formatPhp,
  ORDER_STATUS_LABELS,
  PRODUCT_CATEGORY_LABELS,
} from "@/lib/domain/tagalog";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type CreateOrderPayload,
} from "@/lib/domain/validation";
import { compressImageFile } from "@/lib/media/compress";
import { saveRecentOrder } from "@/lib/orders/recent-orders";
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
  | "pickupNote"
  | "paymentProof";

type CheckoutWizardStep = 1 | 2 | 3;

const CHECKOUT_WIZARD_STEPS: Array<{
  step: CheckoutWizardStep;
  label: string;
}> = [
  { step: 1, label: "Detalye Mo" },
  { step: 2, label: "LBC COD / COP" },
  { step: 3, label: "Bayad & Kumpirma" },
];

const DEFAULT_LBC_NOTICE =
  "Parehong LBC ang Cash on Delivery (COD) at Cash on Pickup (COP). Hindi pa kasama ang LBC shipping fee sa total — babayaran direkta sa LBC o ia-update ng seller kapag naipadala na.";

function scrollWizardToTop(): void {
  if (
    typeof window !== "undefined" &&
    !window.navigator.userAgent.toLowerCase().includes("jsdom") &&
    typeof window.scrollTo === "function"
  ) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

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

  const [step, setStep] = useState<CheckoutWizardStep>(1);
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

  const getStep1Errors = (): Partial<Record<FieldErrorKey, string>> => {
    const errors: Partial<Record<FieldErrorKey, string>> = {};
    if (buyerName.trim().length < 2) {
      errors.buyerName = "Ilagay ang iyong buong pangalan.";
    }
    if (!normalizePhPhone(buyerPhone)) {
      errors.buyerPhone =
        "Maglagay ng tamang PH mobile number (hal. 0917 123 4567).";
    }
    return errors;
  };

  const getStep2Errors = (): Partial<Record<FieldErrorKey, string>> => {
    const errors: Partial<Record<FieldErrorKey, string>> = {};
    if (fulfillmentMethod === "cod" && deliveryAddress.trim().length < 8) {
      errors.deliveryAddress =
        "Paki-lagay ang kumpletong address para sa LBC Cash on Delivery.";
    }
    if (fulfillmentMethod === "cop" && pickupNote.trim().length < 4) {
      errors.pickupNote =
        "Paki-lagay ang napiling LBC Branch para sa Cash on Pickup (hal. LBC SM Calamba).";
    }
    return errors;
  };

  const getStep3Errors = (): Partial<Record<FieldErrorKey, string>> => {
    const errors: Partial<Record<FieldErrorKey, string>> = {};
    if (
      isQrPaymentMode &&
      !receiptImagePath &&
      paymentReference.trim().length === 0
    ) {
      errors.paymentProof =
        "Mag-upload ng screenshot ng receipt o maglagay ng Reference Number bago mag-submit.";
    }
    return errors;
  };

  const validateStep = (targetStep: CheckoutWizardStep): boolean => {
    const stepErrors =
      targetStep === 1
        ? getStep1Errors()
        : targetStep === 2
          ? getStep2Errors()
          : getStep3Errors();

    if (Object.keys(stepErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...stepErrors }));
      setSubmitError(
        "May kulang o mali sa mga detalye. Paki-check ang mga pulang paalala sa ibaba."
      );
      return false;
    }

    setSubmitError(null);
    return true;
  };

  const goToStep = (targetStep: CheckoutWizardStep) => {
    if (targetStep === step) {
      return;
    }

    if (targetStep < step) {
      setSubmitError(null);
      setStep(targetStep);
      scrollWizardToTop();
      return;
    }

    for (let s = step; s < targetStep; s++) {
      if (!validateStep(s as CheckoutWizardStep)) {
        setStep(s as CheckoutWizardStep);
        return;
      }
    }

    setSubmitError(null);
    setStep(targetStep);
    scrollWizardToTop();
  };

  const handlePrevStep = () => {
    if (step > 1) {
      goToStep((step - 1) as CheckoutWizardStep);
    }
  };

  const handleNextStep = () => {
    if (!validateStep(step)) {
      return;
    }
    if (step < 3) {
      setStep((prev) => (prev + 1) as CheckoutWizardStep);
      scrollWizardToTop();
    }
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

    if (step < 3) {
      handleNextStep();
      return;
    }

    if (isSubmitting || uploadingReceipt) {
      return;
    }

    setSubmitError(null);

    const step1Errors = getStep1Errors();
    if (Object.keys(step1Errors).length > 0) {
      setFieldErrors(step1Errors);
      setStep(1);
      setSubmitError(
        "May kulang o mali sa Hakbang 1 (Detalye Mo). Paki-check ang mga pulang paalala."
      );
      return;
    }

    const step2Errors = getStep2Errors();
    if (Object.keys(step2Errors).length > 0) {
      setFieldErrors(step2Errors);
      setStep(2);
      setSubmitError(
        "May kulang o mali sa Hakbang 2 (LBC COD o LBC Branch). Paki-check ang mga pulang paalala."
      );
      return;
    }

    const step3Errors = getStep3Errors();
    if (Object.keys(step3Errors).length > 0) {
      setFieldErrors(step3Errors);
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
      pickupNote: fulfillmentMethod === "cop" ? pickupNote.trim() : null,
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
      saveRecentOrder({
        orderCode: data.order.order_code,
        buyerName: data.order.buyer_name,
        createdAt: data.order.created_at,
        fulfillmentMethod: data.order.fulfillment_method,
        statusLabel: ORDER_STATUS_LABELS[data.order.status],
        finalTotal: data.order.final_total,
      });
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
          Magdagdag muna ng pre-cut blade, garol, ready-made tari, o magpagawa
          ng custom tari bago mag-checkout.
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
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#E5DDD0]"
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
      {/* Compact 3-Step Wizard Progress Header */}
      <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center rounded-lg bg-[var(--color-primary)] px-3 py-1 text-sm font-bold text-[var(--color-on-primary)] tabular-nums">
            Hakbang {step} ng 3
          </span>
          <p className="text-sm font-semibold text-[var(--color-muted-foreground)]">
            Sundin lang ang 3 madaling hakbang para makumpirma ang order.
          </p>
        </div>

        <div
          aria-label="Mga Hakbang sa Checkout"
          className="grid grid-cols-3 gap-3"
        >
          {CHECKOUT_WIZARD_STEPS.map((item) => {
            const isCurrent = item.step === step;
            const isPast = item.step < step;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => goToStep(item.step)}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border-2 px-3 py-2 text-left transition-colors sm:flex-row sm:items-center sm:gap-2 ${
                  isCurrent
                    ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-on-accent)]"
                    : isPast
                      ? "border-[var(--color-primary)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                      : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)]"
                }`}
              >
                <span className="text-xs font-bold uppercase tracking-wide tabular-nums sm:text-sm">
                  {item.step}.
                </span>
                <span className="text-sm font-bold leading-tight sm:text-base">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Active Wizard Step */}
        <div className="space-y-6 lg:col-span-7">
          {step === 1 ? (
            <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
              <div className="border-b border-[var(--color-border)] pb-3">
                <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                  1. Detalye Mo
                </h2>
                <p className="mt-1 text-base text-[var(--color-muted-foreground)]">
                  Walang kailangang login. Isulat lang kung sino ang tatanggap
                  ng padala.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="buyer-name"
                  className="block text-base font-bold text-[var(--color-foreground)]"
                >
                  Buong Pangalan{" "}
                  <span className="text-[var(--color-destructive)]">*</span>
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
                    setSubmitError(null);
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
                  Mobile Number (PH){" "}
                  <span className="text-[var(--color-destructive)]">*</span>
                </label>
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  Halimbawa: 0917 123 4567 o +639171234567. Ang huling 4 na
                  numero ay gagamitin mo sa pag-track ng order.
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
                    setSubmitError(null);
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
                  Para madali ka naming makilala kapag nag-chat ka sa Facebook.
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
          ) : null}

          {step === 2 ? (
            <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
              <div className="border-b border-[var(--color-border)] pb-3">
                <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                  2. Paraan ng LBC Padala (COD o COP Branch)
                </h2>
                <p className="mt-1 text-base text-[var(--color-muted-foreground)]">
                  Piliin kung ipapadala sa bahay (LBC COD) o kukunin sa napiling
                  LBC Branch (LBC COP).
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setFulfillmentMethod("cod");
                    clearFieldError("pickupNote");
                    setSubmitError(null);
                  }}
                  aria-pressed={fulfillmentMethod === "cod"}
                  className={`flex min-h-[76px] items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                    fulfillmentMethod === "cod"
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                      : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                  }`}
                >
                  <Truck className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
                  <div>
                    <span className="block text-base font-bold">
                      LBC Cash on Delivery (Door-to-Door)
                    </span>
                    <span
                      className={`mt-0.5 block text-sm ${
                        fulfillmentMethod === "cod"
                          ? "text-[#E7E5E4]"
                          : "text-[var(--color-muted-foreground)]"
                      }`}
                    >
                      Ihahatid ng LBC sa bahay o delivery address mo
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFulfillmentMethod("cop");
                    clearFieldError("deliveryAddress");
                    setSubmitError(null);
                  }}
                  aria-pressed={fulfillmentMethod === "cop"}
                  className={`flex min-h-[76px] items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                    fulfillmentMethod === "cop"
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                      : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                  }`}
                >
                  <Building2
                    className="mt-0.5 h-6 w-6 shrink-0"
                    aria-hidden={true}
                  />
                  <div>
                    <span className="block text-base font-bold">
                      LBC Cash on Pickup (LBC Branch)
                    </span>
                    <span
                      className={`mt-0.5 block text-sm ${
                        fulfillmentMethod === "cop"
                          ? "text-[#E7E5E4]"
                          : "text-[var(--color-muted-foreground)]"
                      }`}
                    >
                      Kukunin sa napiling LBC Branch malapit sa iyo
                    </span>
                  </div>
                </button>
              </div>

              {fulfillmentMethod === "cod" ? (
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
                    probinsya, at malapit na landmark para sa LBC door-to-door.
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
                      setSubmitError(null);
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
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor="pickup-note"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Pangalan ng LBC Branch (para sa COP){" "}
                    <span className="text-[var(--color-destructive)]">*</span>
                  </label>
                  <p className="text-sm text-[var(--color-muted-foreground)]">
                    Ilagay ang eksaktong LBC Branch na malapit sa iyo kung saan
                    mo kukunin at babayaran ang padala.
                  </p>
                  <input
                    id="pickup-note"
                    name="pickupNote"
                    type="text"
                    required
                    value={pickupNote}
                    onChange={(event) => {
                      setPickupNote(event.target.value);
                      clearFieldError("pickupNote");
                      setSubmitError(null);
                    }}
                    aria-invalid={Boolean(fieldErrors.pickupNote)}
                    aria-describedby={
                      fieldErrors.pickupNote ? "pickup-note-error" : undefined
                    }
                    placeholder="Halimbawa: LBC SM Calamba o LBC Lipa Poblacion"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-[17px] text-[var(--color-foreground)] placeholder:text-[#78716C]"
                  />
                  {fieldErrors.pickupNote ? (
                    <p
                      id="pickup-note-error"
                      role="alert"
                      className="flex items-center gap-2 text-base font-semibold text-[var(--color-destructive)]"
                    >
                      <AlertCircle
                        className="h-4 w-4 shrink-0"
                        aria-hidden={true}
                      />
                      <span>{fieldErrors.pickupNote}</span>
                    </p>
                  ) : null}
                </div>
              )}

              <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-4 text-base text-[var(--color-foreground)]">
                <Info
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-gold)]"
                  aria-hidden={true}
                />
                <div className="space-y-1">
                  <p className="font-bold text-[var(--color-gold)]">
                    Paalala sa LBC / Shipping Fee
                  </p>
                  <p className="text-base leading-relaxed text-[var(--color-foreground)]">
                    {lbcNoticeText}
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          {step === 3 ? (
            <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
              <div className="border-b border-[var(--color-border)] pb-3">
                <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                  3. Paraan ng Pagbayad & Kumpirmasyon
                </h2>
                <p className="mt-1 text-base text-[var(--color-muted-foreground)]">
                  {effectiveHasQuoteItems
                    ? "May custom item na pa-quote sa cart."
                    : "Piliin kung Cash sa LBC o magpapadala via QR Code."}
                </p>
              </div>

              {/* Compact Review Recap of Step 1 & Step 2 */}
              <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4 text-sm sm:text-base">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[var(--color-foreground)]">
                    Detalye ng Tatanggap at LBC Padala
                  </span>
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="inline-flex min-h-[48px] items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-sm font-bold text-[var(--color-accent)] hover:bg-[#F7F2E8]"
                  >
                    Baguhin ang Detalye
                  </button>
                </div>
                <p className="text-[var(--color-foreground)]">
                  <strong>{buyerName.trim()}</strong> •{" "}
                  <span className="tabular-nums">{buyerPhone.trim()}</span>
                </p>
                <p className="text-[var(--color-muted-foreground)]">
                  {fulfillmentMethod === "cod"
                    ? `LBC COD Address: ${deliveryAddress.trim()}`
                    : `LBC Branch (COP): ${pickupNote.trim()}`}
                </p>
              </div>

              {effectiveHasQuoteItems ? (
                <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-5">
                  <Info
                    className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-gold)]"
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
                    {/* Option 1: Full Cash via LBC */}
                    <button
                      type="button"
                      disabled={!cashAllowed}
                      onClick={() => {
                        setRequestedPaymentChoice("cash");
                        clearFieldError("paymentProof");
                        setSubmitError(null);
                      }}
                      aria-pressed={effectivePaymentChoice === "cash"}
                      className={`flex min-h-[64px] w-full items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                        !cashAllowed
                          ? "cursor-not-allowed border-[var(--color-border)] bg-[var(--color-muted)] opacity-75"
                          : effectivePaymentChoice === "cash"
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                            : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                      }`}
                    >
                      <Wallet
                        className="mt-0.5 h-6 w-6 shrink-0"
                        aria-hidden={true}
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block text-base font-bold">
                          {fulfillmentMethod === "cod"
                            ? "LBC Cash on Delivery (Buong Cash sa Pag-deliver)"
                            : "LBC Cash on Pickup (Buong Cash sa LBC Branch)"}
                        </span>
                        {cashAllowed ? (
                          <span
                            className={`mt-0.5 block text-sm tabular-nums ${
                              effectivePaymentChoice === "cash"
                                ? "text-[#E7E5E4]"
                                : "text-[var(--color-muted-foreground)]"
                            }`}
                          >
                            Babayaran sa LBC: {formatPhp(fixedSubtotal)} (+ LBC
                            fee)
                          </span>
                        ) : depositAllowed ? (
                          <span className="mt-1 block text-sm font-semibold text-[var(--color-gold)]">
                            Hindi available ang buong cash dahil kailangan ng{" "}
                            {settings.deposit_percent}% QR downpayment para sa
                            custom tari. Pumili ng QR Downpayment o Full QR sa
                            ibaba.
                          </span>
                        ) : (
                          <span className="mt-1 block text-sm font-semibold text-[var(--color-gold)]">
                            Hindi available ang buong cash para sa custom tari.
                            Pumili ng Full Payment via Bank / E-Wallet QR sa
                            ibaba.
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Option 2: Partial QR Deposit (Custom Tari only) */}
                    {depositAllowed && depositPreview ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRequestedPaymentChoice("qr_deposit");
                          setSubmitError(null);
                        }}
                        aria-pressed={effectivePaymentChoice === "qr_deposit"}
                        className={`flex min-h-[64px] w-full items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                          effectivePaymentChoice === "qr_deposit"
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                            : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                        }`}
                      >
                        <QrCode
                          className="mt-0.5 h-6 w-6 shrink-0"
                          aria-hidden={true}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="block text-base font-bold">
                            Partial QR Downpayment ({settings.deposit_percent}%)
                            +{" "}
                            {fulfillmentMethod === "cod"
                              ? "LBC COD Balance"
                              : "LBC Branch (COP) Balance"}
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
                              {fulfillmentMethod === "cod"
                                ? "LBC COD"
                                : "LBC Branch"}
                              : {formatPhp(depositPreview.balanceDue)}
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
                      onClick={() => {
                        setRequestedPaymentChoice("qr_full");
                        setSubmitError(null);
                      }}
                      aria-pressed={effectivePaymentChoice === "qr_full"}
                      className={`flex min-h-[64px] w-full items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                        effectivePaymentChoice === "qr_full"
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                          : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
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
                            {fulfillmentMethod === "cod"
                              ? "LBC delivery"
                              : "LBC Branch"}
                            : {formatPhp(financials.balanceDue)}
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
                              const qrImageUrl = getPublicAssetUrl(
                                qr.image_path
                              );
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
                                      onClick={() =>
                                        setSelectedQrLabel(qr.label)
                                      }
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
                                      onClick={() =>
                                        handleCopyAccountNumber(qr)
                                      }
                                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3 text-sm font-bold text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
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
                            Mag-message sa Facebook o mag-text para hingin ang
                            GCash / Bank account ni Lyn / Mollaneda Tari, o
                            pumili muna ng LBC Cash on Delivery / Pickup.
                          </p>
                          <SellerContactButtons
                            messengerUrl={settings.messenger_url}
                            smsNumber={settings.sms_number}
                            smsNumberSecondary={settings.sms_number_secondary}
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
                              className="flex items-start gap-2 rounded-xl border border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-3 text-sm font-semibold text-[var(--color-gold)]"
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
                              setSubmitError(null);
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
          ) : null}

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

          {/* Wizard Navigation Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handlePrevStep}
              disabled={step === 1}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Bumalik</span>
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] sm:flex-initial"
              >
                <span>Susunod</span>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden={true} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting || uploadingReceipt}
                className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2.5 rounded-xl bg-[var(--color-accent)] px-6 text-lg font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-initial"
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
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden={true} />
              </button>
            )}
          </div>
        </div>

        {/* Right 5 cols: Order Summary */}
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
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-sm font-bold text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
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
                  {effectiveHasQuoteItems
                    ? "Pa-quote pa"
                    : formatPhp(fixedSubtotal)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold text-[var(--color-muted-foreground)]">
                  LBC / Shipping Fee:
                </span>
                <span className="font-bold text-[var(--color-foreground)]">
                  Hindi pa kasama ({fulfillmentMethod === "cod" ? "LBC COD" : "LBC COP"})
                </span>
              </div>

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
                          ? "Balanse sa LBC COD:"
                          : "Balanse sa LBC Branch (COP):"}
                    </span>
                    <span className="text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
                      {formatPhp(financials.balanceDue)}
                    </span>
                  </div>
                </>
              ) : null}
            </div>

            <p className="text-sm leading-relaxed text-[var(--color-muted-foreground)]">
              {settings.compliance_notice}
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
}
