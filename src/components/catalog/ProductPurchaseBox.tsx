"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Hammer,
  Minus,
  Plus,
  ShoppingCart,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { getBladeFallbackArt, getPublicAssetUrl } from "@/lib/data/catalog-utils";
import { formatPhp, PRODUCT_CATEGORY_LABELS } from "@/lib/domain/tagalog";
import type { Product, ProductCategory } from "@/types/store";

export function ProductGallery({
  images,
  title,
  category,
  inStock,
}: {
  images: string[];
  title: string;
  category: ProductCategory;
  inStock: boolean;
}) {
  const resolvedImages =
    images.length > 0
      ? images.map(
          (path) => getPublicAssetUrl(path) || getBladeFallbackArt(category, title)
        )
      : [getBladeFallbackArt(category, title)];

  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = Math.min(activeIndex, resolvedImages.length - 1);
  const hasMultiple = resolvedImages.length > 1;

  const goPrev = () => {
    setActiveIndex((prev) =>
      prev === 0 ? resolvedImages.length - 1 : prev - 1
    );
  };

  const goNext = () => {
    setActiveIndex((prev) =>
      prev === resolvedImages.length - 1 ? 0 : prev + 1
    );
  };

  return (
    <div className="space-y-3">
      <div
        className="relative overflow-hidden rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)]"
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStartX.current === null || !hasMultiple) {
            return;
          }
          const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          if (delta > 40) {
            goPrev();
          } else if (delta < -40) {
            goNext();
          }
          touchStartX.current = null;
        }}
      >
        <div className="aspect-[4/3] w-full bg-[var(--color-muted)]">
          <img
            src={resolvedImages[safeIndex]}
            alt={`${title} — larawan ${safeIndex + 1}`}
            className="h-full w-full object-cover"
          />
        </div>

        <span
          className={`absolute left-4 top-4 inline-flex items-center rounded-lg px-3.5 py-1.5 text-sm font-bold ${
            inStock
              ? "bg-[var(--color-success)] text-[var(--color-on-success)]"
              : "bg-[var(--color-destructive)] text-[var(--color-on-destructive)]"
          }`}
        >
          {inStock ? "May Stock" : "Sold Out"}
        </span>

        {hasMultiple ? (
          <div className="flex items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-base font-bold text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden={true} />
              <span>Nakaraan</span>
            </button>

            <span className="text-base font-semibold text-[var(--color-muted-foreground)] tabular-nums">
              Larawan {safeIndex + 1} ng {resolvedImages.length}
            </span>

            <button
              type="button"
              onClick={goNext}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-base font-bold text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
            >
              <span>Susunod</span>
              <ChevronRight className="h-5 w-5" aria-hidden={true} />
            </button>
          </div>
        ) : null}
      </div>

      {hasMultiple ? (
        <div className="flex flex-wrap gap-3">
          {resolvedImages.map((imgUrl, index) => (
            <button
              key={`${imgUrl}-${index}`}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Tingnan ang larawan ${index + 1}`}
              className={`min-h-[48px] w-20 overflow-hidden rounded-xl border-2 transition-colors ${
                index === safeIndex
                  ? "border-[var(--color-accent)]"
                  : "border-[var(--color-border)] opacity-75 hover:opacity-100"
              }`}
            >
              <img
                src={imgUrl}
                alt={`${title} thumbnail ${index + 1}`}
                className="h-16 w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ProductPurchaseBox({
  product,
  customTariEnabled,
}: {
  product: Product;
  customTariEnabled: boolean;
}) {
  const { addCatalogItem, openCart } = useCart();
  const [quantity, setQuantity] = useState<number>(1);
  const [quantityText, setQuantityText] = useState<string>("1");
  const [addedQuantity, setAddedQuantity] = useState<number | null>(null);

  const flatTotal = product.unit_price * quantity;
  const quickPicks = [1, 6, 12];

  const applyQuantity = (next: number) => {
    const clamped = Math.min(1000, Math.max(1, Math.floor(next)));
    setQuantity(clamped);
    setQuantityText(String(clamped));
  };

  const handleQuantityChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D+/g, "");
    setQuantityText(digitsOnly);
    if (!digitsOnly) {
      return;
    }
    const parsed = Number.parseInt(digitsOnly, 10);
    if (!Number.isNaN(parsed)) {
      setQuantity(Math.min(1000, Math.max(1, parsed)));
    }
  };

  const handleQuantityBlur = () => {
    setQuantityText(String(quantity));
  };

  const handleAdd = () => {
    if (!product.in_stock) {
      return;
    }
    addCatalogItem({
      productId: product.id,
      slug: product.slug,
      title: product.title,
      category: product.category,
      unitPrice: product.unit_price,
      quantity,
      imagePath: product.images[0] ?? null,
      specsSummary: `${product.finish_stage} • ${product.length} • ${product.steel_type} • ${product.ring_setup}`,
    });
    setAddedQuantity(quantity);
  };

  return (
    <div className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
      <div className="space-y-2 border-b border-[var(--color-border)] pb-4">
        <span className="inline-flex items-center rounded-md bg-[var(--color-muted)] px-3 py-1 text-sm font-bold text-[var(--color-muted-foreground)]">
          {PRODUCT_CATEGORY_LABELS[product.category]}
        </span>
        <h1 className="text-2xl font-bold leading-snug text-[var(--color-foreground)] sm:text-3xl">
          {product.title}
        </h1>
        <div className="flex flex-wrap items-baseline gap-2 pt-1">
          <span className="text-3xl font-bold text-[var(--color-foreground)] tabular-nums">
            {formatPhp(product.unit_price)}
          </span>
          <span className="text-base font-semibold text-[var(--color-muted-foreground)]">
            bawat piraso
          </span>
        </div>
        <p className="text-sm font-semibold text-[var(--color-muted-foreground)]">
          Pareho ang presyo bawat piraso kahit bulk o dosena (walang wholesale
          discount).
        </p>
      </div>

      {product.stock_note ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 py-3">
          <p className="text-base font-semibold text-[var(--color-foreground)]">
            Paalala ng Seller: {product.stock_note}
          </p>
        </div>
      ) : null}

      <div className="space-y-3">
        <p className="text-base font-bold text-[var(--color-foreground)]">
          Mabilisang Pili ng Dami:
        </p>
        <div className="grid grid-cols-3 gap-3">
          {quickPicks.map((pick) => (
            <button
              key={pick}
              type="button"
              disabled={!product.in_stock}
              onClick={() => applyQuantity(pick)}
              className={`inline-flex min-h-[48px] items-center justify-center rounded-xl border text-base font-bold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                quantity === pick
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
              }`}
            >
              {pick} piraso
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="product-quantity-input"
          className="block text-base font-bold text-[var(--color-foreground)]"
        >
          Dami (Piraso) — Puwedeng mag-type ng bulk order
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!product.in_stock || quantity <= 1}
            onClick={() => applyQuantity(quantity - 1)}
            aria-label="Bawasan ang dami"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#E7E5E4] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Minus className="h-5 w-5" aria-hidden={true} />
          </button>

          <input
            id="product-quantity-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            disabled={!product.in_stock}
            value={quantityText}
            onChange={(event) => handleQuantityChange(event.target.value)}
            onBlur={handleQuantityBlur}
            className="min-h-[48px] w-full max-w-[140px] rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-center text-xl font-bold text-[var(--color-foreground)] tabular-nums disabled:opacity-50"
          />

          <button
            type="button"
            disabled={!product.in_stock || quantity >= 1000}
            onClick={() => applyQuantity(quantity + 1)}
            aria-label="Dagdagan ang dami"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#E7E5E4] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-5 w-5" aria-hidden={true} />
          </button>
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 py-3.5">
        <span className="text-base font-bold text-[var(--color-muted-foreground)]">
          Kabuuang Presyo ({quantity} pcs):
        </span>
        <span className="text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
          {formatPhp(flatTotal)}
        </span>
      </div>

      {product.in_stock ? (
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-[var(--color-accent)] px-6 text-lg font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)]"
        >
          <ShoppingCart className="h-5 w-5" aria-hidden={true} />
          <span>Idagdag sa Cart</span>
        </button>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            disabled
            className="inline-flex min-h-[52px] w-full cursor-not-allowed items-center justify-center rounded-xl border border-[var(--color-border)] bg-[#E7E5E4] px-6 text-base font-bold text-[var(--color-muted-foreground)]"
          >
            Sold Out sa Ngayon — Hindi Puwedeng I-order
          </button>
          {customTariEnabled ? (
            <Link
              href="/custom-tari"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-card)] px-5 text-base font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-muted)]"
            >
              <Hammer className="h-5 w-5" aria-hidden={true} />
              <span>Pagawa ng Tari (Finish Garol)</span>
            </Link>
          ) : null}
        </div>
      )}

      {addedQuantity !== null ? (
        <div
          role="status"
          className="space-y-3 rounded-2xl border-2 border-[var(--color-success)] bg-[#F0FDF4] p-4"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-success)]"
              aria-hidden={true}
            />
            <p className="text-base font-bold text-[#14532D]">
              Nadagdag sa cart: {addedQuantity} × {product.title}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={openCart}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
            >
              <ShoppingCart className="h-5 w-5" aria-hidden={true} />
              <span>Tingnan ang Cart</span>
            </button>
            <Link
              href="/checkout"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 text-base font-bold text-[var(--color-on-primary)] hover:bg-[#292524]"
            >
              <span>Tumuloy sa Checkout</span>
              <ArrowRight className="h-5 w-5" aria-hidden={true} />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
