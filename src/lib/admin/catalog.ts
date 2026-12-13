import { randomBytes } from "node:crypto";
import {
  CUSTOM_TARI_GROUP_LABELS,
  customTariOptionMutationSchema,
  customTariOptionPatchSchema,
  customTariSettingsSchema,
  isSafeHttpsUrlOrEmpty,
  isSafePublicAssetPath,
  isSafeUuid,
  paymentQrMutationSchema,
  paymentQrPatchSchema,
  productPatchSchema,
  slugifyProductTitle,
  storeSettingsMutationSchema,
  type CustomTariOptionMutationPayload,
  type CustomTariOptionPatchPayload,
  type CustomTariSettingsPayload,
  type PaymentQrMutationPayload,
  type PaymentQrPatchPayload,
  type ProductPatchPayload,
  type StoreSettingsMutationPayload,
} from "@/lib/admin/catalog-schemas";
import { hasSupabaseAdminEnv } from "@/lib/admin/orders";
import { DEMO_STORE_SETTINGS } from "@/lib/data/catalog-utils";
import { normalizePhPhone } from "@/lib/domain/phone";
import type { ProductMutationPayload } from "@/lib/domain/validation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type {
  CustomTariGroupKey,
  CustomTariOption,
  PaymentQrCode,
  Product,
  ProductCategory,
  StoreSettings,
} from "@/types/store";

export {
  CUSTOM_TARI_GROUP_LABELS,
  customTariOptionMutationSchema,
  customTariOptionPatchSchema,
  customTariSettingsSchema,
  hasSupabaseAdminEnv,
  isSafeHttpsUrlOrEmpty,
  isSafePublicAssetPath,
  isSafeUuid,
  paymentQrMutationSchema,
  paymentQrPatchSchema,
  productPatchSchema,
  slugifyProductTitle,
  storeSettingsMutationSchema,
  type CustomTariOptionMutationPayload,
  type CustomTariOptionPatchPayload,
  type CustomTariSettingsPayload,
  type PaymentQrMutationPayload,
  type PaymentQrPatchPayload,
  type ProductPatchPayload,
  type StoreSettingsMutationPayload,
};

export type NewProductInsert = Omit<Product, "id" | "created_at">;
export type NewCustomTariOptionInsert = Omit<
  CustomTariOption,
  "id" | "created_at"
>;
export type NewPaymentQrInsert = Omit<PaymentQrCode, "id" | "created_at">;

export interface AdminCatalogDeps {
  listProducts: (includeArchived?: boolean) => Promise<Product[]>;
  findProductById: (id: string) => Promise<Product | null>;
  findProductBySlug: (slug: string) => Promise<Product | null>;
  insertProduct: (input: NewProductInsert) => Promise<Product>;
  updateProduct: (
    id: string,
    patch: Partial<NewProductInsert>
  ) => Promise<Product | null>;
  getStoreSettings: () => Promise<StoreSettings>;
  updateStoreSettings: (
    patch: Partial<Omit<StoreSettings, "id" | "updated_at">>
  ) => Promise<StoreSettings>;
  listCustomTariOptions: () => Promise<CustomTariOption[]>;
  insertCustomTariOption: (
    input: NewCustomTariOptionInsert
  ) => Promise<CustomTariOption>;
  updateCustomTariOption: (
    id: string,
    patch: Partial<Omit<NewCustomTariOptionInsert, "group_key">>
  ) => Promise<CustomTariOption | null>;
  deleteCustomTariOption: (id: string) => Promise<boolean>;
  listQrCodes: () => Promise<PaymentQrCode[]>;
  insertQrCode: (input: NewPaymentQrInsert) => Promise<PaymentQrCode>;
  updateQrCode: (
    id: string,
    patch: Partial<NewPaymentQrInsert>
  ) => Promise<PaymentQrCode | null>;
  deleteQrCode: (id: string) => Promise<boolean>;
}

export type AdminServiceResult<T> =
  | { ok: true; status: 200 | 201; data: T }
  | { ok: false; status: 400 | 404 | 409 | 500; error: string };

function roundPhp(value: number): number {
  return Math.round(value * 100) / 100;
}

function generateSlugSuffix(): string {
  return randomBytes(3).toString("hex").slice(0, 5);
}

function isSlugUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  if (code === "23505") {
    return true;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : "";
  return msg.includes("duplicate key") && msg.includes("slug");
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
): StoreSettings {
  if (!raw) {
    return {
      ...DEMO_STORE_SETTINGS,
      owner_alert_email: null,
    };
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
    owner_alert_email:
      typeof raw.owner_alert_email === "string" ? raw.owner_alert_email : null,
    updated_at: String(raw.updated_at ?? DEMO_STORE_SETTINGS.updated_at),
  };
}

function normalizeCustomTariOptionRow(
  raw: Record<string, unknown>
): CustomTariOption {
  return {
    id: String(raw.id),
    group_key: raw.group_key as CustomTariGroupKey,
    label: String(raw.label ?? ""),
    price_delta: Number(raw.price_delta ?? 0),
    is_active: Boolean(raw.is_active ?? true),
    sort_order: Number(raw.sort_order ?? 0),
    created_at: String(raw.created_at ?? ""),
  };
}

function normalizePaymentQrRow(raw: Record<string, unknown>): PaymentQrCode {
  return {
    id: String(raw.id),
    label: String(raw.label ?? ""),
    account_name: String(raw.account_name ?? ""),
    account_number: String(raw.account_number ?? ""),
    image_path: String(raw.image_path ?? ""),
    is_active: Boolean(raw.is_active ?? true),
    sort_order: Number(raw.sort_order ?? 0),
    created_at: String(raw.created_at ?? ""),
  };
}

async function resolveUniqueProductSlug(
  baseSlug: string,
  deps: Pick<AdminCatalogDeps, "findProductBySlug">,
  ignoreProductId?: string
): Promise<string> {
  const cleanBase = baseSlug || "produkto";
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate =
      attempt === 0 ? cleanBase : `${cleanBase}-${generateSlugSuffix()}`;
    const existing = await deps.findProductBySlug(candidate);
    if (!existing || (ignoreProductId && existing.id === ignoreProductId)) {
      return candidate;
    }
  }
  return `${cleanBase}-${generateSlugSuffix()}${generateSlugSuffix()}`;
}

export async function listAdminProductsService(
  deps: Pick<AdminCatalogDeps, "listProducts">,
  includeArchived = false
): Promise<Product[]> {
  return deps.listProducts(includeArchived);
}

export async function createAdminProductService(
  payload: ProductMutationPayload,
  deps: Pick<AdminCatalogDeps, "findProductBySlug" | "insertProduct">
): Promise<
  | { ok: true; status: 201; product: Product }
  | { ok: false; status: 400 | 409 | 500; error: string }
> {
  const cleanImages = (payload.images ?? [])
    .map((item) => item.trim())
    .filter(Boolean);
  if (cleanImages.some((img) => !isSafePublicAssetPath(img))) {
    return {
      ok: false,
      status: 400,
      error: "Hindi wasto ang path ng larawan ng produkto.",
    };
  }

  const baseSlug =
    slugifyProductTitle(payload.slug?.trim() || payload.title) || "produkto";

  try {
    let candidateSlug = await resolveUniqueProductSlug(baseSlug, deps);

    for (let retry = 0; retry < 3; retry++) {
      try {
        const product = await deps.insertProduct({
          slug: candidateSlug,
          title: payload.title.trim(),
          category: payload.category,
          finish_stage: payload.finish_stage.trim(),
          steel_type: payload.steel_type.trim(),
          length: payload.length.trim(),
          curve_style: payload.curve_style.trim(),
          ring_setup: payload.ring_setup.trim(),
          unit_price: roundPhp(payload.unit_price),
          in_stock: payload.in_stock ?? true,
          stock_note: payload.stock_note?.trim() || null,
          description: payload.description?.trim() ?? "",
          images: cleanImages,
          is_archived: Boolean(payload.is_archived ?? false),
        });
        return { ok: true, status: 201, product };
      } catch (err) {
        if (isSlugUniqueViolation(err) && retry < 2) {
          candidateSlug = `${baseSlug}-${generateSlugSuffix()}`;
          continue;
        }
        throw err;
      }
    }

    return {
      ok: false,
      status: 409,
      error: "May kaparehong slug ng produkto. Pakisubukan muli.",
    };
  } catch (error) {
    console.error("Failed to create admin product:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-save ang bagong produkto. Pakisubukan muli.",
    };
  }
}

export async function updateAdminProductService(
  productId: string,
  patch: ProductPatchPayload,
  deps: Pick<
    AdminCatalogDeps,
    "findProductById" | "findProductBySlug" | "updateProduct"
  >
): Promise<
  | { ok: true; status: 200; product: Product; previousSlug: string }
  | { ok: false; status: 400 | 404 | 500; error: string }
> {
  const cleanId = productId.trim();
  if (!isSafeUuid(cleanId)) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang produkto.",
    };
  }

  let existing: Product | null;
  try {
    existing = await deps.findProductById(cleanId);
  } catch (error) {
    console.error("Failed to look up product for update:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi mabasa ang detalye ng produkto. Pakisubukan muli.",
    };
  }

  if (!existing) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang produkto.",
    };
  }

  const dbPatch: Partial<NewProductInsert> = {};

  if (patch.title !== undefined) dbPatch.title = patch.title.trim();
  if (patch.category !== undefined) dbPatch.category = patch.category;
  if (patch.finish_stage !== undefined)
    dbPatch.finish_stage = patch.finish_stage.trim();
  if (patch.steel_type !== undefined)
    dbPatch.steel_type = patch.steel_type.trim();
  if (patch.length !== undefined) dbPatch.length = patch.length.trim();
  if (patch.curve_style !== undefined)
    dbPatch.curve_style = patch.curve_style.trim();
  if (patch.ring_setup !== undefined)
    dbPatch.ring_setup = patch.ring_setup.trim();
  if (patch.unit_price !== undefined)
    dbPatch.unit_price = roundPhp(patch.unit_price);
  if (patch.in_stock !== undefined) dbPatch.in_stock = patch.in_stock;
  if (patch.stock_note !== undefined)
    dbPatch.stock_note = patch.stock_note?.trim() || null;
  if (patch.description !== undefined)
    dbPatch.description = patch.description.trim();
  if (patch.is_archived !== undefined) dbPatch.is_archived = patch.is_archived;

  if (patch.images !== undefined) {
    const cleanImages = patch.images.map((item) => item.trim()).filter(Boolean);
    if (cleanImages.some((img) => !isSafePublicAssetPath(img))) {
      return {
        ok: false,
        status: 400,
        error: "Hindi wasto ang path ng larawan ng produkto.",
      };
    }
    dbPatch.images = cleanImages;
  }

  if (patch.slug !== undefined) {
    const requestedBase = slugifyProductTitle(patch.slug) || "produkto";
    dbPatch.slug = await resolveUniqueProductSlug(
      requestedBase,
      deps,
      existing.id
    );
  }

  try {
    const updated = await deps.updateProduct(existing.id, dbPatch);
    if (!updated) {
      return {
        ok: false,
        status: 404,
        error: "Hindi mahanap ang produkto.",
      };
    }
    return {
      ok: true,
      status: 200,
      product: updated,
      previousSlug: existing.slug,
    };
  } catch (error) {
    console.error("Failed to update admin product:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-save ang pagbabago sa produkto. Pakisubukan muli.",
    };
  }
}

export async function archiveAdminProductService(
  productId: string,
  deps: Pick<AdminCatalogDeps, "findProductById" | "updateProduct">
): Promise<
  | { ok: true; status: 200; product: Product }
  | { ok: false; status: 404 | 500; error: string }
> {
  const cleanId = productId.trim();
  if (!isSafeUuid(cleanId)) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang produkto.",
    };
  }

  try {
    const existing = await deps.findProductById(cleanId);
    if (!existing) {
      return {
        ok: false,
        status: 404,
        error: "Hindi mahanap ang produkto.",
      };
    }
    const archived = await deps.updateProduct(cleanId, { is_archived: true });
    if (!archived) {
      return {
        ok: false,
        status: 404,
        error: "Hindi mahanap ang produkto.",
      };
    }
    return { ok: true, status: 200, product: archived };
  } catch (error) {
    console.error("Failed to archive admin product:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-archive ang produkto. Pakisubukan muli.",
    };
  }
}

export async function getAdminCustomTariConfigService(
  deps: Pick<AdminCatalogDeps, "getStoreSettings" | "listCustomTariOptions">
): Promise<{ settings: StoreSettings; options: CustomTariOption[] }> {
  const [settings, options] = await Promise.all([
    deps.getStoreSettings(),
    deps.listCustomTariOptions(),
  ]);
  return { settings, options };
}

export async function updateAdminCustomTariSettingsService(
  payload: CustomTariSettingsPayload,
  deps: Pick<AdminCatalogDeps, "updateStoreSettings">
): Promise<
  | { ok: true; status: 200; settings: StoreSettings }
  | { ok: false; status: 500; error: string }
> {
  try {
    const settings = await deps.updateStoreSettings({
      custom_tari_enabled: payload.custom_tari_enabled,
      custom_tari_base_price: roundPhp(payload.custom_tari_base_price),
      custom_tari_lead_time: payload.custom_tari_lead_time.trim(),
      custom_tari_quote_only: payload.custom_tari_quote_only,
      deposit_option_enabled: payload.deposit_option_enabled,
      deposit_required_for_custom: payload.deposit_required_for_custom,
      deposit_percent: payload.deposit_percent,
    });
    return { ok: true, status: 200, settings };
  } catch (error) {
    console.error("Failed to update custom tari settings:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-save ang Custom Tari settings. Pakisubukan muli.",
    };
  }
}

export async function createAdminCustomTariOptionService(
  payload: CustomTariOptionMutationPayload,
  deps: Pick<AdminCatalogDeps, "insertCustomTariOption">
): Promise<
  | { ok: true; status: 201; option: CustomTariOption }
  | { ok: false; status: 500; error: string }
> {
  try {
    const option = await deps.insertCustomTariOption({
      group_key: payload.group_key,
      label: payload.label.trim(),
      price_delta: roundPhp(payload.price_delta),
      is_active: payload.is_active ?? true,
      sort_order: payload.sort_order ?? 0,
    });
    return { ok: true, status: 201, option };
  } catch (error) {
    console.error("Failed to create custom tari option:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi naidagdag ang bagong opsyon. Pakisubukan muli.",
    };
  }
}

export async function updateAdminCustomTariOptionService(
  optionId: string,
  patch: CustomTariOptionPatchPayload,
  deps: Pick<AdminCatalogDeps, "updateCustomTariOption">
): Promise<
  | { ok: true; status: 200; option: CustomTariOption }
  | { ok: false; status: 400 | 404 | 500; error: string }
> {
  const cleanId = optionId.trim();
  if (!isSafeUuid(cleanId)) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang custom tari option.",
    };
  }

  const dbPatch: Partial<Omit<NewCustomTariOptionInsert, "group_key">> = {};
  if (patch.label !== undefined) dbPatch.label = patch.label.trim();
  if (patch.price_delta !== undefined)
    dbPatch.price_delta = roundPhp(patch.price_delta);
  if (patch.is_active !== undefined) dbPatch.is_active = patch.is_active;
  if (patch.sort_order !== undefined) dbPatch.sort_order = patch.sort_order;

  if (Object.keys(dbPatch).length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Walang pagbabagong ipinadala para sa opsyon.",
    };
  }

  try {
    const option = await deps.updateCustomTariOption(cleanId, dbPatch);
    if (!option) {
      return {
        ok: false,
        status: 404,
        error: "Hindi mahanap ang custom tari option.",
      };
    }
    return { ok: true, status: 200, option };
  } catch (error) {
    console.error("Failed to update custom tari option:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-save ang opsyon. Pakisubukan muli.",
    };
  }
}

export async function deleteAdminCustomTariOptionService(
  optionId: string,
  deps: Pick<AdminCatalogDeps, "deleteCustomTariOption">
): Promise<
  | { ok: true; status: 200; deletedId: string }
  | { ok: false; status: 404 | 500; error: string }
> {
  const cleanId = optionId.trim();
  if (!isSafeUuid(cleanId)) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang custom tari option.",
    };
  }

  try {
    const deleted = await deps.deleteCustomTariOption(cleanId);
    if (!deleted) {
      return {
        ok: false,
        status: 404,
        error: "Hindi mahanap ang custom tari option.",
      };
    }
    return { ok: true, status: 200, deletedId: cleanId };
  } catch (error) {
    console.error("Failed to delete custom tari option:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi natanggal ang opsyon. Pakisubukan muli.",
    };
  }
}

export async function updateAdminStoreSettingsService(
  payload: StoreSettingsMutationPayload,
  deps: Pick<AdminCatalogDeps, "updateStoreSettings">
): Promise<
  | { ok: true; status: 200; settings: StoreSettings }
  | { ok: false; status: 500; error: string }
> {
  const cleanSms = payload.sms_number.trim();
  const normalizedPhone = cleanSms ? normalizePhPhone(cleanSms) : null;
  const cleanSmsSecondary = (payload.sms_number_secondary ?? "").trim();
  const normalizedPhoneSecondary = cleanSmsSecondary
    ? normalizePhPhone(cleanSmsSecondary)
    : null;

  try {
    const settings = await deps.updateStoreSettings({
      store_name: payload.store_name.trim(),
      tagline: payload.tagline.trim(),
      logo_path: payload.logo_path?.trim() || null,
      banner_path: payload.banner_path?.trim() || null,
      compliance_notice: payload.compliance_notice.trim(),
      messenger_url: payload.messenger_url.trim(),
      sms_number: normalizedPhone ? normalizedPhone.normalized : cleanSms,
      sms_number_secondary: normalizedPhoneSecondary
        ? normalizedPhoneSecondary.normalized
        : cleanSmsSecondary,
      owner_alert_email: payload.owner_alert_email?.trim() || null,
      pickup_address: payload.pickup_address.trim(),
      pickup_hours: payload.pickup_hours.trim(),
      pickup_instructions: payload.pickup_instructions.trim(),
      lbc_checkout_note: payload.lbc_checkout_note.trim(),
    });
    return { ok: true, status: 200, settings };
  } catch (error) {
    console.error("Failed to update store settings:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-save ang settings ng tindahan. Pakisubukan muli.",
    };
  }
}

export async function createAdminQrCodeService(
  payload: PaymentQrMutationPayload,
  deps: Pick<AdminCatalogDeps, "insertQrCode">
): Promise<
  | { ok: true; status: 201; qrCode: PaymentQrCode }
  | { ok: false; status: 500; error: string }
> {
  try {
    const qrCode = await deps.insertQrCode({
      label: payload.label.trim(),
      account_name: payload.account_name.trim(),
      account_number: payload.account_number.trim(),
      image_path: payload.image_path.trim(),
      is_active: payload.is_active ?? true,
      sort_order: payload.sort_order ?? 0,
    });
    return { ok: true, status: 201, qrCode };
  } catch (error) {
    console.error("Failed to create payment QR code:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi naidagdag ang Payment QR code. Pakisubukan muli.",
    };
  }
}

export async function updateAdminQrCodeService(
  qrId: string,
  patch: PaymentQrPatchPayload,
  deps: Pick<AdminCatalogDeps, "updateQrCode">
): Promise<
  | { ok: true; status: 200; qrCode: PaymentQrCode }
  | { ok: false; status: 400 | 404 | 500; error: string }
> {
  const cleanId = qrId.trim();
  if (!isSafeUuid(cleanId)) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang QR code.",
    };
  }

  const dbPatch: Partial<NewPaymentQrInsert> = {};
  if (patch.label !== undefined) dbPatch.label = patch.label.trim();
  if (patch.account_name !== undefined)
    dbPatch.account_name = patch.account_name.trim();
  if (patch.account_number !== undefined)
    dbPatch.account_number = patch.account_number.trim();
  if (patch.image_path !== undefined)
    dbPatch.image_path = patch.image_path.trim();
  if (patch.is_active !== undefined) dbPatch.is_active = patch.is_active;
  if (patch.sort_order !== undefined) dbPatch.sort_order = patch.sort_order;

  if (Object.keys(dbPatch).length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Walang pagbabagong ipinadala para sa QR code.",
    };
  }

  try {
    const qrCode = await deps.updateQrCode(cleanId, dbPatch);
    if (!qrCode) {
      return {
        ok: false,
        status: 404,
        error: "Hindi mahanap ang QR code.",
      };
    }
    return { ok: true, status: 200, qrCode };
  } catch (error) {
    console.error("Failed to update payment QR code:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-save ang pagbabago sa QR code. Pakisubukan muli.",
    };
  }
}

export async function deleteAdminQrCodeService(
  qrId: string,
  deps: Pick<AdminCatalogDeps, "deleteQrCode">
): Promise<
  | { ok: true; status: 200; deletedId: string }
  | { ok: false; status: 404 | 500; error: string }
> {
  const cleanId = qrId.trim();
  if (!isSafeUuid(cleanId)) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang QR code.",
    };
  }

  try {
    const deleted = await deps.deleteQrCode(cleanId);
    if (!deleted) {
      return {
        ok: false,
        status: 404,
        error: "Hindi mahanap ang QR code.",
      };
    }
    return { ok: true, status: 200, deletedId: cleanId };
  } catch (error) {
    console.error("Failed to delete payment QR code:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi natanggal ang QR code. Pakisubukan muli.",
    };
  }
}

export function createDefaultAdminCatalogDeps(
  supabaseClient?: ReturnType<typeof createAdminSupabaseClient>
): AdminCatalogDeps {
  const getClient = () => supabaseClient ?? createAdminSupabaseClient();

  return {
    listProducts: async (includeArchived = false) => {
      const supabase = getClient();
      let query = supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });

      if (!includeArchived) {
        query = query.eq("is_archived", false);
      }

      const { data, error } = await query;
      if (error) {
        throw new Error(error.message);
      }
      return (data ?? []).map((row) =>
        normalizeProductRow(row as Record<string, unknown>)
      );
    },
    findProductById: async (id) => {
      if (!isSafeUuid(id)) {
        return null;
      }
      const supabase = getClient();
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", id.trim())
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      return data ? normalizeProductRow(data as Record<string, unknown>) : null;
    },
    findProductBySlug: async (slug) => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      return data ? normalizeProductRow(data as Record<string, unknown>) : null;
    },
    insertProduct: async (input) => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("products")
        .insert(input)
        .select("*")
        .single();
      if (error || !data) {
        const err = new Error(error?.message ?? "Failed to insert product");
        if (error?.code) {
          (err as Error & { code?: string }).code = error.code;
        }
        throw err;
      }
      return normalizeProductRow(data as Record<string, unknown>);
    },
    updateProduct: async (id, patch) => {
      if (!isSafeUuid(id)) {
        return null;
      }
      const supabase = getClient();
      const { data, error } = await supabase
        .from("products")
        .update(patch)
        .eq("id", id.trim())
        .select("*")
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      return data ? normalizeProductRow(data as Record<string, unknown>) : null;
    },
    getStoreSettings: async () => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("store_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      return normalizeStoreSettingsRow(
        (data as Record<string, unknown> | null) ?? null
      );
    },
    updateStoreSettings: async (patch) => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("store_settings")
        .upsert({ id: 1, ...patch }, { onConflict: "id" })
        .select("*")
        .single();
      if (error || !data) {
        throw new Error(error?.message ?? "Failed to update store settings");
      }
      return normalizeStoreSettingsRow(data as Record<string, unknown>);
    },
    listCustomTariOptions: async () => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("custom_tari_options")
        .select("*")
        .order("group_key", { ascending: true })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) {
        throw new Error(error.message);
      }
      return (data ?? []).map((row) =>
        normalizeCustomTariOptionRow(row as Record<string, unknown>)
      );
    },
    insertCustomTariOption: async (input) => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("custom_tari_options")
        .insert(input)
        .select("*")
        .single();
      if (error || !data) {
        throw new Error(error?.message ?? "Failed to insert option");
      }
      return normalizeCustomTariOptionRow(data as Record<string, unknown>);
    },
    updateCustomTariOption: async (id, patch) => {
      if (!isSafeUuid(id)) {
        return null;
      }
      const supabase = getClient();
      const { data, error } = await supabase
        .from("custom_tari_options")
        .update(patch)
        .eq("id", id.trim())
        .select("*")
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      return data
        ? normalizeCustomTariOptionRow(data as Record<string, unknown>)
        : null;
    },
    deleteCustomTariOption: async (id) => {
      if (!isSafeUuid(id)) {
        return false;
      }
      const supabase = getClient();
      const { data, error } = await supabase
        .from("custom_tari_options")
        .delete()
        .eq("id", id.trim())
        .select("id")
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      return Boolean(data);
    },
    listQrCodes: async () => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("payment_qr_codes")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) {
        throw new Error(error.message);
      }
      return (data ?? []).map((row) =>
        normalizePaymentQrRow(row as Record<string, unknown>)
      );
    },
    insertQrCode: async (input) => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("payment_qr_codes")
        .insert(input)
        .select("*")
        .single();
      if (error || !data) {
        throw new Error(error?.message ?? "Failed to insert QR code");
      }
      return normalizePaymentQrRow(data as Record<string, unknown>);
    },
    updateQrCode: async (id, patch) => {
      if (!isSafeUuid(id)) {
        return null;
      }
      const supabase = getClient();
      const { data, error } = await supabase
        .from("payment_qr_codes")
        .update(patch)
        .eq("id", id.trim())
        .select("*")
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      return data
        ? normalizePaymentQrRow(data as Record<string, unknown>)
        : null;
    },
    deleteQrCode: async (id) => {
      if (!isSafeUuid(id)) {
        return false;
      }
      const supabase = getClient();
      const { data, error } = await supabase
        .from("payment_qr_codes")
        .delete()
        .eq("id", id.trim())
        .select("id")
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      return Boolean(data);
    },
  };
}
