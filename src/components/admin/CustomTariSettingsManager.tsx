"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Edit3,
  Hammer,
  Percent,
  Plus,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  AdminStatusFeedback,
  AdminUnconfiguredBanner,
} from "@/components/admin/AdminStatusFeedback";
import {
  CUSTOM_TARI_GROUP_LABELS,
  customTariOptionMutationSchema,
  customTariOptionPatchSchema,
  customTariSettingsSchema,
} from "@/lib/admin/catalog-schemas";
import {
  ACTIVE_CUSTOM_TARI_GROUPS,
  FIXED_CUSTOM_TARI_FINISH,
} from "@/lib/data/catalog-utils";
import { formatPhp } from "@/lib/domain/tagalog";
import type {
  CustomTariOption,
  StoreSettings,
} from "@/types/store";

type ActiveCustomTariGroupKey = (typeof ACTIVE_CUSTOM_TARI_GROUPS)[number];

const ACTIVE_CUSTOM_TARI_GROUP_TABS = CUSTOM_TARI_GROUP_LABELS.filter(
  (group): group is (typeof CUSTOM_TARI_GROUP_LABELS)[number] & {
    key: ActiveCustomTariGroupKey;
  } => (ACTIVE_CUSTOM_TARI_GROUPS as readonly string[]).includes(group.key)
);

export function CustomTariSettingsManager({
  initialSettings,
  initialOptions,
  supabaseConfigured,
}: {
  initialSettings: StoreSettings;
  initialOptions: CustomTariOption[];
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [options, setOptions] = useState<CustomTariOption[]>(initialOptions);

  // Global Custom Tari & Deposit settings state
  const [customTariEnabled, setCustomTariEnabled] = useState(
    initialSettings.custom_tari_enabled
  );
  const [basePriceInput, setBasePriceInput] = useState(
    String(initialSettings.custom_tari_base_price)
  );
  const [leadTimeInput, setLeadTimeInput] = useState(
    initialSettings.custom_tari_lead_time
  );
  const [quoteOnly, setQuoteOnly] = useState(
    initialSettings.custom_tari_quote_only
  );
  const [depositOptionEnabled, setDepositOptionEnabled] = useState(
    initialSettings.deposit_option_enabled
  );
  const [depositRequiredForCustom, setDepositRequiredForCustom] = useState(
    initialSettings.deposit_required_for_custom
  );
  const [depositPercentInput, setDepositPercentInput] = useState(
    String(initialSettings.deposit_percent)
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);

  // Options tabs & CRUD state
  const [activeGroup, setActiveGroup] =
    useState<ActiveCustomTariGroupKey>("curve");
  const [newLabel, setNewLabel] = useState("");
  const [newPriceDelta, setNewPriceDelta] = useState("0");
  const [newSortOrder, setNewSortOrder] = useState("1");
  const [addingOption, setAddingOption] = useState(false);

  const [editingOptionId, setEditingOptionId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editPriceDelta, setEditPriceDelta] = useState("0");
  const [editSortOrder, setEditSortOrder] = useState("0");
  const [savingOptionId, setSavingOptionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [optionError, setOptionError] = useState<string | null>(null);
  const [optionSuccess, setOptionSuccess] = useState<string | null>(null);

  useEffect(() => {
    setOptions(initialOptions);
  }, [initialOptions]);

  const activeGroupOptions = useMemo(() => {
    return options
      .filter((opt) => opt.group_key === activeGroup)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [options, activeGroup]);

  useEffect(() => {
    const nextSort =
      activeGroupOptions.length > 0
        ? Math.max(...activeGroupOptions.map((o) => o.sort_order)) + 1
        : 1;
    setNewSortOrder(String(nextSort));
  }, [activeGroup, activeGroupOptions]);

  const liveDepositExample = useMemo(() => {
    const baseNum = Number(basePriceInput);
    const pctNum = Number(depositPercentInput);
    const safeBase =
      Number.isFinite(baseNum) && baseNum >= 0 ? baseNum : 1200;
    const safePct =
      Number.isFinite(pctNum) && pctNum >= 10 && pctNum <= 90 ? pctNum : 50;
    const depositAmount = Math.round(safeBase * (safePct / 100));
    const balanceAmount = Math.max(
      0,
      Math.round((safeBase - depositAmount) * 100) / 100
    );
    return { safeBase, safePct, depositAmount, balanceAmount };
  }, [basePriceInput, depositPercentInput]);

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    setSettingsError(null);
    setSettingsSuccess(null);

    const parsedBasePrice =
      basePriceInput.trim() === "" ? Number.NaN : Number(basePriceInput);
    const parsedDepositPercent =
      depositPercentInput.trim() === ""
        ? Number.NaN
        : Number(depositPercentInput);

    const parsed = customTariSettingsSchema.safeParse({
      custom_tari_enabled: customTariEnabled,
      custom_tari_base_price: parsedBasePrice,
      custom_tari_lead_time: leadTimeInput,
      custom_tari_quote_only: quoteOnly,
      deposit_option_enabled: depositOptionEnabled,
      deposit_required_for_custom: depositRequiredForCustom,
      deposit_percent: parsedDepositPercent,
    });

    if (!parsed.success) {
      setSettingsError(
        parsed.error.issues[0]?.message ??
          "Pakisuri ang mga inilagay sa Custom Tari settings."
      );
      return;
    }

    setSavingSettings(true);
    try {
      const response = await fetch("/api/admin/custom-tari", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json().catch(() => null)) as
        | { settings?: StoreSettings; error?: string }
        | null;

      if (!response.ok || !data?.settings) {
        setSettingsError(
          data?.error ??
            "Hindi na-save ang Custom Tari settings. Pakisubukan muli."
        );
        return;
      }

      setCustomTariEnabled(data.settings.custom_tari_enabled);
      setBasePriceInput(String(data.settings.custom_tari_base_price));
      setLeadTimeInput(data.settings.custom_tari_lead_time);
      setQuoteOnly(data.settings.custom_tari_quote_only);
      setDepositOptionEnabled(data.settings.deposit_option_enabled);
      setDepositRequiredForCustom(data.settings.deposit_required_for_custom);
      setDepositPercentInput(String(data.settings.deposit_percent));
      setSettingsSuccess(
        "Na-save na ang Custom Tari at Partial QR Downpayment settings."
      );
      router.refresh();
    } catch {
      setSettingsError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddOption(event: React.FormEvent) {
    event.preventDefault();
    setOptionError(null);
    setOptionSuccess(null);

    const parsedDelta =
      newPriceDelta.trim() === "" ? Number.NaN : Number(newPriceDelta);
    const parsedSort =
      newSortOrder.trim() === "" ? Number.NaN : Number(newSortOrder);

    const parsed = customTariOptionMutationSchema.safeParse({
      group_key: activeGroup,
      label: newLabel,
      price_delta: parsedDelta,
      is_active: true,
      sort_order: parsedSort,
    });

    if (!parsed.success) {
      setOptionError(
        parsed.error.issues[0]?.message ??
          "Pakisuri ang mga detalye ng bagong opsyon."
      );
      return;
    }

    setAddingOption(true);
    try {
      const response = await fetch("/api/admin/custom-tari", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json().catch(() => null)) as
        | { option?: CustomTariOption; error?: string }
        | null;

      if (!response.ok || !data?.option) {
        setOptionError(
          data?.error ?? "Hindi naidagdag ang bagong opsyon. Pakisubukan muli."
        );
        return;
      }

      setOptions((prev) => [...prev, data.option!]);
      setNewLabel("");
      setNewPriceDelta("0");
      setOptionSuccess(`Naidagdag na ang opsyong "${data.option.label}".`);
      router.refresh();
    } catch {
      setOptionError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setAddingOption(false);
    }
  }

  async function handleToggleOptionActive(option: CustomTariOption) {
    setOptionError(null);
    setOptionSuccess(null);
    setSavingOptionId(option.id);

    try {
      const response = await fetch("/api/admin/custom-tari", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_option",
          optionId: option.id,
          is_active: !option.is_active,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | { option?: CustomTariOption; error?: string }
        | null;

      if (!response.ok || !data?.option) {
        setOptionError(
          data?.error ?? "Hindi na-update ang opsyon. Pakisubukan muli."
        );
        return;
      }

      setOptions((prev) =>
        prev.map((item) => (item.id === option.id ? data.option! : item))
      );
      setOptionSuccess(
        data.option.is_active
          ? `Ginawang Aktibo ang "${data.option.label}".`
          : `Naka-off muna ang "${data.option.label}".`
      );
      router.refresh();
    } catch {
      setOptionError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setSavingOptionId(null);
    }
  }

  function startEditOption(option: CustomTariOption) {
    setEditingOptionId(option.id);
    setEditLabel(option.label);
    setEditPriceDelta(String(option.price_delta));
    setEditSortOrder(String(option.sort_order));
    setOptionError(null);
    setOptionSuccess(null);
  }

  async function handleSaveEditOption(optionId: string) {
    setOptionError(null);
    setOptionSuccess(null);

    const parsedDelta =
      editPriceDelta.trim() === "" ? Number.NaN : Number(editPriceDelta);
    const parsedSort =
      editSortOrder.trim() === "" ? Number.NaN : Number(editSortOrder);

    const parsed = customTariOptionPatchSchema.safeParse({
      label: editLabel,
      price_delta: parsedDelta,
      sort_order: parsedSort,
    });

    if (!parsed.success) {
      setOptionError(
        parsed.error.issues[0]?.message ??
          "Pakisuri ang binagong detalye ng opsyon."
      );
      return;
    }

    setSavingOptionId(optionId);
    try {
      const response = await fetch("/api/admin/custom-tari", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_option",
          optionId,
          ...parsed.data,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { option?: CustomTariOption; error?: string }
        | null;

      if (!response.ok || !data?.option) {
        setOptionError(
          data?.error ?? "Hindi na-save ang opsyon. Pakisubukan muli."
        );
        return;
      }

      setOptions((prev) =>
        prev.map((item) => (item.id === optionId ? data.option! : item))
      );
      setEditingOptionId(null);
      setOptionSuccess(`Na-save ang pagbabago sa "${data.option.label}".`);
      router.refresh();
    } catch {
      setOptionError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setSavingOptionId(null);
    }
  }

  async function handleDeleteOption(option: CustomTariOption) {
    setOptionError(null);
    setOptionSuccess(null);
    setSavingOptionId(option.id);

    try {
      const response = await fetch(
        `/api/admin/custom-tari?id=${encodeURIComponent(option.id)}`,
        { method: "DELETE" }
      );
      const data = (await response.json().catch(() => null)) as
        | { deletedId?: string; error?: string }
        | null;

      if (!response.ok) {
        setOptionError(
          data?.error ?? "Hindi natanggal ang opsyon. Pakisubukan muli."
        );
        return;
      }

      setOptions((prev) => prev.filter((item) => item.id !== option.id));
      setConfirmDeleteId(null);
      setOptionSuccess(`Natanggal na ang opsyong "${option.label}".`);
      router.refresh();
    } catch {
      setOptionError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setSavingOptionId(null);
    }
  }

  const currentGroupMeta =
    ACTIVE_CUSTOM_TARI_GROUP_TABS.find((g) => g.key === activeGroup) ??
    ACTIVE_CUSTOM_TARI_GROUP_TABS[0];

  return (
    <div className="space-y-6">
      <header className="space-y-1.5 border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-2.5">
          <Hammer
            className="h-7 w-7 text-[var(--color-accent)]"
            aria-hidden={true}
          />
          <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--color-foreground)] sm:text-3xl">
            Custom Tari &amp; Downpayment Settings
          </h1>
        </div>
        <p className="text-base text-[var(--color-muted-foreground)]">
          Itakda ang base price, tagal ng paggawa, Partial QR Downpayment rules,
          at mga pagpipilian sa Pagawa ng Custom Tari.
        </p>
      </header>

      {!supabaseConfigured ? <AdminUnconfiguredBanner /> : null}

      {/* Card 1 & 2: Global Custom Tari & Partial QR Downpayment */}
      <form onSubmit={handleSaveSettings} noValidate className="space-y-6">
        <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
            <Hammer
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              Pangkalahatang Setting ng Custom Tari
            </h2>
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-muted)] p-3.5">
            <input
              type="checkbox"
              checked={customTariEnabled}
              onChange={(event) => {
                setCustomTariEnabled(event.target.checked);
                setSettingsError(null);
                setSettingsSuccess(null);
              }}
              className="mt-1 h-5 w-5 shrink-0 accent-[#15803D]"
            />
            <span className="text-base font-bold text-[var(--color-foreground)]">
              Buksan ang Pagawa ng Custom Tari
              <span className="block text-sm font-normal text-[var(--color-muted-foreground)]">
                Kapag naka-off, pansamantalang hindi makakapag-submit ng bagong
                custom order ang mga buyer.
              </span>
            </span>
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="custom-tari-base-price"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Base Price ng Custom Tari (₱)
              </label>
              <input
                id="custom-tari-base-price"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={basePriceInput}
                onChange={(event) => {
                  setBasePriceInput(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                placeholder="Hal. 1200"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="custom-tari-lead-time"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Tinatayang Tagal ng Paggawa (Lead Time)
              </label>
              <input
                id="custom-tari-lead-time"
                type="text"
                value={leadTimeInput}
                onChange={(event) => {
                  setLeadTimeInput(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                placeholder="Hal. 3–5 araw ang paggawa"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-semibold text-[var(--color-foreground)]"
              />
            </div>
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-muted)] p-3.5">
            <input
              type="checkbox"
              checked={quoteOnly}
              onChange={(event) => {
                setQuoteOnly(event.target.checked);
                setSettingsError(null);
                setSettingsSuccess(null);
              }}
              className="mt-1 h-5 w-5 shrink-0 accent-[#B45309]"
            />
            <span className="text-base font-bold text-[var(--color-foreground)]">
              Global &ldquo;Pa-quote Lang&rdquo; Mode
              <span className="block text-sm font-normal text-[var(--color-muted-foreground)]">
                Kapag naka-ON, lahat ng custom tari order ay dadaan muna sa
                iyong quote sa Admin bago magbayad ang buyer.
              </span>
            </span>
          </label>
        </section>

        {/* Partial QR Downpayment Card */}
        <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
            <Percent
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              Partial QR Downpayment (Para sa Custom Tari)
            </h2>
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-muted)] p-3.5">
            <input
              type="checkbox"
              checked={depositOptionEnabled}
              onChange={(event) => {
                setDepositOptionEnabled(event.target.checked);
                setSettingsError(null);
                setSettingsSuccess(null);
              }}
              className="mt-1 h-5 w-5 shrink-0 accent-[#15803D]"
            />
            <span className="text-base font-bold text-[var(--color-foreground)]">
              I-enable ang Partial QR Downpayment Option
              <span className="block text-sm font-normal text-[var(--color-muted-foreground)]">
                Makikita ng buyer ang opsyon na magbayad muna ng downpayment via
                GCash/Maya/Bank QR at ang balanse sa LBC COD o LBC Cash on Pickup (COP).
              </span>
            </span>
          </label>

          <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-muted)] p-3.5">
            <input
              type="checkbox"
              checked={depositRequiredForCustom}
              onChange={(event) => {
                setDepositRequiredForCustom(event.target.checked);
                setSettingsError(null);
                setSettingsSuccess(null);
              }}
              className="mt-1 h-5 w-5 shrink-0 accent-[#B45309]"
            />
            <span className="text-base font-bold text-[var(--color-foreground)]">
              I-require ang Downpayment sa Fixed-Price Custom Tari
              <span className="block text-sm font-normal text-[var(--color-muted-foreground)]">
                Kapag naka-ON, hindi puwedeng pumili ng purong Cash-only
                checkout kung may custom tari sa cart (kailangang mag-QR deposit o
                full QR).
              </span>
            </span>
          </label>

          <div className="space-y-1.5">
            <label
              htmlFor="custom-tari-deposit-percent"
              className="block text-base font-bold text-[var(--color-foreground)]"
            >
              Porsyento ng Downpayment (10% – 90%)
            </label>
            <input
              id="custom-tari-deposit-percent"
              type="number"
              min={10}
              max={90}
              step="1"
              inputMode="numeric"
              value={depositPercentInput}
              onChange={(event) => {
                setDepositPercentInput(event.target.value);
                setSettingsError(null);
                setSettingsSuccess(null);
              }}
              placeholder="Hal. 50"
              className="min-h-[48px] w-full max-w-xs rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold text-[var(--color-foreground)] tabular-nums"
            />
          </div>

          <div className="rounded-xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-4 text-base text-[#78350F]">
            <p className="font-bold">Live na Halimbawa para sa Buyer:</p>
            <p className="mt-1 tabular-nums">
              Sa custom tari na nagkakahalaga ng{" "}
              <strong>{formatPhp(liveDepositExample.safeBase)}</strong> at{" "}
              <strong>{liveDepositExample.safePct}%</strong> downpayment,
              magbabayad muna ang buyer ng{" "}
              <strong>{formatPhp(liveDepositExample.depositAmount)}</strong> via
              QR ngayon, at{" "}
              <strong>{formatPhp(liveDepositExample.balanceAmount)}</strong> na
              lang ang natitirang balanse sa LBC COD o LBC Cash on Pickup (COP).
            </p>
          </div>

          <AdminStatusFeedback error={settingsError} success={settingsSuccess} />

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-5 w-5" aria-hidden={true} />
            <span>
              {savingSettings
                ? "Sine-save..."
                : "I-save ang Custom Tari Settings"}
            </span>
          </button>
        </section>
      </form>

      {/* Card 3: Option Lists for 4 Active Groups (Finish locked to Finish Garol) */}
      <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
        <div className="space-y-1 border-b border-[var(--color-border)] pb-3">
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
            Mga Listahan ng Opsyon sa Custom Builder
          </h2>
          <p className="text-base text-[var(--color-muted-foreground)]">
            Pumili ng grupo sa ibaba para magdagdag, mag-edit, o mag-off ng
            opsyon at dagdag na presyo.
          </p>
        </div>

        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border-2 border-[var(--color-gold-border)] bg-[var(--color-gold-soft)] p-4 text-[#78350F]"
        >
          <Award
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-gold)]"
            aria-hidden={true}
          />
          <div className="space-y-0.5 text-base">
            <p className="font-bold">
              Lahat ng Pagawa ng Tari ay laging {FIXED_CUSTOM_TARI_FINISH}
            </p>
            <p className="text-sm font-medium">
              Naka-lock na ang finish stage sa {FIXED_CUSTOM_TARI_FINISH} kaya
              hindi na ito ine-edit o pinipili ng buyer. Apat na aktibong grupo
              lamang ang pinapamahalaan dito.
            </p>
          </div>
        </div>

        {/* 4 Active Group Tabs */}
        <div
          className="flex flex-wrap gap-3"
          role="tablist"
          aria-label="Grupo ng Custom Tari Options"
        >
          {ACTIVE_CUSTOM_TARI_GROUP_TABS.map((group) => {
            const active = activeGroup === group.key;
            const count = options.filter(
              (o) => o.group_key === group.key
            ).length;
            return (
              <button
                key={group.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveGroup(group.key);
                  setEditingOptionId(null);
                  setConfirmDeleteId(null);
                  setOptionError(null);
                  setOptionSuccess(null);
                }}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 text-base font-bold transition-colors ${
                  active
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                }`}
              >
                <span>{group.label}</span>
                <span className="rounded-md bg-black/15 px-2 py-0.5 text-xs tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-sm font-semibold text-[var(--color-muted-foreground)]">
          {currentGroupMeta.label}: {currentGroupMeta.helper}
        </p>

        {/* Add Option Form */}
        <form
          onSubmit={handleAddOption}
          noValidate
          className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4"
        >
          <p className="text-base font-bold text-[var(--color-foreground)]">
            Magdagdag sa &ldquo;{currentGroupMeta.label}&rdquo;
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="space-y-1.5 sm:col-span-6">
              <label
                htmlFor="new-option-label"
                className="block text-sm font-bold text-[var(--color-foreground)]"
              >
                Pangalan ng Opsyon
              </label>
              <input
                id="new-option-label"
                type="text"
                value={newLabel}
                onChange={(event) => {
                  setNewLabel(event.target.value);
                  setOptionError(null);
                }}
                placeholder="Hal. Japanese Steel (Imported)"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-semibold text-[var(--color-foreground)]"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <label
                htmlFor="new-option-price-delta"
                className="block text-sm font-bold text-[var(--color-foreground)]"
              >
                Dagdag na Presyo (₱)
              </label>
              <input
                id="new-option-price-delta"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={newPriceDelta}
                onChange={(event) => {
                  setNewPriceDelta(event.target.value);
                  setOptionError(null);
                }}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <label
                htmlFor="new-option-sort-order"
                className="block text-sm font-bold text-[var(--color-foreground)]"
              >
                Pagkakasunod
              </label>
              <input
                id="new-option-sort-order"
                type="number"
                min={0}
                step="1"
                inputMode="numeric"
                value={newSortOrder}
                onChange={(event) => setNewSortOrder(event.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={addingOption}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-base font-bold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            <Plus className="h-5 w-5" aria-hidden={true} />
            <span>
              {addingOption ? "Idinadagdag..." : "Idagdag ang Opsyon"}
            </span>
          </button>
        </form>

        <AdminStatusFeedback error={optionError} success={optionSuccess} />

        {/* Existing Options in Active Group */}
        {activeGroupOptions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--color-border)] p-5 text-center text-base text-[var(--color-muted-foreground)]">
            Wala pang opsyon sa grupong ito.
          </p>
        ) : (
          <ul className="space-y-3">
            {activeGroupOptions.map((option) => {
              const isEditing = editingOptionId === option.id;
              const isBusy = savingOptionId === option.id;
              const isConfirmingDelete = confirmDeleteId === option.id;

              return (
                <li
                  key={option.id}
                  className="rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-background)] p-4"
                >
                  {isEditing ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <div className="space-y-1 sm:col-span-6">
                          <label
                            htmlFor={`edit-opt-label-${option.id}`}
                            className="block text-sm font-bold text-[var(--color-foreground)]"
                          >
                            Pangalan ng Opsyon
                          </label>
                          <input
                            id={`edit-opt-label-${option.id}`}
                            type="text"
                            value={editLabel}
                            onChange={(event) =>
                              setEditLabel(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-base font-semibold"
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-3">
                          <label
                            htmlFor={`edit-opt-delta-${option.id}`}
                            className="block text-sm font-bold text-[var(--color-foreground)]"
                          >
                            Dagdag (₱)
                          </label>
                          <input
                            id={`edit-opt-delta-${option.id}`}
                            type="number"
                            min={0}
                            step="0.01"
                            inputMode="decimal"
                            value={editPriceDelta}
                            onChange={(event) =>
                              setEditPriceDelta(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-base font-bold tabular-nums"
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-3">
                          <label
                            htmlFor={`edit-opt-sort-${option.id}`}
                            className="block text-sm font-bold text-[var(--color-foreground)]"
                          >
                            Order
                          </label>
                          <input
                            id={`edit-opt-sort-${option.id}`}
                            type="number"
                            min={0}
                            step="1"
                            inputMode="numeric"
                            value={editSortOrder}
                            onChange={(event) =>
                              setEditSortOrder(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-base font-bold tabular-nums"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveEditOption(option.id)}
                          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 text-base font-bold text-[var(--color-on-primary)]"
                        >
                          <Save className="h-4 w-4" aria-hidden={true} />
                          <span>I-save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingOptionId(null)}
                          className="inline-flex min-h-[48px] items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)]"
                        >
                          <span>Kanselahin</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-lg font-bold text-[var(--color-foreground)]">
                              {option.label}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${
                                option.is_active
                                  ? "bg-[var(--color-success)] text-[var(--color-on-success)]"
                                  : "bg-[var(--color-muted)] text-[var(--color-muted-foreground)] border border-[var(--color-border)]"
                              }`}
                            >
                              {option.is_active ? "Aktibo" : "Naka-off"}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                            {option.price_delta === 0
                              ? "Kasama sa base price (₱0 dagdag)"
                              : `+${formatPhp(option.price_delta)} dagdag`}{" "}
                            • Order #{option.sort_order}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-pressed={option.is_active}
                            onClick={() => handleToggleOptionActive(option)}
                            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors disabled:opacity-60 ${
                              option.is_active
                                ? "bg-[var(--color-success)] text-[var(--color-on-success)] hover:bg-[#166534]"
                                : "border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
                            }`}
                          >
                            {option.is_active ? (
                              <CheckCircle2 className="h-4 w-4" aria-hidden={true} />
                            ) : (
                              <XCircle className="h-4 w-4" aria-hidden={true} />
                            )}
                            <span>
                              {option.is_active ? "Aktibo" : "Naka-off"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => startEditOption(option)}
                            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-sm font-bold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
                          >
                            <Edit3 className="h-4 w-4" aria-hidden={true} />
                            <span>I-edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((prev) =>
                                prev === option.id ? null : option.id
                              )
                            }
                            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-sm font-bold text-[var(--color-destructive)] hover:border-[var(--color-destructive)] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden={true} />
                            <span>Tanggalin</span>
                          </button>
                        </div>
                      </div>

                      {isConfirmingDelete ? (
                        <div
                          role="alert"
                          className="flex flex-col justify-between gap-3 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-3.5 sm:flex-row sm:items-center"
                        >
                          <p className="text-sm font-bold text-[#991B1B]">
                            Sigurado ka bang tatanggalin ang &ldquo;{option.label}
                            &rdquo;?
                          </p>
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteOption(option)}
                              className="inline-flex min-h-[48px] items-center rounded-xl bg-[var(--color-destructive)] px-4 text-sm font-bold text-[var(--color-on-destructive)]"
                            >
                              <span>Oo, Tanggalin</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex min-h-[48px] items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-sm font-bold text-[var(--color-foreground)]"
                            >
                              <span>Huwag Muna</span>
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
