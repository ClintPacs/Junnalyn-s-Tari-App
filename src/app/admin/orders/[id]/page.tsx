import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, ArrowLeft, Info, PackageSearch } from "lucide-react";
import { OrderDetailManager } from "@/components/admin/OrderDetailManager";
import {
  createDefaultAdminOrdersDeps,
  getAdminOrderDetailService,
  hasSupabaseAdminEnv,
  type AdminOrderDetailData,
} from "@/lib/admin/orders";
import { requireAdminSession } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detalye ng Order",
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdminSession();
  if (!session.ok) {
    redirect(
      session.status === 403 ? "/admin/login?error=forbidden" : "/admin/login"
    );
  }

  const { id } = await params;

  if (!hasSupabaseAdminEnv()) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin/orders"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden={true} />
          <span>Bumalik sa Mga Order</span>
        </Link>

        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border-2 border-[var(--color-warning)] bg-[#FFFBEB] p-5 text-[#78350F]"
        >
          <Info className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
          <div className="space-y-1">
            <p className="text-lg font-bold">
              Hindi pa naka-setup ang Supabase Admin Connection
            </p>
            <p className="text-base">
              Ilagay ang <code>NEXT_PUBLIC_SUPABASE_URL</code> at{" "}
              <code>SUPABASE_SERVICE_ROLE_KEY</code> sa <code>.env.local</code>{" "}
              bago tingnan ang detalye ng order.
            </p>
          </div>
        </div>
      </div>
    );
  }

  let detail: AdminOrderDetailData | null = null;
  let loadError: string | null = null;

  try {
    detail = await getAdminOrderDetailService(
      id,
      createDefaultAdminOrdersDeps()
    );
  } catch (error) {
    console.error("Failed to render admin order detail page:", error);
    loadError = "Hindi mabasa ang detalye ng order. Pakisubukan muli.";
  }

  if (loadError) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin/orders"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden={true} />
          <span>Bumalik sa Mga Order</span>
        </Link>

        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-5 text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
          <p className="text-base font-bold">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin/orders"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden={true} />
          <span>Bumalik sa Mga Order</span>
        </Link>

        <section className="space-y-3 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
          <PackageSearch
            className="mx-auto h-10 w-10 text-[var(--color-muted-foreground)]"
            aria-hidden={true}
          />
          <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--color-foreground)]">
            Hindi Mahanap ang Order
          </h1>
          <p className="text-base text-[var(--color-muted-foreground)]">
            Maaaring mali ang link ng order o nabura na ito.
          </p>
        </section>
      </div>
    );
  }

  return (
    <OrderDetailManager
      initialOrder={detail.order}
      initialItems={detail.items}
      receiptSignedUrl={detail.receiptSignedUrl}
      itemReferenceSignedUrls={detail.itemReferenceSignedUrls}
    />
  );
}
