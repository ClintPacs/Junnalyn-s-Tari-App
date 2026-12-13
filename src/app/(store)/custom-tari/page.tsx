import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CustomTariBuilder } from "@/components/custom-tari/CustomTariBuilder";
import { SellerContactButtons } from "@/components/order/SellerContactButtons";
import { getPublicStoreData } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export default async function CustomTariPage() {
  const { settings, customTariOptions } = await getPublicStoreData();

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden={true} />
          <span>Bumalik sa Tindahan</span>
        </Link>
      </div>

      {!settings.custom_tari_enabled ? (
        <section className="space-y-5 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-6 sm:p-8">
          <div>
            <h1 className="text-2xl font-bold text-[var(--color-foreground)]">
              Pansamantalang Sarado ang Pagawa ng Tari
            </h1>
            <p className="mt-2 max-w-xl text-[17px] leading-relaxed text-[var(--color-muted-foreground)]">
              Pansamantalang hindi tumatanggap ng bagong custom pagawa ng tari
              ngayon. Puwede kang pumili ng mga Pre-Cut Blade, Garol, at Tari sa
              tindahan, o mag-message at tumawag nang direkta sa seller.
            </p>
          </div>

          <div>
            <Link
              href="/"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)]"
            >
              Tingnan ang mga Talim
            </Link>
          </div>

          <div className="space-y-3 border-t border-[var(--color-border)] pt-5">
            <p className="text-base font-bold text-[var(--color-foreground)]">
              Kontakin si Lyn / Mollaneda Tari
            </p>
            <SellerContactButtons
              messengerUrl={settings.messenger_url}
              smsNumber={settings.sms_number}
              smsNumberSecondary={settings.sms_number_secondary}
              smsMessage="Magandang araw po, magtatanong ako tungkol sa pagawa ng tari."
            />
          </div>
        </section>
      ) : (
        <CustomTariBuilder settings={settings} options={customTariOptions} />
      )}
    </div>
  );
}
