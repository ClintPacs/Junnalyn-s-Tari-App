// @vitest-environment jsdom
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireAdminSession = vi.fn();
const mockCreateAdminSupabaseClient = vi.fn();
const mockRouterRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: mockRouterRefresh,
  }),
  usePathname: () => "/admin/orders",
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth/admin", () => ({
  requireAdminSession: () => mockRequireAdminSession(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => mockCreateAdminSupabaseClient(),
}));

import {
  createDefaultAdminOrdersDeps,
  getAdminOrderDetailService,
  listAdminOrdersService,
  matchesAdminOrderFilter,
  parseAdminOrderFilter,
  updateAdminOrderService,
  type AdminOrderUpdateDeps,
  type AdminOrderWithItems,
} from "@/lib/admin/orders";
import { GET as adminOrdersGet } from "@/app/api/admin/orders/route";
import {
  GET as adminOrderDetailGet,
  PATCH as adminOrderDetailPatch,
} from "@/app/api/admin/orders/[id]/route";
import { OrderDetailManager } from "@/components/admin/OrderDetailManager";
import AdminOrdersPage from "@/app/admin/orders/page";
import type { Order, OrderItem } from "@/types/store";

const ORDER_UUID = "30000000-0000-4000-8000-000000000001";
const QUOTE_ORDER_UUID = "30000000-0000-4000-8000-000000000002";
const CATALOG_ITEM_UUID = "40000000-0000-4000-8000-000000000001";
const CUSTOM_ITEM_UUID = "40000000-0000-4000-8000-000000000002";
const EXTRA_QUOTE_ITEM_UUID = "40000000-0000-4000-8000-000000000003";

function makeBaseOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: ORDER_UUID,
    order_code: "GG-2612-AB12",
    buyer_name: "Mang Ramon Cruz",
    buyer_phone: "09171234567",
    buyer_phone_last4: "4567",
    buyer_messenger: "Ramon Cruz FB",
    fulfillment_method: "cod",
    delivery_address: "123 Mabini St., Lipa City, Batangas",
    pickup_note: null,
    shipping_payer: "buyer_direct",
    delivery_fee: null,
    tracking_number: null,
    payment_mode: "qr_deposit_plus_cod",
    payment_status: "pending_qr_verification",
    qr_code_label: "GCash",
    receipt_image_path: "receipts/2026-12/qr-receipt.jpg",
    payment_reference: "GCASH-REF-778899",
    items_subtotal: 2000,
    deposit_required: 1000,
    amount_paid: 500,
    final_total: 2000,
    balance_due: 1500,
    status: "confirmed",
    seller_note: null,
    created_at: "2026-12-13T02:00:00Z",
    updated_at: "2026-12-13T02:00:00Z",
    ...overrides,
  };
}

function makeCatalogItem(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    id: CATALOG_ITEM_UUID,
    order_id: ORDER_UUID,
    item_type: "catalog",
    product_id: "10000000-0000-4000-8000-000000000101",
    title_snapshot: 'Semi-Finish Garol 2.75" Spring Steel',
    unit_price_snapshot: 500,
    quantity: 1,
    custom_specs_json: null,
    reference_image_path: null,
    is_for_quote: false,
    created_at: "2026-12-13T02:00:00Z",
    ...overrides,
  };
}

function makeCustomItem(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    id: CUSTOM_ITEM_UUID,
    order_id: ORDER_UUID,
    item_type: "custom_tari",
    product_id: null,
    title_snapshot: 'Custom Tari (Double Slasher • 3.0" • Japanese Steel)',
    unit_price_snapshot: 1500,
    quantity: 1,
    custom_specs_json: {
      curve: "Double Slasher",
      length: '3.0"',
      steel: "Japanese Steel",
      ring: "May Ring — Standard Size",
      finish: "Finish / Handa na sa Laban",
      notes: "Sakto sa katamtamang paa",
    },
    reference_image_path: "references/2026-12/sample-blade.jpg",
    is_for_quote: false,
    created_at: "2026-12-13T02:00:00Z",
    ...overrides,
  };
}

function createInMemoryUpdateDeps(initial: AdminOrderWithItems): {
  deps: AdminOrderUpdateDeps;
  state: AdminOrderWithItems;
} {
  const state: AdminOrderWithItems = {
    order: { ...initial.order },
    items: initial.items.map((item) => ({ ...item })),
  };

  const deps: AdminOrderUpdateDeps = {
    findOrderWithItems: async (orderId) => {
      if (orderId !== state.order.id) {
        return null;
      }
      return {
        order: { ...state.order },
        items: state.items.map((item) => ({ ...item })),
      };
    },
    saveOrderUpdate: async ({ orderPatch, quotedItemUpdates }) => {
      for (const itemUpdate of quotedItemUpdates) {
        const target = state.items.find((item) => item.id === itemUpdate.id);
        if (target) {
          target.unit_price_snapshot = itemUpdate.unit_price_snapshot;
          target.is_for_quote = itemUpdate.is_for_quote;
        }
      }
      state.order = {
        ...state.order,
        ...orderPatch,
      };
      return {
        order: { ...state.order },
        items: state.items.map((item) => ({ ...item })),
      };
    },
    now: () => new Date("2026-12-13T10:30:00Z"),
  };

  return { deps, state };
}

describe("updateAdminOrderService (Review Focus #5: quotes, LBC fees, QR verification)", () => {
  it("keeps final_total: 2000 and balance_due: 1500 when deliveryFee: 250 is saved with shippingPayer: buyer_direct on a ₱2,000 order (amountPaid: 500)", async () => {
    const { deps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        items_subtotal: 2000,
        amount_paid: 500,
        final_total: 2000,
        balance_due: 1500,
        shipping_payer: "buyer_direct",
      }),
      items: [makeCatalogItem(), makeCustomItem()],
    });

    const result = await updateAdminOrderService(
      ORDER_UUID,
      {
        shippingPayer: "buyer_direct",
        deliveryFee: 250,
      },
      deps
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected ok result");
    }

    expect(result.order.shipping_payer).toBe("buyer_direct");
    expect(result.order.delivery_fee).toBe(250);
    expect(result.order.final_total).toBe(2000);
    expect(result.order.balance_due).toBe(1500);
  });

  it("updates final_total: 2250, balance_due: 1750 and saves tracking_number: LBC-998877 when switching to seller_paid_lbc with deliveryFee: 250", async () => {
    const { deps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        items_subtotal: 2000,
        amount_paid: 500,
        final_total: 2000,
        balance_due: 1500,
        shipping_payer: "buyer_direct",
        delivery_fee: 250,
      }),
      items: [makeCatalogItem(), makeCustomItem()],
    });

    const result = await updateAdminOrderService(
      ORDER_UUID,
      {
        shippingPayer: "seller_paid_lbc",
        deliveryFee: 250,
        trackingNumber: "LBC-998877",
      },
      deps
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected ok result");
    }

    expect(result.order.shipping_payer).toBe("seller_paid_lbc");
    expect(result.order.delivery_fee).toBe(250);
    expect(result.order.final_total).toBe(2250);
    expect(result.order.balance_due).toBe(1750);
    expect(result.order.tracking_number).toBe("LBC-998877");
  });

  it("finalizes a For Quote order by setting quoted price (1500 × 1 + existing 500 catalog item), computing items_subtotal: 2000, is_for_quote: false, and balance_due: 2000", async () => {
    const { deps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        id: QUOTE_ORDER_UUID,
        payment_mode: "for_quote_pending",
        payment_status: "unpaid",
        items_subtotal: null,
        deposit_required: null,
        amount_paid: 0,
        final_total: null,
        balance_due: null,
        status: "new",
      }),
      items: [
        makeCatalogItem({
          order_id: QUOTE_ORDER_UUID,
          unit_price_snapshot: 500,
          quantity: 1,
          is_for_quote: false,
        }),
        makeCustomItem({
          order_id: QUOTE_ORDER_UUID,
          unit_price_snapshot: null,
          quantity: 1,
          is_for_quote: true,
        }),
      ],
    });

    const result = await updateAdminOrderService(
      QUOTE_ORDER_UUID,
      {
        quotedItems: [{ orderItemId: CUSTOM_ITEM_UUID, unitPrice: 1500 }],
      },
      deps
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected ok result");
    }

    expect(result.order.items_subtotal).toBe(2000);
    expect(result.order.final_total).toBe(2000);
    expect(result.order.balance_due).toBe(2000);
    const quotedItem = result.items.find((item) => item.id === CUSTOM_ITEM_UUID);
    expect(quotedItem?.is_for_quote).toBe(false);
    expect(quotedItem?.unit_price_snapshot).toBe(1500);
  });

  it("keeps items_subtotal: null if a partial quote still leaves another item as is_for_quote: true and rejects foreign orderItemId with 400", async () => {
    const { deps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        id: QUOTE_ORDER_UUID,
        payment_mode: "for_quote_pending",
        payment_status: "unpaid",
        items_subtotal: null,
        deposit_required: null,
        amount_paid: 0,
        final_total: null,
        balance_due: null,
      }),
      items: [
        makeCustomItem({
          id: CUSTOM_ITEM_UUID,
          order_id: QUOTE_ORDER_UUID,
          unit_price_snapshot: null,
          is_for_quote: true,
        }),
        makeCustomItem({
          id: EXTRA_QUOTE_ITEM_UUID,
          order_id: QUOTE_ORDER_UUID,
          unit_price_snapshot: null,
          is_for_quote: true,
        }),
      ],
    });

    const foreignRes = await updateAdminOrderService(
      QUOTE_ORDER_UUID,
      {
        quotedItems: [{ orderItemId: "foreign-item-999", unitPrice: 1200 }],
      },
      deps
    );
    expect(foreignRes.ok).toBe(false);
    if (!foreignRes.ok) {
      expect(foreignRes.status).toBe(400);
    }

    const partialRes = await updateAdminOrderService(
      QUOTE_ORDER_UUID,
      {
        quotedItems: [{ orderItemId: CUSTOM_ITEM_UUID, unitPrice: 1500 }],
        depositRequired: 500,
      },
      deps
    );
    expect(partialRes.ok).toBe(true);
    if (partialRes.ok) {
      expect(partialRes.order.items_subtotal).toBeNull();
      expect(partialRes.order.final_total).toBeNull();
      expect(partialRes.order.balance_due).toBeNull();
      expect(partialRes.order.deposit_required).toBe(500);
    }
  });

  it("handles verify_deposit, mark_paid, request_reupload, and mark_unpaid accurately and rejects invalid payment states with 400", async () => {
    const { deps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        items_subtotal: 2000,
        deposit_required: 1000,
        amount_paid: 0,
        final_total: 2000,
        balance_due: 2000,
        payment_status: "pending_qr_verification",
      }),
      items: [makeCatalogItem(), makeCustomItem()],
    });

    const verifyRes = await updateAdminOrderService(
      ORDER_UUID,
      { paymentAction: "verify_deposit" },
      deps
    );
    expect(verifyRes.ok).toBe(true);
    if (verifyRes.ok) {
      expect(verifyRes.order.payment_status).toBe("deposit_verified");
      expect(verifyRes.order.amount_paid).toBe(1000);
      expect(verifyRes.order.balance_due).toBe(1000);
    }

    const reuploadRes = await updateAdminOrderService(
      ORDER_UUID,
      { paymentAction: "request_reupload" },
      deps
    );
    expect(reuploadRes.ok).toBe(true);
    if (reuploadRes.ok) {
      expect(reuploadRes.order.payment_status).toBe("reupload_requested");
    }

    const paidRes = await updateAdminOrderService(
      ORDER_UUID,
      { paymentAction: "mark_paid" },
      deps
    );
    expect(paidRes.ok).toBe(true);
    if (paidRes.ok) {
      expect(paidRes.order.payment_status).toBe("paid");
      expect(paidRes.order.amount_paid).toBe(2000);
      expect(paidRes.order.balance_due).toBe(0);
    }

    const unpaidRes = await updateAdminOrderService(
      ORDER_UUID,
      { paymentAction: "mark_unpaid" },
      deps
    );
    expect(unpaidRes.ok).toBe(true);
    if (unpaidRes.ok) {
      expect(unpaidRes.order.payment_status).toBe("unpaid");
      expect(unpaidRes.order.amount_paid).toBe(0);
      expect(unpaidRes.order.balance_due).toBe(2000);
    }

    const { deps: noDepositDeps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        deposit_required: null,
        items_subtotal: null,
        final_total: null,
        balance_due: null,
      }),
      items: [makeCustomItem({ is_for_quote: true, unit_price_snapshot: null })],
    });

    const badVerify = await updateAdminOrderService(
      ORDER_UUID,
      { paymentAction: "verify_deposit" },
      noDepositDeps
    );
    expect(badVerify.ok).toBe(false);
    if (!badVerify.ok) {
      expect(badVerify.status).toBe(400);
    }

    const badMarkPaid = await updateAdminOrderService(
      ORDER_UUID,
      { paymentAction: "mark_paid" },
      noDepositDeps
    );
    expect(badMarkPaid.ok).toBe(false);
    if (!badMarkPaid.ok) {
      expect(badMarkPaid.status).toBe(400);
    }
  });

  it("sets amount_paid = deposit_required on verify_deposit even after prior mark_paid or higher payment", async () => {
    const { deps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        items_subtotal: 2000,
        deposit_required: 1000,
        amount_paid: 2000,
        final_total: 2000,
        balance_due: 0,
        payment_status: "paid",
      }),
      items: [makeCatalogItem(), makeCustomItem()],
    });

    const result = await updateAdminOrderService(
      ORDER_UUID,
      {
        depositRequired: 750,
        paymentAction: "verify_deposit",
      },
      deps
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected ok result");
    }

    expect(result.order.payment_status).toBe("deposit_verified");
    expect(result.order.deposit_required).toBe(750);
    expect(result.order.amount_paid).toBe(750);
    expect(result.order.balance_due).toBe(1250);
  });

  it("downgrades payment_status from paid to deposit_verified (or unpaid) when adding seller_paid_lbc fee creates balance_due > 0", async () => {
    const { deps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        items_subtotal: 2000,
        deposit_required: 1000,
        amount_paid: 2000,
        final_total: 2000,
        balance_due: 0,
        payment_status: "paid",
        shipping_payer: "buyer_direct",
      }),
      items: [makeCatalogItem(), makeCustomItem()],
    });

    const lbcAdded = await updateAdminOrderService(
      ORDER_UUID,
      {
        shippingPayer: "seller_paid_lbc",
        deliveryFee: 250,
      },
      deps
    );

    expect(lbcAdded.ok).toBe(true);
    if (!lbcAdded.ok) {
      throw new Error("Expected ok result");
    }

    expect(lbcAdded.order.final_total).toBe(2250);
    expect(lbcAdded.order.amount_paid).toBe(2000);
    expect(lbcAdded.order.balance_due).toBe(250);
    expect(lbcAdded.order.payment_status).toBe("deposit_verified");

    const { deps: zeroPaidDeps } = createInMemoryUpdateDeps({
      order: makeBaseOrder({
        items_subtotal: 0,
        deposit_required: null,
        amount_paid: 0,
        final_total: 0,
        balance_due: 0,
        payment_status: "paid",
        shipping_payer: "buyer_direct",
      }),
      items: [makeCatalogItem({ unit_price_snapshot: 0 })],
    });

    const zeroPaidLbc = await updateAdminOrderService(
      ORDER_UUID,
      {
        shippingPayer: "seller_paid_lbc",
        deliveryFee: 250,
      },
      zeroPaidDeps
    );
    expect(zeroPaidLbc.ok).toBe(true);
    if (zeroPaidLbc.ok) {
      expect(zeroPaidLbc.order.balance_due).toBe(250);
      expect(zeroPaidLbc.order.payment_status).toBe("unpaid");
    }
  });
});

describe("Default Supabase deps UUID validation & private signed URLs", () => {
  beforeEach(() => {
    mockRequireAdminSession.mockReset();
    mockCreateAdminSupabaseClient.mockReset();
  });

  it("returns null (404) on invalid non-UUID order IDs without querying Supabase (prevents 22P02 500)", async () => {
    const fromSpy = vi.fn();
    const fakeSupabase = {
      from: fromSpy,
      storage: {
        from: vi.fn(),
      },
    } as unknown as Parameters<typeof createDefaultAdminOrdersDeps>[0];

    const deps = createDefaultAdminOrdersDeps(fakeSupabase);

    const detail = await getAdminOrderDetailService("not-a-uuid", deps);
    expect(detail).toBeNull();
    expect(fromSpy).not.toHaveBeenCalled();

    const updateRes = await updateAdminOrderService(
      "not-a-uuid",
      { status: "confirmed" },
      deps
    );
    expect(updateRes.ok).toBe(false);
    if (!updateRes.ok) {
      expect(updateRes.status).toBe(404);
    }
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("generates 600s signed URLs from order-uploads ONLY for non-empty receipt_image_path and reference_image_path", async () => {
    const createSignedUrlSpy = vi.fn(async (path: string, ttl: number) => ({
      data: { signedUrl: `https://signed.example.com/${path}?ttl=${ttl}` },
      error: null,
    }));
    const getPublicUrlSpy = vi.fn();

    const fakeSupabase = {
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () =>
              table === "orders"
                ? {
                    data: makeBaseOrder({
                      receipt_image_path: "receipts/2026-12/qr-receipt.jpg",
                    }),
                    error: null,
                  }
                : { data: null, error: null },
            order: async () => ({
              data: [
                makeCatalogItem({ reference_image_path: null }),
                makeCustomItem({
                  reference_image_path: "references/2026-12/sample-blade.jpg",
                }),
              ],
              error: null,
            }),
          }),
        }),
      }),
      storage: {
        from: (bucket: string) => {
          expect(bucket).toBe("order-uploads");
          return {
            createSignedUrl: createSignedUrlSpy,
            getPublicUrl: getPublicUrlSpy,
          };
        },
      },
    } as unknown as Parameters<typeof createDefaultAdminOrdersDeps>[0];

    const deps = createDefaultAdminOrdersDeps(fakeSupabase);
    const detail = await getAdminOrderDetailService(ORDER_UUID, deps);

    expect(detail).not.toBeNull();
    expect(getPublicUrlSpy).not.toHaveBeenCalled();
    expect(createSignedUrlSpy).toHaveBeenCalledTimes(2);
    expect(createSignedUrlSpy).toHaveBeenCalledWith(
      "receipts/2026-12/qr-receipt.jpg",
      600
    );
    expect(createSignedUrlSpy).toHaveBeenCalledWith(
      "references/2026-12/sample-blade.jpg",
      600
    );
    expect(detail?.receiptSignedUrl).toBe(
      "https://signed.example.com/receipts/2026-12/qr-receipt.jpg?ttl=600"
    );
    expect(detail?.itemReferenceSignedUrls).toEqual({
      [CUSTOM_ITEM_UUID]:
        "https://signed.example.com/references/2026-12/sample-blade.jpg?ttl=600",
    });
  });

  it("parses and matches Admin order queue filter chips accurately", () => {
    expect(parseAdminOrderFilter("pending_qr")).toBe("pending_qr");
    expect(parseAdminOrderFilter(undefined, "for_quote")).toBe("for_quote");
    expect(parseAdminOrderFilter("unknown_value")).toBe("all");

    expect(
      matchesAdminOrderFilter(
        {
          status: "new",
          payment_status: "unpaid",
          payment_mode: "for_quote_pending",
          items_subtotal: null,
        },
        "for_quote"
      )
    ).toBe(true);

    expect(
      matchesAdminOrderFilter(
        {
          status: "confirmed",
          payment_status: "pending_qr_verification",
          payment_mode: "qr_full",
          items_subtotal: 1200,
        },
        "pending_qr"
      )
    ).toBe(true);

    expect(
      matchesAdminOrderFilter(
        {
          status: "confirmed",
          payment_status: "deposit_verified",
          payment_mode: "qr_deposit_plus_cod",
          items_subtotal: 1200,
        },
        "crafting"
      )
    ).toBe(true);

    expect(
      matchesAdminOrderFilter(
        {
          status: "ready_for_pickup",
          payment_status: "paid",
          payment_mode: "cop_full",
          items_subtotal: 1200,
        },
        "ready_or_shipped"
      )
    ).toBe(true);
  });
});

describe("Authenticated Admin Orders API routes (/api/admin/orders & [id])", () => {
  beforeEach(() => {
    mockRequireAdminSession.mockReset();
    mockCreateAdminSupabaseClient.mockReset();
  });

  it("rejects unauthenticated or unauthorized requests on GET/PATCH admin order endpoints with 401/403", async () => {
    mockRequireAdminSession.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Kailangan mag-login bilang Admin.",
    });

    const listRes = await adminOrdersGet(
      new Request("http://localhost:3000/api/admin/orders?filter=pending_qr")
    );
    expect(listRes.status).toBe(401);

    const detailRes = await adminOrderDetailGet(
      new Request(`http://localhost:3000/api/admin/orders/${ORDER_UUID}`),
      { params: Promise.resolve({ id: ORDER_UUID }) }
    );
    expect(detailRes.status).toBe(401);

    mockRequireAdminSession.mockResolvedValue({
      ok: false,
      status: 403,
      error: "Walang pahintulot ang account na ito sa Admin.",
    });

    const patchRes = await adminOrderDetailPatch(
      new Request(`http://localhost:3000/api/admin/orders/${ORDER_UUID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "crafting" }),
      }),
      { params: Promise.resolve({ id: ORDER_UUID }) }
    );
    expect(patchRes.status).toBe(403);
  });

  it("returns 404 for invalid UUID on GET/PATCH /api/admin/orders/[id] when authenticated", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    mockRequireAdminSession.mockResolvedValue({
      ok: true,
      userId: "admin-1",
      email: "owner@shop.ph",
    });

    const fromSpy = vi.fn();
    mockCreateAdminSupabaseClient.mockReturnValue({
      from: fromSpy,
      storage: { from: vi.fn() },
    });

    const badIdGet = await adminOrderDetailGet(
      new Request("http://localhost:3000/api/admin/orders/bad-id"),
      { params: Promise.resolve({ id: "bad-id" }) }
    );
    expect(badIdGet.status).toBe(404);

    const badIdPatch = await adminOrderDetailPatch(
      new Request("http://localhost:3000/api/admin/orders/bad-id", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "confirmed" }),
      }),
      { params: Promise.resolve({ id: "bad-id" }) }
    );
    expect(badIdPatch.status).toBe(404);
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("lists orders filtered by status/filter when authenticated", async () => {
    const ordersRows = [makeBaseOrder(), makeBaseOrder({ id: QUOTE_ORDER_UUID, status: "new" })];
    const itemsRows = [
      { order_id: ORDER_UUID, quantity: 2, is_for_quote: false },
      { order_id: QUOTE_ORDER_UUID, quantity: 1, is_for_quote: true },
    ];

    const fakeSupabase = {
      from: (table: string) => {
        if (table === "orders") {
          const chain = {
            select: () => chain,
            eq: () => chain,
            in: () => chain,
            is: () => chain,
            neq: () => chain,
            order: async () => ({ data: ordersRows, error: null }),
          };
          return chain;
        }
        return {
          select: () => ({
            in: async () => ({ data: itemsRows, error: null }),
          }),
        };
      },
      storage: { from: vi.fn() },
    } as unknown as Parameters<typeof createDefaultAdminOrdersDeps>[0];

    const result = await listAdminOrdersService(
      "all",
      createDefaultAdminOrdersDeps(fakeSupabase)
    );

    expect(result).toHaveLength(2);
    expect(result[0]?.item_count).toBe(2);
    expect(result[1]?.has_quote_items).toBe(true);
  });
});

describe("OrderDetailManager UI (contact templates, quote editor, LBC fee, QR verification, modals)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders 1-tap Tawag + 3 Tagalog SMS templates, opens receipt modal, and submits LBC fee update via PATCH", async () => {
    const initialOrder = makeBaseOrder({
      id: QUOTE_ORDER_UUID,
      payment_mode: "for_quote_pending",
      payment_status: "pending_qr_verification",
      items_subtotal: null,
      deposit_required: null,
      amount_paid: 0,
      final_total: null,
      balance_due: null,
      status: "new",
    });

    const initialItems = [
      makeCatalogItem({
        order_id: QUOTE_ORDER_UUID,
        unit_price_snapshot: 500,
        quantity: 1,
        is_for_quote: false,
      }),
      makeCustomItem({
        order_id: QUOTE_ORDER_UUID,
        unit_price_snapshot: null,
        quantity: 1,
        is_for_quote: true,
      }),
    ];

    const updatedOrderAfterLbc = makeBaseOrder({
      id: QUOTE_ORDER_UUID,
      items_subtotal: 2000,
      amount_paid: 500,
      shipping_payer: "seller_paid_lbc",
      delivery_fee: 250,
      tracking_number: "LBC-998877",
      final_total: 2250,
      balance_due: 1750,
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          order: updatedOrderAfterLbc,
          items: initialItems,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      React.createElement(OrderDetailManager, {
        initialOrder,
        initialItems,
        receiptSignedUrl: "https://signed.example.com/receipt.jpg",
        itemReferenceSignedUrls: {
          [CUSTOM_ITEM_UUID]: "https://signed.example.com/sample.jpg",
        },
      })
    );

    const tawagLink = screen.getByRole("link", { name: /Tawag/i });
    expect(tawagLink.getAttribute("href")).toBe("tel:+639171234567");

    const smsQuote = screen.getByRole("link", { name: /I-send ang Quote/i });
    const smsLbc = screen.getByRole("link", { name: /I-send ang LBC Tracking/i });
    const smsReupload = screen.getByRole("link", {
      name: /Paki-send Ulit ng Receipt/i,
    });
    expect(smsQuote.getAttribute("href")).toMatch(/^sms:\+639171234567\?body=/);
    expect(smsLbc.getAttribute("href")).toMatch(/^sms:\+639171234567\?body=/);
    expect(smsReupload.getAttribute("href")).toMatch(
      /^sms:\+639171234567\?body=/
    );

    // Open receipt image modal
    fireEvent.click(screen.getByRole("button", { name: /Palakihin ang Receipt/i }));
    const modal = screen.getByRole("dialog");
    expect(within(modal).getByRole("img")).toBeTruthy();
    fireEvent.click(within(modal).getByRole("button", { name: /Isara/i }));
    expect(screen.queryByRole("dialog")).toBeNull();

    // Update LBC payer + fee + tracking number
    fireEvent.click(
      screen.getByLabelText(/Seller ang nagbayad sa LBC/i)
    );
    fireEvent.change(screen.getByLabelText(/LBC \/ Shipping Fee/i), {
      target: { value: "250" },
    });
    fireEvent.change(screen.getByLabelText(/LBC Tracking Number/i), {
      target: { value: "LBC-998877" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /I-save ang LBC at Tracking/i })
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        `/api/admin/orders/${QUOTE_ORDER_UUID}`,
        expect.objectContaining({
          method: "PATCH",
        })
      );
    });

    await waitFor(() => {
      expect(screen.getAllByText(/₱2,250/).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/₱1,750/).length).toBeGreaterThanOrEqual(1);
    });
  });

  it("uses step='0.01' and noValidate on forms so decimal LBC fees (185.50) submit cleanly without browser step='1' rejection", async () => {
    const initialOrder = makeBaseOrder({
      items_subtotal: 2000,
      amount_paid: 500,
      final_total: 2000,
      balance_due: 1500,
      shipping_payer: "buyer_direct",
    });
    const initialItems = [makeCatalogItem(), makeCustomItem()];
    const updatedOrder = {
      ...initialOrder,
      shipping_payer: "seller_paid_lbc" as const,
      delivery_fee: 185.5,
      final_total: 2185.5,
      balance_due: 1685.5,
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ order: updatedOrder, items: initialItems }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      React.createElement(OrderDetailManager, {
        initialOrder,
        initialItems,
        receiptSignedUrl: null,
        itemReferenceSignedUrls: {},
      })
    );

    const feeInput = screen.getByLabelText(
      /LBC \/ Shipping Fee/i
    ) as HTMLInputElement;
    expect(feeInput.getAttribute("step")).toBe("0.01");

    const quotePriceInput = screen.getByLabelText(
      /Presyo Bawat Piraso \(₱\)/i
    ) as HTMLInputElement;
    expect(quotePriceInput.getAttribute("step")).toBe("0.01");

    const depositField = screen.getByLabelText(
      /Kailangang Downpayment \(₱\)/i
    ) as HTMLInputElement;
    expect(depositField.getAttribute("step")).toBe("0.01");

    const shippingForm = feeInput.closest("form");
    const quoteForm = quotePriceInput.closest("form");
    const statusForm = screen.getByLabelText(/^Status ng Order$/i).closest("form");
    expect(shippingForm?.hasAttribute("novalidate")).toBe(true);
    expect(quoteForm?.hasAttribute("novalidate")).toBe(true);
    expect(statusForm?.hasAttribute("novalidate")).toBe(true);

    fireEvent.click(screen.getByLabelText(/Seller ang nagbayad sa LBC/i));
    fireEvent.change(feeInput, { target: { value: "185.50" } });
    fireEvent.click(
      screen.getByRole("button", { name: /I-save ang LBC at Tracking/i })
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        `/api/admin/orders/${ORDER_UUID}`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({
            shippingPayer: "seller_paid_lbc",
            deliveryFee: 185.5,
            trackingNumber: null,
          }),
        })
      );
    });

    // Negative fee triggers inline Tagalog error (no native tooltip block via noValidate)
    fireEvent.change(feeInput, { target: { value: "-25" } });
    fireEvent.click(
      screen.getByRole("button", { name: /I-save ang LBC at Tracking/i })
    );
    expect(
      screen.getByText(/Maglagay ng tamang halaga \(₱0 o pataas\) para sa LBC/i)
    ).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("renders Quote Editor, QR verification buttons, Status/Note form, and Sample Photo modal cleanly", async () => {
    const initialOrder = makeBaseOrder({
      id: QUOTE_ORDER_UUID,
      payment_mode: "for_quote_pending",
      payment_status: "pending_qr_verification",
      items_subtotal: null,
      deposit_required: null,
      amount_paid: 0,
      final_total: null,
      balance_due: null,
      status: "new",
    });

    const initialItems = [
      makeCustomItem({
        order_id: QUOTE_ORDER_UUID,
        unit_price_snapshot: null,
        quantity: 1,
        is_for_quote: true,
      }),
    ];

    const quotedOrder = makeBaseOrder({
      id: QUOTE_ORDER_UUID,
      payment_mode: "for_quote_pending",
      payment_status: "pending_qr_verification",
      items_subtotal: 1500,
      deposit_required: 750,
      amount_paid: 0,
      final_total: 1500,
      balance_due: 1500,
      status: "new",
    });

    const quotedItems = [
      makeCustomItem({
        order_id: QUOTE_ORDER_UUID,
        unit_price_snapshot: 1500,
        quantity: 1,
        is_for_quote: false,
      }),
    ];

    const verifiedOrder = {
      ...quotedOrder,
      payment_status: "deposit_verified" as const,
      amount_paid: 750,
      balance_due: 750,
    };

    const statusUpdatedOrder = {
      ...verifiedOrder,
      status: "crafting" as const,
      seller_note: "Sinisimulan na ang panday ngayon.",
    };

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ order: quotedOrder, items: quotedItems }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ order: verifiedOrder, items: quotedItems }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ order: statusUpdatedOrder, items: quotedItems }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(
      React.createElement(OrderDetailManager, {
        initialOrder,
        initialItems,
        receiptSignedUrl: null,
        itemReferenceSignedUrls: {
          [CUSTOM_ITEM_UUID]: "https://signed.example.com/sample.jpg",
        },
      })
    );

    // Sample photo modal opens and closes cleanly
    fireEvent.click(
      screen.getByRole("button", { name: /Tingnan ang Sample Photo/i })
    );
    const sampleDialog = screen.getByRole("dialog");
    expect(within(sampleDialog).getByRole("img").getAttribute("src")).toBe(
      "https://signed.example.com/sample.jpg"
    );
    fireEvent.click(within(sampleDialog).getByRole("button", { name: /Isara/i }));
    expect(screen.queryByRole("dialog")).toBeNull();

    // Save quote + deposit
    fireEvent.change(
      screen.getByLabelText(/Presyo Bawat Piraso \(₱\)/i),
      { target: { value: "1500" } }
    );
    fireEvent.change(
      screen.getByLabelText(/Kailangang Downpayment \(₱\)/i),
      { target: { value: "750" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /I-save ang Quote/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Na-save na ang quote/i)).toBeTruthy();
    });

    // Verify deposit button
    fireEvent.click(
      screen.getByRole("button", { name: /Kumpirmahin ang Downpayment/i })
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByText(/Verified ang Downpayment/i)).toBeTruthy();
    });

    // Save status + seller note
    fireEvent.change(screen.getByLabelText(/^Status ng Order$/i), {
      target: { value: "crafting" },
    });
    fireEvent.change(screen.getByLabelText(/Note ng Seller/i), {
      target: { value: "Sinisimulan na ang panday ngayon." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /I-save ang Status at Note/i })
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(3);
      expect(
        screen.getByText(/Na-save na ang status ng order at note ng seller/i)
      ).toBeTruthy();
    });
  });

  it("OrderDetailManager labels pickup_note as LBC Branch (COP), exposes LBC COP SMS/copy templates, and avoids workshop/₱0-pickup wording", async () => {
    const copOrder = makeBaseOrder({
      fulfillment_method: "cop",
      delivery_address: null,
      pickup_note: "LBC SM Calamba",
      payment_mode: "cop_full",
      payment_status: "unpaid",
      shipping_payer: "buyer_direct",
      delivery_fee: 195,
      tracking_number: "LBC-COP-5544",
      items_subtotal: 1450,
      deposit_required: null,
      amount_paid: 0,
      final_total: 1450,
      balance_due: 1450,
    });

    const writeTextMock = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    render(
      React.createElement(OrderDetailManager, {
        initialOrder: copOrder,
        initialItems: [makeCatalogItem()],
        receiptSignedUrl: null,
        itemReferenceSignedUrls: {},
      })
    );

    expect(screen.queryByText(/Pickup Note \(COP\)/i)).toBeNull();
    expect(screen.queryByText(/workshop/i)).toBeNull();
    expect(screen.queryByText(/nagpabago siya sa LBC padala/i)).toBeNull();
    expect(screen.queryByText(/₱0 \(Pick-?up\)/i)).toBeNull();

    expect(screen.getByText(/^LBC Branch \(COP\)$/i)).toBeTruthy();
    expect(screen.getAllByText(/LBC SM Calamba/i).length).toBeGreaterThanOrEqual(
      1
    );

    const smsLbcLink = screen.getByRole("link", {
      name: /I-send ang LBC Tracking/i,
    });
    const decodedSms = decodeURIComponent(
      smsLbcLink.getAttribute("href") ?? ""
    );
    expect(decodedSms).toMatch(/LBC Cash on Pickup/i);
    expect(decodedSms).toMatch(/LBC SM Calamba/i);

    const copNoticeLink = screen.getByRole("link", {
      name: /I-send ang LBC COP Branch Notice/i,
    });
    const decodedCopNotice = decodeURIComponent(
      copNoticeLink.getAttribute("href") ?? ""
    );
    expect(decodedCopNotice).toMatch(/LBC Branch \(COP\)/i);
    expect(decodedCopNotice).toMatch(/LBC SM Calamba/i);
    expect(decodedCopNotice).toMatch(/LBC-COP-5544/i);

    const copyBtn = screen.getByRole("button", {
      name: /Kopyahin ang Update Message/i,
    });
    fireEvent.click(copyBtn);
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        expect.stringContaining("LBC SM Calamba")
      );
    });
  });

  it("keeps LBC SMS and COP branch templates mutually consistent on live unsaved edits and shows Tagalog error + fallback textarea on clipboard failure", async () => {
    const copOrder = makeBaseOrder({
      fulfillment_method: "cop",
      delivery_address: null,
      pickup_note: "LBC SM Calamba",
      payment_mode: "qr_deposit_plus_cop",
      payment_status: "deposit_verified",
      receipt_image_path: null,
      shipping_payer: "buyer_direct",
      delivery_fee: 195,
      tracking_number: "LBC-OLD-111",
      items_subtotal: 1500,
      deposit_required: 500,
      amount_paid: 500,
      final_total: 1500,
      balance_due: 1000,
    });

    const failingWriteText = vi
      .fn()
      .mockRejectedValue(new Error("Clipboard permission denied"));
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: failingWriteText },
    });

    const { unmount } = render(
      React.createElement(OrderDetailManager, {
        initialOrder: copOrder,
        initialItems: [makeCatalogItem()],
        receiptSignedUrl: null,
        itemReferenceSignedUrls: {},
      })
    );

    // Edit shippingPayer -> seller_paid_lbc, fee -> 250, tracking -> LBC-NEW-999 BEFORE saving
    fireEvent.click(screen.getByLabelText(/Seller ang nagbayad sa LBC/i));
    fireEvent.change(screen.getByLabelText(/LBC \/ Shipping Fee/i), {
      target: { value: "250" },
    });
    fireEvent.change(screen.getByLabelText(/LBC Tracking Number/i), {
      target: { value: "LBC-NEW-999" },
    });

    // Both SMS templates reflect live tracking, live fee, live seller_paid_lbc wording, and live recalculated balance (1500 + 250 - 500 = 1250)
    const smsLbcHref = decodeURIComponent(
      screen
        .getByRole("link", { name: /I-send ang LBC Tracking/i })
        .getAttribute("href") ?? ""
    );
    expect(smsLbcHref).toContain("LBC Tracking: LBC-NEW-999");
    expect(smsLbcHref).not.toContain("LBC-OLD-111");
    expect(smsLbcHref).toContain("LBC Fee: ₱250 (kasama sa balanse)");
    expect(smsLbcHref).toContain("Natitirang balanse: ₱1,250");

    const smsCopHref = decodeURIComponent(
      screen
        .getByRole("link", { name: /I-send ang LBC COP Branch Notice/i })
        .getAttribute("href") ?? ""
    );
    expect(smsCopHref).toContain("LBC Tracking: LBC-NEW-999");
    expect(smsCopHref).not.toContain("LBC-OLD-111");
    expect(smsCopHref).toContain("LBC Fee: ₱250 (kasama sa balanse)");
    expect(smsCopHref).toContain("Balanse pag-claim: ₱1,250");

    // Clicking copy when clipboard rejects surfaces role="alert" + read-only fallback textarea with live message
    fireEvent.click(
      screen.getByRole("button", { name: /Kopyahin ang Update Message/i })
    );

    const alertBox = await screen.findByRole("alert");
    expect(alertBox.textContent).toMatch(/Hindi awtomatikong nakopya/i);
    expect(screen.queryByText("Nakopya na!")).toBeNull();
    const fallbackTextarea = screen.getByLabelText(
      /Mensahe ng update na puwedeng kopyahin/i
    ) as HTMLTextAreaElement;
    expect(fallbackTextarea.readOnly).toBe(true);
    expect(fallbackTextarea.value).toContain("LBC Tracking: LBC-NEW-999");
    expect(fallbackTextarea.value).toContain("Natitirang balanse: ₱1,250");

    unmount();

    // Also test unavailable navigator.clipboard (undefined)
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });

    render(
      React.createElement(OrderDetailManager, {
        initialOrder: copOrder,
        initialItems: [makeCatalogItem()],
        receiptSignedUrl: null,
        itemReferenceSignedUrls: {},
      })
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Kopyahin ang Update Message/i })
    );

    const unavailableAlert = await screen.findByRole("alert");
    expect(unavailableAlert.textContent).toMatch(/Hindi awtomatikong nakopya/i);
    const unavailableTextarea = screen.getByLabelText(
      /Mensahe ng update na puwedeng kopyahin/i
    ) as HTMLTextAreaElement;
    expect(unavailableTextarea.value).toContain("LBC Tracking: LBC-OLD-111");
  });

  it("disables verify_deposit when deposit_required is null, decouples verify_deposit from unsaved depositInput, and shows signed-URL fallback copy", async () => {
    // Part 1: deposit_required is null + receipt_image_path set + receiptSignedUrl null
    const nullDepositOrder = makeBaseOrder({
      deposit_required: null,
      receipt_image_path: "receipts/2026-12/qr-receipt.jpg",
    });

    const { unmount } = render(
      React.createElement(OrderDetailManager, {
        initialOrder: nullDepositOrder,
        initialItems: [makeCustomItem()],
        receiptSignedUrl: null,
        itemReferenceSignedUrls: {},
      })
    );

    expect(
      screen.getByText(
        /May naka-upload na receipt, ngunit hindi ma-load ang preview link ngayon/i
      )
    ).toBeTruthy();
    expect(
      screen.queryByText(/Walang naka-upload na screenshot ng QR receipt/i)
    ).toBeNull();

    const verifyBtnDisabled = screen.getByRole("button", {
      name: /Kumpirmahin ang Downpayment/i,
    }) as HTMLButtonElement;
    expect(verifyBtnDisabled.disabled).toBe(true);

    // Typing unsaved depositInput must NOT enable verify_deposit
    fireEvent.change(screen.getByLabelText(/Kailangang Downpayment \(₱\)/i), {
      target: { value: "900" },
    });
    expect(verifyBtnDisabled.disabled).toBe(true);
    unmount();

    // Part 2: saved deposit_required = 500, user edits depositInput to 999 without saving -> verify_deposit sends only paymentAction
    const savedDepositOrder = makeBaseOrder({
      deposit_required: 500,
      amount_paid: 0,
      balance_due: 2000,
    });
    const verifiedResultOrder = makeBaseOrder({
      deposit_required: 500,
      amount_paid: 500,
      balance_due: 1500,
      payment_status: "deposit_verified",
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          order: verifiedResultOrder,
          items: [makeCustomItem()],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      React.createElement(OrderDetailManager, {
        initialOrder: savedDepositOrder,
        initialItems: [makeCustomItem()],
        receiptSignedUrl: null,
        itemReferenceSignedUrls: {},
      })
    );

    fireEvent.change(screen.getByLabelText(/Kailangang Downpayment \(₱\)/i), {
      target: { value: "999" },
    });

    const verifyBtnEnabled = screen.getByRole("button", {
      name: /Kumpirmahin ang Downpayment/i,
    }) as HTMLButtonElement;
    expect(verifyBtnEnabled.disabled).toBe(false);
    fireEvent.click(verifyBtnEnabled);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        `/api/admin/orders/${ORDER_UUID}`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ paymentAction: "verify_deposit" }),
        })
      );
    });
  });

  it("renders AdminOrdersPage with all 8 Tagalog filter chips and graceful unconfigured Supabase state", async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    mockRequireAdminSession.mockResolvedValue({
      ok: true,
      userId: "admin-1",
      email: "owner@shop.ph",
    });

    try {
      const pageElement = await AdminOrdersPage({
        searchParams: Promise.resolve({ filter: "pending_qr" }),
      });
      render(pageElement);

      expect(
        screen.getByText(/Hindi pa naka-setup ang Supabase Admin Connection/i)
      ).toBeTruthy();

      const nav = screen.getByRole("navigation", {
        name: /Salain ang Mga Order/i,
      });
      for (const chipLabel of [
        "Lahat",
        "Bago",
        "For Quote",
        "Pending QR",
        "Ginagawa",
        "Ready / Ipinadala",
        "Kumpleto",
        "Kinansela",
      ]) {
        expect(within(nav).getByRole("link", { name: chipLabel })).toBeTruthy();
      }
    } finally {
      if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    }
  });

  it("renders AdminOrdersPage with LBC Branch (COP) label on COP orders when Supabase is configured", async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    mockRequireAdminSession.mockResolvedValue({
      ok: true,
      userId: "admin-1",
      email: "owner@shop.ph",
    });

    const copOrder = makeBaseOrder({
      fulfillment_method: "cop",
      delivery_address: null,
      pickup_note: "LBC Davao Bajada",
      payment_mode: "cop_full",
      payment_status: "unpaid",
    });
    const itemsRows = [
      { order_id: ORDER_UUID, quantity: 1, is_for_quote: false },
    ];

    mockCreateAdminSupabaseClient.mockReturnValue({
      from: (table: string) => {
        if (table === "orders") {
          const chain = {
            select: () => chain,
            eq: () => chain,
            in: () => chain,
            is: () => chain,
            neq: () => chain,
            order: async () => ({ data: [copOrder], error: null }),
          };
          return chain;
        }
        return {
          select: () => ({
            in: async () => ({ data: itemsRows, error: null }),
          }),
        };
      },
      storage: { from: vi.fn() },
    });

    try {
      const pageElement = await AdminOrdersPage({
        searchParams: Promise.resolve({}),
      });
      render(pageElement);

      expect(screen.getByText(/LBC Cash on Pickup \(LBC Branch\)/i)).toBeTruthy();
      expect(screen.getByText(/LBC Branch \(COP\): LBC Davao Bajada/i)).toBeTruthy();
    } finally {
      if (prevUrl !== undefined) {
        process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      } else {
        delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      }
      if (prevKey !== undefined) {
        process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
      } else {
        delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      }
    }
  });
});
