// @vitest-environment jsdom
import React from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CartProvider, useCart } from "@/components/cart/CartProvider";
import {
  CART_STORAGE_KEY,
  addCatalogItemToCart,
  addCustomTariItemToCart,
  clearCartItems,
  getCartFixedSubtotal,
  getCartItemCount,
  readCartFromStorage,
  removeCartItem,
  writeCartToStorage,
  type CartItem,
} from "@/lib/cart/storage";

function CartHarness() {
  const {
    items,
    itemCount,
    fixedSubtotal,
    addCatalogItem,
    addCustomTariItem,
    removeItem,
    clearCart,
  } = useCart();

  return React.createElement(
    "div",
    null,
    React.createElement("span", { "data-testid": "count" }, itemCount),
    React.createElement("span", { "data-testid": "subtotal" }, fixedSubtotal),
    React.createElement("span", { "data-testid": "lines" }, items.length),
    React.createElement(
      "button",
      {
        type: "button",
        onClick: () =>
          addCatalogItem({
            productId: "prod-rough-garol",
            slug: "rough-garol-3-molye-walang-ring",
            title: 'Rough Garol 3" Molye (Walang Ring)',
            category: "pre_cut_garol",
            unitPrice: 180,
            quantity: 6,
            imagePath: null,
            specsSummary: 'Rough Garol • 3.0" • Molye • Walang Ring',
          }),
      },
      "Add 6 Garol"
    ),
    React.createElement(
      "button",
      {
        type: "button",
        onClick: () =>
          addCustomTariItem({
            title: "Custom Tari #1",
            optionIds: ["opt-curve-1", "opt-len-1"],
            specs: {
              curve: "Single Curve",
              length: '3.0"',
              steel: "Spring Steel",
              ring: "May Ring",
              finish: "Finish",
            },
            unitPrice: 1550,
            quantity: 1,
            isForQuote: false,
            notes: "Matulis ang dulo",
            referenceImagePath: "references/sample-1.jpg",
          }),
      },
      "Add Custom 1"
    ),
    items[0]
      ? React.createElement(
          "button",
          {
            type: "button",
            onClick: () => removeItem(items[0].id),
          },
          "Remove First"
        )
      : null,
    React.createElement(
      "button",
      {
        type: "button",
        onClick: () => clearCart(),
      },
      "Clear Cart"
    )
  );
}

describe("cart storage and provider flat-pricing behavior", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("merges identical catalog products at flat unit price without wholesale discount", () => {
    let items: CartItem[] = [];
    items = addCatalogItemToCart(items, {
      productId: "prod-1",
      slug: "rough-garol-3-molye-walang-ring",
      title: 'Rough Garol 3" Molye (Walang Ring)',
      category: "pre_cut_garol",
      unitPrice: 180,
      quantity: 6,
      imagePath: null,
      specsSummary: 'Rough Garol • 3.0" • Molye • Walang Ring',
    });
    items = addCatalogItemToCart(items, {
      productId: "prod-1",
      slug: "rough-garol-3-molye-walang-ring",
      title: 'Rough Garol 3" Molye (Walang Ring)',
      category: "pre_cut_garol",
      unitPrice: 180,
      quantity: 6,
      imagePath: null,
      specsSummary: 'Rough Garol • 3.0" • Molye • Walang Ring',
    });

    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(12);
    expect(items[0].unitPrice).toBe(180);
    expect(getCartItemCount(items)).toBe(12);
    expect(getCartFixedSubtotal(items)).toEqual({
      subtotal: 2160,
      hasQuoteItems: false,
    });
  });

  it("keeps two custom tari items with different specs as separate line items with unique IDs", () => {
    let items: CartItem[] = [];
    items = addCustomTariItemToCart(items, {
      title: "Custom Tari A",
      optionIds: ["c1", "l1", "s1", "r1", "f1"],
      specs: {
        curve: "Single Curve",
        length: '2.75"',
        steel: "Molye",
        ring: "Walang Ring",
        finish: "Semi-Finish",
      },
      unitPrice: 1300,
      quantity: 1,
      isForQuote: false,
    });
    items = addCustomTariItemToCart(items, {
      title: "Custom Tari B",
      optionIds: ["c2", "l2", "s2", "r2", "f2"],
      specs: {
        curve: "Double Slasher",
        length: '3.0"',
        steel: "Japanese Steel",
        ring: "May Ring",
        finish: "Mirror Polish",
        notes: "Para sa malaking manok",
      },
      unitPrice: null,
      quantity: 2,
      isForQuote: true,
      notes: "Para sa malaking manok",
      referenceImagePath: "references/ref-2.jpg",
    });

    expect(items).toHaveLength(2);
    expect(items[0].id).not.toBe(items[1].id);
    expect(getCartItemCount(items)).toBe(3);
    expect(getCartFixedSubtotal(items)).toEqual({
      subtotal: 1300,
      hasQuoteItems: true,
    });
  });

  it("updates serialized localStorage cleanly on remove and clearCart", () => {
    let items: CartItem[] = [];
    items = addCatalogItemToCart(items, {
      productId: "prod-1",
      slug: "rough-garol",
      title: "Rough Garol",
      category: "pre_cut_garol",
      unitPrice: 180,
      quantity: 6,
      imagePath: null,
      specsSummary: "Rough Garol",
    });
    items = addCustomTariItemToCart(items, {
      title: "Custom Tari",
      optionIds: ["c1"],
      specs: {
        curve: "Straight",
        length: '2.5"',
        steel: "Molye",
        ring: "May Ring",
        finish: "Finish",
      },
      unitPrice: 1400,
      quantity: 1,
      isForQuote: false,
    });

    writeCartToStorage(items);
    expect(readCartFromStorage()).toHaveLength(2);

    const afterRemove = removeCartItem(items, items[0].id);
    writeCartToStorage(afterRemove);
    const parsedAfterRemove = JSON.parse(
      window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]"
    );
    expect(parsedAfterRemove).toHaveLength(1);
    expect(parsedAfterRemove[0].itemType).toBe("custom_tari");

    const cleared = clearCartItems();
    writeCartToStorage(cleared);
    expect(readCartFromStorage()).toEqual([]);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBe("[]");
  });

  it("persists CartProvider actions to localStorage cleanly", async () => {
    render(
      React.createElement(CartProvider, null, React.createElement(CartHarness))
    );

    const addBtn = screen.getByRole("button", { name: "Add 6 Garol" });
    act(() => {
      addBtn.click();
    });
    act(() => {
      addBtn.click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("count").textContent).toBe("12");
      expect(screen.getByTestId("subtotal").textContent).toBe("2160");
      expect(screen.getByTestId("lines").textContent).toBe("1");
    });

    const stored = JSON.parse(
      window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]"
    );
    expect(stored).toHaveLength(1);
    expect(stored[0].quantity).toBe(12);

    act(() => {
      screen.getByRole("button", { name: "Add Custom 1" }).click();
    });
    await waitFor(() => {
      expect(screen.getByTestId("lines").textContent).toBe("2");
      expect(screen.getByTestId("count").textContent).toBe("13");
    });

    act(() => {
      screen.getByRole("button", { name: "Remove First" }).click();
    });
    await waitFor(() => {
      expect(screen.getByTestId("lines").textContent).toBe("1");
      expect(screen.getByTestId("count").textContent).toBe("1");
    });

    act(() => {
      screen.getByRole("button", { name: "Clear Cart" }).click();
    });
    await waitFor(() => {
      expect(screen.getByTestId("lines").textContent).toBe("0");
      expect(screen.getByTestId("count").textContent).toBe("0");
    });
    expect(
      JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]")
    ).toEqual([]);
  });
});
