"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Edit3,
  ImagePlus,
  Mail,
  MapPin,
  Plus,
  QrCode,
  Save,
  Settings,
  Store,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  AdminStatusFeedback,
  AdminUnconfiguredBanner,
} from "@/components/admin/AdminStatusFeedback";
import { uploadAdminPublicImage } from "@/components/admin/admin-upload-client";
import { StoreEmblem } from "@/components/layout/StoreEmblem";
import {
  paymentQrMutationSchema,
  paymentQrPatchSchema,
  storeSettingsMutationSchema,
} from "@/lib/admin/catalog-schemas";
import { getPublicAssetUrl } from "@/lib/data/catalog-utils";
import type { PaymentQrCode, StoreSettings } from "@/types/store";

const QR_LABEL_PRESETS = ["GCash", "Maya", "BDO", "BPI"];

export function StoreSettingsManager({
  initialSettings,
  initialQrCodes,
  supabaseConfigured,
}: {
  initialSettings: StoreSettings;
  initialQrCodes: PaymentQrCode[];
  supabaseConfigured: boolean;
}) {
  const router = useRouter();

  // Store Settings state
  const [storeName, setStoreName] = useState(initialSettings.store_name);
  const [tagline, setTagline] = useState(initialSettings.tagline);
  const [logoPath, setLogoPath] = useState<string | null>(
    initialSettings.logo_path
  );
  const [bannerPath] = useState<string | null>(initialSettings.banner_path);
  const [complianceNotice, setComplianceNotice] = useState(
    initialSettings.compliance_notice
  );
  const [messengerUrl, setMessengerUrl] = useState(
    initialSettings.messenger_url
  );
  const [smsNumber, setSmsNumber] = useState(initialSettings.sms_number);
  const [smsNumberSecondary, setSmsNumberSecondary] = useState(
    initialSettings.sms_number_secondary
  );
  const [ownerAlertEmail, setOwnerAlertEmail] = useState(
    initialSettings.owner_alert_email ?? ""
  );
  const [pickupAddress, setPickupAddress] = useState(
    initialSettings.pickup_address
  );
  const [pickupHours, setPickupHours] = useState(initialSettings.pickup_hours);
  const [pickupInstructions, setPickupInstructions] = useState(
    initialSettings.pickup_instructions
  );
  const [lbcCheckoutNote, setLbcCheckoutNote] = useState(
    initialSettings.lbc_checkout_note
  );

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);

  // Payment QR Codes state
  const [qrCodes, setQrCodes] = useState<PaymentQrCode[]>(initialQrCodes);
  const [newQrLabel, setNewQrLabel] = useState("GCash");
  const [newQrAccountName, setNewQrAccountName] = useState("");
  const [newQrAccountNumber, setNewQrAccountNumber] = useState("");
  const [newQrSortOrder, setNewQrSortOrder] = useState(() =>
    String(initialQrCodes.length + 1)
  );
  const [newQrImagePath, setNewQrImagePath] = useState("");
  const [uploadingNewQrImage, setUploadingNewQrImage] = useState(false);
  const [addingQr, setAddingQr] = useState(false);

  const [editingQrId, setEditingQrId] = useState<string | null>(null);
  const [editQrLabel, setEditQrLabel] = useState("");
  const [editQrAccountName, setEditQrAccountName] = useState("");
  const [editQrAccountNumber, setEditQrAccountNumber] = useState("");
  const [editQrSortOrder, setEditQrSortOrder] = useState("1");
  const [editQrImagePath, setEditQrImagePath] = useState("");
  const [uploadingEditQrImage, setUploadingEditQrImage] = useState(false);

  const [busyQrId, setBusyQrId] = useState<string | null>(null);
  const [confirmDeleteQrId, setConfirmDeleteQrId] = useState<string | null>(
    null
  );
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrSuccess, setQrSuccess] = useState<string | null>(null);

  useEffect(() => {
    setQrCodes(initialQrCodes);
  }, [initialQrCodes]);

  async function handleLogoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setSettingsError(null);
    setSettingsSuccess(null);
    setUploadingLogo(true);
    const res = await uploadAdminPublicImage(file, "brand");
    setUploadingLogo(false);
    event.target.value = "";

    if (!res.ok) {
      setSettingsError(res.error);
      return;
    }

    setLogoPath(res.path);
    setSettingsSuccess(
      "Na-upload na ang bagong logo. Pindutin ang 'I-save ang Settings ng Tindahan' para i-apply."
    );
  }

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    setSettingsError(null);
    setSettingsSuccess(null);

    const parsed = storeSettingsMutationSchema.safeParse({
      store_name: storeName,
      tagline,
      logo_path: logoPath,
      banner_path: bannerPath,
      compliance_notice: complianceNotice,
      messenger_url: messengerUrl,
      sms_number: smsNumber,
      sms_number_secondary: smsNumberSecondary,
      owner_alert_email: ownerAlertEmail.trim() || null,
      pickup_address: pickupAddress,
      pickup_hours: pickupHours,
      pickup_instructions: pickupInstructions,
      lbc_checkout_note: lbcCheckoutNote,
    });

    if (!parsed.success) {
      setSettingsError(
        parsed.error.issues[0]?.message ??
          "Pakisuri ang mga inilagay sa settings ng tindahan."
      );
      return;
    }

    setSavingSettings(true);
    try {
      const response = await fetch("/api/admin/settings", {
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
            "Hindi na-save ang settings ng tindahan. Pakisubukan muli."
        );
        return;
      }

      setStoreName(data.settings.store_name);
      setTagline(data.settings.tagline);
      setLogoPath(data.settings.logo_path);
      setComplianceNotice(data.settings.compliance_notice);
      setMessengerUrl(data.settings.messenger_url);
      setSmsNumber(data.settings.sms_number);
      setSmsNumberSecondary(data.settings.sms_number_secondary);
      setOwnerAlertEmail(data.settings.owner_alert_email ?? "");
      setPickupAddress(data.settings.pickup_address);
      setPickupHours(data.settings.pickup_hours);
      setPickupInstructions(data.settings.pickup_instructions);
      setLbcCheckoutNote(data.settings.lbc_checkout_note);
      setSettingsSuccess("Na-save na ang mga settings ng tindahan.");
      router.refresh();
    } catch {
      setSettingsError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleNewQrImageUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setQrError(null);
    setQrSuccess(null);
    setUploadingNewQrImage(true);
    const res = await uploadAdminPublicImage(file, "qr");
    setUploadingNewQrImage(false);
    event.target.value = "";

    if (!res.ok) {
      setQrError(res.error);
      return;
    }

    setNewQrImagePath(res.path);
  }

  async function handleAddQr(event: React.FormEvent) {
    event.preventDefault();
    setQrError(null);
    setQrSuccess(null);

    const parsedSort =
      newQrSortOrder.trim() === "" ? Number.NaN : Number(newQrSortOrder);

    const parsed = paymentQrMutationSchema.safeParse({
      label: newQrLabel,
      account_name: newQrAccountName,
      account_number: newQrAccountNumber,
      image_path: newQrImagePath,
      is_active: true,
      sort_order: parsedSort,
    });

    if (!parsed.success) {
      setQrError(
        parsed.error.issues[0]?.message ??
          "Pakisuri ang mga detalye ng Payment QR code."
      );
      return;
    }

    setAddingQr(true);
    try {
      const response = await fetch("/api/admin/qr-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await response.json().catch(() => null)) as
        | { qrCode?: PaymentQrCode; error?: string }
        | null;

      if (!response.ok || !data?.qrCode) {
        setQrError(
          data?.error ?? "Hindi naidagdag ang QR code. Pakisubukan muli."
        );
        return;
      }

      const nextList = [...qrCodes, data.qrCode].sort(
        (a, b) => a.sort_order - b.sort_order
      );
      setQrCodes(nextList);
      setNewQrAccountName("");
      setNewQrAccountNumber("");
      setNewQrImagePath("");
      setNewQrSortOrder(String(nextList.length + 1));
      setQrSuccess(`Naidagdag na ang QR code para sa "${data.qrCode.label}".`);
      router.refresh();
    } catch {
      setQrError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setAddingQr(false);
    }
  }

  async function handleToggleQrActive(qr: PaymentQrCode) {
    setQrError(null);
    setQrSuccess(null);
    setBusyQrId(qr.id);

    const nextActive = !qr.is_active;
    try {
      const response = await fetch(`/api/admin/qr-codes/${qr.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      const data = (await response.json().catch(() => null)) as
        | { qrCode?: PaymentQrCode; error?: string }
        | null;

      if (!response.ok || !data?.qrCode) {
        setQrError(
          data?.error ?? "Hindi na-update ang QR code. Pakisubukan muli."
        );
        return;
      }

      setQrCodes((prev) =>
        prev.map((item) => (item.id === qr.id ? data.qrCode! : item))
      );
      setQrSuccess(
        data.qrCode.is_active
          ? `Aktibo na sa checkout ang "${data.qrCode.label}".`
          : `Naka-off muna sa checkout ang "${data.qrCode.label}".`
      );
      router.refresh();
    } catch {
      setQrError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setBusyQrId(null);
    }
  }

  function startEditQr(qr: PaymentQrCode) {
    setEditingQrId(qr.id);
    setEditQrLabel(qr.label);
    setEditQrAccountName(qr.account_name);
    setEditQrAccountNumber(qr.account_number);
    setEditQrSortOrder(String(qr.sort_order));
    setEditQrImagePath(qr.image_path);
    setQrError(null);
    setQrSuccess(null);
  }

  async function handleEditQrImageUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setQrError(null);
    setUploadingEditQrImage(true);
    const res = await uploadAdminPublicImage(file, "qr");
    setUploadingEditQrImage(false);
    event.target.value = "";

    if (!res.ok) {
      setQrError(res.error);
      return;
    }

    setEditQrImagePath(res.path);
  }

  async function handleSaveEditQr(qrId: string) {
    setQrError(null);
    setQrSuccess(null);

    const parsedSort =
      editQrSortOrder.trim() === "" ? Number.NaN : Number(editQrSortOrder);

    const parsed = paymentQrPatchSchema.safeParse({
      label: editQrLabel,
      account_name: editQrAccountName,
      account_number: editQrAccountNumber,
      image_path: editQrImagePath,
      sort_order: parsedSort,
    });

    if (!parsed.success) {
      setQrError(
        parsed.error.issues[0]?.message ??
          "Pakisuri ang mga binagong detalye ng QR code."
      );
      return;
    }

    setBusyQrId(qrId);
    try {
      const response = await fetch(`/api/admin/qr-codes/${qrId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json().catch(() => null)) as
        | { qrCode?: PaymentQrCode; error?: string }
        | null;

      if (!response.ok || !data?.qrCode) {
        setQrError(
          data?.error ?? "Hindi na-save ang QR code. Pakisubukan muli."
        );
        return;
      }

      setQrCodes((prev) =>
        prev
          .map((item) => (item.id === qrId ? data.qrCode! : item))
          .sort((a, b) => a.sort_order - b.sort_order)
      );
      setEditingQrId(null);
      setQrSuccess(`Na-save ang pagbabago sa "${data.qrCode.label}".`);
      router.refresh();
    } catch {
      setQrError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setBusyQrId(null);
    }
  }

  async function handleDeleteQr(qr: PaymentQrCode) {
    setQrError(null);
    setQrSuccess(null);
    setBusyQrId(qr.id);

    try {
      const response = await fetch(`/api/admin/qr-codes/${qr.id}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as
        | { deletedId?: string; error?: string }
        | null;

      if (!response.ok) {
        setQrError(
          data?.error ?? "Hindi natanggal ang QR code. Pakisubukan muli."
        );
        return;
      }

      setQrCodes((prev) => prev.filter((item) => item.id !== qr.id));
      setConfirmDeleteQrId(null);
      setQrSuccess(`Natanggal na ang QR code para sa "${qr.label}".`);
      router.refresh();
    } catch {
      setQrError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setBusyQrId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1.5 border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-2.5">
          <Settings
            className="h-7 w-7 text-[var(--color-accent)]"
            aria-hidden={true}
          />
          <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--color-foreground)] sm:text-3xl">
            Settings ng Tindahan &amp; Payment QR
          </h1>
        </div>
        <p className="text-base text-[var(--color-muted-foreground)]">
          I-update ang pangalan ng tindahan, mga mobile number at Facebook link,
          email alerts, mga paalala sa LBC COD / COP, at mga GCash / Maya / Bank
          QR code.
        </p>
      </header>

      {!supabaseConfigured ? <AdminUnconfiguredBanner /> : null}

      {/* Store Info + Contact/Alerts + LBC COP/Shipping Note Form */}
      <form onSubmit={handleSaveSettings} noValidate className="space-y-6">
        {/* Card 1: Store Info */}
        <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
            <Store
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              Impormasyon ng Tindahan
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-store-name"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Pangalan ng Tindahan
              </label>
              <input
                id="settings-store-name"
                type="text"
                value={storeName}
                onChange={(event) => {
                  setStoreName(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-semibold text-[var(--color-foreground)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-tagline"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Tagline
              </label>
              <input
                id="settings-tagline"
                type="text"
                value={tagline}
                onChange={(event) => {
                  setTagline(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base text-[var(--color-foreground)]"
              />
            </div>
          </div>

          {/* Logo upload */}
          <div className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
            <p className="text-base font-bold text-[var(--color-foreground)]">
              Logo ng Tindahan (Optional)
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <StoreEmblem
                logoPath={logoPath}
                alt="Logo ng tindahan"
                size="lg"
              />
              {!logoPath ? (
                <span className="text-sm font-semibold text-[var(--color-muted-foreground)]">
                  Default: Mollaneda Tari Emblem
                </span>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <label
                  htmlFor="store-logo-upload"
                  className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 text-base font-bold text-[var(--color-on-primary)] hover:bg-[#292524] ${
                    uploadingLogo ? "pointer-events-none opacity-60" : ""
                  }`}
                >
                  <ImagePlus className="h-5 w-5" aria-hidden={true} />
                  <span>
                    {uploadingLogo ? "Ina-upload..." : "Mag-upload ng Logo"}
                  </span>
                  <input
                    id="store-logo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingLogo}
                    onChange={handleLogoUpload}
                    className="sr-only"
                  />
                </label>

                {logoPath ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoPath(null);
                      setSettingsSuccess(null);
                    }}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-destructive)] bg-[#FEF2F2] px-4 text-base font-bold text-[#991B1B]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden={true} />
                    <span>Alisin ang Logo</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-compliance-notice"
              className="block text-base font-bold text-[var(--color-foreground)]"
            >
              Paalala sa mga Mamimili (Legal / Compliance Notice)
            </label>
            <textarea
              id="settings-compliance-notice"
              rows={3}
              value={complianceNotice}
              onChange={(event) => {
                setComplianceNotice(event.target.value);
                setSettingsError(null);
                setSettingsSuccess(null);
              }}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-base text-[var(--color-foreground)]"
            />
          </div>
        </section>

        {/* Card 2: Contact & Email Alerts */}
        <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
            <Mail
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              Contact ng Seller at Email Alerts
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-sms-number"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Pangunahing Mobile Number (SMS / Tawag)
              </label>
              <input
                id="settings-sms-number"
                type="tel"
                value={smsNumber}
                onChange={(event) => {
                  setSmsNumber(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                placeholder="0932 574 4332"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-sms-number-secondary"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Pangalawang Mobile Number (Optional — SMS / Tawag)
              </label>
              <input
                id="settings-sms-number-secondary"
                type="tel"
                value={smsNumberSecondary}
                onChange={(event) => {
                  setSmsNumberSecondary(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                placeholder="0916 298 3019"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-messenger-url"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Facebook Page / Profile Link
              </label>
              <input
                id="settings-messenger-url"
                type="url"
                value={messengerUrl}
                onChange={(event) => {
                  setMessengerUrl(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                placeholder="https://www.facebook.com/lyn.mollaneda.1"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base text-[var(--color-foreground)]"
              />
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Ilagay ang link ng Facebook Page o Profile (hal.{" "}
                <code>https://www.facebook.com/lyn.mollaneda.1</code>).
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-owner-alert-email"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Email para sa Order Alerts (Optional)
              </label>
              <input
                id="settings-owner-alert-email"
                type="email"
                value={ownerAlertEmail}
                onChange={(event) => {
                  setOwnerAlertEmail(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                placeholder="owner@example.com"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base text-[var(--color-foreground)]"
              />
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Kapag may bagong order, dito magpapadala ng alert via Resend
                (gagamitin ang <code>OWNER_ALERT_EMAIL</code> kung blangko).
              </p>
            </div>
          </div>
        </section>

        {/* Card 3: LBC Cash on Pickup (COP) & Checkout Shipping Note */}
        <section className="space-y-4 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] pb-3">
            <MapPin
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              LBC Cash on Pickup (COP) at Oras ng Tindahan
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-pickup-address"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Lokasyon ng Tindahan / Pinanggalingan (Optional)
              </label>
              <input
                id="settings-pickup-address"
                type="text"
                value={pickupAddress}
                onChange={(event) => {
                  setPickupAddress(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                placeholder="Hal. Davao City (Ipinapakita sa footer kung may laman)"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base text-[var(--color-foreground)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-pickup-hours"
                className="block text-base font-bold text-[var(--color-foreground)]"
              >
                Oras ng Pagsagot / Operasyon
              </label>
              <input
                id="settings-pickup-hours"
                type="text"
                value={pickupHours}
                onChange={(event) => {
                  setPickupHours(event.target.value);
                  setSettingsError(null);
                  setSettingsSuccess(null);
                }}
                placeholder="Hal. Lunes hanggang Sabado, 8:00 AM – 6:00 PM"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base text-[var(--color-foreground)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-pickup-instructions"
              className="block text-base font-bold text-[var(--color-foreground)]"
            >
              Mga Tagubilin sa LBC Cash on Pickup (COP)
            </label>
            <textarea
              id="settings-pickup-instructions"
              rows={2}
              value={pickupInstructions}
              onChange={(event) => {
                setPickupInstructions(event.target.value);
                setSettingsError(null);
                setSettingsSuccess(null);
              }}
              placeholder="Para sa LBC Cash on Pickup (COP), ilagay ang eksaktong LBC Branch na malapit sa iyo."
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-base text-[var(--color-foreground)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-lbc-checkout-note"
              className="block text-base font-bold text-[var(--color-foreground)]"
            >
              Paalala sa LBC Shipping (COD at COP) sa Checkout
            </label>
            <textarea
              id="settings-lbc-checkout-note"
              rows={3}
              value={lbcCheckoutNote}
              onChange={(event) => {
                setLbcCheckoutNote(event.target.value);
                setSettingsError(null);
                setSettingsSuccess(null);
              }}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-base text-[var(--color-foreground)]"
            />
          </div>

          <AdminStatusFeedback error={settingsError} success={settingsSuccess} />

          <button
            type="submit"
            disabled={savingSettings || uploadingLogo}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-5 w-5" aria-hidden={true} />
            <span>
              {savingSettings
                ? "Sine-save..."
                : "I-save ang Settings ng Tindahan"}
            </span>
          </button>
        </section>
      </form>

      {/* Card 4: Payment QR Code Manager */}
      <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
        <div className="space-y-1 border-b border-[var(--color-border)] pb-3">
          <div className="flex items-center gap-2.5">
            <QrCode
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              Payment QR Code Manager (GCash, Maya, Bank)
            </h2>
          </div>
          <p className="text-base text-[var(--color-muted-foreground)]">
            Ang mga QR code na naka-<strong>Aktibo</strong> lang ang makikita
            ng mga buyer sa Checkout.
          </p>
        </div>

        {/* Add New QR Code Form */}
        <form
          onSubmit={handleAddQr}
          noValidate
          className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4"
        >
          <p className="text-base font-bold text-[var(--color-foreground)]">
            Magdagdag ng Bagong Payment QR Code
          </p>

          <div className="space-y-2">
            <label
              htmlFor="new-qr-label"
              className="block text-sm font-bold text-[var(--color-foreground)]"
            >
              Bangko o E-Wallet Label
            </label>
            <div className="flex flex-wrap gap-3">
              {QR_LABEL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNewQrLabel(preset)}
                  className={`min-h-[48px] rounded-lg border px-3 text-sm font-bold ${
                    newQrLabel.trim() === preset
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                      : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              id="new-qr-label"
              type="text"
              value={newQrLabel}
              onChange={(event) => {
                setNewQrLabel(event.target.value);
                setQrError(null);
              }}
              placeholder="Hal. GCash, Maya, BDO, BPI"
              className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-semibold text-[var(--color-foreground)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="new-qr-account-name"
                className="block text-sm font-bold text-[var(--color-foreground)]"
              >
                Account Name
              </label>
              <input
                id="new-qr-account-name"
                type="text"
                value={newQrAccountName}
                onChange={(event) => {
                  setNewQrAccountName(event.target.value);
                  setQrError(null);
                }}
                placeholder="Hal. Juan Dela Cruz"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-semibold text-[var(--color-foreground)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-qr-account-number"
                className="block text-sm font-bold text-[var(--color-foreground)]"
              >
                Account / Mobile Number
              </label>
              <input
                id="new-qr-account-number"
                type="text"
                value={newQrAccountNumber}
                onChange={(event) => {
                  setNewQrAccountNumber(event.target.value);
                  setQrError(null);
                }}
                placeholder="Hal. 0917 123 4567"
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-qr-sort-order"
                className="block text-sm font-bold text-[var(--color-foreground)]"
              >
                Pagkakasunod
              </label>
              <input
                id="new-qr-sort-order"
                type="number"
                min={0}
                step="1"
                inputMode="numeric"
                value={newQrSortOrder}
                onChange={(event) => setNewQrSortOrder(event.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {newQrImagePath ? (
              <img
                src={getPublicAssetUrl(newQrImagePath)}
                alt="Preview ng bagong QR code"
                className="h-24 w-24 rounded-xl border border-[var(--color-border)] bg-white object-contain p-1"
              />
            ) : null}

            <label
              htmlFor="new-qr-image-upload"
              className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] hover:bg-[#EDE5D6] ${
                uploadingNewQrImage ? "pointer-events-none opacity-60" : ""
              }`}
            >
              <ImagePlus className="h-5 w-5 text-[var(--color-accent)]" aria-hidden={true} />
              <span>
                {uploadingNewQrImage
                  ? "Ina-upload..."
                  : newQrImagePath
                    ? "Palitan ang QR Photo"
                    : "Mag-upload ng QR Image"}
              </span>
              <input
                id="new-qr-image-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingNewQrImage}
                onChange={handleNewQrImageUpload}
                className="sr-only"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={addingQr || uploadingNewQrImage}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-base font-bold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            <Plus className="h-5 w-5" aria-hidden={true} />
            <span>{addingQr ? "Idinadagdag..." : "Idagdag ang Payment QR"}</span>
          </button>
        </form>

        <AdminStatusFeedback error={qrError} success={qrSuccess} />

        {qrCodes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--color-border)] p-6 text-center text-base text-[var(--color-muted-foreground)]">
            Wala pang naka-save na Payment QR code. Mag-upload sa itaas upang
            makapagbayad ang buyer gamit ang GCash, Maya, o Bank QR.
          </p>
        ) : (
          <ul className="space-y-4">
            {qrCodes.map((qr) => {
              const isEditing = editingQrId === qr.id;
              const isBusy = busyQrId === qr.id;
              const isConfirmingDelete = confirmDeleteQrId === qr.id;

              return (
                <li
                  key={qr.id}
                  className="rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-background)] p-4"
                >
                  {isEditing ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <label
                            htmlFor={`edit-qr-label-${qr.id}`}
                            className="block text-sm font-bold text-[var(--color-foreground)]"
                          >
                            Label
                          </label>
                          <input
                            id={`edit-qr-label-${qr.id}`}
                            type="text"
                            value={editQrLabel}
                            onChange={(event) =>
                              setEditQrLabel(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-base font-semibold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`edit-qr-sort-${qr.id}`}
                            className="block text-sm font-bold text-[var(--color-foreground)]"
                          >
                            Pagkakasunod
                          </label>
                          <input
                            id={`edit-qr-sort-${qr.id}`}
                            type="number"
                            min={0}
                            step="1"
                            inputMode="numeric"
                            value={editQrSortOrder}
                            onChange={(event) =>
                              setEditQrSortOrder(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-base font-bold tabular-nums"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`edit-qr-name-${qr.id}`}
                            className="block text-sm font-bold text-[var(--color-foreground)]"
                          >
                            Account Name
                          </label>
                          <input
                            id={`edit-qr-name-${qr.id}`}
                            type="text"
                            value={editQrAccountName}
                            onChange={(event) =>
                              setEditQrAccountName(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-base font-semibold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`edit-qr-number-${qr.id}`}
                            className="block text-sm font-bold text-[var(--color-foreground)]"
                          >
                            Account / Mobile Number
                          </label>
                          <input
                            id={`edit-qr-number-${qr.id}`}
                            type="text"
                            value={editQrAccountNumber}
                            onChange={(event) =>
                              setEditQrAccountNumber(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-base font-bold tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <img
                          src={getPublicAssetUrl(editQrImagePath)}
                          alt={`QR preview ng ${editQrLabel}`}
                          className="h-20 w-20 rounded-xl border border-[var(--color-border)] bg-white object-contain p-1"
                        />
                        <label
                          htmlFor={`edit-qr-file-${qr.id}`}
                          className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-sm font-bold text-[var(--color-foreground)]"
                        >
                          <ImagePlus className="h-4 w-4" aria-hidden={true} />
                          <span>
                            {uploadingEditQrImage
                              ? "Ina-upload..."
                              : "Palitan ang QR Image"}
                          </span>
                          <input
                            id={`edit-qr-file-${qr.id}`}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={uploadingEditQrImage}
                            onChange={handleEditQrImageUpload}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={isBusy || uploadingEditQrImage}
                          onClick={() => handleSaveEditQr(qr.id)}
                          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 text-base font-bold text-[var(--color-on-primary)]"
                        >
                          <Save className="h-4 w-4" aria-hidden={true} />
                          <span>I-save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingQrId(null)}
                          className="inline-flex min-h-[48px] items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)]"
                        >
                          <span>Kanselahin</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="flex items-start gap-4">
                          <img
                            src={getPublicAssetUrl(qr.image_path)}
                            alt={`QR code para sa ${qr.label}`}
                            className="h-24 w-24 shrink-0 rounded-xl border border-[var(--color-border)] bg-white object-contain p-1"
                          />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--color-foreground)]">
                                {qr.label}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${
                                  qr.is_active
                                    ? "bg-[var(--color-success)] text-[var(--color-on-success)]"
                                    : "border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-muted-foreground)]"
                                }`}
                              >
                                {qr.is_active ? "Aktibo" : "Naka-off"}
                              </span>
                            </div>
                            <p className="text-base font-semibold text-[var(--color-foreground)]">
                              {qr.account_name}
                            </p>
                            <p className="text-base font-bold text-[var(--color-muted-foreground)] tabular-nums">
                              {qr.account_number} • Order #{qr.sort_order}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-pressed={qr.is_active}
                            aria-label={
                              qr.is_active
                                ? `Aktibo — ${qr.label}. Pindutin para i-off`
                                : `Naka-off — ${qr.label}. Pindutin para gawing aktibo`
                            }
                            onClick={() => handleToggleQrActive(qr)}
                            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors disabled:opacity-60 ${
                              qr.is_active
                                ? "bg-[var(--color-success)] text-[var(--color-on-success)] hover:bg-[#166534]"
                                : "border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
                            }`}
                          >
                            {qr.is_active ? (
                              <CheckCircle2 className="h-4 w-4" aria-hidden={true} />
                            ) : (
                              <XCircle className="h-4 w-4" aria-hidden={true} />
                            )}
                            <span>{qr.is_active ? "Aktibo" : "Naka-off"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => startEditQr(qr)}
                            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-sm font-bold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
                          >
                            <Edit3 className="h-4 w-4" aria-hidden={true} />
                            <span>I-edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteQrId((prev) =>
                                prev === qr.id ? null : qr.id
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
                            Sigurado ka bang tatanggalin ang QR code na &ldquo;
                            {qr.label}&rdquo;?
                          </p>
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteQr(qr)}
                              className="inline-flex min-h-[48px] items-center rounded-xl bg-[var(--color-destructive)] px-4 text-sm font-bold text-[var(--color-on-destructive)]"
                            >
                              <span>Oo, Tanggalin</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteQrId(null)}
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
