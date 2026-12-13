// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_STORE_SETTINGS } from "@/lib/data/catalog-utils";
import {
  buildReceiptSummaryData,
  downloadOrShareReceiptPng,
  RECEIPT_CANVAS_WIDTH,
  renderOrderReceiptDataUrl,
} from "@/lib/media/receipt-image";
import {
  loadRecentOrders,
  MAX_RECENT_ORDERS,
  RECENT_ORDERS_STORAGE_KEY,
  removeRecentOrder,
  saveRecentOrder,
  type RecentOrderEntry,
} from "@/lib/orders/recent-orders";
import type { Order, OrderItem } from "@/types/store";

const SAMPLE_COP_ORDER: Order = {
  id: "ord-cop-1",
  order_code: "gg-2612-cop1",
  buyer_name: "Mang Ramon Cruz",
  buyer_phone: "09171234567",
  buyer_phone_last4: "4567",
  buyer_messenger: "Ramon Cruz",
  fulfillment_method: "cop",
  delivery_address: null,
  pickup_note: "LBC SM Calamba",
  shipping_payer: "buyer_direct",
  delivery_fee: null,
  tracking_number: null,
  payment_mode: "qr_deposit_plus_cop",
  payment_status: "pending_qr_verification",
  qr_code_label: "GCash",
  receipt_image_path: null,
  payment_reference: "GCASH-909090",
  items_subtotal: 2000,
  deposit_required: 1000,
  amount_paid: 0,
  final_total: 2000,
  balance_due: 1000,
  status: "new",
  seller_note: null,
  created_at: "2026-12-13T04:00:00Z",
  updated_at: "2026-12-13T04:00:00Z",
};

const SAMPLE_COD_ORDER: Order = {
  ...SAMPLE_COP_ORDER,
  id: "ord-cod-1",
  order_code: "GG-2612-COD1",
  fulfillment_method: "cod",
  delivery_address: "Brgy. San Isidro, Lipa City, Batangas",
  pickup_note: null,
  shipping_payer: "seller_paid_lbc",
  delivery_fee: 220,
  payment_mode: "qr_deposit_plus_cod",
  final_total: 2220,
  balance_due: 1220,
};

const SAMPLE_CUSTOM_ITEMS: OrderItem[] = [
  {
    id: "item-custom-1",
    order_id: "ord-cop-1",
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
      finish: "Finish Garol",
      notes: "Sakto sa katamtamang paa",
    },
    reference_image_path: null,
    is_for_quote: false,
    created_at: "2026-12-13T04:00:00Z",
  },
];

function createMockCanvasEnvironment(options: {
  emblemShouldError: boolean;
}) {
  const drawnTexts: string[] = [];
  const drawnTextEntries: Array<{ text: string; x: number; y: number }> = [];
  const filledRects: Array<{ x: number; y: number; w: number; h: number }> = [];
  const drawImageCalls: number[] = [];
  let createdCanvas: HTMLCanvasElement | null = null;

  const mockCtx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
      filledRects.push({ x, y, w, h });
    }),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    clip: vi.fn(),
    drawImage: vi.fn(() => {
      drawImageCalls.push(1);
    }),
    fillText: vi.fn((text: string, x = 0, y = 0) => {
      drawnTexts.push(String(text));
      drawnTextEntries.push({ text: String(text), x, y });
    }),
    measureText: vi.fn((text: string) => ({
      width: String(text).length * 9,
    })),
  };

  const originalCreateElement = document.createElement.bind(document);
  const createElementSpy = vi
    .spyOn(document, "createElement")
    .mockImplementation((tagName: string, elementOptions?: ElementCreationOptions) => {
      const element = originalCreateElement(tagName, elementOptions);
      if (tagName.toLowerCase() === "canvas") {
        const canvas = element as HTMLCanvasElement;
        createdCanvas = canvas;
        vi.spyOn(canvas, "getContext").mockImplementation(
          () => mockCtx as unknown as CanvasRenderingContext2D
        );
        vi.spyOn(canvas, "toDataURL").mockReturnValue(
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
        );
      }
      return element;
    });

  const OriginalImage = globalThis.Image;
  class MockImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    crossOrigin: string | null = null;
    naturalWidth = 200;
    naturalHeight = 200;
    width = 200;
    height = 200;
    private _src = "";

    get src() {
      return this._src;
    }

    set src(value: string) {
      this._src = value;
      queueMicrotask(() => {
        if (options.emblemShouldError) {
          this.onerror?.();
        } else {
          this.onload?.();
        }
      });
    }
  }

  vi.stubGlobal("Image", MockImage as unknown as typeof Image);

  return {
    drawnTexts,
    drawnTextEntries,
    filledRects,
    drawImageCalls,
    getCanvasHeight: () => createdCanvas?.height ?? 0,
    cleanup: () => {
      createElementSpy.mockRestore();
      vi.stubGlobal("Image", OriginalImage);
    },
  };
}

describe("recent-orders.ts (zero-PII localStorage shortcut)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("saves up to 5 recent orders, dedupes by uppercase orderCode newest-first, and removes cleanly", () => {
    expect(RECENT_ORDERS_STORAGE_KEY).toBe("mollaneda_recent_orders_v1");
    expect(MAX_RECENT_ORDERS).toBe(5);

    for (let i = 1; i <= 6; i++) {
      saveRecentOrder({
        orderCode: `gg-2612-000${i}`,
        buyerName: `Buyer ${i}`,
        createdAt: `2026-12-13T0${i}:00:00Z`,
        fulfillmentMethod: i % 2 === 0 ? "cop" : "cod",
        statusLabel: "Bago",
        finalTotal: 1000 * i,
      });
    }

    const afterSix = loadRecentOrders();
    expect(afterSix).toHaveLength(5);
    expect(afterSix.map((item) => item.orderCode)).toEqual([
      "GG-2612-0006",
      "GG-2612-0005",
      "GG-2612-0004",
      "GG-2612-0003",
      "GG-2612-0002",
    ]);

    // Re-saving an existing code in lowercase moves it to the top without duplicating
    saveRecentOrder({
      orderCode: "  gg-2612-0003 ",
      buyerName: "Buyer 3 Updated",
      createdAt: "2026-12-13T09:00:00Z",
      fulfillmentMethod: "cop",
      statusLabel: "Handa na sa LBC Branch (COP)",
      finalTotal: 3500,
    });

    const afterDedupe = loadRecentOrders();
    expect(afterDedupe).toHaveLength(5);
    expect(afterDedupe[0].orderCode).toBe("GG-2612-0003");
    expect(afterDedupe[0].buyerName).toBe("Buyer 3 Updated");
    expect(afterDedupe.filter((o) => o.orderCode === "GG-2612-0003")).toHaveLength(
      1
    );

    removeRecentOrder("gg-2612-0005");
    expect(loadRecentOrders().map((item) => item.orderCode)).toEqual([
      "GG-2612-0003",
      "GG-2612-0006",
      "GG-2612-0004",
      "GG-2612-0002",
    ]);
  });

  it("never persists phone numbers, addresses, messenger handles, or pickup notes", () => {
    const dirtyEntry = {
      orderCode: "GG-2612-SAFE",
      buyerName: "Mang Ramon",
      createdAt: "2026-12-13T04:00:00Z",
      fulfillmentMethod: "cod",
      statusLabel: "Nakumpirma",
      finalTotal: 1500,
      buyerPhone: "09171234567",
      buyer_phone: "09171234567",
      buyerPhoneLast4: "4567",
      buyer_phone_last4: "4567",
      deliveryAddress: "123 Secret Address, Lipa City",
      delivery_address: "123 Secret Address, Lipa City",
      buyerMessenger: "Secret Messenger",
      buyer_messenger: "Secret Messenger",
      pickupNote: "LBC Secret Branch",
      pickup_note: "LBC Secret Branch",
    } as RecentOrderEntry & Record<string, unknown>;

    saveRecentOrder(dirtyEntry);

    const rawStored = window.localStorage.getItem(RECENT_ORDERS_STORAGE_KEY) ?? "";
    expect(rawStored).toContain("GG-2612-SAFE");
    expect(rawStored).not.toContain("09171234567");
    expect(rawStored).not.toContain("4567");
    expect(rawStored).not.toContain("Secret Address");
    expect(rawStored).not.toContain("Secret Messenger");
    expect(rawStored).not.toContain("LBC Secret Branch");
  });
});

describe("receipt-image.ts (HTML5 Canvas PNG receipt + qrcode)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds exact Mollaneda Tari receipt summary lines for LBC COP and LBC COD orders", () => {
    const copSummary = buildReceiptSummaryData({
      order: SAMPLE_COP_ORDER,
      items: SAMPLE_CUSTOM_ITEMS,
      storeSettings: DEMO_STORE_SETTINGS,
      origin: "https://mollaneda-tari.vercel.app",
    });

    expect(copSummary.storeName).toBe("Mollaneda Tari");
    expect(copSummary.orderCode).toBe("GG-2612-COP1");
    expect(copSummary.fulfillmentLabel).toBe("LBC Cash on Pickup (LBC Branch)");
    expect(copSummary.destinationLabel).toBe("LBC Branch");
    expect(copSummary.destinationValue).toBe("LBC SM Calamba");
    expect(copSummary.trackingUrl).toBe(
      "https://mollaneda-tari.vercel.app/track?code=GG-2612-COP1"
    );
    expect(copSummary.phonesDisplay).toBe("0932 574 4332 / 0916 298 3019");
    expect(copSummary.facebookDisplay).toBe("fb.com/lyn.mollaneda.1");
    expect(copSummary.lbcFeeValue).not.toMatch(/₱0\s*\(Pick-?up\)/i);
    expect(
      copSummary.items[0].specLines.some((line) => line.includes("Finish Garol"))
    ).toBe(true);

    const codSummary = buildReceiptSummaryData({
      order: SAMPLE_COD_ORDER,
      items: SAMPLE_CUSTOM_ITEMS,
      storeSettings: DEMO_STORE_SETTINGS,
      origin: "https://mollaneda-tari.vercel.app",
    });

    expect(codSummary.fulfillmentLabel).toBe(
      "LBC Cash on Delivery (Door-to-Door)"
    );
    expect(codSummary.destinationLabel).toBe("Delivery Address");
    expect(codSummary.destinationValue).toBe(
      "Brgy. San Isidro, Lipa City, Batangas"
    );
    expect(codSummary.lbcFeeValue).toContain("₱220");
    expect(codSummary.totalValue).toBe("₱2,220");
  });

  it("renders a 800px PNG data URL with QR modules and falls back gracefully if the emblem image fails to load", async () => {
    expect(RECEIPT_CANVAS_WIDTH).toBe(800);

    const okCanvasEnv = createMockCanvasEnvironment({
      emblemShouldError: false,
    });

    const dataUrl = await renderOrderReceiptDataUrl({
      order: SAMPLE_COP_ORDER,
      items: SAMPLE_CUSTOM_ITEMS,
      storeSettings: DEMO_STORE_SETTINGS,
      origin: "https://mollaneda-tari.vercel.app",
    });

    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    const joinedText = okCanvasEnv.drawnTexts.join("\n");
    expect(joinedText).toContain("Mollaneda Tari");
    expect(joinedText).toContain("GG-2612-COP1");
    expect(joinedText).toContain("LBC SM Calamba");
    expect(joinedText).toContain("Finish Garol");
    expect(joinedText).toContain("0932 574 4332");
    expect(joinedText).toContain("0916 298 3019");
    expect(joinedText).toContain("fb.com/lyn.mollaneda.1");
    expect(okCanvasEnv.drawImageCalls.length).toBeGreaterThanOrEqual(1);
    expect(okCanvasEnv.filledRects.length).toBeGreaterThan(20);
    okCanvasEnv.cleanup();

    // Now simulate emblem image load error -> still produces crisp PNG without throwing
    const fallbackCanvasEnv = createMockCanvasEnvironment({
      emblemShouldError: true,
    });

    const fallbackDataUrl = await renderOrderReceiptDataUrl({
      order: SAMPLE_COP_ORDER,
      items: SAMPLE_CUSTOM_ITEMS,
      storeSettings: DEMO_STORE_SETTINGS,
      origin: "https://mollaneda-tari.vercel.app",
    });

    expect(fallbackDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(fallbackCanvasEnv.drawnTexts.join("\n")).toContain("GG-2612-COP1");
    expect(fallbackCanvasEnv.drawImageCalls).toHaveLength(0);
    fallbackCanvasEnv.cleanup();
  });

  it("wraps long payment references and expands QR card height cleanly for 4+ wrapped tracking URL lines without vertical collision", async () => {
    const shortEnv = createMockCanvasEnvironment({ emblemShouldError: true });
    await renderOrderReceiptDataUrl({
      order: SAMPLE_COP_ORDER,
      items: SAMPLE_CUSTOM_ITEMS,
      storeSettings: DEMO_STORE_SETTINGS,
      origin: "https://mollaneda.ph",
    });
    const shortHeight = shortEnv.getCanvasHeight();
    shortEnv.cleanup();

    const longRef =
      "INSTAPAY-REF-20261213-LONG-BANK-TRANSACTION-CODE-000111222333444555666777888999-EXTRA-VERIFICATION-SEGMENT";
    const longOrigin =
      "https://mollaneda-tari-preview-branch-deployment-very-long-subdomain-example-host.vercel.app/storefront/custom-path/nested-segment/region-calabarzon-philippines/v2-order-tracking-portal";

    const longEnv = createMockCanvasEnvironment({ emblemShouldError: true });
    const dataUrl = await renderOrderReceiptDataUrl({
      order: {
        ...SAMPLE_COP_ORDER,
        payment_reference: longRef,
      },
      items: SAMPLE_CUSTOM_ITEMS,
      storeSettings: DEMO_STORE_SETTINGS,
      origin: longOrigin,
    });

    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);

    // Canvas grew to accommodate wrapped payment reference lines and 4+ tracking URL lines
    const longHeight = longEnv.getCanvasHeight();
    expect(longHeight).toBeGreaterThan(shortHeight + 60);

    // Long payment reference wrapped into multiple drawn chunks and sits above Subtotal row
    const refLabelIdx = longEnv.drawnTextEntries.findIndex(
      (entry) => entry.text === "Reference Number:"
    );
    const subtotalLabelIdx = longEnv.drawnTextEntries.findIndex(
      (entry) => entry.text === "Subtotal ng mga Talim:"
    );
    expect(refLabelIdx).toBeGreaterThan(-1);
    expect(subtotalLabelIdx).toBeGreaterThan(refLabelIdx + 2);
    const refLineEntries = longEnv.drawnTextEntries.slice(
      refLabelIdx + 1,
      subtotalLabelIdx
    );
    expect(refLineEntries.length).toBeGreaterThanOrEqual(2);
    expect(refLineEntries.map((e) => e.text).join("")).toBe(longRef);
    const lastRefLineY = refLineEntries[refLineEntries.length - 1].y;
    const subtotalY = longEnv.drawnTextEntries[subtotalLabelIdx].y;
    expect(subtotalY - lastRefLineY).toBeGreaterThanOrEqual(24);

    // Long tracking URL wrapped into 4+ lines and bottom-most line stays comfortably above the footer
    const trackingLabelIdx = longEnv.drawnTextEntries.findIndex(
      (entry) => entry.text === "TRACKING LINK:"
    );
    const footerTitleIdx = longEnv.drawnTextEntries.findIndex((entry) =>
      entry.text.includes("Pre-Cut Blade, Garol & Custom Tari")
    );
    expect(trackingLabelIdx).toBeGreaterThan(-1);
    expect(footerTitleIdx).toBeGreaterThan(trackingLabelIdx + 4);
    const urlLineEntries = longEnv.drawnTextEntries.slice(
      trackingLabelIdx + 1,
      footerTitleIdx
    );
    expect(urlLineEntries.length).toBeGreaterThanOrEqual(4);
    const lastUrlLineY = urlLineEntries[urlLineEntries.length - 1].y;
    // Footer top starts at footerTitleY - 34, and QR box bottom is 22px above footer top
    const qrBoxBottomY = longEnv.drawnTextEntries[footerTitleIdx].y - 34 - 22;
    expect(qrBoxBottomY - lastUrlLineY).toBeGreaterThanOrEqual(24);

    longEnv.cleanup();
  });

  it("triggers PNG download and supports Web Share API fallback in downloadOrShareReceiptPng", async () => {
    const sampleDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

    const anchorClicks: Array<{ download: string; href: string }> = [];
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const el = originalCreateElement(tagName);
      if (tagName.toLowerCase() === "a") {
        const anchor = el as HTMLAnchorElement;
        vi.spyOn(anchor, "click").mockImplementation(() => {
          anchorClicks.push({
            download: anchor.download,
            href: anchor.href,
          });
        });
      }
      return el;
    });

    Object.defineProperty(URL, "createObjectURL", {
      value: vi.fn(() => "blob:receipt-1"),
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: vi.fn(),
      configurable: true,
    });

    const downloadOutcome = await downloadOrShareReceiptPng({
      dataUrl: sampleDataUrl,
      orderCode: "gg-2612-cop1",
    });

    expect(downloadOutcome).toBe("downloaded");
    expect(anchorClicks).toHaveLength(1);
    expect(anchorClicks[0].download).toBe("mollaneda-tari-resibo-GG-2612-COP1.png");

    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, "share", {
      value: shareMock,
      configurable: true,
    });
    Object.defineProperty(navigator, "canShare", {
      value: canShareMock,
      configurable: true,
    });

    const shareOutcome = await downloadOrShareReceiptPng({
      dataUrl: sampleDataUrl,
      orderCode: "GG-2612-COP1",
      preferShare: true,
    });

    expect(shareOutcome).toBe("shared");
    expect(canShareMock).toHaveBeenCalledTimes(1);
    expect(shareMock).toHaveBeenCalledTimes(1);
  });
});
