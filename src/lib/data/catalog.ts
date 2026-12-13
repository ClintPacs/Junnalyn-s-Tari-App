import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ACTIVE_CUSTOM_TARI_GROUPS,
  DEMO_CUSTOM_TARI_OPTIONS,
  DEMO_PAYMENT_QR_CODES,
  DEMO_PRODUCTS,
  DEMO_STORE_SETTINGS,
  FIXED_CUSTOM_TARI_FINISH,
  filterCatalogProducts,
  getBladeFallbackArt,
  getCatalogFilterOptions,
  getPublicAssetUrl,
  type CatalogCategoryFilter,
  type CatalogFilterOptions,
  type CatalogFilters,
} from "@/lib/data/catalog-utils";
import type {
  CustomTariOption,
  PaymentQrCode,
  Product,
  ProductCategory,
  PublicStoreSettings,
} from "@/types/store";

export {
  ACTIVE_CUSTOM_TARI_GROUPS,
  DEMO_CUSTOM_TARI_OPTIONS,
  DEMO_PAYMENT_QR_CODES,
  DEMO_PRODUCTS,
  DEMO_STORE_SETTINGS,
  FIXED_CUSTOM_TARI_FINISH,
  filterCatalogProducts,
  getBladeFallbackArt,
  getCatalogFilterOptions,
  getPublicAssetUrl,
  type CatalogCategoryFilter,
  type CatalogFilterOptions,
  type CatalogFilters,
};

export interface PublicStoreData {
  settings: PublicStoreSettings;
  products: Product[];
  customTariOptions: CustomTariOption[];
  paymentQrCodes: PaymentQrCode[];
  usingDemoData: boolean;
}

function normalizeProductRow(raw: Record<string, unknown>): Product {
  const images = Array.isArray(raw.images)
    ? raw.images.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0
      )
    : [];

  return {
    id: String(raw.id),
    slug: String(raw.slug),
    title: String(raw.title),
    category: raw.category as ProductCategory,
    finish_stage: String(raw.finish_stage ?? ""),
    steel_type: String(raw.steel_type ?? ""),
    length: String(raw.length ?? ""),
    curve_style: String(raw.curve_style ?? ""),
    ring_setup: String(raw.ring_setup ?? ""),
    unit_price: Number(raw.unit_price ?? 0),
    in_stock: Boolean(raw.in_stock),
    stock_note: typeof raw.stock_note === "string" ? raw.stock_note : null,
    description: String(raw.description ?? ""),
    images,
    is_archived: Boolean(raw.is_archived),
    created_at: String(raw.created_at ?? ""),
  };
}

function normalizeStoreSettingsRow(
  raw: Record<string, unknown> | null
): PublicStoreSettings {
  if (!raw) {
    return DEMO_STORE_SETTINGS;
  }
  return {
    id: Number(raw.id ?? 1),
    store_name: String(raw.store_name ?? DEMO_STORE_SETTINGS.store_name),
    tagline: String(raw.tagline ?? DEMO_STORE_SETTINGS.tagline),
    logo_path: typeof raw.logo_path === "string" ? raw.logo_path : null,
    banner_path: typeof raw.banner_path === "string" ? raw.banner_path : null,
    messenger_url: String(raw.messenger_url ?? ""),
    sms_number: String(raw.sms_number ?? ""),
    sms_number_secondary: String(raw.sms_number_secondary ?? ""),
    pickup_address: String(raw.pickup_address ?? ""),
    pickup_hours: String(raw.pickup_hours ?? ""),
    pickup_instructions: String(raw.pickup_instructions ?? ""),
    lbc_checkout_note: String(
      raw.lbc_checkout_note ?? DEMO_STORE_SETTINGS.lbc_checkout_note
    ),
    compliance_notice: String(
      raw.compliance_notice ?? DEMO_STORE_SETTINGS.compliance_notice
    ),
    custom_tari_enabled: Boolean(raw.custom_tari_enabled ?? true),
    custom_tari_base_price: Number(
      raw.custom_tari_base_price ?? DEMO_STORE_SETTINGS.custom_tari_base_price
    ),
    custom_tari_lead_time: String(
      raw.custom_tari_lead_time ?? DEMO_STORE_SETTINGS.custom_tari_lead_time
    ),
    custom_tari_quote_only: Boolean(raw.custom_tari_quote_only ?? false),
    deposit_option_enabled: Boolean(raw.deposit_option_enabled ?? true),
    deposit_required_for_custom: Boolean(
      raw.deposit_required_for_custom ?? false
    ),
    deposit_percent: Number(raw.deposit_percent ?? 50),
    updated_at: String(raw.updated_at ?? DEMO_STORE_SETTINGS.updated_at),
  };
}

function normalizeCustomOptionRow(
  raw: Record<string, unknown>
): CustomTariOption {
  return {
    id: String(raw.id),
    group_key: raw.group_key as CustomTariOption["group_key"],
    label: String(raw.label ?? ""),
    price_delta: Number(raw.price_delta ?? 0),
    is_active: Boolean(raw.is_active ?? true),
    sort_order: Number(raw.sort_order ?? 0),
    created_at: String(raw.created_at ?? ""),
  };
}

function hasSupabasePublicEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export const getPublicStoreData = cache(async (): Promise<PublicStoreData> => {
  if (!hasSupabasePublicEnv()) {
    return {
      settings: DEMO_STORE_SETTINGS,
      products: DEMO_PRODUCTS,
      customTariOptions: DEMO_CUSTOM_TARI_OPTIONS,
      paymentQrCodes: DEMO_PAYMENT_QR_CODES,
      usingDemoData: true,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const [settingsRes, productsRes, optionsRes, qrRes] = await Promise.all([
      supabase.from("public_store_settings").select("*").eq("id", 1).maybeSingle(),
      supabase
        .from("products")
        .select("*")
        .eq("is_archived", false)
        .order("created_at", { ascending: false }),
      supabase
        .from("custom_tari_options")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("payment_qr_codes")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
    ]);

    if (
      settingsRes.error ||
      productsRes.error ||
      optionsRes.error ||
      qrRes.error
    ) {
      console.warn(
        "Supabase public catalog fallback activated:",
        settingsRes.error?.message ||
          productsRes.error?.message ||
          optionsRes.error?.message ||
          qrRes.error?.message
      );
      return {
        settings: DEMO_STORE_SETTINGS,
        products: DEMO_PRODUCTS,
        customTariOptions: DEMO_CUSTOM_TARI_OPTIONS,
        paymentQrCodes: DEMO_PAYMENT_QR_CODES,
        usingDemoData: true,
      };
    }

    return {
      settings: normalizeStoreSettingsRow(
        (settingsRes.data as Record<string, unknown> | null) ?? null
      ),
      products: (productsRes.data ?? []).map((row) =>
        normalizeProductRow(row as Record<string, unknown>)
      ),
      customTariOptions: (optionsRes.data ?? []).map((row) =>
        normalizeCustomOptionRow(row as Record<string, unknown>)
      ),
      paymentQrCodes: ((qrRes.data ?? []) as PaymentQrCode[]).map((qr) => ({
        ...qr,
        sort_order: Number(qr.sort_order ?? 0),
      })),
      usingDemoData: false,
    };
  } catch (error) {
    console.warn(
      "Supabase catalog query failed, falling back to demo data:",
      error
    );
    return {
      settings: DEMO_STORE_SETTINGS,
      products: DEMO_PRODUCTS,
      customTariOptions: DEMO_CUSTOM_TARI_OPTIONS,
      paymentQrCodes: DEMO_PAYMENT_QR_CODES,
      usingDemoData: true,
    };
  }
});

export async function getProductBySlug(slug: string): Promise<{
  product: Product | null;
  settings: PublicStoreSettings;
  usingDemoData: boolean;
}> {
  if (!hasSupabasePublicEnv()) {
    return {
      product:
        DEMO_PRODUCTS.find(
          (item) => item.slug === slug && !item.is_archived
        ) ?? null,
      settings: DEMO_STORE_SETTINGS,
      usingDemoData: true,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const [productRes, settingsRes] = await Promise.all([
      supabase
        .from("products")
        .select("*")
        .eq("slug", slug)
        .eq("is_archived", false)
        .maybeSingle(),
      supabase.from("public_store_settings").select("*").eq("id", 1).maybeSingle(),
    ]);

    if (productRes.error || settingsRes.error) {
      return {
        product:
          DEMO_PRODUCTS.find(
            (item) => item.slug === slug && !item.is_archived
          ) ?? null,
        settings: DEMO_STORE_SETTINGS,
        usingDemoData: true,
      };
    }

    return {
      product: productRes.data
        ? normalizeProductRow(productRes.data as Record<string, unknown>)
        : null,
      settings: normalizeStoreSettingsRow(
        (settingsRes.data as Record<string, unknown> | null) ?? null
      ),
      usingDemoData: false,
    };
  } catch {
    return {
      product:
        DEMO_PRODUCTS.find(
          (item) => item.slug === slug && !item.is_archived
        ) ?? null,
      settings: DEMO_STORE_SETTINGS,
      usingDemoData: true,
    };
  }
}
