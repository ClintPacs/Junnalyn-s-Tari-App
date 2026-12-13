import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { getPublicStoreData } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const { settings, paymentQrCodes } = await getPublicStoreData();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
          Checkout ng Order
        </h1>
        <p className="mt-1.5 text-[17px] leading-relaxed text-[var(--color-muted-foreground)]">
          Ilagay ang iyong detalye, piliin kung LBC Cash on Delivery (COD) o LBC
          Branch Cash on Pickup (COP), at kumpirmahin ang iyong order.
        </p>
      </section>

      <CheckoutForm settings={settings} paymentQrCodes={paymentQrCodes} />
    </div>
  );
}
