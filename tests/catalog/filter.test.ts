import { describe, expect, it } from "vitest";
import { filterCatalogProducts } from "@/lib/data/catalog";
import type { Product } from "@/types/store";

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    slug: "pre-cut-blade-3-molye-walang-ring",
    title: 'Pre-Cut Blade 3" Molye (Walang Ring)',
    category: "pre_cut_blade",
    finish_stage: "Pre-Cut / Rough",
    steel_type: "Molye",
    length: '3.0"',
    curve_style: "Single Curve",
    ring_setup: "Walang Ring",
    unit_price: 180,
    in_stock: true,
    stock_note: "Fresh cut mula sa pandayan",
    description: "Bagong tabas na pre-cut blade.",
    images: [],
    is_archived: false,
    created_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "prod-2",
    slug: "semi-finish-garol-275-spring-steel-may-ring",
    title: 'Semi-Finish Garol 2.75" Spring Steel (May Ring)',
    category: "garol",
    finish_stage: "Semi-Finish",
    steel_type: "Spring Steel",
    length: '2.75"',
    curve_style: "Double Slasher",
    ring_setup: "May Ring",
    unit_price: 320,
    in_stock: true,
    stock_note: "May nakakabit nang ring",
    description: "Semi-finish garol.",
    images: [],
    is_archived: false,
    created_at: "2026-12-02T00:00:00Z",
  },
  {
    id: "prod-3",
    slug: "ready-made-tari-3-double-slasher-may-ring",
    title: 'Ready-Made Tari 3" Double Slasher (May Ring)',
    category: "tari",
    finish_stage: "Finish",
    steel_type: "Spring Steel",
    length: '3.0"',
    curve_style: "Double Slasher",
    ring_setup: "May Ring",
    unit_price: 1450,
    in_stock: true,
    stock_note: "Last 3 pcs",
    description: "Tapos nang gawin.",
    images: [],
    is_archived: false,
    created_at: "2026-12-03T00:00:00Z",
  },
  {
    id: "prod-4",
    slug: "ready-made-tari-25-straight-molye-sold-out",
    title: 'Ready-Made Tari 2.5" Straight Blade (Molye)',
    category: "tari",
    finish_stage: "Finish",
    steel_type: "Molye",
    length: '2.5"',
    curve_style: "Straight / Tuwid",
    ring_setup: "May Ring",
    unit_price: 1350,
    in_stock: false,
    stock_note: "Sold Out muna",
    description: "Pansamantalang ubos na.",
    images: [],
    is_archived: false,
    created_at: "2026-12-04T00:00:00Z",
  },
  {
    id: "prod-5",
    slug: "archived-product",
    title: "Archived Old Blade",
    category: "tari",
    finish_stage: "Finish",
    steel_type: "Molye",
    length: '2.5"',
    curve_style: "Straight / Tuwid",
    ring_setup: "May Ring",
    unit_price: 1200,
    in_stock: true,
    stock_note: null,
    description: "Naka-archive.",
    images: [],
    is_archived: true,
    created_at: "2026-12-05T00:00:00Z",
  },
];

describe("filterCatalogProducts", () => {
  it("excludes archived products and returns all active items for category 'all'", () => {
    const result = filterCatalogProducts(SAMPLE_PRODUCTS, { category: "all" });
    expect(result.map((p) => p.id)).toEqual([
      "prod-1",
      "prod-2",
      "prod-3",
      "prod-4",
    ]);
  });

  it("filters across all 3 categories: pre_cut_blade, garol, and tari", () => {
    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, { category: "pre_cut_blade" }).map(
        (p) => p.id
      )
    ).toEqual(["prod-1"]);

    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, { category: "garol" }).map(
        (p) => p.id
      )
    ).toEqual(["prod-2"]);

    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, {
        category: "tari",
      }).map((p) => p.id)
    ).toEqual(["prod-3", "prod-4"]);
  });

  it("filters by finishStage, steelType, ringSetup, and inStockOnly", () => {
    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, {
        finishStage: "Semi-Finish",
      }).map((p) => p.id)
    ).toEqual(["prod-2"]);

    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, {
        steelType: "Molye",
      }).map((p) => p.id)
    ).toEqual(["prod-1", "prod-4"]);

    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, {
        ringSetup: "Walang Ring",
      }).map((p) => p.id)
    ).toEqual(["prod-1"]);

    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, {
        category: "tari",
        inStockOnly: true,
      }).map((p) => p.id)
    ).toEqual(["prod-3"]);
  });

  it("matches search query against title and steel_type case-insensitively", () => {
    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, { search: "double slasher" }).map(
        (p) => p.id
      )
    ).toEqual(["prod-3"]);

    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, { search: "SPRING STEEL" }).map(
        (p) => p.id
      )
    ).toEqual(["prod-2", "prod-3"]);

    expect(
      filterCatalogProducts(SAMPLE_PRODUCTS, {
        search: "molye",
        inStockOnly: true,
      }).map((p) => p.id)
    ).toEqual(["prod-1"]);
  });
});
