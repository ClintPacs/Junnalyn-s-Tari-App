import React from "react";
import Link from "next/link";
import { ArrowLeft, Store } from "lucide-react";

export default function StoreNotFound() {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
      <h1 className="text-2xl font-bold text-[var(--color-foreground)]">
        Hindi Nahanap ang Pahinang Ito
      </h1>
      <p className="mt-3 text-[17px] leading-relaxed text-[var(--color-muted-foreground)]">
        Maaaring na-archive o nabago na ang talim na iyong hinahanap. Bumalik
        sa tindahan para makita ang mga available na produkto.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] hover:bg-[#292524]"
        >
          <Store className="h-5 w-5" aria-hidden={true} />
          <span>Pumunta sa Tindahan</span>
        </Link>
        <Link
          href="/custom-tari"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden={true} />
          <span>Pagawa ng Custom Tari</span>
        </Link>
      </div>
    </section>
  );
}
