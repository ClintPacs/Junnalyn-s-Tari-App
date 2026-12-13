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
import {
  CART_STORAGE_KEY,
  type CartItem,
  type CustomTariCartItem,
} from "@/lib/cart/storage";
import { DEMO_STORE_SETTINGS } from "@/lib/data/catalog-utils";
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
    account_name: "Ramon Pandayan",
    account_number: "09171234567",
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
    "20000000-0000-4000-8000-000000000042",
  ],
  specs: {
    curve: "Double Slasher",
    length: '3.0"',
    steel: "Spring Steel",
    ring: "May Ring — Standard Size",
    finish: "Finish / Handa na sa Laban",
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
    title: 'Rough Garol 3" Molye',
    category: "pre_cut_blade",
    unitPrice: 500,
    quantity: 2,
    imagePath: null,
    specsSummary: 'Rough Garol • 3.0" • Molye • Walang Ring',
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

const SAMPLE_SAVED_ITEMS: OrderItem[] = [
  {
    id: "oi-1",
    order_id: "ord-1",
    item_type: "catalog",
    product_id: "10000000-0000-4000-8000-000000000101",
    title_snapshot: 'Rough Garol 3" Molye',
    unit_price_snapshot: 500,
    quantity: 2,
    custom_specs_json: null,
    reference_image_path: null,
    is_for_quote: false,
    created_at: "2026-12-13T04:00:00Z",
  },
];

describe("Task 5 UI: CheckoutForm, OrderConfirmationActions, and OrderTracker", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockPush.mockReset();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("enforces deposit_required_for_custom, requires QR proof, and saves confirmation snapshot on submit", async () => {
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
      expect(screen.getByText("1. Detalye ng Umorder")).toBeTruthy();
    });

    // Spec §5.1 LBC notice visible
    expect(
      screen.getByText(/Hindi pa kasama ang LBC shipping fee sa total/i)
    ).toBeTruthy();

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

    // Fill buyer details & address, omit receipt and reference -> blocked inline
    fireEvent.change(screen.getByLabelText(/Buong Pangalan/i), {
      target: { value: "Mang Ramon Cruz" },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: "0917 123 4567" },
    });
    fireEvent.change(screen.getByLabelText(/Kumpletong Delivery Address/i), {
      target: { value: "Brgy. San Isidro, Lipa City, Batangas" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /I-confirm at Ipadala ang Order/i })
    );

    expect(
      screen.getByText(
        /Mag-upload ng screenshot ng receipt o maglagay ng Reference Number/i
      )
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    // Enter reference number and submit -> calls POST /api/orders, stores snapshot, clears cart, navigates
    fireEvent.change(screen.getByLabelText(/Reference Number ng Bayad/i), {
      target: { value: "GCASH-112233" },
    });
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
    };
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

    // Calm redirecting state shown instead of empty-cart flash
    expect(
      screen.getByText(/Natanggap ang order, binubuksan ang detalye/i)
    ).toBeTruthy();
    expect(screen.queryByText(/Walang laman ang iyong cart/i)).toBeNull();
  });

  it("shows For Quote deferral notice in CheckoutForm when cart has a quote item", async () => {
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
      expect(
        screen.getByText(/Pa-quote muna sa Seller \(Walang Bayad Ngayon\)/i)
      ).toBeTruthy();
    });

    expect(
      screen.queryByRole("button", { name: /Full Payment via Bank/i })
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: /Ipadala ang Quote Request/i })
    ).toBeTruthy();
  });

  it("renders OrderConfirmationActions from sessionStorage and handles missing snapshot privately", async () => {
    // Missing snapshot case -> does NOT expose details, links to /track?code=...
    const { unmount } = render(
      <OrderConfirmationActions
        orderCode="GG-2612-K9P2"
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
      "/track?code=GG-2612-K9P2"
    );

    unmount();

    // Present snapshot case -> renders Order Code, Copy, Messenger, SMS, and Track
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    window.sessionStorage.setItem(
      getOrderConfirmationStorageKey("GG-2612-K9P2"),
      JSON.stringify({
        order: SAMPLE_SAVED_ORDER,
        items: SAMPLE_SAVED_ITEMS,
        storeSettings: DEMO_STORE_SETTINGS,
        savedAt: "2026-12-13T04:00:00Z",
      })
    );

    render(
      <OrderConfirmationActions
        orderCode="GG-2612-K9P2"
        settings={DEMO_STORE_SETTINGS}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("GG-2612-K9P2")).toBeTruthy();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Kopyahin ang Order Details/i })
    );
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Nakopya na!")).toBeTruthy();
    });
    expect(writeTextMock.mock.calls[0][0]).toContain("GG-2612-K9P2");

    const smsLink = screen.getByRole("link", { name: /Mag-text \(SMS\)/i });
    expect(smsLink.getAttribute("href")).toContain("sms:+639325744332");
    expect(smsLink.getAttribute("href")).toContain("GG-2612-K9P2");
  });

  it("renders read-only OrderTracker result with status steps, LBC tracking, seller note, and re-upload prompt", async () => {
    const trackedDto: TrackedOrderDTO = {
      order_code: "GG-2612-K9P2",
      buyer_name: "Mang Ramon Cruz",
      fulfillment_method: "cod",
      shipping_payer: "seller_paid_lbc",
      payment_mode: "qr_deposit_plus_cod",
      payment_status: "reupload_requested",
      status: "shipped",
      status_label: "Ipinadala na (Shipped)",
      payment_status_label: "Paki-send ulit ng Receipt sa Messenger/SMS",
      payment_mode_label: "Partial QR Downpayment + COD",
      items_subtotal: 2000,
      deposit_required: 1000,
      delivery_fee: 250,
      amount_paid: 1000,
      final_total: 2250,
      balance_due: 1250,
      tracking_number: "LBC-998877",
      seller_note: "Naipadala na sa LBC kaninang umaga.",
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

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(trackedDto), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <OrderTracker initialCode="gg-2612-k9p2" settings={DEMO_STORE_SETTINGS} />
    );

    const codeInput = screen.getByLabelText(/Order Code/i) as HTMLInputElement;
    expect(codeInput.value).toBe("GG-2612-K9P2");

    fireEvent.change(screen.getByLabelText(/Huling 4 na Numero ng Mobile/i), {
      target: { value: "4567" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Hanapin ang Order/i })
    );

    await waitFor(() => {
      expect(screen.getByText("LBC-998877")).toBeTruthy();
    });

    expect(screen.getByText("Naipadala na sa LBC kaninang umaga.")).toBeTruthy();
    expect(screen.getByText(/Paki-send ulit ng QR Receipt Screenshot/i)).toBeTruthy();
    expect(screen.getByText("₱2,250")).toBeTruthy();
    expect(screen.getByText("₱1,250")).toBeTruthy();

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
    expect(screen.queryByText(/Paki-send ulit ng QR Receipt Screenshot/i)).toBeNull();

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

  it("clears failed upload previews in CheckoutForm and CustomTariBuilder, recommends Full QR when deposit option is disabled, and shows mixed Pa-quote subtotal in CartDrawer", async () => {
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

    // CustomTariBuilder clears previewUrl on failed upload (located on Step 3 of 3-step wizard)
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
});
