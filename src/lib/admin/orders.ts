import { recalculateOrderTotals } from "@/lib/domain/pricing";
import type { AdminOrderUpdatePayload } from "@/lib/domain/validation";
import { isValidUuid } from "@/lib/orders/create-order";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type {
  CustomTariSpecs,
  Order,
  OrderItem,
  OrderStatus,
  PaymentStatus,
  ShippingPayer,
} from "@/types/store";

export type AdminOrderFilter =
  | "all"
  | "new"
  | "for_quote"
  | "pending_qr"
  | "crafting"
  | "ready_or_shipped"
  | "completed"
  | "cancelled";

export type AdminOrderQueryFilter = AdminOrderFilter | OrderStatus;

export const ADMIN_ORDER_FILTER_CHIPS: ReadonlyArray<{
  key: AdminOrderFilter;
  label: string;
}> = [
  { key: "all", label: "Lahat" },
  { key: "new", label: "Bago" },
  { key: "for_quote", label: "For Quote" },
  { key: "pending_qr", label: "Pending QR" },
  { key: "crafting", label: "Ginagawa" },
  { key: "ready_or_shipped", label: "Ready / Ipinadala" },
  { key: "completed", label: "Kumpleto" },
  { key: "cancelled", label: "Kinansela" },
];

const VALID_ADMIN_FILTERS = new Set<string>([
  "all",
  "new",
  "for_quote",
  "pending_qr",
  "crafting",
  "ready_or_shipped",
  "completed",
  "cancelled",
  "confirmed",
  "ready_for_pickup",
  "shipped",
]);

export const ORDER_UPLOAD_SIGNED_URL_TTL_SECONDS = 600;

export interface AdminOrderListItem extends Order {
  item_count: number;
  line_item_count: number;
  has_quote_items: boolean;
}

export interface AdminOrderWithItems {
  order: Order;
  items: OrderItem[];
}

export interface AdminOrderDetailData extends AdminOrderWithItems {
  receiptSignedUrl: string | null;
  itemReferenceSignedUrls: Record<string, string>;
}

export interface AdminOrderUpdateDeps {
  findOrderWithItems: (orderId: string) => Promise<AdminOrderWithItems | null>;
  saveOrderUpdate: (input: {
    orderId: string;
    orderPatch: Partial<Omit<Order, "id" | "order_code" | "created_at">>;
    quotedItemUpdates: Array<{
      id: string;
      unit_price_snapshot: number;
      is_for_quote: boolean;
    }>;
  }) => Promise<AdminOrderWithItems>;
  now?: () => Date;
}

export interface AdminOrderReadDeps {
  listOrders: (filter: AdminOrderQueryFilter) => Promise<AdminOrderListItem[]>;
  getOrderDetail: (orderId: string) => Promise<AdminOrderDetailData | null>;
}

export type UpdateAdminOrderResult =
  | { ok: true; order: Order; items: OrderItem[] }
  | { ok: false; status: 400 | 404 | 500; error: string };

function roundPhp(amount: number): number {
  return Math.round(amount * 100) / 100;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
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
    shipping_payer: raw.shipping_payer as ShippingPayer,
    delivery_fee: toNullableNumber(raw.delivery_fee),
    tracking_number:
      typeof raw.tracking_number === "string" ? raw.tracking_number : null,
    payment_mode: raw.payment_mode as Order["payment_mode"],
    payment_status: raw.payment_status as PaymentStatus,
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
    status: raw.status as OrderStatus,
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

export function hasSupabaseAdminEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function parseAdminOrderFilter(
  rawFilter?: string | null,
  rawStatus?: string | null
): AdminOrderQueryFilter {
  const candidates = [rawFilter, rawStatus];
  for (const candidate of candidates) {
    const normalized = candidate?.trim().toLowerCase() ?? "";
    if (normalized && VALID_ADMIN_FILTERS.has(normalized)) {
      return normalized as AdminOrderQueryFilter;
    }
  }
  return "all";
}

export function matchesAdminOrderFilter(
  order: Pick<Order, "status" | "payment_status" | "payment_mode" | "items_subtotal">,
  filter: AdminOrderQueryFilter
): boolean {
  switch (filter) {
    case "all":
      return true;
    case "new":
      return order.status === "new";
    case "for_quote":
      return order.items_subtotal === null && order.status !== "cancelled";
    case "pending_qr":
      return (
        (order.payment_status === "pending_qr_verification" ||
          order.payment_status === "reupload_requested") &&
        order.status !== "cancelled"
      );
    case "crafting":
      return order.status === "confirmed" || order.status === "crafting";
    case "ready_or_shipped":
      return order.status === "ready_for_pickup" || order.status === "shipped";
    case "completed":
      return order.status === "completed";
    case "cancelled":
      return order.status === "cancelled";
    case "confirmed":
    case "ready_for_pickup":
    case "shipped":
      return order.status === filter;
    default:
      return true;
  }
}

/**
 * Applies Admin quote finalization, LBC/shipping fee & payer updates,
 * QR payment verification actions, and status/note changes with consistent
 * total/balance recalculation.
 */
export async function updateAdminOrderService(
  orderId: string,
  patch: AdminOrderUpdatePayload,
  deps: AdminOrderUpdateDeps
): Promise<UpdateAdminOrderResult> {
  const trimmedOrderId = orderId?.trim() ?? "";
  if (!trimmedOrderId) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang order.",
    };
  }

  let existing: AdminOrderWithItems | null;
  try {
    existing = await deps.findOrderWithItems(trimmedOrderId);
  } catch (error) {
    console.error("Failed to load order for admin update:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi mabasa ang detalye ng order. Pakisubukan muli.",
    };
  }

  if (!existing) {
    return {
      ok: false,
      status: 404,
      error: "Hindi mahanap ang order.",
    };
  }

  const workingItems = existing.items.map((item) => ({ ...item }));
  const itemById = new Map(workingItems.map((item) => [item.id, item]));
  const quotedItemUpdates: Array<{
    id: string;
    unit_price_snapshot: number;
    is_for_quote: boolean;
  }> = [];

  let nextItemsSubtotal: number | null = existing.order.items_subtotal;

  if (patch.quotedItems !== undefined) {
    const seenItemIds = new Set<string>();
    for (const quoteInput of patch.quotedItems) {
      if (seenItemIds.has(quoteInput.orderItemId)) {
        return {
          ok: false,
          status: 400,
          error: "May dobleng item sa isinumiteng quote.",
        };
      }
      seenItemIds.add(quoteInput.orderItemId);

      const item = itemById.get(quoteInput.orderItemId);
      if (!item) {
        return {
          ok: false,
          status: 400,
          error: "Hindi mahanap ang item na nais i-quote sa order na ito.",
        };
      }

      if (
        typeof quoteInput.unitPrice !== "number" ||
        !Number.isFinite(quoteInput.unitPrice) ||
        quoteInput.unitPrice < 0
      ) {
        return {
          ok: false,
          status: 400,
          error: "Maglagay ng tamang halaga para sa presyo ng item.",
        };
      }

      const cleanUnitPrice = roundPhp(quoteInput.unitPrice);
      item.unit_price_snapshot = cleanUnitPrice;
      item.is_for_quote = false;
      quotedItemUpdates.push({
        id: item.id,
        unit_price_snapshot: cleanUnitPrice,
        is_for_quote: false,
      });
    }

    const hasRemainingQuoteItems = workingItems.some(
      (item) => item.is_for_quote || item.unit_price_snapshot === null
    );

    nextItemsSubtotal = hasRemainingQuoteItems
      ? null
      : roundPhp(
          workingItems.reduce(
            (sum, item) => sum + (item.unit_price_snapshot ?? 0) * item.quantity,
            0
          )
        );
  }

  let nextDepositRequired: number | null = existing.order.deposit_required;
  if (patch.depositRequired !== undefined) {
    if (
      patch.depositRequired !== null &&
      (typeof patch.depositRequired !== "number" ||
        !Number.isFinite(patch.depositRequired) ||
        patch.depositRequired < 0)
    ) {
      return {
        ok: false,
        status: 400,
        error: "Maglagay ng tamang halaga para sa downpayment.",
      };
    }
    nextDepositRequired =
      patch.depositRequired === null ? null : roundPhp(patch.depositRequired);
  }

  const nextShippingPayer: ShippingPayer =
    patch.shippingPayer ?? existing.order.shipping_payer;

  let nextDeliveryFee: number | null = existing.order.delivery_fee;
  if (patch.deliveryFee !== undefined) {
    if (
      patch.deliveryFee !== null &&
      (typeof patch.deliveryFee !== "number" ||
        !Number.isFinite(patch.deliveryFee) ||
        patch.deliveryFee < 0)
    ) {
      return {
        ok: false,
        status: 400,
        error: "Maglagay ng tamang halaga para sa LBC / shipping fee.",
      };
    }
    nextDeliveryFee =
      patch.deliveryFee === null ? null : roundPhp(patch.deliveryFee);
  }

  let nextTrackingNumber: string | null = existing.order.tracking_number;
  if (patch.trackingNumber !== undefined) {
    const trimmed = patch.trackingNumber?.trim() ?? "";
    nextTrackingNumber = trimmed.length > 0 ? trimmed : null;
  }

  const nextStatus: OrderStatus = patch.status ?? existing.order.status;

  let nextSellerNote: string | null = existing.order.seller_note;
  if (patch.sellerNote !== undefined) {
    const trimmed = patch.sellerNote?.trim() ?? "";
    nextSellerNote = trimmed.length > 0 ? trimmed : null;
  }

  let nextPaymentStatus: PaymentStatus = existing.order.payment_status;
  let nextAmountPaid = existing.order.amount_paid;

  const interimTotals = recalculateOrderTotals({
    itemsSubtotal: nextItemsSubtotal,
    deliveryFee: nextDeliveryFee,
    shippingPayer: nextShippingPayer,
    amountPaid: nextAmountPaid,
  });

  if (patch.paymentAction !== undefined) {
    switch (patch.paymentAction) {
      case "verify_deposit": {
        if (nextDepositRequired === null || nextDepositRequired <= 0) {
          return {
            ok: false,
            status: 400,
            error:
              "Maglagay muna ng halaga ng downpayment bago kumpirmahin ang deposit.",
          };
        }
        nextPaymentStatus = "deposit_verified";
        nextAmountPaid = nextDepositRequired;
        break;
      }
      case "mark_paid": {
        if (interimTotals.finalTotal === null) {
          return {
            ok: false,
            status: 400,
            error:
              "I-quote muna ang lahat ng item bago markahang Bayad na (Full).",
          };
        }
        nextPaymentStatus = "paid";
        nextAmountPaid = interimTotals.finalTotal;
        break;
      }
      case "request_reupload": {
        nextPaymentStatus = "reupload_requested";
        break;
      }
      case "mark_unpaid": {
        nextPaymentStatus = "unpaid";
        nextAmountPaid = 0;
        break;
      }
    }
  }

  const finalTotals = recalculateOrderTotals({
    itemsSubtotal: nextItemsSubtotal,
    deliveryFee: nextDeliveryFee,
    shippingPayer: nextShippingPayer,
    amountPaid: nextAmountPaid,
  });

  if (
    patch.paymentAction !== "mark_paid" &&
    nextPaymentStatus === "paid" &&
    finalTotals.balanceDue !== null &&
    finalTotals.balanceDue > 0
  ) {
    nextPaymentStatus = nextAmountPaid > 0 ? "deposit_verified" : "unpaid";
  }

  const orderPatch: Partial<Omit<Order, "id" | "order_code" | "created_at">> = {
    status: nextStatus,
    seller_note: nextSellerNote,
    shipping_payer: nextShippingPayer,
    delivery_fee: nextDeliveryFee,
    tracking_number: nextTrackingNumber,
    payment_status: nextPaymentStatus,
    items_subtotal: nextItemsSubtotal,
    deposit_required: nextDepositRequired,
    amount_paid: nextAmountPaid,
    final_total: finalTotals.finalTotal,
    balance_due: finalTotals.balanceDue,
    updated_at: (deps.now?.() ?? new Date()).toISOString(),
  };

  try {
    const saved = await deps.saveOrderUpdate({
      orderId: existing.order.id,
      orderPatch,
      quotedItemUpdates,
    });
    return {
      ok: true,
      order: saved.order,
      items: saved.items,
    };
  } catch (error) {
    console.error("Failed to save admin order update:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-save ang update sa order. Pakisubukan muli.",
    };
  }
}

export async function listAdminOrdersService(
  filter: AdminOrderQueryFilter,
  deps: Pick<AdminOrderReadDeps, "listOrders">
): Promise<AdminOrderListItem[]> {
  return deps.listOrders(filter);
}

export async function getAdminOrderDetailService(
  orderId: string,
  deps: Pick<AdminOrderReadDeps, "getOrderDetail">
): Promise<AdminOrderDetailData | null> {
  const trimmed = orderId?.trim() ?? "";
  if (!trimmed) {
    return null;
  }
  return deps.getOrderDetail(trimmed);
}

async function createPrivateOrderUploadSignedUrl(
  supabase: ReturnType<typeof createAdminSupabaseClient>,
  path: string | null | undefined
): Promise<string | null> {
  const cleanPath = path?.trim() ?? "";
  if (!cleanPath) {
    return null;
  }

  const { data, error } = await supabase.storage
    .from("order-uploads")
    .createSignedUrl(cleanPath, ORDER_UPLOAD_SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    console.warn(
      `Unable to create signed URL for order-uploads/${cleanPath}:`,
      error?.message ?? "No signedUrl returned"
    );
    return null;
  }

  return data.signedUrl;
}

export function createDefaultAdminOrdersDeps(
  supabaseClient?: ReturnType<typeof createAdminSupabaseClient>
): AdminOrderUpdateDeps & AdminOrderReadDeps {
  const getClient = () => supabaseClient ?? createAdminSupabaseClient();

  const findOrderWithItems = async (
    orderId: string
  ): Promise<AdminOrderWithItems | null> => {
    const trimmed = orderId.trim();
    if (!isValidUuid(trimmed)) {
      return null;
    }

    const supabase = getClient();
    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", trimmed)
      .maybeSingle();

    if (orderError) {
      throw new Error(orderError.message);
    }

    if (!orderData) {
      return null;
    }

    const { data: itemsData, error: itemsError } = await supabase
      .from("order_items")
      .select("*")
      .eq("order_id", trimmed)
      .order("created_at", { ascending: true });

    if (itemsError) {
      throw new Error(itemsError.message);
    }

    return {
      order: normalizeOrderRow(orderData as Record<string, unknown>),
      items: (itemsData ?? []).map((row) =>
        normalizeOrderItemRow(row as Record<string, unknown>)
      ),
    };
  };

  return {
    findOrderWithItems,
    saveOrderUpdate: async ({ orderId, orderPatch, quotedItemUpdates }) => {
      const supabase = getClient();

      for (const itemUpdate of quotedItemUpdates) {
        const { error: itemError } = await supabase
          .from("order_items")
          .update({
            unit_price_snapshot: itemUpdate.unit_price_snapshot,
            is_for_quote: itemUpdate.is_for_quote,
          })
          .eq("id", itemUpdate.id)
          .eq("order_id", orderId);

        if (itemError) {
          throw new Error(itemError.message);
        }
      }

      const { data: updatedOrderData, error: orderError } = await supabase
        .from("orders")
        .update(orderPatch)
        .eq("id", orderId)
        .select("*")
        .single();

      if (orderError || !updatedOrderData) {
        throw new Error(orderError?.message ?? "Failed to update order");
      }

      const { data: updatedItemsData, error: itemsError } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true });

      if (itemsError) {
        throw new Error(itemsError.message);
      }

      return {
        order: normalizeOrderRow(updatedOrderData as Record<string, unknown>),
        items: (updatedItemsData ?? []).map((row) =>
          normalizeOrderItemRow(row as Record<string, unknown>)
        ),
      };
    },
    listOrders: async (filter) => {
      const supabase = getClient();
      let query = supabase.from("orders").select("*");

      switch (filter) {
        case "new":
          query = query.eq("status", "new");
          break;
        case "for_quote":
          query = query.is("items_subtotal", null).neq("status", "cancelled");
          break;
        case "pending_qr":
          query = query
            .in("payment_status", [
              "pending_qr_verification",
              "reupload_requested",
            ])
            .neq("status", "cancelled");
          break;
        case "crafting":
          query = query.in("status", ["confirmed", "crafting"]);
          break;
        case "ready_or_shipped":
          query = query.in("status", ["ready_for_pickup", "shipped"]);
          break;
        case "completed":
          query = query.eq("status", "completed");
          break;
        case "cancelled":
          query = query.eq("status", "cancelled");
          break;
        case "confirmed":
        case "ready_for_pickup":
        case "shipped":
          query = query.eq("status", filter);
          break;
        case "all":
        default:
          break;
      }

      const { data: ordersData, error: ordersError } = await query.order(
        "created_at",
        { ascending: false }
      );

      if (ordersError) {
        throw new Error(ordersError.message);
      }

      const orders = (ordersData ?? []).map((row) =>
        normalizeOrderRow(row as Record<string, unknown>)
      );

      if (orders.length === 0) {
        return [];
      }

      const orderIds = orders.map((order) => order.id);
      const { data: itemsSummaryData, error: itemsError } = await supabase
        .from("order_items")
        .select("order_id, quantity, is_for_quote")
        .in("order_id", orderIds);

      if (itemsError) {
        throw new Error(itemsError.message);
      }

      const countsByOrderId = new Map<
        string,
        { itemCount: number; lineItemCount: number; hasQuoteItems: boolean }
      >();

      for (const row of itemsSummaryData ?? []) {
        const raw = row as Record<string, unknown>;
        const oid = String(raw.order_id);
        const qty = Number(raw.quantity ?? 1);
        const isQuote = Boolean(raw.is_for_quote);
        const current = countsByOrderId.get(oid) ?? {
          itemCount: 0,
          lineItemCount: 0,
          hasQuoteItems: false,
        };
        current.itemCount += Number.isFinite(qty) ? qty : 1;
        current.lineItemCount += 1;
        current.hasQuoteItems = current.hasQuoteItems || isQuote;
        countsByOrderId.set(oid, current);
      }

      return orders.map((order) => {
        const summary = countsByOrderId.get(order.id);
        return {
          ...order,
          item_count: summary?.itemCount ?? 0,
          line_item_count: summary?.lineItemCount ?? 0,
          has_quote_items:
            summary?.hasQuoteItems ?? order.items_subtotal === null,
        };
      });
    },
    getOrderDetail: async (orderId) => {
      const found = await findOrderWithItems(orderId);
      if (!found) {
        return null;
      }

      const supabase = getClient();
      const [receiptSignedUrl, itemRefEntries] = await Promise.all([
        createPrivateOrderUploadSignedUrl(
          supabase,
          found.order.receipt_image_path
        ),
        Promise.all(
          found.items
            .filter((item) => Boolean(item.reference_image_path?.trim()))
            .map(async (item) => {
              const signed = await createPrivateOrderUploadSignedUrl(
                supabase,
                item.reference_image_path
              );
              return signed ? ([item.id, signed] as const) : null;
            })
        ),
      ]);

      const itemReferenceSignedUrls: Record<string, string> = {};
      for (const entry of itemRefEntries) {
        if (entry) {
          itemReferenceSignedUrls[entry[0]] = entry[1];
        }
      }

      return {
        order: found.order,
        items: found.items,
        receiptSignedUrl,
        itemReferenceSignedUrls,
      };
    },
  };
}
