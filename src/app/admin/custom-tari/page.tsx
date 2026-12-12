import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { CustomTariSettingsManager } from "@/components/admin/CustomTariSettingsManager";
import {
  createDefaultAdminCatalogDeps,
  getAdminCustomTariConfigService,
  hasSupabaseAdminEnv,
} from "@/lib/admin/catalog";
import { requireAdminSession } from "@/lib/auth/admin";
import {
  DEMO_CUSTOM_TARI_OPTIONS,
  DEMO_STORE_SETTINGS,
} from "@/lib/data/catalog-utils";
import type { CustomTariOption, StoreSettings } from "@/types/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Custom Tari Settings",
};

export default async function AdminCustomTariPage() {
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
  let options: CustomTariOption[] = DEMO_CUSTOM_TARI_OPTIONS;
  let loadError: string | null = null;

  if (supabaseConfigured) {
    try {
      const config = await getAdminCustomTariConfigService(
        createDefaultAdminCatalogDeps()
      );
      settings = config.settings;
      options = config.options;
    } catch (error) {
      console.error("Failed to load admin custom tari page:", error);
      loadError =
        "Hindi makuha ang Custom Tari settings mula sa database. Pakisubukan muli.";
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

      <CustomTariSettingsManager
        initialSettings={settings}
        initialOptions={options}
        supabaseConfigured={supabaseConfigured}
      />
    </div>
  );
}
