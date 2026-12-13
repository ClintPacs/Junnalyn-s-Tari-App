import { describe, expect, it } from "vitest";
import {
  calculateCustomTariUnitPrice,
  calculateOrderFinancials,
  recalculateOrderTotals,
} from "@/lib/domain/pricing";
import {
  FULFILLMENT_METHOD_LABELS,
  formatPhp,
  ORDER_STATUS_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_LABELS,
  PRODUCT_CATEGORY_LABELS,
} from "@/lib/domain/tagalog";

describe("domain pricing and LBC balance math", () => {
  it("applies flat per-piece pricing for bulk/dozen quantities without wholesale discount", () => {
    const result = calculateOrderFinancials({
      catalogItems: [{ unitPrice: 150, quantity: 12 }],
      customItems: [],
      fulfillmentMethod: "cod",
      requestedPaymentChoice: "cash",
      depositOptionEnabled: true,
      depositRequiredForCustom: false,
      depositPercent: 50,
    });

    expect(result).toEqual({
      ok: true,
      paymentMode: "cod_full",
      itemsSubtotal: 1800,
      depositRequired: null,
      balanceDue: 1800,
      hasQuoteItems: false,
      hasCustomItems: false,
    });
  });

  it("computes custom tari unit price from base price plus selected option deltas", () => {
    expect(
      calculateCustomTariUnitPrice(1200, [{ price_delta: 200 }, { price_delta: 150 }])
    ).toBe(1550);
  });

  it("isolates partial QR downpayment to custom tari subtotal on mixed carts", () => {
    const result = calculateOrderFinancials({
      catalogItems: [{ unitPrice: 500, quantity: 2 }], // ₱1,000 ready-made garol
      customItems: [{ unitPrice: 2000, quantity: 1, isForQuote: false }], // ₱2,000 fixed custom tari
      fulfillmentMethod: "cod",
      requestedPaymentChoice: "qr_deposit",
      depositOptionEnabled: true,
      depositRequiredForCustom: false,
      depositPercent: 50,
    });

    expect(result).toEqual({
      ok: true,
      paymentMode: "qr_deposit_plus_cod",
      itemsSubtotal: 3000,
      depositRequired: 1000,
      balanceDue: 2000,
      hasQuoteItems: false,
      hasCustomItems: true,
    });
  });

  it("supports COP partial QR downpayment and rounds odd deposit percentages", () => {
    const result = calculateOrderFinancials({
      catalogItems: [{ unitPrice: 300, quantity: 1 }],
      customItems: [{ unitPrice: 1555, quantity: 1, isForQuote: false }],
      fulfillmentMethod: "cop",
      requestedPaymentChoice: "qr_deposit",
      depositOptionEnabled: true,
      depositRequiredForCustom: false,
      depositPercent: 33,
    });

    // Math.round(1555 * 0.33) = Math.round(513.15) = 513
    expect(result).toEqual({
      ok: true,
      paymentMode: "qr_deposit_plus_cop",
      itemsSubtotal: 1855,
      depositRequired: 513,
      balanceDue: 1342,
      hasQuoteItems: false,
      hasCustomItems: true,
    });
  });

  it("rejects cash-only checkout in Tagalog when strict deposit is required for custom tari", () => {
    const result = calculateOrderFinancials({
      catalogItems: [{ unitPrice: 500, quantity: 1 }],
      customItems: [{ unitPrice: 1500, quantity: 1, isForQuote: false }],
      fulfillmentMethod: "cod",
      requestedPaymentChoice: "cash",
      depositOptionEnabled: true,
      depositRequiredForCustom: true,
      depositPercent: 50,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/downpayment/i);
    }
  });

  it("rejects qr_deposit when deposit option is disabled or cart has no custom items", () => {
    const disabled = calculateOrderFinancials({
      catalogItems: [],
      customItems: [{ unitPrice: 1500, quantity: 1, isForQuote: false }],
      fulfillmentMethod: "cod",
      requestedPaymentChoice: "qr_deposit",
      depositOptionEnabled: false,
      depositRequiredForCustom: false,
      depositPercent: 50,
    });
    expect(disabled.ok).toBe(false);

    const catalogOnly = calculateOrderFinancials({
      catalogItems: [{ unitPrice: 500, quantity: 2 }],
      customItems: [],
      fulfillmentMethod: "cod",
      requestedPaymentChoice: "qr_deposit",
      depositOptionEnabled: true,
      depositRequiredForCustom: false,
      depositPercent: 50,
    });
    expect(catalogOnly.ok).toBe(false);
  });

  it("forces for_quote_pending with null totals whenever any cart item is For Quote", () => {
    const result = calculateOrderFinancials({
      catalogItems: [{ unitPrice: 500, quantity: 1 }],
      customItems: [{ unitPrice: null, quantity: 1, isForQuote: true }],
      fulfillmentMethod: "cod",
      requestedPaymentChoice: "qr_full",
      depositOptionEnabled: true,
      depositRequiredForCustom: true,
      depositPercent: 50,
    });

    expect(result).toEqual({
      ok: true,
      paymentMode: "for_quote_pending",
      itemsSubtotal: null,
      depositRequired: null,
      balanceDue: null,
      hasQuoteItems: true,
      hasCustomItems: true,
    });
  });

  it("recalculates LBC shipping totals correctly for buyer_direct, seller_paid_lbc, and overpayment clamp", () => {
    expect(
      recalculateOrderTotals({
        itemsSubtotal: 2000,
        deliveryFee: 250,
        shippingPayer: "buyer_direct",
        amountPaid: 500,
      })
    ).toEqual({ finalTotal: 2000, balanceDue: 1500 });

    expect(
      recalculateOrderTotals({
        itemsSubtotal: 2000,
        deliveryFee: 250,
        shippingPayer: "seller_paid_lbc",
        amountPaid: 500,
      })
    ).toEqual({ finalTotal: 2250, balanceDue: 1750 });

    expect(
      recalculateOrderTotals({
        itemsSubtotal: 2000,
        deliveryFee: 250,
        shippingPayer: "seller_paid_lbc",
        amountPaid: 3000,
      })
    ).toEqual({ finalTotal: 2250, balanceDue: 0 });

    expect(
      recalculateOrderTotals({
        itemsSubtotal: null,
        deliveryFee: 250,
        shippingPayer: "seller_paid_lbc",
        amountPaid: 0,
      })
    ).toEqual({ finalTotal: null, balanceDue: null });
  });

  it("formats Philippine Peso values and exposes Tagalog status/payment labels", () => {
    expect(formatPhp(1250)).toBe("₱1,250");
    expect(formatPhp(0)).toBe("₱0");
    expect(formatPhp(null)).toBe("Pa-quote pa");
    expect(ORDER_STATUS_LABELS.new).toBe("Bago / Hinihintay ang Review");
    expect(ORDER_STATUS_LABELS.crafting).toBe("Ginagawa na (Crafting)");
    expect(ORDER_STATUS_LABELS.ready_for_pickup).toBe(
      "Handa na sa LBC Branch (COP)"
    );
    expect(PAYMENT_STATUS_LABELS.pending_qr_verification).toBe(
      "Hinihintay ang Verification ng QR"
    );
    expect(PAYMENT_MODE_LABELS.qr_deposit_plus_cod).toBe(
      "Partial QR Downpayment + COD"
    );
    expect(PAYMENT_MODE_LABELS.cop_full).toBe("LBC Cash on Pickup (Branch)");
    expect(PAYMENT_MODE_LABELS.qr_deposit_plus_cop).toBe(
      "QR Downpayment + Balanse sa LBC Branch (COP)"
    );
    expect(FULFILLMENT_METHOD_LABELS).toEqual({
      cod: "LBC Cash on Delivery (Door-to-Door)",
      cop: "LBC Cash on Pickup (LBC Branch)",
    });
    expect(PRODUCT_CATEGORY_LABELS).toEqual({
      pre_cut_blade: "Pre-Cut Blade",
      garol: "Garol",
      tari: "Tari",
    });
  });
});
