import {
  FULFILLMENT_METHOD_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_LABELS,
  formatPhp,
} from "@/lib/domain/tagalog";
import type { Order, OrderItem, PublicStoreSettings } from "@/types/store";

export const ORDER_CONFIRM_STORAGE_PREFIX = "gg_order_confirm_";

export interface OrderConfirmationContactSnapshot {
  store_name: string;
  logo_path?: string | null;
  messenger_url: string;
  sms_number: string;
  sms_number_secondary: string;
  pickup_address: string;
  pickup_hours: string;
  pickup_instructions: string;
  lbc_checkout_note: string;
}

export interface OrderConfirmationSnapshot {
  order: Order;
  items: OrderItem[];
  storeSettings: OrderConfirmationContactSnapshot;
  savedAt: string;
}

export function getOrderConfirmationStorageKey(orderCode: string): string {
  return `${ORDER_CONFIRM_STORAGE_PREFIX}${orderCode.trim().toUpperCase()}`;
}

export function extractConfirmationContactSnapshot(
  settings: PublicStoreSettings
): OrderConfirmationContactSnapshot {
  return {
    store_name: settings.store_name,
    logo_path: settings.logo_path,
    messenger_url: settings.messenger_url,
    sms_number: settings.sms_number,
    sms_number_secondary: settings.sms_number_secondary,
    pickup_address: settings.pickup_address,
    pickup_hours: settings.pickup_hours,
    pickup_instructions: settings.pickup_instructions,
    lbc_checkout_note: settings.lbc_checkout_note,
  };
}

export function saveOrderConfirmationSnapshot(
  order: Order,
  items: OrderItem[],
  settings: PublicStoreSettings
): void {
  if (typeof window === "undefined") {
    return;
  }

  const snapshot: OrderConfirmationSnapshot = {
    order,
    items,
    storeSettings: extractConfirmationContactSnapshot(settings),
    savedAt: new Date().toISOString(),
  };

  try {
    window.sessionStorage.setItem(
      getOrderConfirmationStorageKey(order.order_code),
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly.
  }
}

export function readOrderConfirmationSnapshot(
  orderCode: string
): OrderConfirmationSnapshot | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.sessionStorage.getItem(
      getOrderConfirmationStorageKey(orderCode)
    );
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<OrderConfirmationSnapshot> | null;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.order ||
      !Array.isArray(parsed.items)
    ) {
      return null;
    }
    return parsed as OrderConfirmationSnapshot;
  } catch {
    return null;
  }
}

export function buildOrderCopyText(
  order: Order,
  items: OrderItem[],
  storeName: string
): string {
  const itemLines = items.map((item, idx) => {
    const linePrice =
      item.is_for_quote || item.unit_price_snapshot === null
        ? "Pa-quote pa"
        : formatPhp(item.unit_price_snapshot * item.quantity);

    const lines = [
      `${idx + 1}. ${item.quantity} × ${item.title_snapshot} — ${linePrice}`,
    ];
    if (item.custom_specs_json) {
      const s = item.custom_specs_json;
      lines.push(
        `   Specs: ${s.curve} | ${s.length} | ${s.steel} | ${s.ring} | ${s.finish}`
      );
      if (s.notes) {
        lines.push(`   Note: ${s.notes}`);
      }
    }
    return lines.join("\n");
  });

  return [
    `${storeName || "Mollaneda Tari"} — Detalye ng Order`,
    `Order Code: ${order.order_code}`,
    `Pangalan: ${order.buyer_name}`,
    `Paraan: ${FULFILLMENT_METHOD_LABELS[order.fulfillment_method]}`,
    ...(order.fulfillment_method === "cod" && order.delivery_address
      ? [`Delivery Address: ${order.delivery_address}`]
      : []),
    ...(order.fulfillment_method === "cop" && order.pickup_note
      ? [`LBC Branch (COP): ${order.pickup_note}`]
      : []),
    "",
    "Mga Item:",
    ...itemLines,
    "",
    `Paraan ng Bayad: ${PAYMENT_MODE_LABELS[order.payment_mode]}`,
    `Status ng Bayad: ${PAYMENT_STATUS_LABELS[order.payment_status]}`,
    `Subtotal ng mga Talim: ${formatPhp(order.items_subtotal)}`,
    ...(order.deposit_required !== null
      ? [`Downpayment (QR): ${formatPhp(order.deposit_required)}`]
      : []),
    `Natitirang Balanse: ${formatPhp(order.balance_due)}`,
    ...(order.payment_reference
      ? [`Reference Number: ${order.payment_reference}`]
      : []),
  ].join("\n");
}
