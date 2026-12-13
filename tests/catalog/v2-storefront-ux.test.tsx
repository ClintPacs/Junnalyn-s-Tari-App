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
import { CartProvider } from "@/components/cart/CartProvider";
import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";
import { ProductPurchaseBox } from "@/components/catalog/ProductPurchaseBox";
import { CustomTariBuilder } from "@/components/custom-tari/CustomTariBuilder";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { StoreShell } from "@/components/layout/StoreShell";
import { SellerContactButtons } from "@/components/order/SellerContactButtons";
import { CART_STORAGE_KEY, readCartFromStorage } from "@/lib/cart/storage";
import * as compressModule from "@/lib/media/compress";
import {
  DEMO_CUSTOM_TARI_OPTIONS,
  DEMO_PRODUCTS,
  DEMO_STORE_SETTINGS,
} from "@/lib/data/catalog-utils";
import type { CustomTariOption } from "@/types/store";

const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    replace: mockReplace,
  }),
}));

describe("Task 3 v2 Storefront UX: Zero-Scroll Home, Dual-Contact Shell, and 3-Step Pagawa ng Tari", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    mockReplace.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders CatalogBrowser with slim Brand Strip, single-row 3-category tabs, and collapsed-by-default Filter toggle with active count badge", () => {
    render(
      <CatalogBrowser
        products={DEMO_PRODUCTS}
        settings={{ ...DEMO_STORE_SETTINGS, logo_path: "" }}
        initialCategory="all"
      />
    );

    // Slim brand strip with official emblem fallback & compact Pagawa ng Tari CTA
    const brandImg = document.querySelector(
      'img[src="/images/mollaneda-tari-logo.jpg"]'
    );
    expect(brandImg).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Mollaneda Tari" })
    ).toBeTruthy();

    // Category tabs: Lahat, Pre-Cut Blade, Garol, Tari, Pagawa ng Tari
    const categorySection = screen.getByRole("region", {
      name: "Mga Kategorya ng Paninda",
    });
    expect(
      within(categorySection).getByRole("button", { name: /^Lahat$/i })
    ).toBeTruthy();
    expect(
      within(categorySection).getByRole("button", { name: /^Pre-Cut Blade$/i })
    ).toBeTruthy();
    expect(
      within(categorySection).getByRole("button", { name: /^Garol$/i })
    ).toBeTruthy();
    expect(
      within(categorySection).getByRole("button", { name: /^Tari$/i })
    ).toBeTruthy();
    expect(
      within(categorySection)
        .getByRole("link", { name: /Pagawa ng Tari/i })
        .getAttribute("href")
    ).toBe("/custom-tari");

    // Stage / Bakal / Ring filter chips are collapsed by default
    const filterToggle = screen.getByRole("button", { name: /^Filter$/i });
    expect(filterToggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Lahat ng Stage")).toBeNull();
    expect(screen.queryByText("Lahat ng Bakal")).toBeNull();
    expect(screen.queryByText("Lahat ng Ring")).toBeNull();

    // Clicking "Filter" opens Stage / Bakal / Ring chips
    fireEvent.click(filterToggle);
    expect(filterToggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Lahat ng Stage")).toBeTruthy();
    expect(screen.getByText("Lahat ng Bakal")).toBeTruthy();
    expect(screen.getByText("Lahat ng Ring")).toBeTruthy();
  });

  it("updates CatalogBrowser Filter active count badge when Stage and Bakal filters are chosen and resets cleanly", () => {
    render(
      <CatalogBrowser
        products={DEMO_PRODUCTS}
        settings={DEMO_STORE_SETTINGS}
        initialCategory="all"
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /^Filter$/i }));
    expect(screen.getByText("Lahat ng Ring")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Semi-Finish" }));
    fireEvent.click(screen.getByRole("button", { name: "Spring Steel" }));

    const badgeButton = screen.getByRole("button", { name: /Filter \(2\)/i });
    expect(badgeButton).toBeTruthy();
    expect(screen.getByText(/Ipinapakita ang 1 na produkto/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /I-reset ang Filter/i }));
    expect(screen.getByRole("button", { name: /^Filter$/i })).toBeTruthy();
    expect(screen.getByText(/Ipinapakita ang 4 na produkto/i)).toBeTruthy();
  });

  it("renders SellerContactButtons, StoreShell mobile header emblem, and StoreFooter with both PH phone numbers and Facebook link", () => {
    const { unmount } = render(
      <SellerContactButtons
        messengerUrl="https://www.facebook.com/lyn.mollaneda.1"
        smsNumber="09325744332"
        smsNumberSecondary="09162983019"
        smsMessage="Tanong tungkol sa order"
      />
    );

    const fbLink = screen.getByRole("link", { name: /Message sa Facebook/i });
    expect(fbLink.getAttribute("href")).toBe(
      "https://www.facebook.com/lyn.mollaneda.1"
    );

    expect(screen.getByText("0932 574 4332")).toBeTruthy();
    expect(screen.getByText("0916 298 3019")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /Tawag.*0932 574 4332/i })
        .getAttribute("href")
    ).toBe("tel:+639325744332");
    expect(
      screen
        .getByRole("link", { name: /Text.*0932 574 4332/i })
        .getAttribute("href")
    ).toContain("sms:+639325744332");
    expect(
      screen
        .getByRole("link", { name: /Tawag.*0916 298 3019/i })
        .getAttribute("href")
    ).toBe("tel:+639162983019");
    expect(
      screen
        .getByRole("link", { name: /Text.*0916 298 3019/i })
        .getAttribute("href")
    ).toContain("sms:+639162983019");

    unmount();

    // StoreShell renders emblem in both sidebar and mobile top bar + StoreFooter dual contacts
    window.localStorage.setItem("gg_store_tour_seen_v1", "1");
    render(
      <CartProvider>
        <StoreShell settings={{ ...DEMO_STORE_SETTINGS, logo_path: "" }}>
          <div>Nilalaman</div>
        </StoreShell>
      </CartProvider>
    );

    const emblems = document.querySelectorAll(
      'img[src="/images/mollaneda-tari-logo.jpg"]'
    );
    expect(emblems.length).toBeGreaterThanOrEqual(2);

    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer).getByText(/Kontakin si Lyn \/ Mollaneda Tari/i)
    ).toBeTruthy();
    expect(within(footer).getByText("0932 574 4332")).toBeTruthy();
    expect(within(footer).getByText("0916 298 3019")).toBeTruthy();
    expect(
      within(footer)
        .getByRole("link", { name: /Message sa Facebook/i })
        .getAttribute("href")
    ).toBe("https://www.facebook.com/lyn.mollaneda.1");
  });

  it("renders StoreFooter cleanly even when secondary phone is omitted", () => {
    render(
      <StoreFooter
        settings={{ ...DEMO_STORE_SETTINGS, sms_number_secondary: "" }}
      />
    );
    expect(screen.getByText("0932 574 4332")).toBeTruthy();
    expect(screen.queryByText("0916 298 3019")).toBeNull();
  });

  it("walks through the 3-step CustomTariBuilder wizard locked to Finish Garol, preserves selections on Bumalik, and adds 4-option Finish Garol item to cart", async () => {
    // Include an active finish option to verify UI completely ignores/hides Finish selection and delta
    const optionsWithActiveLegacyFinish: CustomTariOption[] = [
      ...DEMO_CUSTOM_TARI_OPTIONS,
      {
        id: "20000000-0000-4000-8000-000000000099",
        group_key: "finish",
        label: "Legacy Mirror Polish Test",
        price_delta: 400,
        is_active: true,
        sort_order: 99,
        created_at: "2026-12-13T00:00:00Z",
      },
    ];

    render(
      <CartProvider>
        <CustomTariBuilder
          settings={DEMO_STORE_SETTINGS}
          options={optionsWithActiveLegacyFinish}
        />
      </CartProvider>
    );

    // Step 1: Gold Finish Garol notice + NO Finish picker + Curve & Length only
    expect(
      screen.getByText(/Lahat ng Pagawa ng Tari ay Finish Garol/i)
    ).toBeTruthy();
    expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    expect(screen.queryByText("Legacy Mirror Polish Test")).toBeNull();
    expect(screen.queryByText(/Klase ng Bakal/i)).toBeNull();
    expect(screen.queryByText(/Ring Setup/i)).toBeNull();
    expect(document.getElementById("custom-tari-photo")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Double Slasher \/ Malalim na Kurba/i,
      })
    );
    fireEvent.click(screen.getByRole("button", { name: /3\.0"/i }));

    // Advance to Step 2 (Bakal & Ring)
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 2 ng 3/i)).toBeTruthy();
    expect(screen.queryByText(/Estilo \/ Kurba ng Talim/i)).toBeNull();
    expect(screen.getByText(/Klase ng Bakal/i)).toBeTruthy();
    expect(screen.getByText(/Ring Setup/i)).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: /Japanese Steel \(Imported\)/i })
    );
    fireEvent.click(
      screen.getByRole("button", { name: /May Ring — Standard Size/i })
    );

    // Advance to Step 3 (Dami, Pa-quote, Notes, Sample Photo, Summary, Submit)
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 3 ng 3/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "1 piraso" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "6 piraso" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "12 piraso" })).toBeTruthy();
    expect(document.getElementById("custom-tari-photo")).toBeTruthy();
    expect(screen.getAllByText(/Finish Garol/i).length).toBeGreaterThanOrEqual(
      2
    );

    fireEvent.click(screen.getByRole("button", { name: "6 piraso" }));
    fireEvent.change(
      screen.getByLabelText(/Karagdagang Detalye \/ Request/i),
      {
        target: { value: "Saktong hasa lang po" },
      }
    );

    // Step back to Step 2 and Step 1, then forward again — all choices, qty, and notes preserved
    fireEvent.click(screen.getByRole("button", { name: /Bumalik/i }));
    expect(screen.getByText(/Hakbang 2 ng 3/i)).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: /Japanese Steel \(Imported\)/i })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: /May Ring — Standard Size/i })
        .getAttribute("aria-pressed")
    ).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: /Bumalik/i }));
    expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: /Double Slasher \/ Malalim na Kurba/i })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(
      screen.getByRole("button", { name: /3\.0"/i }).getAttribute("aria-pressed")
    ).toBe("true");

    // Advance back to Step 3 and verify qty & notes preserved
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(
      (document.getElementById("custom-tari-qty") as HTMLInputElement).value
    ).toBe("6");
    expect(
      (document.getElementById("custom-tari-notes") as HTMLTextAreaElement)
        .value
    ).toBe("Saktong hasa lang po");

    // Submit on Step 3 -> adds Finish Garol item with 4 optionIds
    fireEvent.click(
      screen.getByRole("button", { name: /Idagdag sa Cart/i })
    );

    await waitFor(() => {
      const saved = readCartFromStorage(window.localStorage);
      expect(saved).toHaveLength(1);
      const item = saved[0];
      expect(item.itemType).toBe("custom_tari");
      if (item.itemType === "custom_tari") {
        expect(item.specs.finish).toBe("Finish Garol");
        expect(item.optionIds).toEqual([
          "20000000-0000-4000-8000-000000000003",
          "20000000-0000-4000-8000-000000000014",
          "20000000-0000-4000-8000-000000000023",
          "20000000-0000-4000-8000-000000000032",
        ]);
        expect(item.optionIds).not.toContain(
          "20000000-0000-4000-8000-000000000099"
        );
        // 1200 + 200 (Double Slasher) + 100 (3.0") + 350 (Japanese Steel) + 100 (Standard Ring) = 1950
        expect(item.unitPrice).toBe(1950);
        expect(item.quantity).toBe(6);
        expect(item.notes).toBe("Saktong hasa lang po");
      }
    });
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeTruthy();
  });

  it("blocks advancing CustomTariBuilder step when required options on the current step are unselected", () => {
    const { rerender } = render(
      <CartProvider>
        <CustomTariBuilder settings={DEMO_STORE_SETTINGS} options={[]} />
      </CartProvider>
    );

    rerender(
      <CartProvider>
        <CustomTariBuilder
          settings={DEMO_STORE_SETTINGS}
          options={DEMO_CUSTOM_TARI_OPTIONS}
        />
      </CartProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("supports Pa-quote toggle in CustomTariBuilder Step 3 and shows Pagawa ng Tari (Finish Garol) CTA on sold-out ProductPurchaseBox", async () => {
    const { unmount } = render(
      <CartProvider>
        <CustomTariBuilder
          settings={DEMO_STORE_SETTINGS}
          options={DEMO_CUSTOM_TARI_OPTIONS}
        />
      </CartProvider>
    );

    // Jump through step pills / buttons to Step 3 and toggle Pa-quote
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 3 ng 3/i)).toBeTruthy();

    fireEvent.click(
      screen.getByLabelText(/May espesyal na request — pa-quote muna sa seller/i)
    );
    expect(screen.getAllByText("Pa-quote pa").length).toBeGreaterThanOrEqual(2);

    // Step pill 1 jumps straight back to Step 1
    fireEvent.click(screen.getByRole("button", { name: /1\.\s*Hugis at Haba/i }));
    expect(screen.getByText(/Hakbang 1 ng 3/i)).toBeTruthy();

    // Advance back to Step 3 and submit quote item
    fireEvent.click(screen.getByRole("button", { name: /3\.\s*Dami at Detalye/i }));
    expect(screen.getByText(/Hakbang 3 ng 3/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Idagdag sa Cart/i }));

    await waitFor(() => {
      const saved = readCartFromStorage(window.localStorage);
      expect(saved).toHaveLength(1);
      expect(saved[0].itemType).toBe("custom_tari");
      if (saved[0].itemType === "custom_tari") {
        expect(saved[0].isForQuote).toBe(true);
        expect(saved[0].unitPrice).toBeNull();
        expect(saved[0].specs.finish).toBe("Finish Garol");
      }
    });

    unmount();

    const soldOutProduct = DEMO_PRODUCTS.find((p) => !p.in_stock)!;
    render(
      <CartProvider>
        <ProductPurchaseBox product={soldOutProduct} customTariEnabled={true} />
      </CartProvider>
    );
    expect(
      screen
        .getByRole("link", { name: /Pagawa ng Tari \(Finish Garol\)/i })
        .getAttribute("href")
    ).toBe("/custom-tari");
  });

  it("blocks Enter/form submission while a sample photo is uploading in CustomTariBuilder and clears stale addedFeedback when inputs change", async () => {
    vi.spyOn(compressModule, "compressImageFile").mockImplementation(
      async (file) => file
    );
    Object.defineProperty(URL, "createObjectURL", {
      value: vi.fn(() => "blob:sample-preview"),
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: vi.fn(),
      configurable: true,
    });

    let resolveUpload!: (response: Response) => void;
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveUpload = resolve;
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <CartProvider>
        <CustomTariBuilder
          settings={DEMO_STORE_SETTINGS}
          options={DEMO_CUSTOM_TARI_OPTIONS}
        />
      </CartProvider>
    );

    // Move to Step 3
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    fireEvent.click(screen.getByRole("button", { name: /Susunod/i }));
    expect(screen.getByText(/Hakbang 3 ng 3/i)).toBeTruthy();

    // Start sample photo upload (kept pending)
    const photoInput = document.getElementById(
      "custom-tari-photo"
    ) as HTMLInputElement;
    fireEvent.change(photoInput, {
      target: {
        files: [new File(["sample"], "sample.jpg", { type: "image/jpeg" })],
      },
    });

    await waitFor(() => {
      expect(screen.getByText(/Ina-upload ang larawan/i)).toBeTruthy();
    });

    // Simulate Enter-key form submit while uploadingPhoto is true -> must be blocked
    const form = document.querySelector("form")!;
    fireEvent.submit(form);
    expect(readCartFromStorage(window.localStorage)).toHaveLength(0);
    expect(screen.queryByRole("status")).toBeNull();

    // Resolve upload and submit -> attaches referenceImagePath
    resolveUpload(
      new Response(
        JSON.stringify({ path: "references/2026-12/sample-ok.jpg" }),
        { status: 201, headers: { "content-type": "application/json" } }
      )
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Na-upload na at naka-attach sa iyong custom tari/i)
      ).toBeTruthy();
    });

    fireEvent.submit(form);

    await waitFor(() => {
      const saved = readCartFromStorage(window.localStorage);
      expect(saved).toHaveLength(1);
      if (saved[0]?.itemType === "custom_tari") {
        expect(saved[0].referenceImagePath).toBe(
          "references/2026-12/sample-ok.jpg"
        );
      }
    });
    expect(screen.getByRole("status")).toBeTruthy();

    // Editing quantity clears stale addedFeedback banner
    fireEvent.click(screen.getByRole("button", { name: "6 piraso" }));
    expect(screen.queryByRole("status")).toBeNull();

    // Re-add then edit notes -> clears addedFeedback
    fireEvent.submit(form);
    await waitFor(() => {
      expect(screen.getByRole("status")).toBeTruthy();
    });
    fireEvent.change(
      screen.getByLabelText(/Karagdagang Detalye \/ Request/i),
      { target: { value: "Bagong note" } }
    );
    expect(screen.queryByRole("status")).toBeNull();

    // Re-add then toggle quote -> clears addedFeedback
    fireEvent.submit(form);
    await waitFor(() => {
      expect(screen.getByRole("status")).toBeTruthy();
    });
    fireEvent.click(
      screen.getByLabelText(/May espesyal na request — pa-quote muna sa seller/i)
    );
    expect(screen.queryByRole("status")).toBeNull();
  });
});
