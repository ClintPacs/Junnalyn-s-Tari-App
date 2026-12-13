"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Hammer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  X,
} from "lucide-react";
import { StoreEmblem } from "@/components/layout/StoreEmblem";
import {
  filterCatalogProducts,
  getBladeFallbackArt,
  getCatalogFilterOptions,
  getPublicAssetUrl,
  STORE_CATEGORY_CHANGE_EVENT,
  type CatalogCategoryFilter,
} from "@/lib/data/catalog-utils";
import { formatPhp, PRODUCT_CATEGORY_LABELS } from "@/lib/domain/tagalog";
import type { Product, PublicStoreSettings } from "@/types/store";

export interface CatalogBrowserProps {
  products: Product[];
  settings: PublicStoreSettings;
  initialCategory?: CatalogCategoryFilter;
  usingDemoData?: boolean;
}

export function CatalogBrowser({
  products,
  settings,
  initialCategory = "all",
  usingDemoData = false,
}: CatalogBrowserProps) {
  const router = useRouter();
  const [category, setCategory] =
    useState<CatalogCategoryFilter>(initialCategory);
  const [finishStage, setFinishStage] = useState<string>("all");
  const [steelType, setSteelType] = useState<string>("all");
  const [ringSetup, setRingSetup] = useState<string>("all");
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const filterOptions = useMemo(
    () => getCatalogFilterOptions(products),
    [products]
  );

  const filteredProducts = useMemo(
    () =>
      filterCatalogProducts(products, {
        category,
        finishStage,
        steelType,
        ringSetup,
        inStockOnly,
        search,
      }),
    [products, category, finishStage, steelType, ringSetup, inStockOnly, search]
  );

  const activeAttributeFilterCount =
    (finishStage !== "all" ? 1 : 0) +
    (steelType !== "all" ? 1 : 0) +
    (ringSetup !== "all" ? 1 : 0);

  const hasActiveFilters =
    category !== "all" ||
    activeAttributeFilterCount > 0 ||
    inStockOnly ||
    search.trim().length > 0;

  const handleCategoryChange = (nextCategory: CatalogCategoryFilter) => {
    setCategory(nextCategory);
    const nextUrl =
      nextCategory === "all" ? "/" : `/?category=${nextCategory}`;
    router.replace(nextUrl, { scroll: false });
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent<CatalogCategoryFilter>(STORE_CATEGORY_CHANGE_EVENT, {
          detail: nextCategory,
        })
      );
    }
  };

  const resetFilters = () => {
    setCategory("all");
    setFinishStage("all");
    setSteelType("all");
    setRingSetup("all");
    setInStockOnly(false);
    setSearch("");
    router.replace("/", { scroll: false });
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent<CatalogCategoryFilter>(STORE_CATEGORY_CHANGE_EVENT, {
          detail: "all",
        })
      );
    }
  };

  const tabClass = (active: boolean) =>
    `inline-flex min-h-[48px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl border px-4 py-2 text-base font-bold transition-colors ${
      active
        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
        : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
    }`;

  const chipClass = (active: boolean) =>
    `inline-flex min-h-[48px] items-center justify-center rounded-xl border px-3.5 py-2 text-base font-semibold transition-colors ${
      active
        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
        : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
    }`;

  return (
    <div className="space-y-4">
      {/* Compact 1-Row Brand Strip */}
      <section
        aria-label="Tatak ng Tindahan"
        className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-3.5 sm:p-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <StoreEmblem
              logoPath={settings.logo_path}
              alt={`${settings.store_name} emblem`}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-lg font-bold leading-tight text-[var(--color-foreground)] sm:text-2xl">
                  {settings.store_name}
                </h1>
                {usingDemoData ? (
                  <span className="inline-flex shrink-0 items-center rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] px-2 py-0.5 text-xs font-bold text-[var(--color-muted-foreground)]">
                    Demo
                  </span>
                ) : null}
              </div>
              <p className="truncate text-sm text-[var(--color-muted-foreground)] sm:text-base">
                {settings.tagline}
              </p>
            </div>
          </div>

          {settings.custom_tari_enabled ? (
            <Link
              href="/custom-tari"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-3.5 text-sm font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)] sm:px-4 sm:text-base"
            >
              <Hammer className="h-4 w-4 shrink-0" aria-hidden={true} />
              <span>Pagawa ng Tari</span>
            </Link>
          ) : null}
        </div>
      </section>

      {/* Single-Row Category Tabs & Compact Filter Toolbar */}
      <section aria-label="Mga Kategorya ng Paninda" className="space-y-3">
        <div className="flex items-center gap-3 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => handleCategoryChange("all")}
            aria-pressed={category === "all"}
            className={tabClass(category === "all")}
          >
            Lahat
          </button>

          <button
            type="button"
            onClick={() => handleCategoryChange("pre_cut_blade")}
            aria-pressed={category === "pre_cut_blade"}
            className={tabClass(category === "pre_cut_blade")}
          >
            Pre-Cut Blade
          </button>

          <button
            type="button"
            onClick={() => handleCategoryChange("garol")}
            aria-pressed={category === "garol"}
            className={tabClass(category === "garol")}
          >
            Garol
          </button>

          <button
            type="button"
            onClick={() => handleCategoryChange("tari")}
            aria-pressed={category === "tari"}
            className={tabClass(category === "tari")}
          >
            Tari
          </button>

          {settings.custom_tari_enabled ? (
            <Link
              href="/custom-tari"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-card)] px-4 py-2 text-base font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-muted)]"
            >
              <Hammer className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Pagawa ng Tari</span>
            </Link>
          ) : null}
        </div>

        {/* Compact Single Toolbar Row */}
        <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 sm:p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="flex-1">
              <label htmlFor="catalog-search" className="sr-only">
                Maghanap ng Talim o Klase ng Bakal
              </label>
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-3.5 h-5 w-5 text-[var(--color-muted-foreground)]"
                  aria-hidden={true}
                />
                <input
                  id="catalog-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder='Maghanap (hal. Molye, Spring Steel, 3")'
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] pl-11 pr-4 text-base text-[var(--color-foreground)] placeholder:text-[#78716C]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 md:shrink-0">
              <button
                type="button"
                onClick={() => setInStockOnly((prev) => !prev)}
                aria-pressed={inStockOnly}
                className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border px-3.5 text-base font-bold transition-colors md:flex-initial ${
                  inStockOnly
                    ? "border-[var(--color-success)] bg-[var(--color-success)] text-[var(--color-on-success)]"
                    : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                }`}
              >
                {inStockOnly ? (
                  <CheckSquare className="h-5 w-5 shrink-0" aria-hidden={true} />
                ) : (
                  <Square className="h-5 w-5 shrink-0" aria-hidden={true} />
                )}
                <span>May Stock Lang</span>
              </button>

              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="catalog-attribute-filters"
                onClick={() => setFiltersOpen((prev) => !prev)}
                className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 text-base font-bold transition-colors ${
                  filtersOpen || activeAttributeFilterCount > 0
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                }`}
              >
                <SlidersHorizontal
                  className="h-4 w-4 shrink-0"
                  aria-hidden={true}
                />
                <span>Filter</span>
                {activeAttributeFilterCount > 0 ? (
                  <span className="inline-flex items-center rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-xs font-bold text-[var(--color-on-accent)] tabular-nums">
                    ({activeAttributeFilterCount})
                  </span>
                ) : null}
                {filtersOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0" aria-hidden={true} />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden={true} />
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Attribute Filter Chips */}
          {filtersOpen ? (
            <div
              id="catalog-attribute-filters"
              className="space-y-3 border-t border-[var(--color-border)] pt-3"
            >
              {filterOptions.finishStages.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-muted-foreground)]">
                    Stage
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setFinishStage("all")}
                      className={chipClass(finishStage === "all")}
                    >
                      Lahat ng Stage
                    </button>
                    {filterOptions.finishStages.map((stage) => (
                      <button
                        key={stage}
                        type="button"
                        onClick={() =>
                          setFinishStage((prev) =>
                            prev === stage ? "all" : stage
                          )
                        }
                        className={chipClass(finishStage === stage)}
                      >
                        {stage}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {filterOptions.steelTypes.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-muted-foreground)]">
                    Bakal
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setSteelType("all")}
                      className={chipClass(steelType === "all")}
                    >
                      Lahat ng Bakal
                    </button>
                    {filterOptions.steelTypes.map((steel) => (
                      <button
                        key={steel}
                        type="button"
                        onClick={() =>
                          setSteelType((prev) =>
                            prev === steel ? "all" : steel
                          )
                        }
                        className={chipClass(steelType === steel)}
                      >
                        {steel}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {filterOptions.ringSetups.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-muted-foreground)]">
                    Ring Setup
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setRingSetup("all")}
                      className={chipClass(ringSetup === "all")}
                    >
                      Lahat ng Ring
                    </button>
                    {filterOptions.ringSetups.map((ring) => (
                      <button
                        key={ring}
                        type="button"
                        onClick={() =>
                          setRingSetup((prev) => (prev === ring ? "all" : ring))
                        }
                        className={chipClass(ringSetup === ring)}
                      >
                        {ring}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-base font-bold text-[var(--color-foreground)] tabular-nums">
          Ipinapakita ang {filteredProducts.length} na produkto
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {search.trim() ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-sm font-semibold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
            >
              <X className="h-4 w-4" aria-hidden={true} />
              <span>Burahin ang hinahanap</span>
            </button>
          ) : null}

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-sm font-semibold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden={true} />
              <span>I-reset ang Filter</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
          <h2 className="text-xl font-bold text-[var(--color-foreground)]">
            Walang nahanap na talim sa napiling filter
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-base text-[var(--color-muted-foreground)]">
            Subukan mong i-reset ang mga filter o magpagawa ng sarili mong
            sukat sa Pagawa ng Tari.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
            >
              <RotateCcw className="h-5 w-5" aria-hidden={true} />
              <span>Ipakita Lahat ng Talim</span>
            </button>
            {settings.custom_tari_enabled ? (
              <Link
                href="/custom-tari"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-card)] px-5 text-base font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-muted)]"
              >
                <Hammer className="h-5 w-5" aria-hidden={true} />
                <span>Pagawa ng Tari</span>
              </Link>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filteredProducts.map((product) => {
            const primaryImage =
              getPublicAssetUrl(product.images[0]) ||
              getBladeFallbackArt(product.category, product.title);

            return (
              <article
                key={product.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] transition-shadow hover:shadow-md"
              >
                <Link
                  href={`/products/${product.slug}`}
                  className="relative block aspect-[16/11] w-full overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-muted)]"
                >
                  <img
                    src={primaryImage}
                    alt={product.title}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={`absolute left-3 top-3 inline-flex items-center rounded-lg px-3 py-1 text-sm font-bold ${
                      product.in_stock
                        ? "bg-[var(--color-success)] text-[var(--color-on-success)]"
                        : "bg-[var(--color-destructive)] text-[var(--color-on-destructive)]"
                    }`}
                  >
                    {product.in_stock ? "May Stock" : "Sold Out"}
                  </span>
                </Link>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-md bg-[var(--color-muted)] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[var(--color-muted-foreground)]">
                        {PRODUCT_CATEGORY_LABELS[product.category]}
                      </span>
                      <span className="inline-flex items-center rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-foreground)]">
                        {product.finish_stage}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold leading-snug text-[var(--color-foreground)]">
                      <Link
                        href={`/products/${product.slug}`}
                        className="hover:underline"
                      >
                        {product.title}
                      </Link>
                    </h2>

                    <div className="flex flex-wrap gap-2 text-sm font-semibold text-[var(--color-muted-foreground)]">
                      <span className="rounded-lg bg-[var(--color-muted)] px-2.5 py-1">
                        Haba: {product.length}
                      </span>
                      <span className="rounded-lg bg-[var(--color-muted)] px-2.5 py-1">
                        Bakal: {product.steel_type}
                      </span>
                      <span className="rounded-lg bg-[var(--color-muted)] px-2.5 py-1">
                        {product.ring_setup}
                      </span>
                    </div>

                    {product.stock_note ? (
                      <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-2 text-sm font-semibold text-[var(--color-foreground)]">
                        {product.stock_note}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span className="text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
                          {formatPhp(product.unit_price)}
                        </span>
                        <span className="ml-1.5 text-sm font-semibold text-[var(--color-muted-foreground)]">
                          / piraso
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/products/${product.slug}`}
                      className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-bold transition-colors ${
                        product.in_stock
                          ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:bg-[#292524]"
                          : "border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                      }`}
                    >
                      <span>
                        {product.in_stock
                          ? "Tingnan at Umorder"
                          : "Tingnan ang Detalye"}
                      </span>
                      <ArrowRight className="h-5 w-5" aria-hidden={true} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
