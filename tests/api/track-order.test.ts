// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDefaultTrackOrderDeps,
  lookupTrackedOrder,
  resetTrackRateLimiter,
  type TrackOrderDeps,
} from "@/lib/orders/track-order";
import { POST as trackOrderPost } from "@/app/api/track/route";
import type { Order, OrderItem } from "@/types/store";

const FULL_PRIVATE_ORDER: Order = {
  id: "ord-uuid-1234",
  order_code: "GG-2612-AB12",
  buyer_name: "Mang Ramon Cruz",
  buyer_phone: "09171234567",
  buyer_phone_last4: "4567",
  buyer_messenger: "Ramon Cruz FB",
  fulfillment_method: "cod",
  delivery_address: "123 Mabini St., Brgy. San Isidro, Lipa City, Batangas",
  pickup_note: null,
  shipping_payer: "seller_paid_lbc",
  delivery_fee: 250,
  tracking_number: "LBC-998877",
  payment_mode: "qr_deposit_plus_cod",
  payment_status: "deposit_verified",
  qr_code_label: "GCash",
  receipt_image_path: "receipts/2026-12/secret-receipt.jpg",
  payment_reference: "GCASH-REF-888999",
  items_subtotal: 2000,
  deposit_required: 1000,
  amount_paid: 1000,
  final_total: 2250,
  balance_due: 1250,
  status: "shipped",
  seller_note: "Naipadala na sa LBC kaninang umaga.",
  created_at: "2026-12-13T02:00:00Z",
  updated_at: "2026-12-13T08:30:00Z",
};

const FULL_PRIVATE_ITEMS: OrderItem[] = [
  {
    id: "item-1",
    order_id: "ord-uuid-1234",
    item_type: "custom_tari",
    product_id: null,
    title_snapshot: 'Custom Tari (Double Slasher • 3.0" • Spring Steel)',
    unit_price_snapshot: 2000,
    quantity: 1,
    custom_specs_json: {
      curve: "Double Slasher",
      length: '3.0"',
      steel: "Spring Steel",
      ring: "May Ring — Standard Size",
      finish: "Finish / Handa na sa Laban",
      notes: "Sakto sa katamtamang paa",
    },
    reference_image_path: "references/2026-12/private-sample.jpg",
    is_for_quote: false,
    created_at: "2026-12-13T02:00:00Z",
  },
];

function makeMockDeps(overrides: Partial<TrackOrderDeps> = {}): TrackOrderDeps {
  return {
    findOrderByCode: async (orderCode) => {
      if (orderCode === FULL_PRIVATE_ORDER.order_code) {
        return {
          order: FULL_PRIVATE_ORDER,
          items: FULL_PRIVATE_ITEMS,
        };
      }
      return null;
    },
    ...overrides,
  };
}

describe("lookupTrackedOrder (read-only tracker & PII masking)", () => {
  beforeEach(() => {
    resetTrackRateLimiter();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 404 in Tagalog when orderCode exists but last4 does not match buyer_phone_last4", async () => {
    const mismatch = await lookupTrackedOrder(
      { orderCode: "GG-2612-AB12", last4: "9999", rateLimitKey: "ip-1" },
      makeMockDeps()
    );

    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) {
      expect(mismatch.status).toBe(404);
      expect(mismatch.error).toMatch(/hindi mahanap ang order/i);
    }

    const notFound = await lookupTrackedOrder(
      { orderCode: "GG-2612-XXXX", last4: "4567", rateLimitKey: "ip-1" },
      makeMockDeps()
    );

    expect(notFound).toEqual(mismatch);
  });

  it("returns 400 in Tagalog when orderCode or last4 format is invalid", async () => {
    const badLast4 = await lookupTrackedOrder(
      { orderCode: "GG-2612-AB12", last4: "12a4", rateLimitKey: "ip-2" },
      makeMockDeps()
    );
    expect(badLast4.ok).toBe(false);
    if (!badLast4.ok) {
      expect(badLast4.status).toBe(400);
      expect(badLast4.error).toMatch(/4 na numero/i);
    }

    const emptyCode = await lookupTrackedOrder(
      { orderCode: "  ", last4: "4567", rateLimitKey: "ip-2" },
      makeMockDeps()
    );
    expect(emptyCode.ok).toBe(false);
    if (!emptyCode.ok) {
      expect(emptyCode.status).toBe(400);
    }
  });

  it("returns 200 with sanitized TrackedOrderDTO when trimmed case-insensitive orderCode and last4 match, stripping all PII fields", async () => {
    const result = await lookupTrackedOrder(
      { orderCode: "  gg-2612-ab12 ", last4: "4567", rateLimitKey: "ip-3" },
      makeMockDeps()
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected ok result");
    }

    expect(result.data).toEqual({
      order_code: "GG-2612-AB12",
      buyer_name: "Mang Ramon Cruz",
      fulfillment_method: "cod",
      shipping_payer: "seller_paid_lbc",
      payment_mode: "qr_deposit_plus_cod",
      payment_status: "deposit_verified",
      status: "shipped",
      status_label: "Ipinadala na (Shipped)",
      payment_status_label: "Verified ang Downpayment",
      payment_mode_label: "Partial QR Downpayment + COD",
      items_subtotal: 2000,
      deposit_required: 1000,
      delivery_fee: 250,
      amount_paid: 1000,
      final_total: 2250,
      balance_due: 1250,
      tracking_number: "LBC-998877",
      seller_note: "Naipadala na sa LBC kaninang umaga.",
      created_at: "2026-12-13T02:00:00Z",
      updated_at: "2026-12-13T08:30:00Z",
      items: [
        {
          id: "item-1",
          item_type: "custom_tari",
          title_snapshot: 'Custom Tari (Double Slasher • 3.0" • Spring Steel)',
          unit_price_snapshot: 2000,
          quantity: 1,
          custom_specs_json: {
            curve: "Double Slasher",
            length: '3.0"',
            steel: "Spring Steel",
            ring: "May Ring — Standard Size",
            finish: "Finish / Handa na sa Laban",
            notes: "Sakto sa katamtamang paa",
          },
          is_for_quote: false,
        },
      ],
    });

    const topLevelKeys = Object.keys(result.data);
    for (const forbidden of [
      "id",
      "delivery_address",
      "buyer_phone",
      "buyer_phone_last4",
      "buyer_messenger",
      "pickup_note",
      "qr_code_label",
      "receipt_image_path",
      "payment_reference",
      "reference_image_path",
    ]) {
      expect(topLevelKeys).not.toContain(forbidden);
    }

    const itemKeys = Object.keys(result.data.items[0]);
    for (const forbiddenItemKey of [
      "order_id",
      "product_id",
      "reference_image_path",
      "created_at",
    ]) {
      expect(itemKeys).not.toContain(forbiddenItemKey);
    }
  });

  it("rate limits after 15 attempts within 60 seconds per IP key and recovers after the window slides", async () => {
    let currentTime = new Date("2026-12-13T10:00:00Z").getTime();
    const deps = makeMockDeps({
      now: () => new Date(currentTime),
    });

    for (let i = 0; i < 15; i++) {
      const attempt = await lookupTrackedOrder(
        { orderCode: "GG-2612-AB12", last4: "0000", rateLimitKey: "192.0.2.50" },
        deps
      );
      expect(attempt.ok).toBe(false);
      if (!attempt.ok) {
        expect(attempt.status).toBe(404);
      }
    }

    const blocked = await lookupTrackedOrder(
      { orderCode: "GG-2612-AB12", last4: "4567", rateLimitKey: "192.0.2.50" },
      deps
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.status).toBe(429);
      expect(blocked.error).toMatch(/maghintay|maraming/i);
    }

    // Separate IP key remains unblocked
    const otherIp = await lookupTrackedOrder(
      { orderCode: "GG-2612-AB12", last4: "4567", rateLimitKey: "198.51.100.7" },
      deps
    );
    expect(otherIp.ok).toBe(true);

    // Advance past 60,000ms sliding window
    currentTime += 60_001;
    const recovered = await lookupTrackedOrder(
      { orderCode: "GG-2612-AB12", last4: "4567", rateLimitKey: "192.0.2.50" },
      deps
    );
    expect(recovered.ok).toBe(true);
  });

  it("POST /api/track rejects malformed JSON and invalid last4 with 400", async () => {
    const badJsonReq = new Request("http://localhost:3000/api/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad-json",
    });
    const badJsonRes = await trackOrderPost(badJsonReq);
    expect(badJsonRes.status).toBe(400);

    const invalidLast4Req = new Request("http://localhost:3000/api/track", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.9, 10.0.0.1",
      },
      body: JSON.stringify({ orderCode: "GG-2612-AB12", last4: "12" }),
    });
    const invalidLast4Res = await trackOrderPost(invalidLast4Req);
    expect(invalidLast4Res.status).toBe(400);
    const body = (await invalidLast4Res.json()) as { error?: string };
    expect(body.error).toMatch(/4 na numero/i);
  });

  it("createDefaultTrackOrderDeps selects only non-PII columns and maps Supabase rows cleanly", async () => {
    const selectedColumns: string[] = [];
    const fakeClient = {
      from: (table: string) => ({
        select: (cols: string) => {
          selectedColumns.push(`${table}:${cols}`);
          return {
            eq: () => ({
              maybeSingle: async () =>
                table === "orders"
                  ? {
                      data: {
                        id: "ord-uuid-1234",
                        order_code: "GG-2612-AB12",
                        buyer_name: "Mang Ramon Cruz",
                        buyer_phone_last4: "4567",
                        fulfillment_method: "cod",
                        shipping_payer: "buyer_direct",
                        payment_mode: "cod_full",
                        payment_status: "unpaid",
                        status: "confirmed",
                        items_subtotal: 1200,
                        deposit_required: null,
                        delivery_fee: null,
                        amount_paid: 0,
                        final_total: 1200,
                        balance_due: 1200,
                        tracking_number: null,
                        seller_note: "Handa na bukas",
                        created_at: "2026-12-13T02:00:00Z",
                        updated_at: "2026-12-13T03:00:00Z",
                      },
                      error: null,
                    }
                  : { data: null, error: null },
              order: async () => ({
                data: [
                  {
                    id: "item-1",
                    item_type: "catalog",
                    title_snapshot: 'Rough Garol 3" Molye',
                    unit_price_snapshot: 600,
                    quantity: 2,
                    custom_specs_json: null,
                    is_for_quote: false,
                  },
                ],
                error: null,
              }),
            }),
          };
        },
      }),
    } as unknown as Parameters<typeof createDefaultTrackOrderDeps>[0];

    const result = await lookupTrackedOrder(
      { orderCode: "GG-2612-AB12", last4: "4567", rateLimitKey: "ip-db" },
      createDefaultTrackOrderDeps(fakeClient)
    );

    expect(result.ok).toBe(true);
    expect(selectedColumns[0]).not.toContain("delivery_address");
    expect(selectedColumns[0]).not.toContain("buyer_phone,");
    expect(selectedColumns[0]).not.toContain("receipt_image_path");
    expect(selectedColumns[1]).not.toContain("reference_image_path");
  });
});
