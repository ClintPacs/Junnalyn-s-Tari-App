"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Hammer,
  HelpCircle,
  Layers,
  PackageSearch,
  ShoppingCart,
  Store,
  X,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { StoreEmblem } from "@/components/layout/StoreEmblem";
import { SellerContactButtons } from "@/components/order/SellerContactButtons";
import { STORE_CATEGORY_CHANGE_EVENT } from "@/lib/data/catalog-utils";
import type { PublicStoreSettings } from "@/types/store";

export interface StoreSidebarProps {
  settings: PublicStoreSettings;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenTour: () => void;
}

interface SidebarContentProps {
  settings: PublicStoreSettings;
  activeCategory: string;
  pathname: string;
  itemCount: number;
  onSelectCategory: (cat: string) => void;
  onNavigate?: () => void;
  onOpenCart: () => void;
  onOpenTour: () => void;
}

function SidebarContent({
  settings,
  activeCategory,
  pathname,
  itemCount,
  onSelectCategory,
  onNavigate,
  onOpenCart,
  onOpenTour,
}: SidebarContentProps) {
  const navLinkClass = (active: boolean, highlight = false) => {
    if (active) {
      return "flex min-h-[48px] items-center justify-between gap-3 rounded-xl bg-[var(--color-primary)] px-4 py-3 text-base font-bold text-[var(--color-on-primary)] transition-colors";
    }
    if (highlight) {
      return "flex min-h-[48px] items-center justify-between gap-3 rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-card)] px-4 py-3 text-base font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-muted)]";
    }
    return "flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-transparent px-4 py-3 text-base font-semibold text-[var(--color-foreground)] transition-colors hover:border-[var(--color-border)] hover:bg-[var(--color-muted)]";
  };

  return (
    <div className="flex h-full flex-col justify-between gap-6 p-5">
      <div className="space-y-6">
        <Link
          href="/"
          onClick={() => {
            onSelectCategory("all");
            onNavigate?.();
          }}
          className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3.5 transition-colors hover:bg-[#EDE5D6]"
        >
          <StoreEmblem logoPath={settings.logo_path} size="md" />
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-heading)] text-lg font-bold leading-snug text-[var(--color-foreground)]">
              {settings.store_name}
            </p>
            <p className="mt-0.5 text-sm leading-snug text-[var(--color-muted-foreground)]">
              {settings.tagline}
            </p>
          </div>
        </Link>

        <nav aria-label="Pangunahing Menu" className="space-y-2.5">
          <Link
            href="/"
            aria-current={
              pathname === "/" && activeCategory === "all" ? "page" : undefined
            }
            onClick={() => {
              onSelectCategory("all");
              onNavigate?.();
            }}
            className={navLinkClass(pathname === "/" && activeCategory === "all")}
          >
            <span className="flex items-center gap-3">
              <Store className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Lahat ng Talim</span>
            </span>
          </Link>

          <Link
            href="/?category=pre_cut_blade"
            aria-current={
              pathname === "/" && activeCategory === "pre_cut_blade"
                ? "page"
                : undefined
            }
            onClick={() => {
              onSelectCategory("pre_cut_blade");
              onNavigate?.();
            }}
            className={navLinkClass(
              pathname === "/" && activeCategory === "pre_cut_blade"
            )}
          >
            <span className="flex items-center gap-3">
              <Layers className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Pre-Cut Blade</span>
            </span>
          </Link>

          <Link
            href="/?category=garol"
            aria-current={
              pathname === "/" && activeCategory === "garol" ? "page" : undefined
            }
            onClick={() => {
              onSelectCategory("garol");
              onNavigate?.();
            }}
            className={navLinkClass(
              pathname === "/" && activeCategory === "garol"
            )}
          >
            <span className="flex items-center gap-3">
              <Layers className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Garol</span>
            </span>
          </Link>

          <Link
            href="/?category=tari"
            aria-current={
              pathname === "/" && activeCategory === "tari" ? "page" : undefined
            }
            onClick={() => {
              onSelectCategory("tari");
              onNavigate?.();
            }}
            className={navLinkClass(
              pathname === "/" && activeCategory === "tari"
            )}
          >
            <span className="flex items-center gap-3">
              <Award className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Tari</span>
            </span>
          </Link>

          {settings.custom_tari_enabled ? (
            <Link
              href="/custom-tari"
              aria-current={pathname === "/custom-tari" ? "page" : undefined}
              onClick={onNavigate}
              className={navLinkClass(pathname === "/custom-tari", true)}
            >
              <span className="flex items-center gap-3">
                <Hammer className="h-5 w-5 shrink-0" aria-hidden={true} />
                <span>Pagawa ng Tari</span>
              </span>
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              onOpenCart();
            }}
            className={`${navLinkClass(false)} w-full text-left`}
          >
            <span className="flex items-center gap-3">
              <ShoppingCart className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>Cart</span>
            </span>
            <span className="inline-flex min-w-[2rem] items-center justify-center rounded-full bg-[var(--color-accent)] px-2.5 py-0.5 text-sm font-bold text-[var(--color-on-accent)] tabular-nums">
              {itemCount}
            </span>
          </button>

          <Link
            href="/track"
            aria-current={pathname === "/track" ? "page" : undefined}
            onClick={onNavigate}
            className={navLinkClass(pathname === "/track")}
          >
            <span className="flex items-center gap-3">
              <PackageSearch className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>I-track ang Order</span>
            </span>
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            onOpenTour();
          }}
          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 py-3 text-left text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
        >
          <HelpCircle
            className="h-5 w-5 shrink-0 text-[var(--color-accent)]"
            aria-hidden={true}
          />
          <span>Paano Gamitin? (Gabay)</span>
        </button>
      </div>

      <section
        aria-label="Kontakin si Lyn / Mollaneda Tari"
        className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4"
      >
        <div>
          <p className="text-base font-bold text-[var(--color-foreground)]">
            Kontakin si Lyn / Mollaneda Tari
          </p>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Direktang tumawag, mag-text, o mag-message sa Facebook.
          </p>
        </div>

        <SellerContactButtons
          messengerUrl={settings.messenger_url}
          smsNumber={settings.sms_number}
          smsNumberSecondary={settings.sms_number_secondary}
          smsMessage="Magandang araw po, may tanong ako tungkol sa talim/tari."
          layout="stack"
        />
      </section>
    </div>
  );
}

export function StoreSidebar({
  settings,
  mobileOpen,
  onCloseMobile,
  onOpenTour,
}: StoreSidebarProps) {
  const pathname = usePathname();
  const { itemCount, openCart } = useCart();
  const [activeCategory, setActiveCategory] = useState("all");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const syncFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveCategory(params.get("category") ?? "all");
    };
    const handleCategoryChangeEvent = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (
        detail === "all" ||
        detail === "pre_cut_blade" ||
        detail === "garol" ||
        detail === "tari"
      ) {
        setActiveCategory(detail);
        return;
      }
      syncFromLocation();
    };
    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    window.addEventListener(
      STORE_CATEGORY_CHANGE_EVENT,
      handleCategoryChangeEvent
    );
    return () => {
      window.removeEventListener("popstate", syncFromLocation);
      window.removeEventListener(
        STORE_CATEGORY_CHANGE_EVENT,
        handleCategoryChangeEvent
      );
    };
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseMobile();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      <aside
        aria-label="Sidebar ng Tindahan"
        className="hidden border-r border-[var(--color-border)] bg-[var(--color-card)] lg:sticky lg:top-0 lg:block lg:h-screen lg:w-[272px] lg:shrink-0 lg:overflow-y-auto"
      >
        <SidebarContent
          settings={settings}
          activeCategory={activeCategory}
          pathname={pathname}
          itemCount={itemCount}
          onSelectCategory={setActiveCategory}
          onOpenCart={openCart}
          onOpenTour={onOpenTour}
        />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu ng Tindahan"
            className="relative z-10 flex h-full w-[86%] max-w-[320px] flex-col overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-card)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
              <span className="font-[family-name:var(--font-heading)] text-lg font-bold">
                Menu
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-base font-semibold text-[var(--color-foreground)]"
              >
                <X className="h-5 w-5" aria-hidden={true} />
                <span>Isara</span>
              </button>
            </div>
            <div className="flex-1">
              <SidebarContent
                settings={settings}
                activeCategory={activeCategory}
                pathname={pathname}
                itemCount={itemCount}
                onSelectCategory={setActiveCategory}
                onNavigate={onCloseMobile}
                onOpenCart={openCart}
                onOpenTour={onOpenTour}
              />
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
