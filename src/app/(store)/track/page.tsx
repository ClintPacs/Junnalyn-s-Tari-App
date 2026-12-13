import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OrderTracker } from "@/components/track/OrderTracker";
import { getPublicStoreData } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const [{ settings }, resolvedParams] = await Promise.all([
    getPublicStoreData(),
    searchParams,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden={true} />
          <span>Bumalik sa Tindahan</span>
        </Link>
      </div>

      <section className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-7">
        <h1 className="text-2xl font-bold leading-tight text-[var(--color-foreground)] sm:text-3xl">
          I-track ang Order
        </h1>
        <p className="mt-1.5 max-w-2xl text-[17px] leading-relaxed text-[var(--color-muted-foreground)]">
          Piliin ang kamakailang order sa ibaba o ilagay ang iyong Order Code at
          huling 4 na numero ng mobile number para makita ang kasalukuyang
          status, LBC tracking number, at natitirang balanse.
        </p>
      </section>

      <OrderTracker
        initialCode={resolvedParams.code ?? ""}
        settings={settings}
      />
    </div>
  );
}
