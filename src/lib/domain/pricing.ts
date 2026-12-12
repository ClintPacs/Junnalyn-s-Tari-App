import type {
  CustomTariOption,
  FulfillmentMethod,
  PaymentMode,
  ShippingPayer,
} from "@/types/store";

export type RequestedPaymentChoice = "cash" | "qr_deposit" | "qr_full";

export interface CalculateOrderFinancialsInput {
  catalogItems: Array<{ unitPrice: number; quantity: number }>;
  customItems: Array<{
    unitPrice: number | null;
    quantity: number;
    isForQuote: boolean;
  }>;
  fulfillmentMethod: FulfillmentMethod;
  requestedPaymentChoice: RequestedPaymentChoice;
  depositOptionEnabled: boolean;
  depositRequiredForCustom: boolean;
  depositPercent: number;
}

export type CalculateOrderFinancialsResult =
  | {
      ok: true;
      paymentMode: PaymentMode;
      itemsSubtotal: number | null;
      depositRequired: number | null;
      balanceDue: number | null;
      hasQuoteItems: boolean;
      hasCustomItems: boolean;
    }
  | {
      ok: false;
      error: string;
    };

export interface RecalculateOrderTotalsInput {
  itemsSubtotal: number | null;
  deliveryFee: number | null;
  shippingPayer: ShippingPayer;
  amountPaid: number;
}

export interface RecalculateOrderTotalsResult {
  finalTotal: number | null;
  balanceDue: number | null;
}

function roundPhp(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * Computes the flat per-piece unit price of a fixed-spec made-to-order tari
 * from the base price plus selected option deltas.
 */
export function calculateCustomTariUnitPrice(
  basePrice: number,
  selectedOptions: Pick<CustomTariOption, "price_delta">[]
): number {
  const deltaSum = selectedOptions.reduce(
    (sum, option) => sum + option.price_delta,
    0
  );
  return Math.max(0, roundPhp(basePrice + deltaSum));
}

/**
 * Computes authoritative order payment mode, item subtotal (strictly flat unit
 * pricing with zero wholesale discount), custom-tari-only partial QR deposit,
 * and remaining balance.
 */
export function calculateOrderFinancials(
  input: CalculateOrderFinancialsInput
): CalculateOrderFinancialsResult {
  const {
    catalogItems,
    customItems,
    fulfillmentMethod,
    requestedPaymentChoice,
    depositOptionEnabled,
    depositRequiredForCustom,
    depositPercent,
  } = input;

  if (catalogItems.length === 0 && customItems.length === 0) {
    return {
      ok: false,
      error: "Walang laman ang iyong cart. Magdagdag muna ng produkto bago mag-checkout.",
    };
  }

  const hasInvalidQty = [...catalogItems, ...customItems].some(
    (item) => !Number.isInteger(item.quantity) || item.quantity <= 0
  );
  if (hasInvalidQty) {
    return {
      ok: false,
      error: "Hindi wasto ang dami (quantity) ng item sa iyong cart.",
    };
  }

  const hasCustomItems = customItems.length > 0;
  const hasQuoteItems = customItems.some(
    (item) => item.isForQuote || item.unitPrice === null
  );

  // Any "For Quote" item defers pricing & payment until owner review.
  if (hasQuoteItems) {
    return {
      ok: true,
      paymentMode: "for_quote_pending",
      itemsSubtotal: null,
      depositRequired: null,
      balanceDue: null,
      hasQuoteItems: true,
      hasCustomItems,
    };
  }

  const catalogSubtotal = catalogItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const customSubtotal = customItems.reduce(
    (sum, item) => sum + (item.unitPrice ?? 0) * item.quantity,
    0
  );
  const itemsSubtotal = roundPhp(catalogSubtotal + customSubtotal);

  if (requestedPaymentChoice === "cash") {
    if (depositRequiredForCustom && hasCustomItems) {
      return {
        ok: false,
        error:
          "Kailangan ng QR downpayment para sa custom tari. Piliin ang Partial QR Downpayment o Full QR Payment.",
      };
    }

    const paymentMode: PaymentMode =
      fulfillmentMethod === "cod" ? "cod_full" : "cop_full";

    return {
      ok: true,
      paymentMode,
      itemsSubtotal,
      depositRequired: null,
      balanceDue: itemsSubtotal,
      hasQuoteItems: false,
      hasCustomItems,
    };
  }

  if (requestedPaymentChoice === "qr_deposit") {
    if (!depositOptionEnabled) {
      return {
        ok: false,
        error:
          "Hindi naka-enable ang partial QR downpayment sa ngayon. Pumili ng Cash o Full QR Payment.",
      };
    }

    if (!hasCustomItems) {
      return {
        ok: false,
        error:
          "Ang partial QR downpayment ay para lamang sa order na may custom tari.",
      };
    }

    const depositRequired = Math.round(customSubtotal * (depositPercent / 100));
    const balanceDue = Math.max(0, roundPhp(itemsSubtotal - depositRequired));
    const paymentMode: PaymentMode =
      fulfillmentMethod === "cod"
        ? "qr_deposit_plus_cod"
        : "qr_deposit_plus_cop";

    return {
      ok: true,
      paymentMode,
      itemsSubtotal,
      depositRequired,
      balanceDue,
      hasQuoteItems: false,
      hasCustomItems: true,
    };
  }

  return {
    ok: true,
    paymentMode: "qr_full",
    itemsSubtotal,
    depositRequired: null,
    balanceDue: itemsSubtotal,
    hasQuoteItems: false,
    hasCustomItems,
  };
}

/**
 * Recalculates final total and remaining balance when LBC shipping fees,
 * shipping payer, quote prices, or verified payments change.
 */
export function recalculateOrderTotals(
  input: RecalculateOrderTotalsInput
): RecalculateOrderTotalsResult {
  const { itemsSubtotal, deliveryFee, shippingPayer, amountPaid } = input;

  if (itemsSubtotal === null) {
    return {
      finalTotal: null,
      balanceDue: null,
    };
  }

  const shippingAddition =
    shippingPayer === "seller_paid_lbc" ? Math.max(0, deliveryFee ?? 0) : 0;
  const finalTotal = roundPhp(itemsSubtotal + shippingAddition);
  const balanceDue = Math.max(
    0,
    roundPhp(finalTotal - Math.max(0, amountPaid))
  );

  return {
    finalTotal,
    balanceDue,
  };
}
