import React from "react";
import Link from "next/link";
import { ArrowLeft, MessageCircle, Phone } from "lucide-react";
import { CustomTariBuilder } from "@/components/custom-tari/CustomTariBuilder";
import { getPublicStoreData } from "@/lib/data/catalog";
import { normalizePhPhone } from "@/lib/domain/phone";

export const dynamic = "force-dynamic";

export default async function CustomTariPage() {
  const { settings, customTariOptions } = await getPublicStoreData();
  const normalizedPhone = normalizePhPhone(settings.sms_number);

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

      {!settings.custom_tari_enabled ? (
        <section className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-[var(--color-foreground)]">
            Pansamantalang Sarado ang Custom Tari
          </h1>
          <p className="mt-2 max-w-xl text-[17px] leading-relaxed text-[var(--color-muted-foreground)]">
            Pansamantalang hindi tumatanggap ng bagong custom pagawa ng tari
            ngayon. Puwede kang pumili ng mga ready-made at pre-cut garol sa
            tindahan, o mag-message nang direkta sa seller.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)]"
            >
              Tingnan ang mga Talim
            </Link>
            {settings.messenger_url ? (
              <a
                href={settings.messenger_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden={true} />
                <span>Mag-message sa Messenger</span>
              </a>
            ) : null}
            {normalizedPhone ? (
              <a
                href={normalizedPhone.buildSmsHref(
                  "Magandang araw po, magtatanong ako tungkol sa custom tari."
                )}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)]"
              >
                <Phone className="h-5 w-5" aria-hidden={true} />
                <span>Mag-text ({normalizedPhone.normalized})</span>
              </a>
            ) : null}
          </div>
        </section>
      ) : (
        <CustomTariBuilder settings={settings} options={customTariOptions} />
      )}
    </div>
  );
}
