import React from "react";
import { MapPin, MessageCircle, Phone, ShieldAlert } from "lucide-react";
import { normalizePhPhone } from "@/lib/domain/phone";
import type { PublicStoreSettings } from "@/types/store";

export function StoreFooter({ settings }: { settings: PublicStoreSettings }) {
  const normalizedPhone = normalizePhPhone(settings.sms_number);

  return (
    <footer className="mt-10 border-t border-[var(--color-border)] bg-[var(--color-card)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-muted)] p-5">
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <div className="space-y-1">
              <p className="text-base font-bold text-[var(--color-foreground)]">
                Paalala sa mga Mamimili
              </p>
              <p className="text-base leading-relaxed text-[var(--color-muted-foreground)]">
                {settings.compliance_notice}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-6 border-t border-[var(--color-border)] pt-6 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <p className="font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--color-foreground)]">
              {settings.store_name}
            </p>
            {settings.pickup_address ? (
              <p className="flex items-start gap-2 text-base text-[var(--color-muted-foreground)]">
                <MapPin
                  className="mt-1 h-5 w-5 shrink-0 text-[var(--color-accent)]"
                  aria-hidden={true}
                />
                <span>
                  {settings.pickup_address}
                  {settings.pickup_hours ? ` • ${settings.pickup_hours}` : ""}
                </span>
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {settings.messenger_url ? (
              <a
                href={settings.messenger_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden={true} />
                <span>Messenger</span>
              </a>
            ) : null}

            {normalizedPhone ? (
              <>
                <a
                  href={normalizedPhone.buildSmsHref(
                    "Magandang araw po, may katanungan ako tungkol sa order."
                  )}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden={true} />
                  <span>Mag-text (SMS)</span>
                </a>
                <a
                  href={normalizedPhone.telHref}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]"
                >
                  <Phone className="h-5 w-5" aria-hidden={true} />
                  <span>Tumawag ({normalizedPhone.normalized})</span>
                </a>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
