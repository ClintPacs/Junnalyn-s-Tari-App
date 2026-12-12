import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ClipboardList,
  Info,
  Package,
  Truck,
} from "lucide-react";
import {
  formatManilaDateTime,
  getOrderStatusBadgeClasses,
  getPaymentStatusBadgeClasses,
} from "@/components/admin/order-badges";
import {
  ADMIN_ORDER_FILTER_CHIPS,
  createDefaultAdminOrdersDeps,
  hasSupabaseAdminEnv,
  listAdminOrdersService,
  parseAdminOrderFilter,
  type AdminOrderListItem,
} from "@/lib/admin/orders";
import { requireAdminSession } from "@/lib/auth/admin";
import {
  FULFILLMENT_METHOD_LABELS,
  formatPhp,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/domain/tagalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mga Order",
};

function pickFirstParam(
  value: string | string[] | undefined
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string | string[];
    status?: string | string[];
  }>;
}) {
  const session = await requireAdminSession();
  if (!session.ok) {
    redirect(
      session.status === 403 ? "/admin/login?error=forbidden" : "/admin/login"
    );
  }

  const resolvedParams = await searchParams;
  const activeFilter = parseAdminOrderFilter(
    pickFirstParam(resolvedParams.filter),
    pickFirstParam(resolvedParams.status)
  );

  const supabaseConfigured = hasSupabaseAdminEnv();
  let orders: AdminOrderListItem[] = [];
  let loadError: string | null = null;

  if (supabaseConfigured) {
    try {
      orders = await listAdminOrdersService(
        activeFilter,
        createDefaultAdminOrdersDeps()
      );
    } catch (error) {
      console.error("Failed to render admin orders page:", error);
      loadError =
        "Hindi makuha ang listahan ng mga order mula sa database. Pakisubukan muli.";
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1.5 border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-2.5">
          <ClipboardList
            className="h-7 w-7 text-[var(--color-accent)]"
            aria-hidden={true}
          />
          <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--color-foreground)] sm:text-3xl">
            Mga Order ng Tindahan
          </h1>
        </div>
        <p className="text-base text-[var(--color-muted-foreground)]">
          Pumili ng filter sa ibaba o buksan ang order para mag-quote, mag-verify
          ng QR receipt, at maglagay ng LBC fee at tracking.
        </p>
      </header>

      {!supabaseConfigured ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border-2 border-[var(--color-warning)] bg-[#FFFBEB] p-5 text-[#78350F]"
        >
          <Info className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
          <div className="space-y-1">
            <p className="text-lg font-bold">
              Hindi pa naka-setup ang Supabase Admin Connection
            </p>
            <p className="text-base leading-relaxed">
              Ilagay muna ang <code>NEXT_PUBLIC_SUPABASE_URL</code> at{" "}
              <code>SUPABASE_SERVICE_ROLE_KEY</code> sa iyong{" "}
              <code>.env.local</code> file upang lumabas ang mga totoong order
              dito.
            </p>
          </div>
        </div>
      ) : null}

      <nav aria-label="Salain ang Mga Order" className="flex flex-wrap gap-3">
        {ADMIN_ORDER_FILTER_CHIPS.map((chip) => {
          const isActive = activeFilter === chip.key;
          const href =
            chip.key === "all"
              ? "/admin/orders"
              : `/admin/orders?filter=${chip.key}`;

          return (
            <Link
              key={chip.key}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex min-h-[48px] items-center justify-center rounded-xl border px-4 text-base font-bold transition-colors ${
                isActive
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
              }`}
            >
              {chip.label}
            </Link>
          );
        })}
      </nav>

      {loadError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-5 text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
          <p className="text-base font-bold">{loadError}</p>
        </div>
      ) : orders.length === 0 ? (
        <section className="space-y-4 rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
          <Package
            className="mx-auto h-10 w-10 text-[var(--color-muted-foreground)]"
            aria-hidden={true}
          />
          <div className="space-y-1">
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
              Walang order sa kategoryang ito
            </h2>
            <p className="text-base text-[var(--color-muted-foreground)]">
              {supabaseConfigured
                ? "Kapag may bagong umorder sa storefront, agad itong lalabas dito."
                : "I-configure muna ang Supabase environment variables upang makita ang mga order."}
            </p>
          </div>
          {activeFilter !== "all" ? (
            <div>
              <Link
                href="/admin/orders"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)] hover:bg-[#E7E5E4]"
              >
                Tingnan ang Lahat ng Order
              </Link>
            </div>
          ) : null}
        </section>
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => {
            const needsQuote = order.items_subtotal === null;
            const needsQrCheck =
              order.payment_status === "pending_qr_verification";

            return (
              <li
                key={order.id}
                className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 transition-colors hover:border-[var(--color-accent)]"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-4 md:flex-row md:items-start">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-[family-name:var(--font-heading)] text-xl font-bold tracking-wide text-[var(--color-foreground)] underline-offset-4 hover:underline tabular-nums"
                      >
                        {order.order_code}
                      </Link>
                      {needsQuote ? (
                        <span className="inline-flex items-center rounded-md bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-bold text-[#78350F] border border-[#92400E]">
                          For Quote
                        </span>
                      ) : null}
                      {needsQrCheck ? (
                        <span className="inline-flex items-center rounded-md bg-[var(--color-warning)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-on-warning)]">
                          I-verify ang QR
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm text-[var(--color-muted-foreground)]">
                      {formatManilaDateTime(order.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <span
                      className={`inline-flex items-center rounded-lg px-3 py-1 text-sm font-bold ${getOrderStatusBadgeClasses(
                        order.status
                      )}`}
                    >
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-lg px-3 py-1 text-sm font-bold ${getPaymentStatusBadgeClasses(
                        order.payment_status
                      )}`}
                    >
                      {PAYMENT_STATUS_LABELS[order.payment_status]}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <p className="text-lg font-bold text-[var(--color-foreground)]">
                      {order.buyer_name}{" "}
                      <span className="font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                        • {order.buyer_phone}
                      </span>
                    </p>
                    <p className="text-base text-[var(--color-muted-foreground)]">
                      {order.item_count} piraso ({order.line_item_count} item) •{" "}
                      {FULFILLMENT_METHOD_LABELS[order.fulfillment_method]}
                    </p>
                    {order.tracking_number ? (
                      <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--color-foreground)] tabular-nums">
                        <Truck
                          className="h-4 w-4 text-[var(--color-accent)]"
                          aria-hidden={true}
                        />
                        <span>LBC Tracking: {order.tracking_number}</span>
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center lg:justify-end">
                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 py-2.5 text-left sm:text-right">
                      <p className="text-sm font-semibold text-[var(--color-muted-foreground)] tabular-nums">
                        Total:{" "}
                        <span className="font-bold text-[var(--color-foreground)]">
                          {formatPhp(order.final_total)}
                        </span>
                      </p>
                      <p className="text-lg font-bold text-[var(--color-foreground)] tabular-nums">
                        Balanse: {formatPhp(order.balance_due)}
                      </p>
                    </div>

                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
                    >
                      <span>Buksan ang Order</span>
                      <ArrowRight className="h-5 w-5" aria-hidden={true} />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
