import {
  ORDER_STATUS_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/domain/tagalog";
import { trackOrderPayloadSchema } from "@/lib/domain/validation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type {
  CustomTariSpecs,
  Order,
  OrderItem,
  TrackedOrderDTO,
  TrackedOrderItemDTO,
} from "@/types/store";

export const TRACK_RATE_LIMIT_MAX_REQUESTS = 15;
export const TRACK_RATE_LIMIT_WINDOW_MS = 60_000;

export type TrackOrderRecord = {
  order: Pick<
    Order,
    | "order_code"
    | "buyer_name"
    | "buyer_phone_last4"
    | "fulfillment_method"
    | "shipping_payer"
    | "payment_mode"
    | "payment_status"
    | "status"
    | "items_subtotal"
    | "deposit_required"
    | "delivery_fee"
    | "amount_paid"
    | "final_total"
    | "balance_due"
    | "tracking_number"
    | "seller_note"
    | "created_at"
    | "updated_at"
  >;
  items: Array<
    Pick<
      OrderItem,
      | "id"
      | "item_type"
      | "title_snapshot"
      | "unit_price_snapshot"
      | "quantity"
      | "custom_specs_json"
      | "is_for_quote"
    >
  >;
};

export interface TrackOrderDeps {
  findOrderByCode: (orderCode: string) => Promise<TrackOrderRecord | null>;
  now?: () => Date;
  checkRateLimit?: (key: string, nowMs: number) => boolean;
}

export type TrackOrderResult =
  | { ok: true; data: TrackedOrderDTO }
  | { ok: false; status: 400 | 404 | 429 | 500; error: string };

const rateLimitBuckets = new Map<string, number[]>();

/**
 * Clears in-memory sliding-window rate limit buckets (intended for tests).
 */
export function resetTrackRateLimiter(): void {
  rateLimitBuckets.clear();
}

function checkDefaultSlidingWindowRateLimit(key: string, nowMs: number): boolean {
  const windowStart = nowMs - TRACK_RATE_LIMIT_WINDOW_MS;

  if (rateLimitBuckets.size > 500) {
    for (const [bucketKey, timestamps] of rateLimitBuckets.entries()) {
      const active = timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        rateLimitBuckets.delete(bucketKey);
      } else {
        rateLimitBuckets.set(bucketKey, active);
      }
    }
  }

  const existing = rateLimitBuckets.get(key) ?? [];
  const recent = existing.filter((ts) => ts > windowStart);

  if (recent.length >= TRACK_RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(key, recent);
    return false;
  }

  recent.push(nowMs);
  rateLimitBuckets.set(key, recent);
  return true;
}

/**
 * Extracts a normalized client identifier for public tracker rate limiting.
 */
export function extractTrackRateLimitKey(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

function sanitizeCustomSpecs(
  specs: CustomTariSpecs | null
): CustomTariSpecs | null {
  if (!specs || typeof specs !== "object") {
    return null;
  }

  const clean: CustomTariSpecs = {
    curve: String(specs.curve ?? ""),
    length: String(specs.length ?? ""),
    steel: String(specs.steel ?? ""),
    ring: String(specs.ring ?? ""),
    finish: String(specs.finish ?? ""),
  };

  if (typeof specs.notes === "string" && specs.notes.trim().length > 0) {
    clean.notes = specs.notes.trim();
  }

  return clean;
}

function toTrackedOrderDTO(record: TrackOrderRecord): TrackedOrderDTO {
  const { order, items } = record;

  const safeItems: TrackedOrderItemDTO[] = items.map((item) => ({
    id: item.id,
    item_type: item.item_type,
    title_snapshot: item.title_snapshot,
    unit_price_snapshot: item.unit_price_snapshot,
    quantity: item.quantity,
    custom_specs_json: sanitizeCustomSpecs(item.custom_specs_json),
    is_for_quote: Boolean(item.is_for_quote),
  }));

  return {
    order_code: order.order_code,
    buyer_name: order.buyer_name,
    fulfillment_method: order.fulfillment_method,
    shipping_payer: order.shipping_payer,
    payment_mode: order.payment_mode,
    payment_status: order.payment_status,
    status: order.status,
    status_label: ORDER_STATUS_LABELS[order.status],
    payment_status_label: PAYMENT_STATUS_LABELS[order.payment_status],
    payment_mode_label: PAYMENT_MODE_LABELS[order.payment_mode],
    items_subtotal: order.items_subtotal,
    deposit_required: order.deposit_required,
    delivery_fee: order.delivery_fee,
    amount_paid: order.amount_paid,
    final_total: order.final_total,
    balance_due: order.balance_due,
    tracking_number: order.tracking_number,
    seller_note: order.seller_note,
    created_at: order.created_at,
    updated_at: order.updated_at,
    items: safeItems,
  };
}

/**
 * Performs a strictly read-only public order lookup verified by Order Code +
 * buyer_phone_last4, enforcing a sliding-window rate limit and stripping PII.
 */
export async function lookupTrackedOrder(
  input: { orderCode: string; last4: string; rateLimitKey?: string },
  deps: TrackOrderDeps
): Promise<TrackOrderResult> {
  const nowMs = (deps.now?.() ?? new Date()).getTime();
  const limitKey = input.rateLimitKey?.trim() || "default";
  const allowed = deps.checkRateLimit
    ? deps.checkRateLimit(limitKey, nowMs)
    : checkDefaultSlidingWindowRateLimit(limitKey, nowMs);

  if (!allowed) {
    return {
      ok: false,
      status: 429,
      error:
        "Masyadong maraming pagsubok ng pag-track. Maghintay ng isang minuto bago subukan ulit.",
    };
  }

  const parsed = trackOrderPayloadSchema.safeParse({
    orderCode: input.orderCode,
    last4: input.last4,
  });
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ??
      "Ilagay ang tamang Order Code at huling 4 na numero ng iyong mobile.";
    return {
      ok: false,
      status: 400,
      error: firstMessage,
    };
  }

  let found: TrackOrderRecord | null;
  try {
    found = await deps.findOrderByCode(parsed.data.orderCode);
  } catch (error) {
    console.error("Failed to look up tracked order:", error);
    return {
      ok: false,
      status: 500,
      error: "Nagkaroon ng problema sa paghanap ng order. Pakisubukan muli.",
    };
  }

  if (!found || found.order.buyer_phone_last4 !== parsed.data.last4) {
    return {
      ok: false,
      status: 404,
      error:
        "Hindi mahanap ang order. Paki-check ang Order Code at huling 4 na numero ng iyong mobile.",
    };
  }

  return {
    ok: true,
    data: toTrackedOrderDTO(found),
  };
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
}

export function createDefaultTrackOrderDeps(
  supabaseClient?: ReturnType<typeof createAdminSupabaseClient>
): TrackOrderDeps {
  const getClient = () => supabaseClient ?? createAdminSupabaseClient();

  return {
    findOrderByCode: async (orderCode) => {
      const supabase = getClient();
      const { data: orderData, error: orderError } = await supabase
        .from("orders")
        .select(
          "id, order_code, buyer_name, buyer_phone_last4, fulfillment_method, shipping_payer, payment_mode, payment_status, status, items_subtotal, deposit_required, delivery_fee, amount_paid, final_total, balance_due, tracking_number, seller_note, created_at, updated_at"
        )
        .eq("order_code", orderCode)
        .maybeSingle();

      if (orderError) {
        throw new Error(orderError.message);
      }

      if (!orderData) {
        return null;
      }

      const rawOrder = orderData as Record<string, unknown>;
      const { data: itemsData, error: itemsError } = await supabase
        .from("order_items")
        .select(
          "id, item_type, title_snapshot, unit_price_snapshot, quantity, custom_specs_json, is_for_quote"
        )
        .eq("order_id", String(rawOrder.id))
        .order("created_at", { ascending: true });

      if (itemsError) {
        throw new Error(itemsError.message);
      }

      return {
        order: {
          order_code: String(rawOrder.order_code),
          buyer_name: String(rawOrder.buyer_name),
          buyer_phone_last4: String(rawOrder.buyer_phone_last4),
          fulfillment_method:
            rawOrder.fulfillment_method as Order["fulfillment_method"],
          shipping_payer: rawOrder.shipping_payer as Order["shipping_payer"],
          payment_mode: rawOrder.payment_mode as Order["payment_mode"],
          payment_status: rawOrder.payment_status as Order["payment_status"],
          status: rawOrder.status as Order["status"],
          items_subtotal: toNullableNumber(rawOrder.items_subtotal),
          deposit_required: toNullableNumber(rawOrder.deposit_required),
          delivery_fee: toNullableNumber(rawOrder.delivery_fee),
          amount_paid: Number(rawOrder.amount_paid ?? 0),
          final_total: toNullableNumber(rawOrder.final_total),
          balance_due: toNullableNumber(rawOrder.balance_due),
          tracking_number:
            typeof rawOrder.tracking_number === "string"
              ? rawOrder.tracking_number
              : null,
          seller_note:
            typeof rawOrder.seller_note === "string"
              ? rawOrder.seller_note
              : null,
          created_at: String(rawOrder.created_at ?? ""),
          updated_at: String(rawOrder.updated_at ?? ""),
        },
        items: (itemsData ?? []).map((row) => {
          const rawItem = row as Record<string, unknown>;
          return {
            id: String(rawItem.id),
            item_type: rawItem.item_type as OrderItem["item_type"],
            title_snapshot: String(rawItem.title_snapshot),
            unit_price_snapshot: toNullableNumber(rawItem.unit_price_snapshot),
            quantity: Number(rawItem.quantity ?? 1),
            custom_specs_json:
              rawItem.custom_specs_json &&
              typeof rawItem.custom_specs_json === "object"
                ? (rawItem.custom_specs_json as CustomTariSpecs)
                : null,
            is_for_quote: Boolean(rawItem.is_for_quote),
          };
        }),
      };
    },
  };
}
