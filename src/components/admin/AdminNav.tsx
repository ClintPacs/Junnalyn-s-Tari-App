"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  Hammer,
  LogOut,
  Menu,
  Package,
  Settings,
  Store,
  X,
  type LucideIcon,
} from "lucide-react";
import { StoreEmblem } from "@/components/layout/StoreEmblem";

interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin/orders", label: "Mga Order", icon: ClipboardList },
  { href: "/admin/products", label: "Mga Produkto", icon: Package },
  { href: "/admin/custom-tari", label: "Custom Tari", icon: Hammer },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminSidebarContent({
  adminEmail,
  pathname,
  loggingOut,
  onStartLogout,
  onNavigate,
}: {
  adminEmail: string;
  pathname: string;
  loggingOut: boolean;
  onStartLogout: () => void;
  onNavigate?: () => void;
}) {
  const linkClass = (active: boolean) =>
    active
      ? "flex min-h-[48px] items-center gap-3 rounded-xl bg-[var(--color-primary)] px-4 py-3 text-base font-bold text-[var(--color-on-primary)] transition-colors"
      : "flex min-h-[48px] items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-base font-semibold text-[var(--color-foreground)] transition-colors hover:border-[var(--color-border)] hover:bg-[var(--color-muted)]";

  return (
    <div className="flex h-full flex-col justify-between gap-6 p-5">
      <div className="space-y-6">
        <Link
          href="/admin/orders"
          onClick={onNavigate}
          className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3.5 transition-colors hover:bg-[#EDE5D6]"
        >
          <StoreEmblem alt="Mollaneda Tari emblem" size="md" />
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-heading)] text-lg font-bold leading-snug text-[var(--color-foreground)]">
              Mollaneda Tari
            </p>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-accent)]">
              Admin Workspace
            </p>
            <p className="mt-0.5 truncate text-sm font-medium text-[var(--color-muted-foreground)]">
              {adminEmail || "May-ari ng Tindahan"}
            </p>
          </div>
        </Link>

        <nav aria-label="Menu ng Admin" className="space-y-3">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={linkClass(active)}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden={true} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-[var(--color-border)] pt-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex min-h-[48px] items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 py-3 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
        >
          <Store
            className="h-5 w-5 shrink-0 text-[var(--color-accent)]"
            aria-hidden={true}
          />
          <span>Tingnan ang Tindahan</span>
        </Link>

        <form
          action="/api/admin/auth/logout"
          method="POST"
          onSubmit={onStartLogout}
        >
          <button
            type="submit"
            disabled={loggingOut}
            className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 text-left text-base font-bold text-[var(--color-foreground)] transition-colors hover:border-[var(--color-destructive)] hover:bg-[#FEF2F2] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogOut
              className="h-5 w-5 shrink-0 text-[var(--color-destructive)]"
              aria-hidden={true}
            />
            <span>{loggingOut ? "Nagla-logout..." : "Mag-logout"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminNav({
  adminEmail,
  children,
}: {
  adminEmail: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  const bottomLinkClass = (active: boolean) =>
    `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-center text-xs font-bold leading-tight transition-colors ${
      active
        ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
        : "text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
    }`;

  return (
    <div className="min-h-screen bg-[var(--color-background)] text-[var(--color-foreground)] lg:flex">
      <aside
        aria-label="Sidebar ng Admin"
        className="hidden border-r border-[var(--color-border)] bg-[var(--color-card)] lg:sticky lg:top-0 lg:block lg:h-screen lg:w-[272px] lg:shrink-0 lg:overflow-y-auto"
      >
        <AdminSidebarContent
          adminEmail={adminEmail}
          pathname={pathname}
          loggingOut={loggingOut}
          onStartLogout={() => setLoggingOut(true)}
        />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu ng Admin"
            className="relative z-10 flex h-full w-[86%] max-w-[320px] flex-col overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-card)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
              <span className="font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--color-foreground)]">
                Menu ng Admin
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-base font-semibold text-[var(--color-foreground)]"
              >
                <X className="h-5 w-5" aria-hidden={true} />
                <span>Isara</span>
              </button>
            </div>
            <div className="flex-1">
              <AdminSidebarContent
                adminEmail={adminEmail}
                pathname={pathname}
                loggingOut={loggingOut}
                onStartLogout={() => setLoggingOut(true)}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 lg:hidden">
          <button
            type="button"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
            className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-base font-bold text-[var(--color-foreground)]"
          >
            <Menu className="h-5 w-5" aria-hidden={true} />
            <span>Menu</span>
          </button>

          <Link
            href="/admin/orders"
            className="flex min-w-0 items-center gap-2 font-[family-name:var(--font-heading)] text-base font-bold text-[var(--color-foreground)] sm:text-lg"
          >
            <StoreEmblem size="sm" />
            <span className="truncate">Admin — Mollaneda Tari</span>
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-base font-bold text-[var(--color-foreground)]"
          >
            <Store
              className="h-5 w-5 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <span>Tindahan</span>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      <nav
        aria-label="Mabilisang Menu ng Admin"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-card)] px-2 pt-1.5 pb-safe lg:hidden"
      >
        <div className="mx-auto flex max-w-xl items-center justify-around gap-3">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={bottomLinkClass(active)}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden={true} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
