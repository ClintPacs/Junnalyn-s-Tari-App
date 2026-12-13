import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDefaultOrderDeps,
  createOrderService,
  filterValidUuids,
  type CreateOrderDeps,
} from "@/lib/orders/create-order";
import {
  buildFallbackFromEmail,
  buildNewOrderEmailContent,
  sendNewOrderEmail,
} from "@/lib/email/resend";
import { POST as ordersPost } from "@/app/api/orders/route";
import type {
  CustomTariOption,
  Order,
  OrderItem,
  Product,
  StoreSettings,
} from "@/types/store";
import type { CreateOrderPayload } from "@/lib/domain/validation";

const BASE_SETTINGS: StoreSettings = {
  id: 1,
  store_name: "Mollaneda Tari",
  tagline: "Matibay na Pre-Cut Blade, Garol, Tari, at Custom Pagawa",
  logo_path: "/images/mollaneda-tari-logo.jpg",
  banner_path: null,
  messenger_url: "https://www.facebook.com/lyn.mollaneda.1",
  sms_number: "09325744332",
  sms_number_secondary: "09162983019",
  pickup_address: "",
  pickup_hours: "8:00 AM - 6:00 PM",
  pickup_instructions: "Ilagay ang eksaktong LBC Branch para sa Cash on Pickup.",
  lbc_checkout_note: "Parehong LBC ang COD at COP. Hindi pa kasama ang LBC shipping fee sa total.",
  compliance_notice: "Paalala sa legalidad.",
  custom_tari_enabled: true,
  custom_tari_base_price: 1200,
  custom_tari_lead_time: "3-5 araw",
  custom_tari_quote_only: false,
  deposit_option_enabled: true,
  deposit_required_for_custom: false,
  deposit_percent: 50,
  owner_alert_email: "owner@example.com",
  updated_at: "2026-12-13T00:00:00Z",
};

const GAROL_PRODUCT: Product = {
  id: "10000000-0000-4000-8000-000000000101",
  slug: "semi-finish-garol",
  title: 'Semi-Finish Garol 2.75" Spring Steel',
  category: "garol",
  finish_stage: "Semi-Finish",
  steel_type: "Spring Steel",
  length: '2.75"',
  curve_style: "Double Slasher",
  ring_setup: "May Ring",
  unit_price: 500,
  in_stock: true,
  stock_note: null,
  description: "Matibay na garol",
  images: [],
  is_archived: false,
  created_at: "2026-12-13T00:00:00Z",
};

const SOLD_OUT_PRODUCT: Product = {
  id: "10000000-0000-4000-8000-000000000104",
  slug: "sold-out-tari",
  title: 'Ready-Made Tari 2.5" Straight Blade (Molye)',
  category: "tari",
  finish_stage: "Finish",
  steel_type: "Molye",
  length: '2.5"',
  curve_style: "Straight",
  ring_setup: "May Ring",
  unit_price: 1350,
  in_stock: false,
  stock_note: "Sold Out muna",
  description: "Sold out",
  images: [],
  is_archived: false,
  created_at: "2026-12-13T00:00:00Z",
};

const CUSTOM_OPTIONS: CustomTariOption[] = [
  {
    id: "20000000-0000-4000-8000-000000000003",
    group_key: "curve",
    label: "Double Slasher",
    price_delta: 200,
    is_active: true,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000014",
    group_key: "length",
    label: '3.0"',
    price_delta: 0,
    is_active: true,
    sort_order: 2,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000023",
    group_key: "steel",
    label: "Japanese Steel",
    price_delta: 350,
    is_active: true,
    sort_order: 3,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000032",
    group_key: "ring",
    label: "May Ring — Standard Size",
    price_delta: 0,
    is_active: true,
    sort_order: 4,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000042",
    group_key: "finish",
    label: "Finish / Handa na sa Laban",
    price_delta: 250,
    is_active: true,
    sort_order: 5,
    created_at: "2026-12-13T00:00:00Z",
  },
];

const ACTIVE_FOUR_OPTIONS = CUSTOM_OPTIONS.slice(0, 4);
const LEGACY_FINISH_OPTION = CUSTOM_OPTIONS[4];

function createMockDeps(overrides: Partial<CreateOrderDeps> = {}): CreateOrderDeps {
  const products = [GAROL_PRODUCT, SOLD_OUT_PRODUCT];
  return {
    getStoreSettings: async () => BASE_SETTINGS,
    getProductsByIds: async (ids) => products.filter((p) => ids.includes(p.id)),
    getActiveCustomTariOptions: async () =>
      CUSTOM_OPTIONS.filter((opt) => opt.is_active),
    getCustomTariOptionsByIds: async (ids) =>
      CUSTOM_OPTIONS.filter((opt) => opt.is_active && ids.includes(opt.id)),
    getIgnoredFinishOptionIds: async (ids) =>
      CUSTOM_OPTIONS.filter(
        (opt) => opt.group_key === "finish" && ids.includes(opt.id)
      ).map((opt) => opt.id),
    insertOrderWithItems: async ({ order, items }) => {
      const savedOrder: Order = {
        id: "ord-0001",
        created_at: "2026-12-13T01:00:00Z",
        updated_at: "2026-12-13T01:00:00Z",
        ...order,
      };
      const savedItems: OrderItem[] = items.map((item, idx) => ({
        id: `item-${idx + 1}`,
        order_id: savedOrder.id,
        created_at: "2026-12-13T01:00:00Z",
        ...item,
      }));
      return { order: savedOrder, items: savedItems };
    },
    sendEmail: async () => ({ sent: true }),
    ...overrides,
  };
}

describe("createOrderService", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("recomputes authoritative catalog prices from DB rows (ignoring tampered client fields) and normalizes PH phone", async () => {
    const tamperedPayload = {
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "+63 917-123-4567",
      buyerMessenger: "Ramon Cruz",
      fulfillmentMethod: "cod",
      deliveryAddress: "Brgy. San Isidro, Lipa City, Batangas",
      requestedPaymentChoice: "cash",
      items: [
        {
          itemType: "catalog",
          productId: GAROL_PRODUCT.id,
          quantity: 3,
          unitPrice: 1, // tampered client field must be ignored
        },
      ],
    } as unknown as CreateOrderPayload;

    const result = await createOrderService(tamperedPayload, createMockDeps());

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.status).toBe(201);
      expect(result.order.buyer_phone).toBe("09171234567");
      expect(result.order.buyer_phone_last4).toBe("4567");
      expect(result.order.items_subtotal).toBe(1500);
      expect(result.order.final_total).toBe(1500);
      expect(result.order.balance_due).toBe(1500);
      expect(result.order.payment_mode).toBe("cod_full");
      expect(result.order.payment_status).toBe("unpaid");
      expect(result.items[0].unit_price_snapshot).toBe(500);
      expect(result.order.order_code).toMatch(/^GG-\d{4}-[A-Z0-9]{4}$/);
    }
  });

  it("rejects in_stock: false catalog items with 409 and a Tagalog message containing the product title", async () => {
    const payload: CreateOrderPayload = {
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09171234567",
      fulfillmentMethod: "cop",
      pickupNote: "LBC SM Calamba",
      requestedPaymentChoice: "cash",
      items: [{ itemType: "catalog", productId: SOLD_OUT_PRODUCT.id, quantity: 1 }],
    };

    const result = await createOrderService(payload, createMockDeps());

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(409);
      expect(result.error).toContain(SOLD_OUT_PRODUCT.title);
      expect(result.error).toMatch(/sold out/i);
    }
  });

  it("forces for_quote_pending with null totals and unpaid status on mixed cart with a For Quote custom tari even if client requested qr_full", async () => {
    const payload: CreateOrderPayload = {
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09171234567",
      fulfillmentMethod: "cod",
      deliveryAddress: "San Pablo City, Laguna",
      requestedPaymentChoice: "qr_full",
      items: [
        { itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 },
        {
          itemType: "custom_tari",
          quantity: 1,
          optionIds: [CUSTOM_OPTIONS[0].id],
          specsSnapshot: {
            curve: "Double Slasher",
            length: '3.0"',
            steel: "Molye",
            ring: "May Ring",
            finish: "Finish",
            notes: "Extra curve request",
          },
          isForQuote: true,
        },
      ],
    };

    const result = await createOrderService(payload, createMockDeps());

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.status).toBe(201);
      expect(result.order.payment_mode).toBe("for_quote_pending");
      expect(result.order.payment_status).toBe("unpaid");
      expect(result.order.items_subtotal).toBeNull();
      expect(result.order.deposit_required).toBeNull();
      expect(result.order.final_total).toBeNull();
      expect(result.order.balance_due).toBeNull();
      expect(result.items[1].is_for_quote).toBe(true);
      expect(result.items[1].unit_price_snapshot).toBeNull();
    }
  });

  it("persists deposit_required: 875, balance_due: 1875, and pending_qr_verification on mixed fixed cart (₱1,000 garol + ₱1,750 Finish Garol custom tari, ignoring legacy finish +250 delta)", async () => {
    // Custom tari: base 1200 + 200 (curve) + 350 (steel) = 1750 (finish +250 ignored!)
    const payload: CreateOrderPayload = {
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09171234567",
      fulfillmentMethod: "cod",
      deliveryAddress: "Brgy. San Jose, Batangas",
      requestedPaymentChoice: "qr_deposit",
      qrCodeLabel: "GCash",
      receiptImagePath: "receipts/2026-12/test-receipt.jpg",
      items: [
        { itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 2 },
        {
          itemType: "custom_tari",
          quantity: 1,
          optionIds: CUSTOM_OPTIONS.map((o) => o.id),
          specsSnapshot: {
            curve: "Double Slasher",
            length: '3.0"',
            steel: "Japanese Steel",
            ring: "May Ring",
            finish: "Semi-Finish",
          },
          isForQuote: false,
        },
      ],
    };

    const result = await createOrderService(payload, createMockDeps());

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.status).toBe(201);
      expect(result.order.payment_mode).toBe("qr_deposit_plus_cod");
      expect(result.order.payment_status).toBe("pending_qr_verification");
      expect(result.order.items_subtotal).toBe(2750);
      expect(result.order.deposit_required).toBe(875);
      expect(result.order.balance_due).toBe(1875);
      expect(result.order.final_total).toBe(2750);
      expect(result.order.amount_paid).toBe(0);
      expect(result.items[1].unit_price_snapshot).toBe(1750);
      expect(result.items[1].custom_specs_json?.finish).toBe("Finish Garol");
    }
  });

  it("rejects cash payment in Tagalog when deposit_required_for_custom = true and cart has fixed custom tari", async () => {
    const payload: CreateOrderPayload = {
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09171234567",
      fulfillmentMethod: "cod",
      deliveryAddress: "Brgy. San Jose, Batangas",
      requestedPaymentChoice: "cash",
      items: [
        {
          itemType: "custom_tari",
          quantity: 1,
          optionIds: CUSTOM_OPTIONS.map((o) => o.id),
          isForQuote: false,
        },
      ],
    };

    const result = await createOrderService(
      payload,
      createMockDeps({
        getStoreSettings: async () => ({
          ...BASE_SETTINGS,
          deposit_required_for_custom: true,
        }),
      })
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.error).toMatch(/downpayment/i);
    }
  });

  it("requires receiptImagePath OR paymentReference for qr_full and qr_deposit, rejecting blank QR submissions with 400 in Tagalog", async () => {
    const baseQrDeposit: CreateOrderPayload = {
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09171234567",
      fulfillmentMethod: "cod",
      deliveryAddress: "Brgy. San Jose, Batangas",
      requestedPaymentChoice: "qr_deposit",
      qrCodeLabel: "GCash",
      receiptImagePath: "   ",
      paymentReference: "",
      items: [
        {
          itemType: "custom_tari",
          quantity: 1,
          optionIds: CUSTOM_OPTIONS.map((o) => o.id),
          isForQuote: false,
        },
      ],
    };

    const blankDeposit = await createOrderService(baseQrDeposit, createMockDeps());
    expect(blankDeposit.ok).toBe(false);
    if (!blankDeposit.ok) {
      expect(blankDeposit.status).toBe(400);
      expect(blankDeposit.error).toMatch(/receipt|reference/i);
    }

    const blankFull = await createOrderService(
      {
        ...baseQrDeposit,
        requestedPaymentChoice: "qr_full",
        items: [{ itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 }],
      },
      createMockDeps()
    );
    expect(blankFull.ok).toBe(false);
    if (!blankFull.ok) {
      expect(blankFull.status).toBe(400);
      expect(blankFull.error).toMatch(/receipt|reference/i);
    }

    const refOnly = await createOrderService(
      {
        ...baseQrDeposit,
        receiptImagePath: null,
        paymentReference: "GCASH-REF-9911",
      },
      createMockDeps()
    );
    expect(refOnly.ok).toBe(true);
    if (refOnly.ok) {
      expect(refOnly.status).toBe(201);
      expect(refOnly.order.payment_status).toBe("pending_qr_verification");
    }

    const receiptOnly = await createOrderService(
      {
        ...baseQrDeposit,
        requestedPaymentChoice: "qr_full",
        receiptImagePath: "receipts/2026-12/qr.png",
        paymentReference: null,
        items: [{ itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 }],
      },
      createMockDeps()
    );
    expect(receiptOnly.ok).toBe(true);
    if (receiptOnly.ok) {
      expect(receiptOnly.status).toBe(201);
      expect(receiptOnly.order.payment_status).toBe("pending_qr_verification");
    }
  });

  it("still returns 201 and emailSent: false when deps.sendEmail rejects with an error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const payload: CreateOrderPayload = {
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09171234567",
      fulfillmentMethod: "cop",
      pickupNote: "LBC SM Calamba",
      requestedPaymentChoice: "cash",
      items: [{ itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 }],
    };

    const result = await createOrderService(
      payload,
      createMockDeps({
        sendEmail: async () => {
          throw new Error("Resend down");
        },
      })
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.status).toBe(201);
      expect(result.emailSent).toBe(false);
      expect(result.order.order_code).toMatch(/^GG-\d{4}-[A-Z0-9]{4}$/);
    }
    expect(warnSpy).toHaveBeenCalled();
  });

  it("retries order_code generation on unique collision up to 3 times", async () => {
    let attempts = 0;
    const payload: CreateOrderPayload = {
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09171234567",
      fulfillmentMethod: "cop",
      pickupNote: "LBC SM Calamba",
      requestedPaymentChoice: "cash",
      items: [{ itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 }],
    };

    const result = await createOrderService(
      payload,
      createMockDeps({
        insertOrderWithItems: async ({ order, items }) => {
          attempts++;
          if (attempts < 3) {
            const err = new Error("duplicate key value violates unique constraint") as Error & {
              code?: string;
            };
            err.code = "23505";
            throw err;
          }
          return {
            order: {
              id: "ord-retry",
              created_at: "2026-12-13T01:00:00Z",
              updated_at: "2026-12-13T01:00:00Z",
              ...order,
            },
            items: items.map((item, idx) => ({
              id: `item-${idx}`,
              order_id: "ord-retry",
              created_at: "2026-12-13T01:00:00Z",
              ...item,
            })),
          };
        },
      })
    );

    expect(attempts).toBe(3);
    expect(result.ok).toBe(true);
  });

  it("sendNewOrderEmail returns { sent: false } without throwing when RESEND_API_KEY is missing", async () => {
    delete process.env.RESEND_API_KEY;
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const order: Order = {
      id: "ord-1",
      order_code: "GG-2612-AB34",
      buyer_name: '<script>alert("xss")</script>',
      buyer_phone: "09171234567",
      buyer_phone_last4: "4567",
      buyer_messenger: null,
      fulfillment_method: "cop",
      delivery_address: null,
      pickup_note: "Mamaya 3pm",
      shipping_payer: "buyer_direct",
      delivery_fee: null,
      tracking_number: null,
      payment_mode: "cop_full",
      payment_status: "unpaid",
      qr_code_label: null,
      receipt_image_path: null,
      payment_reference: null,
      items_subtotal: 500,
      deposit_required: null,
      amount_paid: 0,
      final_total: 500,
      balance_due: 500,
      status: "new",
      seller_note: null,
      created_at: "2026-12-13T01:00:00Z",
      updated_at: "2026-12-13T01:00:00Z",
    };

    const items: OrderItem[] = [
      {
        id: "item-1",
        order_id: "ord-1",
        item_type: "catalog",
        product_id: GAROL_PRODUCT.id,
        title_snapshot: GAROL_PRODUCT.title,
        unit_price_snapshot: 500,
        quantity: 1,
        custom_specs_json: null,
        reference_image_path: null,
        is_for_quote: false,
        created_at: "2026-12-13T01:00:00Z",
      },
    ];

    const res = await sendNewOrderEmail(order, items, BASE_SETTINGS);
    expect(res.sent).toBe(false);
    expect(res.error).toBeTruthy();
    expect(warnSpy).toHaveBeenCalled();
  });

  it("rejects missing or archived catalog products with 400 and duplicate custom option group_key with 400", async () => {
    const missingRes = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09171234567",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "cash",
        items: [{ itemType: "catalog", productId: "non-existent-id", quantity: 1 }],
      },
      createMockDeps()
    );
    expect(missingRes.ok).toBe(false);
    if (!missingRes.ok) {
      expect(missingRes.status).toBe(400);
    }

    const archivedProduct: Product = { ...GAROL_PRODUCT, is_archived: true };
    const archivedRes = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09171234567",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "cash",
        items: [{ itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 }],
      },
      createMockDeps({
        getProductsByIds: async () => [archivedProduct],
      })
    );
    expect(archivedRes.ok).toBe(false);
    if (!archivedRes.ok) {
      expect(archivedRes.status).toBe(400);
    }

    const secondCurveOption: CustomTariOption = {
      ...CUSTOM_OPTIONS[0],
      id: "20000000-0000-4000-8000-000000000099",
      label: "Negative Promo Curve",
      price_delta: -500,
    };
    const duplicateGroupRes = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09171234567",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "cash",
        items: [
          {
            itemType: "custom_tari",
            quantity: 1,
            optionIds: [
              ...ACTIVE_FOUR_OPTIONS.map((o) => o.id),
              secondCurveOption.id,
            ],
            isForQuote: false,
          },
        ],
      },
      createMockDeps({
        getActiveCustomTariOptions: async () => [
          ...CUSTOM_OPTIONS,
          secondCurveOption,
        ],
        getCustomTariOptionsByIds: async () => [
          ...CUSTOM_OPTIONS,
          secondCurveOption,
        ],
      })
    );
    expect(duplicateGroupRes.ok).toBe(false);
    if (!duplicateGroupRes.ok) {
      expect(duplicateGroupRes.status).toBe(400);
    }
  });

  it("forces for_quote_pending when store_settings.custom_tari_quote_only is true and locks finish to Finish Garol", async () => {
    const result = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09171234567",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "qr_full",
        items: [
          {
            itemType: "custom_tari",
            quantity: 1,
            optionIds: [CUSTOM_OPTIONS[0].id],
            specsSnapshot: {
              curve: "Double Slasher",
              length: '3.0"',
              steel: "Molye",
              ring: "May Ring",
              finish: "Semi-Finish",
            },
            isForQuote: false,
          },
        ],
      },
      createMockDeps({
        getStoreSettings: async () => ({
          ...BASE_SETTINGS,
          custom_tari_quote_only: true,
        }),
      })
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.order.payment_mode).toBe("for_quote_pending");
      expect(result.order.payment_status).toBe("unpaid");
      expect(result.order.items_subtotal).toBeNull();
      expect(result.items[0].is_for_quote).toBe(true);
      expect(result.items[0].custom_specs_json?.finish).toBe("Finish Garol");
    }
  });

  it("escapes HTML entities in buyer inputs inside email HTML and includes admin order link", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://shop.example.com/";
    const order: Order = {
      id: "ord-xss-1",
      order_code: "GG-2612-XY89",
      buyer_name: '<script>alert("xss")</script>',
      buyer_phone: "09171234567",
      buyer_phone_last4: "4567",
      buyer_messenger: 'Juan & "Co"',
      fulfillment_method: "cod",
      delivery_address: "<img src=x onerror=alert(1)> Lipa",
      pickup_note: null,
      shipping_payer: "buyer_direct",
      delivery_fee: null,
      tracking_number: null,
      payment_mode: "qr_full",
      payment_status: "pending_qr_verification",
      qr_code_label: "GCash <Main>",
      receipt_image_path: "receipts/2026-12/abc.jpg",
      payment_reference: "REF-<123>",
      items_subtotal: 1200,
      deposit_required: null,
      amount_paid: 0,
      final_total: 1200,
      balance_due: 1200,
      status: "new",
      seller_note: null,
      created_at: "2026-12-13T01:00:00Z",
      updated_at: "2026-12-13T01:00:00Z",
    };

    const items: OrderItem[] = [
      {
        id: "item-1",
        order_id: order.id,
        item_type: "custom_tari",
        product_id: null,
        title_snapshot: "Custom Tari <Special>",
        unit_price_snapshot: 1200,
        quantity: 1,
        custom_specs_json: {
          curve: "Double Slasher",
          length: '3.0"',
          steel: "Molye",
          ring: "May Ring",
          finish: "Finish",
          notes: '<svg onload="alert(1)">',
        },
        reference_image_path: "references/2026-12/ref.jpg",
        is_for_quote: false,
        created_at: "2026-12-13T01:00:00Z",
      },
    ];

    const email = buildNewOrderEmailContent(order, items, BASE_SETTINGS);
    expect(email.adminOrderUrl).toBe("https://shop.example.com/admin/orders/ord-xss-1");
    expect(email.html).toContain("https://shop.example.com/admin/orders/ord-xss-1");
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).not.toContain("<svg onload");
    expect(email.html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    expect(email.subject).toContain("GG-2612-XY89");
  });

  it("POST /api/orders returns 400 on malformed JSON or invalid payload", async () => {
    const badJsonRes = await ordersPost(
      new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad-json",
      })
    );
    expect(badJsonRes.status).toBe(400);

    const invalidPayloadRes = await ordersPost(
      new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyerName: "Mang Ramon",
          buyerPhone: "12345",
          fulfillmentMethod: "cop",
          pickupNote: "LBC SM Calamba",
          requestedPaymentChoice: "cash",
          items: [{ itemType: "catalog", productId: "p1", quantity: 1 }],
        }),
      })
    );
    expect(invalidPayloadRes.status).toBe(400);
    const body = (await invalidPayloadRes.json()) as { error?: string };
    expect(body.error).toMatch(/PH mobile number/i);

    const missingBranchRes = await ordersPost(
      new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyerName: "Mang Ramon Cruz",
          buyerPhone: "09325744332",
          fulfillmentMethod: "cop",
          pickupNote: "SM",
          requestedPaymentChoice: "cash",
          items: [{ itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 }],
        }),
      })
    );
    expect(missingBranchRes.status).toBe(400);
    const missingBranchBody = (await missingBranchRes.json()) as { error?: string };
    expect(missingBranchBody.error).toMatch(/LBC Branch/i);
  });

  it("rejects fixed-price custom_tari missing active option groups (curve/length/steel/ring), succeeds with only 4 options, and locks Finish Garol while ignoring finish deltas", async () => {
    const emptyOptionsRes = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09171234567",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "cash",
        items: [
          {
            itemType: "custom_tari",
            quantity: 1,
            optionIds: [],
            specsSnapshot: {
              curve: "Full Moon / Bihis",
              length: '3.25"',
              steel: "Japanese Steel (Imported)",
              ring: "May Ring — Custom Socket",
              finish: "Mirror Polish + Pro Edge",
            },
            isForQuote: false,
          },
        ],
      },
      createMockDeps()
    );
    expect(emptyOptionsRes.ok).toBe(false);
    if (!emptyOptionsRes.ok) {
      expect(emptyOptionsRes.status).toBe(400);
      expect(emptyOptionsRes.error).toMatch(/kumpleto|opsyon/i);
    }

    const partialOptionsRes = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09171234567",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "cash",
        items: [
          {
            itemType: "custom_tari",
            quantity: 1,
            optionIds: [CUSTOM_OPTIONS[0].id], // omits length, steel, ring
            specsSnapshot: {
              curve: "Fake Curve",
              length: '3.25"',
              steel: "Japanese Steel (Imported)",
              ring: "Custom Socket",
              finish: "Mirror Polish",
            },
            isForQuote: false,
          },
        ],
      },
      createMockDeps()
    );
    expect(partialOptionsRes.ok).toBe(false);
    if (!partialOptionsRes.ok) {
      expect(partialOptionsRes.status).toBe(400);
    }

    // 4-option payload (no finish optionId) succeeds and locks custom_specs_json.finish = "Finish Garol"
    const fourOptionsRes = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09325744332",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "cash",
        items: [
          {
            itemType: "custom_tari",
            quantity: 1,
            optionIds: ACTIVE_FOUR_OPTIONS.map((o) => o.id),
            specsSnapshot: {
              curve: "TAMPERED CURVE",
              length: "TAMPERED LENGTH",
              steel: "TAMPERED STEEL",
              ring: "TAMPERED RING",
              finish: "Semi-Finish",
              notes: "Pakihasa nang maayos",
            },
            isForQuote: false,
          },
        ],
      },
      createMockDeps()
    );
    expect(fourOptionsRes.ok).toBe(true);
    if (fourOptionsRes.ok) {
      expect(fourOptionsRes.order.items_subtotal).toBe(1750);
      expect(fourOptionsRes.items[0].unit_price_snapshot).toBe(1750);
      expect(fourOptionsRes.items[0].custom_specs_json).toEqual({
        curve: "Double Slasher",
        length: '3.0"',
        steel: "Japanese Steel",
        ring: "May Ring — Standard Size",
        finish: "Finish Garol",
        notes: "Pakihasa nang maayos",
      });
      expect(fourOptionsRes.items[0].title_snapshot).toBe(
        'Custom Tari (Double Slasher • 3.0" • Japanese Steel)'
      );
    }

    // Inactive legacy finish optionId in DB is also ignored cleanly without 400 or extra delta
    const inactiveFinishOptions = CUSTOM_OPTIONS.map((opt) =>
      opt.group_key === "finish" ? { ...opt, is_active: false } : opt
    );
    const legacyFinishRes = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09325744332",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "cash",
        items: [
          {
            itemType: "custom_tari",
            quantity: 1,
            optionIds: [
              ...ACTIVE_FOUR_OPTIONS.map((o) => o.id),
              LEGACY_FINISH_OPTION.id,
            ],
            specsSnapshot: {
              curve: "Double Slasher",
              length: '3.0"',
              steel: "Japanese Steel",
              ring: "May Ring — Standard Size",
              finish: "Semi-Finish",
            },
            isForQuote: false,
          },
        ],
      },
      createMockDeps({
        getActiveCustomTariOptions: async () =>
          inactiveFinishOptions.filter((opt) => opt.is_active),
        getCustomTariOptionsByIds: async (ids) =>
          inactiveFinishOptions.filter(
            (opt) => opt.is_active && ids.includes(opt.id)
          ),
      })
    );
    expect(legacyFinishRes.ok).toBe(true);
    if (legacyFinishRes.ok) {
      expect(legacyFinishRes.order.items_subtotal).toBe(1750);
      expect(legacyFinishRes.items[0].custom_specs_json?.finish).toBe(
        "Finish Garol"
      );
    }
  });

  it("filters non-UUID IDs safely in createDefaultOrderDeps without querying Postgres with invalid UUID syntax", async () => {
    expect(
      filterValidUuids([
        "not-a-uuid",
        GAROL_PRODUCT.id,
        "1234",
        ` ${SOLD_OUT_PRODUCT.id} `,
      ])
    ).toEqual([GAROL_PRODUCT.id, SOLD_OUT_PRODUCT.id]);

    const queriedTables: string[] = [];
    const inCalls: Array<{ table: string; ids: string[] }> = [];

    const fakeSupabase = {
      from: (table: string) => {
        queriedTables.push(table);
        const builder = {
          select: () => builder,
          eq: () => builder,
          in: (_col: string, ids: string[]) => {
            inCalls.push({ table, ids });
            return {
              eq: async () => ({ data: [], error: null }),
              then: (resolve: (val: { data: unknown[]; error: null }) => unknown) =>
                resolve({ data: [], error: null }),
            };
          },
          maybeSingle: async () => ({
            data: BASE_SETTINGS,
            error: null,
          }),
        };
        return builder;
      },
    };

    const deps = createDefaultOrderDeps(
      fakeSupabase as unknown as Parameters<typeof createDefaultOrderDeps>[0]
    );

    const result = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09171234567",
        fulfillmentMethod: "cop",
        pickupNote: "LBC SM Calamba",
        requestedPaymentChoice: "cash",
        items: [
          {
            itemType: "catalog",
            productId: "not-a-valid-uuid",
            quantity: 1,
          },
        ],
      },
      deps
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
    }
    expect(inCalls).toEqual([]);

    const badOptions = await deps.getCustomTariOptionsByIds?.(["not-a-uuid"]);
    expect(badOptions).toEqual([]);
    expect(inCalls).toEqual([]);
  });

  it("rejects malformed, external URL, encoded traversal, or prefix-mismatched storage paths with 400", async () => {
    for (const badReceiptPath of [
      "fake",
      "https://evil.example.com/receipt.jpg",
      "receipts/2026-12/%2e%2e/secret.jpg",
      "receipts/2026-12/..",
      "receipts/2026-12/.",
      "receipts/2026-12/.hidden",
      "references/2026-12/11111111-2222-4333-8444-555555555555.jpg",
    ]) {
      const res = await createOrderService(
        {
          buyerName: "Mang Ramon Cruz",
          buyerPhone: "09171234567",
          fulfillmentMethod: "cop",
          pickupNote: "LBC SM Calamba",
          requestedPaymentChoice: "qr_full",
          receiptImagePath: badReceiptPath,
          items: [{ itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 }],
        },
        createMockDeps()
      );
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.status).toBe(400);
        expect(res.error).toMatch(/receipt/i);
      }
    }

    for (const badReferencePath of [
      "fake.jpg",
      "https://evil.example.com/ref.jpg",
      "references/2026-12/..",
      "references/2026-12/.",
      "references/2026-12/.hidden",
      "receipts/2026-12/11111111-2222-4333-8444-555555555555.jpg",
    ]) {
      const res = await createOrderService(
        {
          buyerName: "Mang Ramon Cruz",
          buyerPhone: "09171234567",
          fulfillmentMethod: "cop",
          pickupNote: "LBC SM Calamba",
          requestedPaymentChoice: "cash",
          items: [
            {
              itemType: "custom_tari",
              quantity: 1,
              optionIds: [],
              referenceImagePath: badReferencePath,
              isForQuote: true,
            },
          ],
        },
        createMockDeps()
      );
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.status).toBe(400);
        expect(res.error).toMatch(/sample photo/i);
      }
    }
  });

  it("rejects COP without LBC Branch and formats email with Mollaneda Tari + LBC Branch (COP)", async () => {
    const missingBranch = await createOrderService(
      {
        buyerName: "Mang Ramon Cruz",
        buyerPhone: "09325744332",
        fulfillmentMethod: "cop",
        pickupNote: "  ",
        requestedPaymentChoice: "cash",
        items: [{ itemType: "catalog", productId: GAROL_PRODUCT.id, quantity: 1 }],
      },
      createMockDeps()
    );
    expect(missingBranch.ok).toBe(false);
    if (!missingBranch.ok) {
      expect(missingBranch.status).toBe(400);
      expect(missingBranch.error).toMatch(/LBC Branch/i);
    }

    const copOrder: Order = {
      id: "ord-cop-1",
      order_code: "GG-2612-CP12",
      buyer_name: "Mang Ramon Cruz",
      buyer_phone: "09325744332",
      buyer_phone_last4: "4332",
      buyer_messenger: null,
      fulfillment_method: "cop",
      delivery_address: null,
      pickup_note: "LBC SM Calamba",
      shipping_payer: "buyer_direct",
      delivery_fee: null,
      tracking_number: null,
      payment_mode: "cop_full",
      payment_status: "unpaid",
      qr_code_label: null,
      receipt_image_path: null,
      payment_reference: null,
      items_subtotal: 500,
      deposit_required: null,
      amount_paid: 0,
      final_total: 500,
      balance_due: 500,
      status: "new",
      seller_note: null,
      created_at: "2026-12-13T01:00:00Z",
      updated_at: "2026-12-13T01:00:00Z",
    };

    const email = buildNewOrderEmailContent(
      copOrder,
      [
        {
          id: "item-1",
          order_id: copOrder.id,
          item_type: "catalog",
          product_id: GAROL_PRODUCT.id,
          title_snapshot: GAROL_PRODUCT.title,
          unit_price_snapshot: 500,
          quantity: 1,
          custom_specs_json: null,
          reference_image_path: null,
          is_for_quote: false,
          created_at: "2026-12-13T01:00:00Z",
        },
      ],
      { ...BASE_SETTINGS, store_name: "" }
    );
    expect(email.text).toContain("Mollaneda Tari");
    expect(email.text).toContain("LBC Branch (COP): LBC SM Calamba");
    expect(email.html).toContain("Mollaneda Tari");
    expect(email.html).toContain("LBC Branch (COP)");
    expect(email.html).toContain("LBC SM Calamba");
  });

  it("sanitizes and quotes store_name in fallback fromEmail header", () => {
    expect(
      buildFallbackFromEmail('Pandayan <Evil>\r\n"Test"\\Shop')
    ).toBe('"Pandayan Evil TestShop" <onboarding@resend.dev>');
    expect(buildFallbackFromEmail('"""<>\\')).toBe(
      '"Mollaneda Tari" <onboarding@resend.dev>'
    );
  });
});
