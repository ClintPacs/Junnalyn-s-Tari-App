"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Hammer,
  Menu,
  PackageSearch,
  ShoppingCart,
  Store,
} from "lucide-react";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { useCart } from "@/components/cart/CartProvider";
import { OnboardingTour } from "@/components/layout/OnboardingTour";
import { StoreEmblem } from "@/components/layout/StoreEmblem";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { StoreSidebar } from "@/components/layout/StoreSidebar";
import type { PublicStoreSettings } from "@/types/store";

export function StoreShell({
  settings,
  children,
}: {
  settings: PublicStoreSettings;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { itemCount, openCart } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [manualTourOpen, setManualTourOpen] = useState(false);

  const bottomLinkClass = (active: boolean) =>
    `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-bold transition-colors ${
      active
        ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
        : "text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
    }`;

  return (
    <div className="min-h-screen bg-[var(--color-background)] text-[var(--color-foreground)] lg:flex">
      <StoreSidebar
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenTour={() => setManualTourOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2.5 lg:hidden">
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3 text-base font-bold text-[var(--color-foreground)]"
          >
            <Menu className="h-5 w-5" aria-hidden={true} />
            <span>Menu</span>
          </button>

          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 font-[family-name:var(--font-heading)] text-base font-bold text-[var(--color-foreground)] sm:text-lg"
          >
            <StoreEmblem logoPath={settings.logo_path} size="sm" />
            <span className="truncate">{settings.store_name}</span>
          </Link>

          <button
            type="button"
            onClick={openCart}
            className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3 text-base font-bold text-[var(--color-on-primary)]"
          >
            <ShoppingCart className="h-5 w-5" aria-hidden={true} />
            <span>Cart</span>
            <span className="inline-flex min-w-[1.5rem] items-center justify-center rounded-full bg-[var(--color-accent)] px-1.5 py-0.5 text-xs font-bold text-[var(--color-on-accent)] tabular-nums">
              {itemCount}
            </span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:pb-10">
          {children}
        </main>

        <div className="pb-24 lg:pb-0">
          <StoreFooter settings={settings} />
        </div>
      </div>

      <nav
        aria-label="Mabilisang Menu sa Ibaba"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-card)] px-2 pt-1.5 pb-safe lg:hidden"
      >
        <div className="mx-auto flex max-w-xl items-center justify-around gap-3">
          <Link href="/" className={bottomLinkClass(pathname === "/")}>
            <Store className="h-5 w-5" aria-hidden={true} />
            <span>Tindahan</span>
          </Link>

          <Link
            href="/custom-tari"
            className={bottomLinkClass(pathname === "/custom-tari")}
          >
            <Hammer className="h-5 w-5" aria-hidden={true} />
            <span>Pagawa</span>
          </Link>

          <button
            type="button"
            onClick={openCart}
            className={bottomLinkClass(false)}
          >
            <span className="relative inline-flex items-center">
              <ShoppingCart className="h-5 w-5" aria-hidden={true} />
              {itemCount > 0 ? (
                <span className="ml-1 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-[var(--color-accent)] px-1.5 text-[11px] font-bold text-[var(--color-on-accent)] tabular-nums">
                  {itemCount}
                </span>
              ) : null}
            </span>
            <span>Cart</span>
          </button>

          <Link
            href="/track"
            className={bottomLinkClass(pathname === "/track")}
          >
            <PackageSearch className="h-5 w-5" aria-hidden={true} />
            <span>Track</span>
          </Link>
        </div>
      </nav>

      <CartDrawer settings={settings} />
      <OnboardingTour
        open={manualTourOpen ? true : undefined}
        onClose={() => setManualTourOpen(false)}
      />
    </div>
  );
}
