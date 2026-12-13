// @vitest-environment jsdom
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartProvider, useCart } from "@/components/cart/CartProvider";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { CustomTariBuilder } from "@/components/custom-tari/CustomTariBuilder";
import { OrderConfirmationActions } from "@/components/order/OrderConfirmationActions";
import { getOrderConfirmationStorageKey } from "@/components/order/confirmation-snapshot";
import { OrderTracker } from "@/components/track/OrderTracker";
import * as compressModule from "@/lib/media/compress";
import * as receiptImageModule from "@/lib/media/receipt-image";
import {
  CART_STORAGE_KEY,
  type CartItem,
  type CustomTariCartItem,
} from "@/lib/cart/storage";
import { DEMO_STORE_SETTINGS } from "@/lib/data/catalog-utils";
import {
  loadRecentOrders,
  RECENT_ORDERS_STORAGE_KEY,
  saveRecentOrder,
} from "@/lib/orders/recent-orders";
import type {
  Order,
  OrderItem,
  PaymentQrCode,
  TrackedOrderDTO,
} from "@/types/store";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
  }),
  usePathname: () => "/checkout",
}));

const SAMPLE_QR_CODES: PaymentQrCode[] = [
  {
    id: "qr-1",
    label: "GCash",
    account_name: "Lyn Mollaneda",
    account_number: "09325744332",
    image_path: "/icons/icon-192.svg",
    is_active: true,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
  },
];

const CUSTOM_TARI_CART_ITEM: CustomTariCartItem = {
  id: "custom:1",
  itemType: "custom_tari",
  title: 'Custom Tari (Double Slasher • 3.0" • Spring Steel)',
  optionIds: [
    "20000000-0000-4000-8000-000000000003",
    "20000000-0000-4000-8000-000000000014",
    "20000000-0000-4000-8000-000000000022",
    "20000000-0000-4000-8000-000000000032",
  ],
  specs: {
    curve: "Double Slasher",
    length: '3.0"',
    steel: "Spring Steel",
    ring: "May Ring — Standard Size",
    finish: "Finish Garol",
  },
  unitPrice: 2000,
  quantity: 1,
  isForQuote: false,
};

const MIXED_CART_ITEMS: CartItem[] = [
  {
    id: "catalog:10000000-0000-4000-8000-000000000101",
    itemType: "catalog",
    productId: "10000000-0000-4000-8000-000000000101",
    slug: "rough-garol",
    title: 'Pre-Cut Blade 3" Molye',
    category: "pre_cut_blade",
    unitPrice: 500,
    quantity: 2,
    imagePath: null,
    specsSummary: 'Pre-Cut / Rough • 3.0" • Molye • Walang Ring',
  },
  CUSTOM_TARI_CART_ITEM,
];

const SAMPLE_SAVED_ORDER: Order = {
  id: "ord-1",
  order_code: "GG-2612-K9P2",
  buyer_name: "Mang Ramon Cruz",
  buyer_phone: "09171234567",
  buyer_phone_last4: "4567",
  buyer_messenger: "Ramon Cruz",
  fulfillment_method: "cod",
  delivery_address: "Brgy. San Isidro, Lipa City, Batangas",
  pickup_note: null,
  shipping_payer: "buyer_direct",
  delivery_fee: null,
  tracking_number: null,
  payment_mode: "qr_deposit_plus_cod",
  payment_status: "pending_qr_verification",
  qr_code_label: "GCash",
  receipt_image_path: null,
  payment_reference: "GCASH-112233",
  items_subtotal: 3000,
  deposit_required: 1000,
  amount_paid: 0,
  final_total: 3000,
  balance_due: 2000,
  status: "new",
  seller_note: null,
  created_at: "2026-12-13T04:00:00Z",
  updated_at: "2026-12-13T04:00:00Z",
};

const SAMPLE_SAVED_COP_ORDER: Order = {
  ...SAMPLE_SAVED_ORDER,
  id: "ord-cop-2",
  order_code: "GG-2612-LBC2",
  fulfillment_method: "cop",
  delivery_address: null,
  pickup_note: "LBC SM Calamba",
  payment_mode: "qr_deposit_plus_cop",
};

const SAMPLE_SAVED_ITEMS: OrderItem[] = [
  {
    id: "oi-1",
    order_id: "ord-1",
    item_type: "catalog",
    product_id: "10000000-0000-4000-8000-000000000101",
    title_snapshot: 'Pre-Cut Blade 3" Molye',
    unit_price_snapshot: 500,
    quantity: 2,
    custom_specs_json: null,
    reference_image_path: null,
    is_for_quote: false,
    created_at: "2026-12-13T04:00:00Z",
  },
];

describe("Task 4 UI: 3-step LBC CheckoutForm, Canvas PNG OrderConfirmationActions, and OrderTracker", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockPush.mockReset();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("walks through the 3-step LBC checkout wizard, validates Step 1 & Step 2 (COD/COP Branch), preserves inputs on Bumalik, and saves recent order on 201", async () => {
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify(MIXED_CART_ITEMS)
    );

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          orderCode: SAMPLE_SAVED_ORDER.order_code,
          order: SAMPLE_SAVED_ORDER,
          items: SAMPLE_SAVED_ITEMS,
        }),
        { status: 201, headers: { "content-type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <CartProvider>
        <CheckoutForm
          settings={{
            ...DEMO_STORE_SETTINGS,
            deposit_option_enabled: true,
            deposit_required_for_custom: true,
            deposit_percent: 50,
          }}
          paymentQrCodes={SAMPLE_QR_CODES}
        />
      </CartProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    });

    // Step 1 validation blocks advancing (and Enter key submit cannot bypass Step 1)
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    expect(screen.getByText(/Ilagay ang iyong buong pangalan/i)).toBeTruthy();
    expect(screen.getByText(/Maglagay ng tamang PH mobile number/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Buong Pangalan/i), {
      target: { value: "Mang Ramon Cruz" },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: "0917 123 4567" },
    });
    fireEvent.change(screen.getByLabelText(/Pangalan sa Facebook/i), {
      target: { value: "Ramon Cruz FB" },
    });

    // Submit form via Enter key on Step 1 -> advances cleanly to Step 2 instead of submitting order
    fireEvent.submit(document.querySelector("form")!);

    expect(screen.getByText(/Hakbang 2 ng 3/i)).toBeTruthy();
    expect(screen.getByText(/LBC Cash on Delivery \(Door-to-Door\)/i)).toBeTruthy();
    expect(screen.getByText(/LBC Cash on Pickup \(LBC Branch\)/i)).toBeTruthy();
    // Never show old workshop pickup copy or ₱0 (Pick-up)
    expect(screen.queryByText(/Pick-up nang personal sa pandayan/i)).toBeNull();
    expect(screen.queryByText(/₱0 \(Pick-?up\)/i)).toBeNull();

    // Test LBC COP Branch validation on Step 2
    fireEvent.click(
      screen.getByRole("button", { name: /LBC Cash on Pickup \(LBC Branch\)/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 2 ng 3/i)).toBeTruthy();
    expect(screen.getByText(/Paki-lagay ang napiling LBC Branch/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Pangalan ng LBC Branch/i), {
      target: { value: "LBC SM Calamba" },
    });

    // Also switch to COD, enter address, advance to Step 3, then test Bumalik retention
    fireEvent.click(
      screen.getByRole("button", { name: /LBC Cash on Delivery \(Door-to-Door\)/i })
    );
    fireEvent.change(screen.getByLabelText(/Kumpletong Delivery Address/i), {
      target: { value: "Brgy. San Isidro, Lipa City, Batangas" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 3 ng 3/i)).toBeTruthy();

    // Cash option is disabled when deposit_required_for_custom = true
    const cashButton = screen.getByRole("button", {
      name: /Buong Cash sa Pag-deliver/i,
    }) as HTMLButtonElement;
    expect(cashButton.disabled).toBe(true);
    expect(
      screen.getByText(/kailangan ng 50% QR downpayment para sa custom tari/i)
    ).toBeTruthy();

    // Partial QR downpayment calculates custom-tari-only 50% (₱1,000) + ₱2,000 balance
    expect(screen.getAllByText(/₱1,000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/₱2,000/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /I-download ang QR/i })).toBeTruthy();

    // Missing proof blocks submission on Step 3
    fireEvent.click(
      screen.getByRole("button", { name: /I-confirm at Ipadala ang Order/i })
    );
    expect(
      screen.getByText(
        /Mag-upload ng screenshot ng receipt o maglagay ng Reference Number/i
      )
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    // Enter reference, click Bumalik twice to Step 1, verify inputs preserved, return to Step 3
    fireEvent.change(screen.getByLabelText(/Reference Number ng Bayad/i), {
      target: { value: "GCASH-112233" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Bumalik/i }));
    expect(screen.getByText(/Hakbang 2 ng 3/i)).toBeTruthy();
    expect(
      (screen.getByLabelText(/Kumpletong Delivery Address/i) as HTMLTextAreaElement)
        .value
    ).toBe("Brgy. San Isidro, Lipa City, Batangas");

    fireEvent.click(screen.getByRole("button", { name: /Bumalik/i }));
    expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    expect(
      (screen.getByLabelText(/Buong Pangalan/i) as HTMLInputElement).value
    ).toBe("Mang Ramon Cruz");
    expect(
      (screen.getByLabelText(/Mobile Number/i) as HTMLInputElement).value
    ).toBe("0917 123 4567");

    // Return to Step 3 and verify payment reference stayed intact
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 3 ng 3/i)).toBeTruthy();
    expect(
      (screen.getByLabelText(/Reference Number ng Bayad/i) as HTMLInputElement)
        .value
    ).toBe("GCASH-112233");

    fireEvent.click(
      screen.getByRole("button", { name: /I-confirm at Ipadala ang Order/i })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toBe("/api/orders");
    const sentPayload = JSON.parse(String(calledInit.body)) as {
      requestedPaymentChoice: string;
      paymentReference: string;
      fulfillmentMethod: string;
    };
    expect(sentPayload.fulfillmentMethod).toBe("cod");
    expect(sentPayload.requestedPaymentChoice).toBe("qr_deposit");
    expect(sentPayload.paymentReference).toBe("GCASH-112233");

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/order/GG-2612-K9P2");
    });

    expect(
      window.sessionStorage.getItem(
        getOrderConfirmationStorageKey("GG-2612-K9P2")
      )
    ).toBeTruthy();
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBe("[]");

    // Recent orders saved in localStorage without PII
    const recent = loadRecentOrders();
    expect(recent).toHaveLength(1);
    expect(recent[0].orderCode).toBe("GG-2612-K9P2");
    expect(recent[0].buyerName).toBe("Mang Ramon Cruz");
    const rawRecent = window.localStorage.getItem(RECENT_ORDERS_STORAGE_KEY) ?? "";
    expect(rawRecent).not.toContain("09171234567");
    expect(rawRecent).not.toContain("Lipa City");

    expect(
      screen.getByText(/Natanggap ang order, binubuksan ang detalye/i)
    ).toBeTruthy();
    expect(screen.queryByText(/Walang laman ang iyong cart/i)).toBeNull();
  });

  it("shows For Quote deferral notice in CheckoutForm Step 3 when cart has a quote item", async () => {
    const quoteCart: CartItem[] = [
      {
        ...CUSTOM_TARI_CART_ITEM,
        isForQuote: true,
        unitPrice: null,
      },
    ];
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(quoteCart));

    render(
      <CartProvider>
        <CheckoutForm settings={DEMO_STORE_SETTINGS} paymentQrCodes={SAMPLE_QR_CODES} />
      </CartProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/Buong Pangalan/i), {
      target: { value: "Mang Ramon Cruz" },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: "0917 123 4567" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));

    fireEvent.change(screen.getByLabelText(/Kumpletong Delivery Address/i), {
      target: { value: "Brgy. San Isidro, Lipa City, Batangas" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));

    expect(
      screen.getByText(/Pa-quote muna sa Seller \(Walang Bayad Ngayon\)/i)
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Full Payment via Bank/i })
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: /Ipadala ang Quote Request/i })
    ).toBeTruthy();
  });

  it("renders OrderConfirmationActions with PNG receipt Save/Share, preview box, LBC Branch (COP), and dual owner contacts", async () => {
    vi.spyOn(receiptImageModule, "renderOrderReceiptDataUrl").mockResolvedValue(
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
    );
    const downloadSpy = vi
      .spyOn(receiptImageModule, "downloadOrShareReceiptPng")
      .mockResolvedValue("downloaded");
    vi.spyOn(receiptImageModule, "canShareReceiptFile").mockReturnValue(true);

    // Missing snapshot case -> does NOT expose details, links to /track?code=..., shows dual contacts
    const { unmount } = render(
      <OrderConfirmationActions
        orderCode="GG-2612-LBC2"
        settings={DEMO_STORE_SETTINGS}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/walang verification/i)).toBeTruthy();
    });
    const trackFallbackLink = screen.getByRole("link", {
      name: /I-track ang Order/i,
    });
    expect(trackFallbackLink.getAttribute("href")).toBe(
      "/track?code=GG-2612-LBC2"
    );
    expect(screen.getByText("0932 574 4332")).toBeTruthy();
    expect(screen.getByText("0916 298 3019")).toBeTruthy();

    unmount();

    // Present COP snapshot case -> renders PNG Save button, Share button, preview box, LBC Branch (COP), and dual contacts
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    window.sessionStorage.setItem(
      getOrderConfirmationStorageKey("GG-2612-LBC2"),
      JSON.stringify({
        order: SAMPLE_SAVED_COP_ORDER,
        items: SAMPLE_SAVED_ITEMS,
        storeSettings: DEMO_STORE_SETTINGS,
        savedAt: "2026-12-13T04:00:00Z",
      })
    );

    render(
      <OrderConfirmationActions
        orderCode="GG-2612-LBC2"
        settings={DEMO_STORE_SETTINGS}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("GG-2612-LBC2")).toBeTruthy();
    });

    // Receipt preview box & Save/Share buttons
    await waitFor(() => {
      expect(
        screen.getByAltText(/Resibo ng order GG-2612-LBC2/i)
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Pindutin nang matagal ang larawan para i-save sa Photos/i)
    ).toBeTruthy();

    const saveReceiptBtn = screen.getByRole("button", {
      name: /I-save ang Resibo \(Larawan\)/i,
    });
    fireEvent.click(saveReceiptBtn);
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          orderCode: "GG-2612-LBC2",
        })
      );
    });

    expect(
      screen.getByRole("button", { name: /I-share \/ I-save sa Gallery/i })
    ).toBeTruthy();

    // LBC Branch (COP) label shown
    expect(screen.getByText("LBC Branch (COP):")).toBeTruthy();
    expect(screen.getByText("LBC SM Calamba")).toBeTruthy();

    // Copy Details works and contains LBC Branch (COP)
    fireEvent.click(
      screen.getByRole("button", { name: /Kopyahin ang Order Details/i })
    );
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Nakopya na!")).toBeTruthy();
    });
    expect(writeTextMock.mock.calls[0][0]).toContain("GG-2612-LBC2");
    expect(writeTextMock.mock.calls[0][0]).toContain("LBC Branch (COP): LBC SM Calamba");

    // Dual owner contact buttons
    expect(screen.getByText("0932 574 4332")).toBeTruthy();
    expect(screen.getByText("0916 298 3019")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /Tawag.*0932 574 4332/i })
        .getAttribute("href")
    ).toBe("tel:+639325744332");
    expect(
      screen
        .getByRole("link", { name: /Text.*0916 298 3019/i })
        .getAttribute("href")
    ).toContain("sms:+639162983019");
  });

  it("renders Recent Orders shortcuts on OrderTracker, shows real LBC shipping fee on COP orders (never ₱0 Pickup), and preserves strict PII boundary", async () => {
    saveRecentOrder({
      orderCode: "GG-2612-COP9",
      buyerName: "Mang Ramon Cruz",
      createdAt: "2026-12-13T03:00:00Z",
      fulfillmentMethod: "cop",
      statusLabel: "Handa na sa LBC Branch (COP)",
      finalTotal: 2220,
    });

    const copTrackedDto: TrackedOrderDTO = {
      order_code: "GG-2612-COP9",
      buyer_name: "Mang Ramon Cruz",
      fulfillment_method: "cop",
      shipping_payer: "seller_paid_lbc",
      payment_mode: "qr_deposit_plus_cop",
      payment_status: "reupload_requested",
      status: "ready_for_pickup",
      status_label: "Handa na sa LBC Branch (COP)",
      payment_status_label: "Paki-send ulit ng Receipt sa Messenger/SMS",
      payment_mode_label: "QR Downpayment + Balanse sa LBC Branch (COP)",
      items_subtotal: 2000,
      deposit_required: 1000,
      delivery_fee: 220,
      amount_paid: 1000,
      final_total: 2220,
      balance_due: 1220,
      tracking_number: "LBC-998877",
      seller_note: "Nasa LBC branch na po.",
      created_at: "2026-12-13T04:00:00Z",
      updated_at: "2026-12-13T06:00:00Z",
      items: [
        {
          id: "item-1",
          item_type: "catalog",
          title_snapshot: 'Ready-Made Tari 3"',
          unit_price_snapshot: 2000,
          quantity: 1,
          custom_specs_json: null,
          is_for_quote: false,
        },
      ],
    };

    const copBuyerDirectDto: TrackedOrderDTO = {
      ...copTrackedDto,
      order_code: "GG-2612-COP8",
      shipping_payer: "buyer_direct",
      delivery_fee: null,
      final_total: 2000,
      balance_due: 1000,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(copTrackedDto), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(copBuyerDirectDto), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<OrderTracker initialCode="" settings={DEMO_STORE_SETTINGS} />);

    // Recent Orders pill is visible and tapping it fills Order Code
    const recentChip = await screen.findByRole("button", {
      name: /^GG-2612-COP9/i,
    });
    fireEvent.click(recentChip);

    const codeInput = screen.getByLabelText(/Order Code/i) as HTMLInputElement;
    expect(codeInput.value).toBe("GG-2612-COP9");

    fireEvent.change(screen.getByLabelText(/Huling 4 na Numero ng Mobile/i), {
      target: { value: "4567" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Hanapin ang Order/i })
    );

    await waitFor(() => {
      expect(screen.getByText("LBC-998877")).toBeTruthy();
    });

    // Real LBC shipping fee shown on COP order (NEVER "₱0 (Pickup)")
    expect(screen.queryByText(/₱0\s*\(Pick-?up\)/i)).toBeNull();
    expect(screen.getByText("₱220")).toBeTruthy();
    expect(screen.getByText("₱2,220")).toBeTruthy();
    expect(screen.getByText("₱1,220")).toBeTruthy();
    expect(screen.getByText("Nasa LBC branch na po.")).toBeTruthy();
    expect(
      screen.getByText(/Paki-send ulit ng QR Receipt Screenshot/i)
    ).toBeTruthy();

    // Buyer-direct COP order also never shows "₱0 (Pickup)"
    fireEvent.change(codeInput, { target: { value: "GG-2612-COP8" } });
    fireEvent.click(
      screen.getByRole("button", { name: /Hanapin ang Order/i })
    );
    await waitFor(() => {
      expect(screen.getByText("Sa LBC Branch")).toBeTruthy();
    });
    expect(screen.queryByText(/₱0\s*\(Pick-?up\)/i)).toBeNull();
    expect(loadRecentOrders().map((o) => o.orderCode)).toEqual([
      "GG-2612-COP8",
      "GG-2612-COP9",
    ]);

    // Removing a recent order chip updates the shortcut bar and localStorage
    fireEvent.click(
      screen.getByRole("button", {
        name: /Alisin ang GG-2612-COP9 sa listahan/i,
      })
    );
    expect(loadRecentOrders().map((o) => o.orderCode)).toEqual([
      "GG-2612-COP8",
    ]);

    // Dual contacts visible
    expect(screen.getByText("0932 574 4332")).toBeTruthy();
    expect(screen.getByText("0916 298 3019")).toBeTruthy();

    // Strictly read-only: no file input on /track
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it("suppresses active quote and reupload banners on cancelled orders and hides quote prompt on settled/completed orders", async () => {
    const cancelledQuoteOrder: TrackedOrderDTO = {
      order_code: "GG-2612-CAN1",
      buyer_name: "Mang Ramon Cruz",
      fulfillment_method: "cod",
      shipping_payer: "buyer_direct",
      payment_mode: "for_quote_pending",
      payment_status: "reupload_requested",
      status: "cancelled",
      status_label: "Kinansela",
      payment_status_label: "Paki-send ulit ng Receipt sa Messenger/SMS",
      payment_mode_label: "Pa-quote muna sa Seller",
      items_subtotal: null,
      deposit_required: null,
      delivery_fee: null,
      amount_paid: 0,
      final_total: null,
      balance_due: null,
      tracking_number: null,
      seller_note: null,
      created_at: "2026-12-13T04:00:00Z",
      updated_at: "2026-12-13T06:00:00Z",
      items: [],
    };

    const settledQuoteOrder: TrackedOrderDTO = {
      ...cancelledQuoteOrder,
      order_code: "GG-2612-SET1",
      status: "crafting",
      status_label: "Ginagawa na (Crafting)",
      payment_status: "deposit_verified",
      payment_status_label: "Verified ang Downpayment",
      items_subtotal: 1500,
      deposit_required: 750,
      amount_paid: 750,
      final_total: 1500,
      balance_due: 750,
    };

    const completedUnpaidQuoteOrder: TrackedOrderDTO = {
      ...settledQuoteOrder,
      order_code: "GG-2612-CMP1",
      status: "completed",
      status_label: "Kumpleto",
      payment_status: "unpaid",
      payment_status_label: "COD / COP",
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(cancelledQuoteOrder), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(settledQuoteOrder), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(completedUnpaidQuoteOrder), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <OrderTracker initialCode="GG-2612-CAN1" settings={DEMO_STORE_SETTINGS} />
    );

    fireEvent.change(screen.getByLabelText(/Huling 4 na Numero ng Mobile/i), {
      target: { value: "4567" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Hanapin ang Order/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ang order na ito ay nakansela/i)).toBeTruthy();
    });
    expect(screen.queryByText(/Hinihintay pa ang Quote ng Seller/i)).toBeNull();
    expect(screen.queryByText(/May Final Presyo na ang Iyong Quote!/i)).toBeNull();
    expect(
      screen.queryByText(/Paki-send ulit ng QR Receipt Screenshot/i)
    ).toBeNull();

    // Settled quote (payment_status = deposit_verified) -> hides May Final Presyo na ang Iyong Quote!
    fireEvent.change(screen.getByLabelText(/Order Code/i), {
      target: { value: "GG-2612-SET1" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Hanapin ang Order/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "GG-2612-SET1" })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/May Final Presyo na ang Iyong Quote!/i)).toBeNull();

    // Completed quote (status = completed) -> hides May Final Presyo na ang Iyong Quote!
    fireEvent.change(screen.getByLabelText(/Order Code/i), {
      target: { value: "GG-2612-CMP1" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Hanapin ang Order/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "GG-2612-CMP1" })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/May Final Presyo na ang Iyong Quote!/i)).toBeNull();
  });

  it("clears failed upload previews in CheckoutForm Step 3 and CustomTariBuilder, recommends Full QR when deposit option is disabled, and shows mixed Pa-quote subtotal in CartDrawer", async () => {
    vi.spyOn(compressModule, "compressImageFile").mockImplementation(
      async (file) => file
    );
    const createObjectUrlMock = vi.fn(() => "blob:preview-1");
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectUrlMock,
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectUrlMock,
      configurable: true,
    });

    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        MIXED_CART_ITEMS[0],
        {
          ...CUSTOM_TARI_CART_ITEM,
          isForQuote: true,
          unitPrice: null,
        },
      ])
    );

    function OpenCartDrawerHarness() {
      const { openCart } = useCart();
      return (
        <>
          <button type="button" onClick={openCart}>
            Open Drawer Now
          </button>
          <CartDrawer
            settings={{ ...DEMO_STORE_SETTINGS, custom_tari_quote_only: false }}
          />
        </>
      );
    }

    const { unmount } = render(
      <CartProvider>
        <OpenCartDrawerHarness />
      </CartProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Open Drawer Now/i }));
    await waitFor(() => {
      expect(screen.getByText("₱1,000 + Pa-quote")).toBeTruthy();
    });
    unmount();

    // CheckoutForm with deposit_required_for_custom = true & deposit_option_enabled = false
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([CUSTOM_TARI_CART_ITEM])
    );
    const fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response(JSON.stringify({ error: "Server upload error" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { unmount: unmountCheckout } = render(
      <CartProvider>
        <CheckoutForm
          settings={{
            ...DEMO_STORE_SETTINGS,
            deposit_option_enabled: false,
            deposit_required_for_custom: true,
          }}
          paymentQrCodes={SAMPLE_QR_CODES}
        />
      </CartProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/Buong Pangalan/i), {
      target: { value: "Mang Ramon Cruz" },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: "0917 123 4567" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));

    fireEvent.change(screen.getByLabelText(/Kumpletong Delivery Address/i), {
      target: { value: "Brgy. San Isidro, Lipa City, Batangas" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Pumili ng Full Payment via Bank \/ E-Wallet QR sa ibaba/i)
      ).toBeTruthy();
    });

    const receiptInput = document.getElementById(
      "receipt-upload"
    ) as HTMLInputElement;
    fireEvent.change(receiptInput, {
      target: {
        files: [new File(["bad"], "receipt.jpg", { type: "image/jpeg" })],
      },
    });

    await waitFor(() => {
      expect(screen.getByText("Server upload error")).toBeTruthy();
    });
    expect(screen.queryByText(/Nakahanda ang preview/i)).toBeNull();
    unmountCheckout();

    // Preserves uploaded QR receipt photo on Bumalik and blocks Enter submit while uploading
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([CUSTOM_TARI_CART_ITEM])
    );
    let resolvePendingUpload!: (res: Response) => void;
    const uploadAndSubmitFetch = vi.fn().mockImplementation(
      (url: string) => {
        if (url === "/api/uploads/order-file") {
          return new Promise<Response>((resolve) => {
            resolvePendingUpload = resolve;
          });
        }
        return Promise.resolve(
          new Response(JSON.stringify({ error: "Unexpected submit" }), {
            status: 500,
          })
        );
      }
    );
    vi.stubGlobal("fetch", uploadAndSubmitFetch);

    const { unmount: unmountRetention } = render(
      <CartProvider>
        <CheckoutForm
          settings={{
            ...DEMO_STORE_SETTINGS,
            deposit_required_for_custom: true,
          }}
          paymentQrCodes={SAMPLE_QR_CODES}
        />
      </CartProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText(/Buong Pangalan/i), {
      target: { value: "Mang Ramon Cruz" },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: "0917 123 4567" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    fireEvent.change(screen.getByLabelText(/Kumpletong Delivery Address/i), {
      target: { value: "Brgy. San Isidro, Lipa City, Batangas" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));

    const pendingReceiptInput = document.getElementById(
      "receipt-upload"
    ) as HTMLInputElement;
    fireEvent.change(pendingReceiptInput, {
      target: {
        files: [new File(["good"], "receipt.jpg", { type: "image/jpeg" })],
      },
    });

    await waitFor(() => {
      expect(
        screen.getByText(/Hinihintay ang receipt upload/i)
      ).toBeTruthy();
    });

    // Enter-key submit while uploading must NOT submit order
    fireEvent.submit(document.querySelector("form")!);
    expect(
      uploadAndSubmitFetch.mock.calls.filter(([u]) => u === "/api/orders")
    ).toHaveLength(0);

    resolvePendingUpload(
      new Response(
        JSON.stringify({ path: "receipts/2026-12/receipt-ok.jpg" }),
        { status: 201, headers: { "content-type": "application/json" } }
      )
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Na-upload na ang screenshot ng receipt/i)
      ).toBeTruthy();
    });

    // Bumalik to Step 2 and back to Step 3 -> receipt preview & uploaded status preserved!
    fireEvent.click(screen.getByRole("button", { name: /Bumalik/i }));
    expect(screen.getByText(/Hakbang 2 ng 3/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 3 ng 3/i)).toBeTruthy();
    expect(
      screen.getByText(/Na-upload na ang screenshot ng receipt/i)
    ).toBeTruthy();
    expect(screen.getByAltText(/Preview ng payment receipt/i)).toBeTruthy();
    unmountRetention();

    // CustomTariBuilder clears previewUrl on failed upload (located on Step 3 of 3-step wizard)
    vi.stubGlobal("fetch", fetchMock);
    render(
      <CartProvider>
        <CustomTariBuilder settings={DEMO_STORE_SETTINGS} options={[]} />
      </CartProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    const sampleInput = document.getElementById(
      "custom-tari-photo"
    ) as HTMLInputElement;
    fireEvent.change(sampleInput, {
      target: {
        files: [new File(["bad"], "sample.png", { type: "image/png" })],
      },
    });

    await waitFor(() => {
      expect(screen.getByText("Server upload error")).toBeTruthy();
    });
    expect(screen.queryByText(/Nakahanda ang preview/i)).toBeNull();
  });

  it("shows 'Kasama na / Iu-update pa' (never 'Pa-quote pa') in OrderTracker when shipping_payer is seller_paid_lbc with delivery_fee === null", async () => {
    const sellerPaidNullFeeDto: TrackedOrderDTO = {
      order_code: "GG-2612-SL01",
      buyer_name: "Mang Ramon Cruz",
      fulfillment_method: "cod",
      shipping_payer: "seller_paid_lbc",
      payment_mode: "cod_full",
      payment_status: "unpaid",
      status: "confirmed",
      status_label: "Nakumpirma",
      payment_status_label: "COD / COP",
      payment_mode_label: "Buong Cash sa Pag-deliver (LBC COD)",
      items_subtotal: 1500,
      deposit_required: null,
      delivery_fee: null,
      amount_paid: 0,
      final_total: 1500,
      balance_due: 1500,
      tracking_number: null,
      seller_note: null,
      created_at: "2026-12-13T04:00:00Z",
      updated_at: "2026-12-13T06:00:00Z",
      items: [
        {
          id: "item-1",
          item_type: "catalog",
          title_snapshot: 'Ready-Made Tari 3"',
          unit_price_snapshot: 1500,
          quantity: 1,
          custom_specs_json: null,
          is_for_quote: false,
        },
      ],
    };

    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify(sellerPaidNullFeeDto), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <OrderTracker initialCode="GG-2612-SL01" settings={DEMO_STORE_SETTINGS} />
    );

    fireEvent.change(screen.getByLabelText(/Huling 4 na Numero ng Mobile/i), {
      target: { value: "4567" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Hanapin ang Order/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText("Seller ang nagbayad sa LBC (kasama sa total)")
      ).toBeTruthy();
    });
    expect(screen.getByText(/Kasama na \/ Iu-update pa/i)).toBeTruthy();
    expect(screen.queryByText("Pa-quote pa")).toBeNull();
  });

  it("renders high-contrast role='alert' error styling on receipt generation failure and switches back to role='status' on retry success", async () => {
    const renderReceiptSpy = vi
      .spyOn(receiptImageModule, "renderOrderReceiptDataUrl")
      .mockRejectedValueOnce(new Error("Canvas blocked on initial preview"))
      .mockRejectedValueOnce(new Error("Canvas blocked on first click"))
      .mockResolvedValueOnce(
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
      );
    vi.spyOn(receiptImageModule, "downloadOrShareReceiptPng").mockResolvedValue(
      "downloaded"
    );
    vi.spyOn(receiptImageModule, "canShareReceiptFile").mockReturnValue(false);

    window.sessionStorage.setItem(
      getOrderConfirmationStorageKey("GG-2612-LBC2"),
      JSON.stringify({
        order: SAMPLE_SAVED_COP_ORDER,
        items: SAMPLE_SAVED_ITEMS,
        storeSettings: DEMO_STORE_SETTINGS,
        savedAt: "2026-12-13T04:00:00Z",
      })
    );

    render(
      <OrderConfirmationActions
        orderCode="GG-2612-LBC2"
        settings={DEMO_STORE_SETTINGS}
      />
    );

    await waitFor(() => {
      expect(renderReceiptSpy).toHaveBeenCalledTimes(1);
    });

    const saveBtn = screen.getByRole("button", {
      name: /I-save ang Resibo \(Larawan\)/i,
    });
    fireEvent.click(saveBtn);

    const errorAlert = await screen.findByRole("alert");
    expect(errorAlert.textContent).toMatch(/Hindi ma-generate ang larawan ng resibo/i);
    expect(errorAlert.className).toContain("border-[var(--color-destructive)]");
    expect(errorAlert.className).toContain("bg-[#FEF2F2]");
    expect(errorAlert.className).toContain("text-[#991B1B]");
    expect(screen.queryByRole("status")).toBeNull();

    // Subsequent retry succeeds -> switches back to role="status" with green styling
    fireEvent.click(saveBtn);

    const successStatus = await screen.findByRole("status");
    expect(successStatus.textContent).toMatch(/Na-download na ang resibo/i);
    expect(successStatus.className).toContain("border-[var(--color-success)]");
    expect(successStatus.className).toContain("bg-[#F0FDF4]");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("renders updated v2 3-category empty cart copy and 'Pagawa ng Tari' CTA in CartDrawer", async () => {
    window.localStorage.setItem(CART_STORAGE_KEY, "[]");

    function EmptyDrawerHarness() {
      const { openCart } = useCart();
      return (
        <>
          <button type="button" onClick={openCart}>
            Buksan Empty Cart
          </button>
          <CartDrawer settings={DEMO_STORE_SETTINGS} />
        </>
      );
    }

    render(
      <CartProvider>
        <EmptyDrawerHarness />
      </CartProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Buksan Empty Cart/i }));
    await waitFor(() => {
      expect(
        screen.getByText(
          /Pumili ng Pre-Cut Blade, Garol, Tari, o magpagawa ng custom tari \(Finish Garol\)/i
        )
      ).toBeTruthy();
    });
    expect(screen.getByRole("link", { name: /^Pagawa ng Tari$/i })).toBeTruthy();
  });
});
