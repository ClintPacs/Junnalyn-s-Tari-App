import { randomInt } from "node:crypto";
import {
  ACTIVE_CUSTOM_TARI_GROUPS,
  DEMO_STORE_SETTINGS,
  FIXED_CUSTOM_TARI_FINISH,
} from "@/lib/data/catalog-utils";
import { normalizePhPhone } from "@/lib/domain/phone";
import {
  calculateCustomTariUnitPrice,
  calculateOrderFinancials,
} from "@/lib/domain/pricing";
import type { CreateOrderPayload } from "@/lib/domain/validation";
import { sendNewOrderEmail } from "@/lib/email/resend";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type {
  CustomTariGroupKey,
  CustomTariOption,
  CustomTariSpecs,
  Order,
  OrderItem,
  PaymentStatus,
  Product,
  ProductCategory,
  StoreSettings,
} from "@/types/store";

export { ACTIVE_CUSTOM_TARI_GROUPS, FIXED_CUSTOM_TARI_FINISH };

export type NewOrderInsert = Omit<Order, "id" | "created_at" | "updated_at">;
export type NewOrderItemInsert = Omit<OrderItem, "id" | "order_id" | "created_at">;

export interface CreateOrderDeps {
  getStoreSettings: () => Promise<StoreSettings>;
  getProductsByIds: (productIds: string[]) => Promise<Product[]>;
  getActiveCustomTariOptions?: () => Promise<CustomTariOption[]>;
  getCustomTariOptionsByIds?: (optionIds: string[]) => Promise<CustomTariOption[]>;
  getIgnoredFinishOptionIds?: (optionIds: string[]) => Promise<string[]>;
  insertOrderWithItems: (input: {
    order: NewOrderInsert;
    items: NewOrderItemInsert[];
  }) => Promise<{ order: Order; items: OrderItem[] }>;
  sendEmail: (
    order: Order,
    items: OrderItem[],
    settings: StoreSettings
  ) => Promise<{ sent: boolean; error?: string }>;
  now?: () => Date;
}

export type CreateOrderResult =
  | {
      ok: true;
      status: 201;
      order: Order;
      items: OrderItem[];
      emailSent: boolean;
    }
  | {
      ok: false;
      status: 400 | 409 | 500;
      error: string;
    };

export class OrderCodeCollisionError extends Error {
  readonly code = "23505";
  constructor(message = "Order code collision") {
    super(message);
    this.name = "OrderCodeCollisionError";
  }
}

const ORDER_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const MAX_ORDER_CODE_RETRIES = 3;

export function generateOrderCode(now: Date = new Date()): string {
  const manila = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const yy = String(manila.getUTCFullYear()).slice(-2);
  const mm = String(manila.getUTCMonth() + 1).padStart(2, "0");
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += ORDER_CODE_ALPHABET[randomInt(0, ORDER_CODE_ALPHABET.length)];
  }
  return `GG-${yy}${mm}-${suffix}`;
}

function isUniqueCollisionError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  if (error instanceof OrderCodeCollisionError) {
    return true;
  }
  const maybeCode = (error as { code?: unknown }).code;
  if (maybeCode === "23505") {
    return true;
  }
  const message =
    error instanceof Error ? error.message.toLowerCase() : "";
  return message.includes("duplicate key") && message.includes("order_code");
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RECEIPT_STORAGE_PATH_REGEX =
  /^receipts\/\d{4}-\d{2}\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const REFERENCE_STORAGE_PATH_REGEX =
  /^references\/\d{4}-\d{2}\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const ACTIVE_CUSTOM_TARI_GROUP_SET = new Set<CustomTariGroupKey>(
  ACTIVE_CUSTOM_TARI_GROUPS
);

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function filterValidUuids(values: string[]): string[] {
  return Array.from(
    new Set(values.map((v) => v.trim()).filter((v) => isValidUuid(v)))
  );
}

function isValidOrderStoragePath(
  path: string | null | undefined,
  pattern: RegExp
): boolean {
  if (!path) {
    return true;
  }
  const trimmed = path.trim();
  if (!trimmed) {
    return true;
  }
  if (trimmed.includes("..")) {
    return false;
  }
  const fileName = trimmed.slice(trimmed.lastIndexOf("/") + 1);
  if (fileName === "." || fileName === "..") {
    return false;
  }
  return pattern.test(trimmed);
}

export async function createOrderService(
  payload: CreateOrderPayload,
  deps: CreateOrderDeps
): Promise<CreateOrderResult> {
  const buyerName = payload.buyerName?.trim() ?? "";
  if (buyerName.length < 2) {
    return {
      ok: false,
      status: 400,
      error: "Ilagay ang iyong buong pangalan.",
    };
  }

  const normalizedPhone = normalizePhPhone(payload.buyerPhone);
  if (!normalizedPhone) {
    return {
      ok: false,
      status: 400,
      error: "Maglagay ng tamang PH mobile number (hal. 0917 123 4567).",
    };
  }

  const deliveryAddress =
    payload.fulfillmentMethod === "cod"
      ? payload.deliveryAddress?.trim() || null
      : null;
  if (
    payload.fulfillmentMethod === "cod" &&
    (!deliveryAddress || deliveryAddress.length < 8)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Paki-lagay ang kumpletong address para sa LBC Cash on Delivery.",
    };
  }

  const pickupNote =
    payload.fulfillmentMethod === "cop"
      ? payload.pickupNote?.trim() || null
      : null;
  if (
    payload.fulfillmentMethod === "cop" &&
    (!pickupNote || pickupNote.length < 4)
  ) {
    return {
      ok: false,
      status: 400,
      error:
        "Paki-lagay ang napiling LBC Branch para sa Cash on Pickup (hal. LBC SM Calamba).",
    };
  }

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Walang laman ang iyong cart. Magdagdag muna ng produkto.",
    };
  }

  if (!isValidOrderStoragePath(payload.receiptImagePath, RECEIPT_STORAGE_PATH_REGEX)) {
    return {
      ok: false,
      status: 400,
      error: "Hindi wasto ang file path ng receipt.",
    };
  }

  for (const item of payload.items) {
    if (
      item.itemType === "custom_tari" &&
      !isValidOrderStoragePath(item.referenceImagePath, REFERENCE_STORAGE_PATH_REGEX)
    ) {
      return {
        ok: false,
        status: 400,
        error: "Hindi wasto ang file path ng sample photo.",
      };
    }
  }

  let settings: StoreSettings;
  try {
    settings = await deps.getStoreSettings();
  } catch (error) {
    console.error("Failed to fetch store settings for order creation:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi makuha ang settings ng tindahan. Pakisubukan muli.",
    };
  }

  const catalogProductIds = Array.from(
    new Set(
      payload.items
        .filter((item) => item.itemType === "catalog")
        .map((item) => item.productId)
    )
  );

  const customOptionIds = Array.from(
    new Set(
      payload.items
        .filter((item) => item.itemType === "custom_tari")
        .flatMap((item) => item.optionIds)
    )
  );

  let products: Product[] = [];
  if (catalogProductIds.length > 0) {
    try {
      products = await deps.getProductsByIds(catalogProductIds);
    } catch (error) {
      console.error("Failed to load catalog products:", error);
      return {
        ok: false,
        status: 500,
        error: "Hindi mabasa ang mga napiling produkto. Pakisubukan muli.",
      };
    }
  }

  const hasCustomItemsInPayload = payload.items.some(
    (item) => item.itemType === "custom_tari"
  );

  if (hasCustomItemsInPayload && !settings.custom_tari_enabled) {
    return {
      ok: false,
      status: 400,
      error: "Pansamantalang nakasara ang pagawa ng custom tari sa ngayon.",
    };
  }

  let activeOptions: CustomTariOption[] = [];
  let requiredGroupKeys: Set<CustomTariGroupKey> = new Set();

  if (hasCustomItemsInPayload) {
    try {
      if (deps.getActiveCustomTariOptions) {
        activeOptions = (await deps.getActiveCustomTariOptions()).filter(
          (opt) =>
            opt.is_active && ACTIVE_CUSTOM_TARI_GROUP_SET.has(opt.group_key)
        );
        requiredGroupKeys = new Set(activeOptions.map((opt) => opt.group_key));
      } else if (deps.getCustomTariOptionsByIds) {
        activeOptions =
          customOptionIds.length > 0
            ? (await deps.getCustomTariOptionsByIds(customOptionIds)).filter(
                (opt) =>
                  opt.is_active && ACTIVE_CUSTOM_TARI_GROUP_SET.has(opt.group_key)
              )
            : [];
        requiredGroupKeys = new Set(ACTIVE_CUSTOM_TARI_GROUPS);
      }
    } catch (error) {
      console.error("Failed to load custom tari options:", error);
      return {
        ok: false,
        status: 500,
        error: "Hindi mabasa ang mga opsyon ng custom tari. Pakisubukan muli.",
      };
    }
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  const optionMap = new Map(
    activeOptions
      .filter((opt) => opt.is_active && ACTIVE_CUSTOM_TARI_GROUP_SET.has(opt.group_key))
      .map((opt) => [opt.id, opt])
  );

  let ignoredFinishOptionIds = new Set<string>();
  if (hasCustomItemsInPayload && deps.getIgnoredFinishOptionIds) {
    const unmatchedOptionIds = customOptionIds.filter((id) => !optionMap.has(id));
    if (unmatchedOptionIds.length > 0) {
      try {
        ignoredFinishOptionIds = new Set(
          await deps.getIgnoredFinishOptionIds(unmatchedOptionIds)
        );
      } catch (error) {
        console.error("Failed to check legacy finish custom tari options:", error);
        return {
          ok: false,
          status: 500,
          error: "Hindi mabasa ang mga opsyon ng custom tari. Pakisubukan muli.",
        };
      }
    }
  }

  const catalogFinancialInputs: Array<{ unitPrice: number; quantity: number }> = [];
  const customFinancialInputs: Array<{
    unitPrice: number | null;
    quantity: number;
    isForQuote: boolean;
  }> = [];
  const itemInserts: NewOrderItemInsert[] = [];

  for (const item of payload.items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      return {
        ok: false,
        status: 400,
        error: "Hindi wasto ang dami (quantity) ng item sa iyong cart.",
      };
    }

    if (item.itemType === "catalog") {
      const product = productMap.get(item.productId);
      if (!product || product.is_archived) {
        return {
          ok: false,
          status: 400,
          error:
            "May napiling produkto na hindi na available sa catalog. Paki-refresh ang iyong cart.",
        };
      }

      if (!product.in_stock) {
        return {
          ok: false,
          status: 409,
          error: `Paumanhin, Sold Out na ang "${product.title}" sa ngayon. Paki-alis muna sa cart bago mag-checkout.`,
        };
      }

      const unitPrice = Number(product.unit_price);
      catalogFinancialInputs.push({
        unitPrice,
        quantity: item.quantity,
      });

      itemInserts.push({
        item_type: "catalog",
        product_id: product.id,
        title_snapshot: product.title,
        unit_price_snapshot: unitPrice,
        quantity: item.quantity,
        custom_specs_json: null,
        reference_image_path: null,
        is_for_quote: false,
      });
    } else {
      const uniqueOptionIds = Array.from(new Set(item.optionIds));
      const selectedOptions: CustomTariOption[] = [];
      const seenGroupKeys = new Set<CustomTariGroupKey>();

      for (const optionId of uniqueOptionIds) {
        if (ignoredFinishOptionIds.has(optionId)) {
          continue;
        }
        const match = optionMap.get(optionId);
        if (!match) {
          return {
            ok: false,
            status: 400,
            error:
              "May napiling custom tari option na hindi na available. Paki-refresh ang pahina at pumili ulit.",
          };
        }
        if (!ACTIVE_CUSTOM_TARI_GROUP_SET.has(match.group_key)) {
          continue;
        }
        if (seenGroupKeys.has(match.group_key)) {
          return {
            ok: false,
            status: 400,
            error:
              "May dobleng opsyon sa isang kategorya ng custom tari. Pumili lamang ng isa bawat kategorya.",
          };
        }
        seenGroupKeys.add(match.group_key);
        selectedOptions.push(match);
      }

      const isForQuote = Boolean(
        settings.custom_tari_quote_only || item.isForQuote
      );

      if (!isForQuote) {
        for (const requiredGroup of requiredGroupKeys) {
          if (!seenGroupKeys.has(requiredGroup)) {
            return {
              ok: false,
              status: 400,
              error:
                "Paki-kumpleto ang lahat ng kailangan na opsyon ng custom tari bago mag-checkout.",
            };
          }
        }
      }

      const unitPrice = isForQuote
        ? null
        : calculateCustomTariUnitPrice(
            Number(settings.custom_tari_base_price),
            selectedOptions
          );

      const specsByGroup = new Map<CustomTariGroupKey, string>();
      for (const opt of selectedOptions) {
        specsByGroup.set(opt.group_key, opt.label);
      }

      const specs: CustomTariSpecs = isForQuote
        ? {
            curve:
              specsByGroup.get("curve") ??
              (item.specsSnapshot?.curve?.trim() || "Custom"),
            length:
              specsByGroup.get("length") ??
              (item.specsSnapshot?.length?.trim() || "Custom"),
            steel:
              specsByGroup.get("steel") ??
              (item.specsSnapshot?.steel?.trim() || "Custom"),
            ring:
              specsByGroup.get("ring") ??
              (item.specsSnapshot?.ring?.trim() || "Custom"),
            finish: FIXED_CUSTOM_TARI_FINISH,
          }
        : {
            curve: specsByGroup.get("curve") ?? "Custom",
            length: specsByGroup.get("length") ?? "Custom",
            steel: specsByGroup.get("steel") ?? "Custom",
            ring: specsByGroup.get("ring") ?? "Custom",
            finish: FIXED_CUSTOM_TARI_FINISH,
          };

      const mergedNotes =
        item.notes?.trim() || item.specsSnapshot?.notes?.trim() || "";
      if (mergedNotes) {
        specs.notes = mergedNotes;
      }

      customFinancialInputs.push({
        unitPrice,
        quantity: item.quantity,
        isForQuote,
      });

      itemInserts.push({
        item_type: "custom_tari",
        product_id: null,
        title_snapshot: `Custom Tari (${specs.curve} • ${specs.length} • ${specs.steel})`,
        unit_price_snapshot: unitPrice,
        quantity: item.quantity,
        custom_specs_json: specs,
        reference_image_path: item.referenceImagePath?.trim() || null,
        is_for_quote: isForQuote,
      });
    }
  }

  const financials = calculateOrderFinancials({
    catalogItems: catalogFinancialInputs,
    customItems: customFinancialInputs,
    fulfillmentMethod: payload.fulfillmentMethod,
    requestedPaymentChoice: payload.requestedPaymentChoice,
    depositOptionEnabled: settings.deposit_option_enabled,
    depositRequiredForCustom: settings.deposit_required_for_custom,
    depositPercent: Number(settings.deposit_percent),
  });

  if (!financials.ok) {
    return {
      ok: false,
      status: 400,
      error: financials.error,
    };
  }

  const isQrPaymentMode =
    financials.paymentMode === "qr_full" ||
    financials.paymentMode === "qr_deposit_plus_cod" ||
    financials.paymentMode === "qr_deposit_plus_cop";

  let paymentStatus: PaymentStatus = "unpaid";
  let qrCodeLabel: string | null = null;
  let receiptImagePath: string | null = null;
  let paymentReference: string | null = null;

  if (isQrPaymentMode) {
    receiptImagePath = payload.receiptImagePath?.trim() || null;
    paymentReference = payload.paymentReference?.trim() || null;
    qrCodeLabel = payload.qrCodeLabel?.trim() || null;

    if (!receiptImagePath && !paymentReference) {
      return {
        ok: false,
        status: 400,
        error:
          "Mag-upload ng QR payment receipt screenshot o maglagay ng reference number bago mag-submit.",
      };
    }

    paymentStatus = "pending_qr_verification";
  }

  const baseOrderInsert: Omit<NewOrderInsert, "order_code"> = {
    buyer_name: buyerName,
    buyer_phone: normalizedPhone.normalized,
    buyer_phone_last4: normalizedPhone.last4,
    buyer_messenger: payload.buyerMessenger?.trim() || null,
    fulfillment_method: payload.fulfillmentMethod,
    delivery_address: deliveryAddress,
    pickup_note: pickupNote,
    shipping_payer: "buyer_direct",
    delivery_fee: null,
    tracking_number: null,
    payment_mode: financials.paymentMode,
    payment_status: paymentStatus,
    qr_code_label: qrCodeLabel,
    receipt_image_path: receiptImagePath,
    payment_reference: paymentReference,
    items_subtotal: financials.itemsSubtotal,
    deposit_required: financials.depositRequired,
    amount_paid: 0,
    final_total: financials.itemsSubtotal,
    balance_due: financials.balanceDue,
    status: "new",
    seller_note: null,
  };

  let saved: { order: Order; items: OrderItem[] } | null = null;
  for (let attempt = 0; attempt <= MAX_ORDER_CODE_RETRIES; attempt++) {
    const orderCode = generateOrderCode(deps.now?.() ?? new Date());
    try {
      saved = await deps.insertOrderWithItems({
        order: { ...baseOrderInsert, order_code: orderCode },
        items: itemInserts,
      });
      break;
    } catch (error) {
      if (isUniqueCollisionError(error) && attempt < MAX_ORDER_CODE_RETRIES) {
        continue;
      }
      console.error("Failed to insert order:", error);
      return {
        ok: false,
        status: 500,
        error: "Nagkaroon ng problema sa pag-save ng iyong order. Pakisubukan muli.",
      };
    }
  }

  if (!saved) {
    return {
      ok: false,
      status: 500,
      error: "Nagkaroon ng problema sa pag-save ng iyong order. Pakisubukan muli.",
    };
  }

  let emailSent = false;
  try {
    const emailResult = await deps.sendEmail(saved.order, saved.items, settings);
    emailSent = Boolean(emailResult?.sent);
    if (!emailSent && emailResult?.error) {
      console.warn("Order email alert not sent:", emailResult.error);
    }
  } catch (error) {
    console.warn("Order email alert rejected (non-blocking):", error);
    emailSent = false;
  }

  return {
    ok: true,
    status: 201,
    order: saved.order,
    items: saved.items,
    emailSent,
  };
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
}

function normalizeProductRow(raw: Record<string, unknown>): Product {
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
    images: Array.isArray(raw.images)
      ? raw.images.filter((v): v is string => typeof v === "string")
      : [],
    is_archived: Boolean(raw.is_archived),
    created_at: String(raw.created_at ?? ""),
  };
}

function normalizeOrderRow(raw: Record<string, unknown>): Order {
  return {
    id: String(raw.id),
    order_code: String(raw.order_code),
    buyer_name: String(raw.buyer_name),
    buyer_phone: String(raw.buyer_phone),
    buyer_phone_last4: String(raw.buyer_phone_last4),
    buyer_messenger:
      typeof raw.buyer_messenger === "string" ? raw.buyer_messenger : null,
    fulfillment_method: raw.fulfillment_method as Order["fulfillment_method"],
    delivery_address:
      typeof raw.delivery_address === "string" ? raw.delivery_address : null,
    pickup_note: typeof raw.pickup_note === "string" ? raw.pickup_note : null,
    shipping_payer: raw.shipping_payer as Order["shipping_payer"],
    delivery_fee: toNullableNumber(raw.delivery_fee),
    tracking_number:
      typeof raw.tracking_number === "string" ? raw.tracking_number : null,
    payment_mode: raw.payment_mode as Order["payment_mode"],
    payment_status: raw.payment_status as Order["payment_status"],
    qr_code_label:
      typeof raw.qr_code_label === "string" ? raw.qr_code_label : null,
    receipt_image_path:
      typeof raw.receipt_image_path === "string" ? raw.receipt_image_path : null,
    payment_reference:
      typeof raw.payment_reference === "string" ? raw.payment_reference : null,
    items_subtotal: toNullableNumber(raw.items_subtotal),
    deposit_required: toNullableNumber(raw.deposit_required),
    amount_paid: Number(raw.amount_paid ?? 0),
    final_total: toNullableNumber(raw.final_total),
    balance_due: toNullableNumber(raw.balance_due),
    status: raw.status as Order["status"],
    seller_note: typeof raw.seller_note === "string" ? raw.seller_note : null,
    created_at: String(raw.created_at ?? ""),
    updated_at: String(raw.updated_at ?? ""),
  };
}

function normalizeOrderItemRow(raw: Record<string, unknown>): OrderItem {
  return {
    id: String(raw.id),
    order_id: String(raw.order_id),
    item_type: raw.item_type as OrderItem["item_type"],
    product_id: typeof raw.product_id === "string" ? raw.product_id : null,
    title_snapshot: String(raw.title_snapshot),
    unit_price_snapshot: toNullableNumber(raw.unit_price_snapshot),
    quantity: Number(raw.quantity ?? 1),
    custom_specs_json:
      raw.custom_specs_json && typeof raw.custom_specs_json === "object"
        ? (raw.custom_specs_json as CustomTariSpecs)
        : null,
    reference_image_path:
      typeof raw.reference_image_path === "string"
        ? raw.reference_image_path
        : null,
    is_for_quote: Boolean(raw.is_for_quote),
    created_at: String(raw.created_at ?? ""),
  };
}

export function createDefaultOrderDeps(
  supabaseClient?: ReturnType<typeof createAdminSupabaseClient>
): CreateOrderDeps {
  const getClient = () => supabaseClient ?? createAdminSupabaseClient();

  const normalizeOptionRow = (row: unknown): CustomTariOption => {
    const raw = row as Record<string, unknown>;
    return {
      id: String(raw.id),
      group_key: raw.group_key as CustomTariOption["group_key"],
      label: String(raw.label ?? ""),
      price_delta: Number(raw.price_delta ?? 0),
      is_active: Boolean(raw.is_active ?? true),
      sort_order: Number(raw.sort_order ?? 0),
      created_at: String(raw.created_at ?? ""),
    };
  };

  return {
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

      if (!data) {
        return {
          ...DEMO_STORE_SETTINGS,
          owner_alert_email: process.env.OWNER_ALERT_EMAIL?.trim() || null,
        };
      }

      const raw = data as Record<string, unknown>;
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
          typeof raw.owner_alert_email === "string"
            ? raw.owner_alert_email
            : null,
        updated_at: String(raw.updated_at ?? DEMO_STORE_SETTINGS.updated_at),
      };
    },
    getProductsByIds: async (productIds) => {
      const validIds = filterValidUuids(productIds);
      if (validIds.length === 0) {
        return [];
      }

      const supabase = getClient();
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .in("id", validIds);

      if (error) {
        throw new Error(error.message);
      }

      return (data ?? []).map((row) =>
        normalizeProductRow(row as Record<string, unknown>)
      );
    },
    getActiveCustomTariOptions: async () => {
      const supabase = getClient();
      const { data, error } = await supabase
        .from("custom_tari_options")
        .select("*")
        .eq("is_active", true);

      if (error) {
        throw new Error(error.message);
      }

      return (data ?? []).map(normalizeOptionRow);
    },
    getCustomTariOptionsByIds: async (optionIds) => {
      const validIds = filterValidUuids(optionIds);
      if (validIds.length === 0) {
        return [];
      }

      const supabase = getClient();
      const { data, error } = await supabase
        .from("custom_tari_options")
        .select("*")
        .in("id", validIds)
        .eq("is_active", true);

      if (error) {
        throw new Error(error.message);
      }

      return (data ?? []).map(normalizeOptionRow);
    },
    getIgnoredFinishOptionIds: async (optionIds) => {
      const validIds = filterValidUuids(optionIds);
      if (validIds.length === 0) {
        return [];
      }

      const supabase = getClient();
      const { data, error } = await supabase
        .from("custom_tari_options")
        .select("id")
        .eq("group_key", "finish")
        .in("id", validIds);

      if (error) {
        throw new Error(error.message);
      }

      return (data ?? []).map((row) => String((row as { id: unknown }).id));
    },
    insertOrderWithItems: async ({ order, items }) => {
      const supabase = getClient();
      const { data: orderData, error: orderError } = await supabase
        .from("orders")
        .insert(order)
        .select("*")
        .single();

      if (orderError || !orderData) {
        if (orderError?.code === "23505") {
          throw new OrderCodeCollisionError(orderError.message);
        }
        throw new Error(orderError?.message ?? "Failed to insert order");
      }

      const itemsWithOrderId = items.map((item) => ({
        ...item,
        order_id: orderData.id,
      }));

      const { data: itemsData, error: itemsError } = await supabase
        .from("order_items")
        .insert(itemsWithOrderId)
        .select("*");

      if (itemsError || !itemsData) {
        await supabase.from("orders").delete().eq("id", orderData.id);
        throw new Error(itemsError?.message ?? "Failed to insert order items");
      }

      return {
        order: normalizeOrderRow(orderData as Record<string, unknown>),
        items: itemsData.map((row) =>
          normalizeOrderItemRow(row as Record<string, unknown>)
        ),
      };
    },
    sendEmail: sendNewOrderEmail,
  };
}
