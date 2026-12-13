// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CartProvider } from "@/components/cart/CartProvider";
import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";
import { StoreSidebar } from "@/components/layout/StoreSidebar";
import { DEMO_PRODUCTS, DEMO_STORE_SETTINGS } from "@/lib/data/catalog-utils";

const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    replace: mockReplace,
  }),
}));

describe("StoreSidebar and CatalogBrowser category highlight synchronization", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    mockReplace.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("updates StoreSidebar active highlight immediately when CatalogBrowser switches tabs or resets filters even before URL search updates", () => {
    render(
      React.createElement(
        CartProvider,
        null,
        React.createElement(StoreSidebar, {
          settings: DEMO_STORE_SETTINGS,
          mobileOpen: false,
          onCloseMobile: vi.fn(),
          onOpenTour: vi.fn(),
        }),
        React.createElement(CatalogBrowser, {
          products: DEMO_PRODUCTS,
          settings: DEMO_STORE_SETTINGS,
          initialCategory: "all",
        })
      )
    );

    const sidebarNav = screen.getByRole("navigation", {
      name: "Pangunahing Menu",
    });
    const allNavLink = within(sidebarNav).getByRole("link", {
      name: /Lahat ng Talim/i,
    });
    const preCutNavLink = within(sidebarNav).getByRole("link", {
      name: /Pre-Cut Blade/i,
    });
    const garolNavLink = within(sidebarNav).getByRole("link", {
      name: /^Garol$/i,
    });
    const tariNavLink = within(sidebarNav).getByRole("link", {
      name: /^Tari$/i,
    });

    expect(
      within(sidebarNav).getByRole("link", { name: /^Pagawa ng Tari$/i })
    ).toBeTruthy();

    expect(allNavLink.getAttribute("aria-current")).toBe("page");
    expect(preCutNavLink.getAttribute("aria-current")).toBeNull();
    expect(garolNavLink.getAttribute("aria-current")).toBeNull();
    expect(tariNavLink.getAttribute("aria-current")).toBeNull();

    // Dual contacts & official emblem inside StoreSidebar
    expect(screen.getByText(/Kontakin si Lyn \/ Mollaneda Tari/i)).toBeTruthy();
    expect(screen.getByText("0932 574 4332")).toBeTruthy();
    expect(screen.getByText("0916 298 3019")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Message sa Facebook/i }).getAttribute("href")
    ).toBe("https://www.facebook.com/lyn.mollaneda.1");
    expect(
      document.querySelector('img[src="/images/mollaneda-tari-logo.jpg"]')
    ).toBeTruthy();

    // Click Pre-Cut Blade tab inside CatalogBrowser; mockReplace does NOT mutate window.location.search synchronously
    fireEvent.click(
      screen.getByRole("button", { name: /^Pre-Cut Blade$/i })
    );

    expect(mockReplace).toHaveBeenCalledWith("/?category=pre_cut_blade", {
      scroll: false,
    });
    expect(preCutNavLink.getAttribute("aria-current")).toBe("page");
    expect(allNavLink.getAttribute("aria-current")).toBeNull();

    // Switch to Garol tab
    fireEvent.click(screen.getByRole("button", { name: /^Garol$/i }));

    expect(mockReplace).toHaveBeenCalledWith("/?category=garol", {
      scroll: false,
    });
    expect(garolNavLink.getAttribute("aria-current")).toBe("page");
    expect(preCutNavLink.getAttribute("aria-current")).toBeNull();

    // Switch to Tari tab
    fireEvent.click(screen.getByRole("button", { name: /^Tari$/i }));

    expect(mockReplace).toHaveBeenCalledWith("/?category=tari", {
      scroll: false,
    });
    expect(tariNavLink.getAttribute("aria-current")).toBe("page");
    expect(garolNavLink.getAttribute("aria-current")).toBeNull();

    // Reset filters inside CatalogBrowser
    fireEvent.click(
      screen.getByRole("button", { name: /I-reset ang Filter/i })
    );

    expect(mockReplace).toHaveBeenCalledWith("/", { scroll: false });
    expect(allNavLink.getAttribute("aria-current")).toBe("page");
    expect(tariNavLink.getAttribute("aria-current")).toBeNull();
  });

  it("updates StoreSidebar active highlight on CustomEvent gg-category-change", () => {
    render(
      React.createElement(
        CartProvider,
        null,
        React.createElement(StoreSidebar, {
          settings: DEMO_STORE_SETTINGS,
          mobileOpen: false,
          onCloseMobile: vi.fn(),
          onOpenTour: vi.fn(),
        })
      )
    );

    const sidebarNav = screen.getByRole("navigation", {
      name: "Pangunahing Menu",
    });
    const garolNavLink = within(sidebarNav).getByRole("link", {
      name: /^Garol$/i,
    });
    expect(garolNavLink.getAttribute("aria-current")).toBeNull();

    act(() => {
      window.dispatchEvent(
        new CustomEvent("gg-category-change", { detail: "garol" })
      );
    });

    expect(garolNavLink.getAttribute("aria-current")).toBe("page");
  });
});
