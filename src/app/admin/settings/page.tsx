import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { StoreSettingsManager } from "@/components/admin/StoreSettingsManager";
import {
  createDefaultAdminCatalogDeps,
  hasSupabaseAdminEnv,
} from "@/lib/admin/catalog";
import { requireAdminSession } from "@/lib/auth/admin";
import { DEMO_STORE_SETTINGS } from "@/lib/data/catalog-utils";
import type { PaymentQrCode, StoreSettings } from "@/types/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings ng Tindahan",
};

export default async function AdminSettingsPage() {
  const session = await requireAdminSession();
  if (!session.ok) {
    redirect(
      session.status === 403 ? "/admin/login?error=forbidden" : "/admin/login"
    );
  }

  const supabaseConfigured = hasSupabaseAdminEnv();
  let settings: StoreSettings = {
    ...DEMO_STORE_SETTINGS,
    owner_alert_email: null,
  };
  let qrCodes: PaymentQrCode[] = [];
  let loadError: string | null = null;

  if (supabaseConfigured) {
    try {
      const deps = createDefaultAdminCatalogDeps();
      const [fetchedSettings, fetchedQrCodes] = await Promise.all([
        deps.getStoreSettings(),
        deps.listQrCodes(),
      ]);
      settings = fetchedSettings;
      qrCodes = fetchedQrCodes;
    } catch (error) {
      console.error("Failed to load admin settings page:", error);
      loadError =
        "Hindi makuha ang settings ng tindahan mula sa database. Pakisubukan muli.";
    }
  }

  return (
    <div className="space-y-6">
      {loadError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-5 text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
          <p className="text-base font-bold">{loadError}</p>
        </div>
      ) : null}

      <StoreSettingsManager
        initialSettings={settings}
        initialQrCodes={qrCodes}
        supabaseConfigured={supabaseConfigured}
      />
    </div>
  );
}
