"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Hammer,
  Minus,
  Plus,
  ShoppingCart,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { getBladeFallbackArt, getPublicAssetUrl } from "@/lib/data/catalog-utils";
import { formatPhp, PRODUCT_CATEGORY_LABELS } from "@/lib/domain/tagalog";
import type { PublicStoreSettings } from "@/types/store";

export function CartDrawer({ settings }: { settings: PublicStoreSettings }) {
  const {
    items,
    itemCount,
    isCartOpen,
    closeCart,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const isItemForQuote = (item: (typeof items)[number]): boolean =>
    item.itemType === "custom_tari" &&
    (item.isForQuote ||
      settings.custom_tari_quote_only ||
      item.unitPrice === null);

  const effectiveHasQuoteItems = items.some(isItemForQuote);
  const effectiveFixedSubtotal = items.reduce((sum, item) => {
    if (isItemForQuote(item) || item.unitPrice === null) {
      return sum;
    }
    return sum + item.unitPrice * item.quantity;
  }, 0);

  useEffect(() => {
    if (!isCartOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeCart();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCartOpen, closeCart]);

  if (!isCartOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={closeCart}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Iyong Cart"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <ShoppingCart
              className="h-6 w-6 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <div>
              <h2 className="text-xl font-bold leading-tight">Iyong Cart</h2>
              <p className="text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                {itemCount} piraso sa cart
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeCart}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-semibold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
          >
            <X className="h-5 w-5" aria-hidden={true} />
            <span>Isara</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-muted)] px-6 py-10 text-center">
              <ShoppingCart
                className="mb-3 h-10 w-10 text-[var(--color-muted-foreground)]"
                aria-hidden={true}
              />
              <h3 className="text-xl font-bold">Wala pang laman ang iyong cart</h3>
              <p className="mt-2 text-base text-[var(--color-muted-foreground)]">
                Pumili ng pre-cut garol, ready-made tari, o magpagawa ng
                custom tari ayon sa sukat na gusto mo.
              </p>
              <div className="mt-6 flex w-full flex-col gap-3">
                <Link
                  href="/"
                  onClick={closeCart}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
                >
                  <Store className="h-5 w-5" aria-hidden={true} />
                  <span>Tingnan ang mga Talim</span>
                </Link>
                {settings.custom_tari_enabled ? (
                  <Link
                    href="/custom-tari"
                    onClick={closeCart}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-card)] px-5 text-base font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-muted)]"
                  >
                    <Hammer className="h-5 w-5" aria-hidden={true} />
                    <span>Pagawa ng Custom Tari</span>
                  </Link>
                ) : null}
              </div>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => {
                const isCustom = item.itemType === "custom_tari";
                const itemRequiresQuote = isItemForQuote(item);
                const lineTotal =
                  itemRequiresQuote || item.unitPrice === null
                    ? null
                    : item.unitPrice * item.quantity;
                const imageSrc =
                  item.itemType === "catalog"
                    ? getPublicAssetUrl(item.imagePath) ||
                      getBladeFallbackArt(item.category, item.title)
                    : getBladeFallbackArt("ready_made_tari", item.specs.curve);

                return (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-4"
                  >
                    <div className="flex gap-4">
                      <img
                        src={imageSrc}
                        alt={item.title}
                        className="h-20 w-20 shrink-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] object-cover"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-md bg-[var(--color-muted)] px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-[var(--color-muted-foreground)]">
                            {isCustom
                              ? "Custom Tari"
                              : PRODUCT_CATEGORY_LABELS[item.category]}
                          </span>
                          {isCustom && itemRequiresQuote ? (
                            <span className="inline-flex items-center rounded-md bg-[var(--color-warning)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-on-warning)]">
                              Pa-quote sa Seller
                            </span>
                          ) : null}
                        </div>

                        <h3 className="mt-1 text-lg font-bold leading-snug text-[var(--color-foreground)]">
                          {item.title}
                        </h3>

                        {isCustom ? (
                          <div className="mt-1.5 space-y-1 text-sm text-[var(--color-muted-foreground)]">
                            <p>
                              {item.specs.curve} • {item.specs.length} •{" "}
                              {item.specs.steel}
                            </p>
                            <p>
                              {item.specs.ring} • {item.specs.finish}
                            </p>
                            {item.notes ? (
                              <p className="font-medium text-[var(--color-foreground)]">
                                Note: {item.notes}
                              </p>
                            ) : null}
                            {item.referenceImagePath ? (
                              <p className="font-semibold text-[var(--color-success)]">
                                May naka-attach na sample photo
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
                            {item.specsSummary}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-base font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                            {itemRequiresQuote || item.unitPrice === null
                              ? "Pa-quote pa ang presyo"
                              : `${formatPhp(item.unitPrice)} / piraso`}
                          </span>
                          <span className="text-lg font-bold text-[var(--color-foreground)] tabular-nums">
                            {lineTotal === null
                              ? "Pa-quote pa"
                              : formatPhp(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.id, item.quantity - 1)
                          }
                          aria-label={`Bawasan ang dami ng ${item.title}`}
                          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
                        >
                          <Minus className="h-5 w-5" aria-hidden={true} />
                        </button>
                        <span className="min-w-[3.5rem] text-center text-lg font-bold tabular-nums">
                          {item.quantity} pcs
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.id, item.quantity + 1)
                          }
                          aria-label={`Dagdagan ang dami ng ${item.title}`}
                          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
                        >
                          <Plus className="h-5 w-5" aria-hidden={true} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 text-base font-semibold text-[var(--color-destructive)] transition-colors hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-5 w-5" aria-hidden={true} />
                        <span>Alisin</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 ? (
          <div className="space-y-3 border-t border-[var(--color-border)] bg-[var(--color-muted)] px-5 py-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-semibold text-[var(--color-muted-foreground)]">
                Subtotal ng mga Talim ({itemCount} pcs)
              </span>
              <span className="text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
                {effectiveHasQuoteItems
                  ? effectiveFixedSubtotal > 0
                    ? `${formatPhp(effectiveFixedSubtotal)} + Pa-quote`
                    : "Pa-quote pa"
                  : formatPhp(effectiveFixedSubtotal)}
              </span>
            </div>

            {effectiveHasQuoteItems ? (
              <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 text-sm font-semibold text-[var(--color-warning)]">
                May custom item na pa-quote sa cart. Ire-review muna ng seller
                ang presyo bago magbayad.
              </p>
            ) : (
              <p className="text-sm text-[var(--color-muted-foreground)]">
                {settings.lbc_checkout_note}
              </p>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={clearCart}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-semibold text-[var(--color-muted-foreground)] transition-colors hover:bg-[#E7E5E4] hover:text-[var(--color-foreground)]"
              >
                I-clear ang Cart
              </button>
              <Link
                href="/checkout"
                onClick={closeCart}
                className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
              >
                <span>Tumuloy sa Checkout</span>
                <ArrowRight className="h-5 w-5" aria-hidden={true} />
              </Link>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
