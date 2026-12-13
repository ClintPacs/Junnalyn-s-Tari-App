"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Hammer,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  Upload,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import {
  ACTIVE_CUSTOM_TARI_GROUPS,
  FIXED_CUSTOM_TARI_FINISH,
} from "@/lib/data/catalog-utils";
import { calculateCustomTariUnitPrice } from "@/lib/domain/pricing";
import { formatPhp } from "@/lib/domain/tagalog";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/domain/validation";
import { compressImageFile } from "@/lib/media/compress";
import type {
  CustomTariOption,
  CustomTariSpecs,
  PublicStoreSettings,
} from "@/types/store";

type ActiveCustomTariGroupKey = (typeof ACTIVE_CUSTOM_TARI_GROUPS)[number];
type WizardStep = 1 | 2 | 3;

interface GroupMeta {
  key: ActiveCustomTariGroupKey;
  title: string;
  shortLabel: string;
  helper: string;
}

const GROUP_META: Record<ActiveCustomTariGroupKey, GroupMeta> = {
  curve: {
    key: "curve",
    title: "Estilo / Kurba ng Talim",
    shortLabel: "Estilo / Kurba",
    helper: "Piliin ang korte o kurba ng iyong custom tari.",
  },
  length: {
    key: "length",
    title: "Haba ng Talim",
    shortLabel: "Haba",
    helper: "Piliin ang eksaktong haba sa pulgada.",
  },
  steel: {
    key: "steel",
    title: "Klase ng Bakal",
    shortLabel: "Klase ng Bakal",
    helper: "Piliin ang bakal na gusto mong ipangpanday.",
  },
  ring: {
    key: "ring",
    title: "Ring Setup",
    shortLabel: "Ring Setup",
    helper: "Piliin kung may ring o walang ring.",
  },
};

const WIZARD_STEPS: Array<{
  step: WizardStep;
  label: string;
  groups: ActiveCustomTariGroupKey[];
}> = [
  { step: 1, label: "Hugis at Haba", groups: ["curve", "length"] },
  { step: 2, label: "Bakal at Ring", groups: ["steel", "ring"] },
  { step: 3, label: "Dami at Detalye", groups: [] },
];

function formatPriceDelta(delta: number): string {
  if (delta === 0) {
    return "Kasama sa base price";
  }
  if (delta > 0) {
    return `+${formatPhp(delta)}`;
  }
  return `-${formatPhp(Math.abs(delta))}`;
}

function scrollWizardToTop(): void {
  if (
    typeof window !== "undefined" &&
    !window.navigator.userAgent.toLowerCase().includes("jsdom") &&
    typeof window.scrollTo === "function"
  ) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

export function CustomTariBuilder({
  settings,
  options,
}: {
  settings: PublicStoreSettings;
  options: CustomTariOption[];
}) {
  const { addCustomTariItem, openCart } = useCart();

  const groupedOptions = useMemo(() => {
    const map: Record<ActiveCustomTariGroupKey, CustomTariOption[]> = {
      curve: [],
      length: [],
      steel: [],
      ring: [],
    };
    for (const option of options) {
      if (
        option.is_active &&
        (option.group_key === "curve" ||
          option.group_key === "length" ||
          option.group_key === "steel" ||
          option.group_key === "ring")
      ) {
        map[option.group_key].push(option);
      }
    }
    for (const key of ACTIVE_CUSTOM_TARI_GROUPS) {
      map[key].sort((a, b) => a.sort_order - b.sort_order);
    }
    return map;
  }, [options]);

  const [step, setStep] = useState<WizardStep>(1);
  const [selectedIds, setSelectedIds] = useState<
    Record<ActiveCustomTariGroupKey, string>
  >(() => ({
    curve: groupedOptions.curve[0]?.id ?? "",
    length: groupedOptions.length[0]?.id ?? "",
    steel: groupedOptions.steel[0]?.id ?? "",
    ring: groupedOptions.ring[0]?.id ?? "",
  }));

  const [quantity, setQuantity] = useState<number>(1);
  const [quantityText, setQuantityText] = useState<string>("1");
  const [notes, setNotes] = useState<string>("");
  const [forQuoteToggle, setForQuoteToggle] = useState<boolean>(
    settings.custom_tari_quote_only
  );
  const [referenceImagePath, setReferenceImagePath] = useState<string | null>(
    null
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const effectiveForQuote = settings.custom_tari_quote_only || forQuoteToggle;

  const selectedOptionObjects = useMemo(() => {
    const list: CustomTariOption[] = [];
    for (const groupKey of ACTIVE_CUSTOM_TARI_GROUPS) {
      const selectedId = selectedIds[groupKey];
      const match = groupedOptions[groupKey].find((o) => o.id === selectedId);
      if (match) {
        list.push(match);
      }
    }
    return list;
  }, [groupedOptions, selectedIds]);

  const findMissingGroupInList = (
    groups: ActiveCustomTariGroupKey[]
  ): GroupMeta | null => {
    for (const groupKey of groups) {
      if (
        groupedOptions[groupKey].length > 0 &&
        !groupedOptions[groupKey].some((o) => o.id === selectedIds[groupKey])
      ) {
        return GROUP_META[groupKey];
      }
    }
    return null;
  };

  const computedUnitPrice = useMemo(
    () =>
      calculateCustomTariUnitPrice(
        settings.custom_tari_base_price,
        selectedOptionObjects
      ),
    [settings.custom_tari_base_price, selectedOptionObjects]
  );

  const totalPrice = effectiveForQuote ? null : computedUnitPrice * quantity;
  const estimatedDeposit =
    !effectiveForQuote &&
    settings.deposit_option_enabled &&
    totalPrice !== null
      ? Math.round(totalPrice * (settings.deposit_percent / 100))
      : null;

  const applyQuantity = (next: number) => {
    const clamped = Math.min(1000, Math.max(1, Math.floor(next)));
    setQuantity(clamped);
    setQuantityText(String(clamped));
    setAddedFeedback(null);
  };

  const handleQuantityChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D+/g, "");
    setQuantityText(digitsOnly);
    setAddedFeedback(null);
    if (!digitsOnly) {
      return;
    }
    const parsed = Number.parseInt(digitsOnly, 10);
    if (!Number.isNaN(parsed)) {
      setQuantity(Math.min(1000, Math.max(1, parsed)));
    }
  };

  const handleQuantityBlur = () => {
    setQuantityText(String(quantity));
  };

  const validateStep = (targetStep: WizardStep): boolean => {
    const stepConfig = WIZARD_STEPS.find((s) => s.step === targetStep);
    if (!stepConfig) {
      return true;
    }
    const missing = findMissingGroupInList(stepConfig.groups);
    if (missing) {
      setFormError(`Paki-pili muna ang opsyon para sa: ${missing.title}`);
      return false;
    }
    setFormError(null);
    return true;
  };

  const goToStep = (targetStep: WizardStep) => {
    if (targetStep === step) {
      return;
    }
    if (targetStep < step) {
      setFormError(null);
      setStep(targetStep);
      scrollWizardToTop();
      return;
    }
    for (let s = step; s < targetStep; s++) {
      if (!validateStep(s as WizardStep)) {
        setStep(s as WizardStep);
        return;
      }
    }
    setFormError(null);
    setStep(targetStep);
    scrollWizardToTop();
  };

  const handlePrevStep = () => {
    if (step > 1) {
      goToStep((step - 1) as WizardStep);
    }
  };

  const handleNextStep = () => {
    if (!validateStep(step)) {
      return;
    }
    if (step < 3) {
      setStep((prev) => (prev + 1) as WizardStep);
      scrollWizardToTop();
    }
  };

  const handlePhotoSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setUploadError(null);
    setAddedFeedback(null);

    const resetSamplePreview = () => {
      setReferenceImagePath(null);
      setPreviewUrl((prev) => {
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
      resetSamplePreview();
      setUploadError(
        "Larawan na JPG, PNG, o WebP lamang ang puwedeng i-upload."
      );
      return;
    }

    setUploadingPhoto(true);

    try {
      const compressed = await compressImageFile(file, 1600, 0.82);

      if (compressed.size > MAX_UPLOAD_BYTES) {
        resetSamplePreview();
        setUploadError(
          "Masyadong malaki ang larawan (lagpas 5 MB). Pumili ng mas maliit na photo."
        );
        return;
      }

      const localPreview = URL.createObjectURL(compressed);
      setPreviewUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return localPreview;
      });

      const body = new FormData();
      body.append("file", compressed);
      body.append("kind", "reference");

      const response = await fetch("/api/uploads/order-file", {
        method: "POST",
        body,
      });

      const data = (await response.json().catch(() => null)) as {
        path?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.path) {
        resetSamplePreview();
        setUploadError(
          data?.error ??
            "Hindi na-upload ang sample photo sa server sa ngayon. Puwede mo pa ring ituloy ang pag-order at i-send sa Facebook pagkatapos."
        );
        return;
      }

      setReferenceImagePath(data.path);
    } catch {
      resetSamplePreview();
      setUploadError(
        "Nagkaroon ng problema sa pag-upload ng larawan. Puwede mo pa ring ituloy ang pag-order at i-send ang sample photo sa Facebook."
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const clearSamplePhoto = () => {
    setPreviewUrl((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
      }
      return null;
    });
    setReferenceImagePath(null);
    setUploadError(null);
    setAddedFeedback(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step < 3) {
      handleNextStep();
      return;
    }
    if (uploadingPhoto) {
      return;
    }

    setFormError(null);

    const missingStep1 = findMissingGroupInList(["curve", "length"]);
    if (missingStep1) {
      setStep(1);
      setFormError(`Paki-pili muna ang opsyon para sa: ${missingStep1.title}`);
      return;
    }

    const missingStep2 = findMissingGroupInList(["steel", "ring"]);
    if (missingStep2) {
      setStep(2);
      setFormError(`Paki-pili muna ang opsyon para sa: ${missingStep2.title}`);
      return;
    }

    const specs: CustomTariSpecs = {
      curve:
        groupedOptions.curve.find((o) => o.id === selectedIds.curve)?.label ??
        "Custom",
      length:
        groupedOptions.length.find((o) => o.id === selectedIds.length)?.label ??
        "Custom",
      steel:
        groupedOptions.steel.find((o) => o.id === selectedIds.steel)?.label ??
        "Custom",
      ring:
        groupedOptions.ring.find((o) => o.id === selectedIds.ring)?.label ??
        "Custom",
      finish: FIXED_CUSTOM_TARI_FINISH,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    const optionIds = selectedOptionObjects.map((o) => o.id);
    const title = `Custom Tari (${specs.curve} • ${specs.length} • ${specs.steel})`;

    addCustomTariItem({
      title,
      optionIds,
      specs,
      unitPrice: effectiveForQuote ? null : computedUnitPrice,
      quantity,
      isForQuote: effectiveForQuote,
      notes: notes.trim() || undefined,
      referenceImagePath: referenceImagePath ?? undefined,
    });

    setAddedFeedback(`${quantity} × ${title}`);
  };

  const renderGroupPicker = (groupKey: ActiveCustomTariGroupKey) => {
    const group = GROUP_META[groupKey];
    const list = groupedOptions[groupKey];

    return (
      <section
        key={group.key}
        className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:p-5"
      >
        <div>
          <h2 className="text-xl font-bold text-[var(--color-foreground)]">
            {group.title}
          </h2>
          <p className="text-base text-[var(--color-muted-foreground)]">
            {group.helper}
          </p>
        </div>

        {list.length === 0 ? (
          <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3 text-base text-[var(--color-muted-foreground)]">
            Wala pang naka-set na opsyon sa ngayon — ilagay sa Karagdagang
            Detalye sa Hakbang 3.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {list.map((option) => {
              const active = selectedIds[groupKey] === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setAddedFeedback(null);
                    setSelectedIds((prev) => ({
                      ...prev,
                      [groupKey]: option.id,
                    }));
                  }}
                  aria-pressed={active}
                  className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                    active
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                      : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                  }`}
                >
                  <span className="text-base font-bold leading-snug">
                    {option.label}
                  </span>
                  <span
                    className={`mt-0.5 text-sm font-semibold tabular-nums ${
                      active
                        ? "text-[#E7E5E4]"
                        : "text-[var(--color-muted-foreground)]"
                    }`}
                  >
                    {effectiveForQuote
                      ? "Para sa quote review"
                      : formatPriceDelta(option.price_delta)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Compact Wizard Header & Finish Garol Gold Badge */}
      <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-accent)] px-3 py-1 text-sm font-bold text-[var(--color-on-accent)]">
              <Hammer className="h-4 w-4" aria-hidden={true} />
              <span>Pagawa ng Tari</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-1 text-sm font-bold text-[var(--color-foreground)]">
              <Clock
                className="h-4 w-4 text-[var(--color-accent)]"
                aria-hidden={true}
              />
              <span>{settings.custom_tari_lead_time}</span>
            </span>
          </div>

          <span className="inline-flex items-center rounded-lg bg-[var(--color-primary)] px-3 py-1 text-sm font-bold text-[var(--color-on-primary)] tabular-nums">
            Hakbang {step} ng 3
          </span>
        </div>

        <div>
          <h1 className="text-2xl font-bold leading-tight text-[var(--color-foreground)] sm:text-3xl">
            Pagawa ng Custom Tari
          </h1>
          <div className="mt-3 inline-flex items-center gap-2 rounded-xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] px-4 py-2 text-base font-bold text-[var(--color-gold)]">
            <Award className="h-5 w-5 shrink-0" aria-hidden={true} />
            <span>Lahat ng Pagawa ng Tari ay {FIXED_CUSTOM_TARI_FINISH}</span>
          </div>
        </div>

        {/* Clickable 3-Step Progress Pills */}
        <div
          aria-label="Mga Hakbang sa Pagawa ng Tari"
          className="grid grid-cols-3 gap-3"
        >
          {WIZARD_STEPS.map((item) => {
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

        {settings.deposit_option_enabled ? (
          <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 py-2.5 text-sm font-semibold text-[var(--color-foreground)] sm:text-base">
            {settings.deposit_required_for_custom
              ? `Paalala: Kailangan ng ${settings.deposit_percent}% QR downpayment para sa fixed-price custom tari bago simulan ang paggawa.`
              : `Puwede sa Checkout ang ${settings.deposit_percent}% QR downpayment + LBC balance, Full QR, o buong LBC COD / Cash on Pickup.`}
          </p>
        ) : null}
      </section>

      {/* Step 1: Hugis at Haba */}
      {step === 1 ? (
        <div className="space-y-4">
          {renderGroupPicker("curve")}
          {renderGroupPicker("length")}
        </div>
      ) : null}

      {/* Step 2: Bakal at Ring */}
      {step === 2 ? (
        <div className="space-y-4">
          {renderGroupPicker("steel")}
          {renderGroupPicker("ring")}
        </div>
      ) : null}

      {/* Step 3: Dami, Pa-quote, Notes, Sample Photo, & Recap */}
      {step === 3 ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            {/* Quantity */}
            <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
              <div>
                <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                  Dami (Quantity)
                </h2>
                <p className="text-base text-[var(--color-muted-foreground)]">
                  Flat per-piece pricing bawat piraso kahit maramihan.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[1, 6, 12].map((quickQty) => (
                  <button
                    key={quickQty}
                    type="button"
                    onClick={() => applyQuantity(quickQty)}
                    className={`inline-flex min-h-[48px] items-center justify-center rounded-xl border px-3 text-base font-bold tabular-nums transition-colors ${
                      quantity === quickQty
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                        : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                    }`}
                  >
                    {quickQty} piraso
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="custom-tari-qty"
                  className="block text-base font-bold text-[var(--color-foreground)]"
                >
                  Eksaktong Dami (Piraso)
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => applyQuantity(quantity - 1)}
                    aria-label="Bawasan ang dami ng custom tari"
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                  >
                    <Minus className="h-5 w-5" aria-hidden={true} />
                  </button>
                  <input
                    id="custom-tari-qty"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={1000}
                    value={quantityText}
                    onChange={(event) =>
                      handleQuantityChange(event.target.value)
                    }
                    onBlur={handleQuantityBlur}
                    className="min-h-[48px] w-full max-w-[140px] rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-center text-xl font-bold text-[var(--color-foreground)] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => applyQuantity(quantity + 1)}
                    aria-label="Dagdagan ang dami ng custom tari"
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                  >
                    <Plus className="h-5 w-5" aria-hidden={true} />
                  </button>
                </div>
              </div>
            </section>

            {/* Quote Toggle */}
            <section className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5">
              <label className="flex min-h-[56px] cursor-pointer items-start gap-4">
                <input
                  type="checkbox"
                  checked={effectiveForQuote}
                  disabled={settings.custom_tari_quote_only}
                  onChange={(event) => {
                    setForQuoteToggle(event.target.checked);
                    setAddedFeedback(null);
                  }}
                  className="mt-1 h-6 w-6 shrink-0 accent-[var(--color-accent)]"
                />
                <div className="space-y-1">
                  <span className="block text-lg font-bold text-[var(--color-foreground)]">
                    May espesyal na request — pa-quote muna sa seller
                  </span>
                  <span className="block text-base text-[var(--color-muted-foreground)]">
                    {settings.custom_tari_quote_only
                      ? "Naka-Quote Review mode ang shop sa ngayon: ire-review muna ng seller ang bawat custom order bago magbayad."
                      : "Lagyan ng tsek kung may espesyal na sukat o materyales na kailangang presyuhan muna ng panday bago magbayad."}
                  </span>
                </div>
              </label>
            </section>

            {/* Optional Notes & Sample Photo */}
            <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
              <div className="space-y-1.5">
                <label
                  htmlFor="custom-tari-notes"
                  className="block text-xl font-bold text-[var(--color-foreground)]"
                >
                  Karagdagang Detalye / Request (Opsyonal)
                </label>
                <p className="text-base text-[var(--color-muted-foreground)]">
                  Halimbawa: sukat ng paa ng manok, anggulo ng ring, o espesyal
                  na hasa.
                </p>
                <textarea
                  id="custom-tari-notes"
                  rows={3}
                  maxLength={500}
                  value={notes}
                  onChange={(event) => {
                    setNotes(event.target.value);
                    setAddedFeedback(null);
                  }}
                  placeholder="Isulat ang iba pang detalye o sukat kung mayroon..."
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-base text-[var(--color-foreground)] placeholder:text-[#78716C]"
                />
                <p className="text-right text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                  {notes.length} / 500
                </p>
              </div>

              <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
                <div>
                  <label
                    htmlFor="custom-tari-photo"
                    className="block text-xl font-bold text-[var(--color-foreground)]"
                  >
                    Sample Photo (Opsyonal)
                  </label>
                  <p className="text-base text-[var(--color-muted-foreground)]">
                    Kung may hawak kang litrato ng gusto mong korte o sukat,
                    puwedeng mag-upload ng isang photo (JPG, PNG, o WebP).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label
                    htmlFor="custom-tari-photo"
                    className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
                  >
                    <Upload className="h-5 w-5" aria-hidden={true} />
                    <span>
                      {uploadingPhoto
                        ? "Ina-upload ang larawan..."
                        : previewUrl
                          ? "Palitan ang Sample Photo"
                          : "Mag-upload ng Sample Photo"}
                    </span>
                  </label>
                  <input
                    id="custom-tari-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoSelect}
                    disabled={uploadingPhoto}
                    className="sr-only"
                  />

                  {previewUrl ? (
                    <button
                      type="button"
                      onClick={clearSamplePhoto}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-semibold text-[var(--color-destructive)] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="h-5 w-5" aria-hidden={true} />
                      <span>Alisin ang Photo</span>
                    </button>
                  ) : null}
                </div>

                {previewUrl ? (
                  <div className="flex items-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3">
                    <img
                      src={previewUrl}
                      alt="Sample photo ng custom tari"
                      className="h-20 w-20 rounded-lg border border-[var(--color-border)] object-cover"
                    />
                    <div className="text-sm font-semibold">
                      {referenceImagePath ? (
                        <p className="text-[var(--color-success)]">
                          Na-upload na at naka-attach sa iyong custom tari.
                        </p>
                      ) : (
                        <p className="text-[var(--color-muted-foreground)]">
                          {uploadingPhoto
                            ? "Hinahanda at ina-upload ang larawan..."
                            : "Nakahanda ang preview ng larawan."}
                        </p>
                      )}
                    </div>
                  </div>
                ) : null}

                {uploadError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--color-warning)] bg-[var(--color-gold-soft)] p-3.5 text-base font-semibold text-[#92400E]"
                  >
                    <AlertCircle
                      className="mt-0.5 h-5 w-5 shrink-0"
                      aria-hidden={true}
                    />
                    <span>{uploadError}</span>
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          {/* Concise Spec Summary Card */}
          <aside className="space-y-4 lg:col-span-5">
            <div className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5">
              <h2 className="text-xl font-bold text-[var(--color-foreground)]">
                Buod ng Iyong Custom Tari
              </h2>

              <dl className="space-y-2.5 border-y border-[var(--color-border)] py-4 text-base">
                {ACTIVE_CUSTOM_TARI_GROUPS.map((groupKey) => {
                  const selected = groupedOptions[groupKey].find(
                    (o) => o.id === selectedIds[groupKey]
                  );
                  return (
                    <div
                      key={groupKey}
                      className="flex items-start justify-between gap-3"
                    >
                      <dt className="font-semibold text-[var(--color-muted-foreground)]">
                        {GROUP_META[groupKey].shortLabel}:
                      </dt>
                      <dd className="text-right font-bold text-[var(--color-foreground)]">
                        {selected?.label ?? "Ilagay sa note"}
                      </dd>
                    </div>
                  );
                })}
                <div className="flex items-start justify-between gap-3">
                  <dt className="font-semibold text-[var(--color-muted-foreground)]">
                    Finish:
                  </dt>
                  <dd className="text-right font-bold text-[var(--color-gold)]">
                    {FIXED_CUSTOM_TARI_FINISH}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="font-semibold text-[var(--color-muted-foreground)]">
                    Dami:
                  </dt>
                  <dd className="font-bold text-[var(--color-foreground)] tabular-nums">
                    {quantity} piraso
                  </dd>
                </div>
              </dl>

              <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
                {effectiveForQuote ? (
                  <>
                    <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-warning)]">
                      Presyo: Pa-quote muna
                    </p>
                    <p className="text-2xl font-bold text-[var(--color-foreground)]">
                      {formatPhp(null)}
                    </p>
                    <p className="text-sm text-[var(--color-muted-foreground)]">
                      Ire-review muna ng seller ang iyong request at magse-send
                      ng final presyo bago magbayad.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-baseline justify-between gap-2 text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                      <span>Presyo bawat piraso:</span>
                      <span>{formatPhp(computedUnitPrice)}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-bold text-[var(--color-foreground)]">
                        Kabuuang Halaga:
                      </span>
                      <span className="text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
                        {formatPhp(totalPrice)}
                      </span>
                    </div>
                    {estimatedDeposit !== null ? (
                      <p className="text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                        Tinantyang {settings.deposit_percent}% QR Downpayment:{" "}
                        {formatPhp(estimatedDeposit)}
                      </p>
                    ) : null}
                  </>
                )}
              </div>

              {addedFeedback ? (
                <div
                  role="status"
                  className="space-y-3 rounded-2xl border-2 border-[var(--color-success)] bg-[#F0FDF4] p-4"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-success)]"
                      aria-hidden={true}
                    />
                    <p className="text-base font-bold text-[#14532D]">
                      Nadagdag sa cart: {addedFeedback}
                    </p>
                  </div>
                  <div className="flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={openCart}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
                    >
                      <ShoppingCart className="h-5 w-5" aria-hidden={true} />
                      <span>Tingnan ang Cart</span>
                    </button>
                    <Link
                      href="/checkout"
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 text-base font-bold text-[var(--color-on-primary)] hover:bg-[#292524]"
                    >
                      <span>Tumuloy sa Checkout</span>
                      <ArrowRight className="h-5 w-5" aria-hidden={true} />
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-3.5 text-base font-semibold text-[var(--color-destructive)]"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden={true} />
          <span>{formError}</span>
        </div>
      ) : null}

      {/* Pinned Bottom Wizard Navigation & Live Total Bar */}
      <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-lg lg:bottom-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
              {quantity} piraso • {FIXED_CUSTOM_TARI_FINISH}
            </p>
            <p className="text-xl font-bold text-[var(--color-foreground)] tabular-nums sm:text-2xl">
              {effectiveForQuote
                ? formatPhp(null)
                : `Total: ${formatPhp(totalPrice)}`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handlePrevStep}
              disabled={step === 1}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6] disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial"
            >
              <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Bumalik</span>
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] sm:flex-initial"
              >
                <span>Susunod</span>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden={true} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={uploadingPhoto}
                className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 rounded-xl bg-[var(--color-accent)] px-6 text-base font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-initial sm:text-lg"
              >
                <ShoppingCart className="h-5 w-5 shrink-0" aria-hidden={true} />
                <span>Idagdag sa Cart</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
