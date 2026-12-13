import React from "react";
import { MapPin, ShieldAlert } from "lucide-react";
import { StoreEmblem } from "@/components/layout/StoreEmblem";
import { SellerContactButtons } from "@/components/order/SellerContactButtons";
import type { PublicStoreSettings } from "@/types/store";

export function StoreFooter({ settings }: { settings: PublicStoreSettings }) {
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

        <div className="grid grid-cols-1 gap-6 border-t border-[var(--color-border)] pt-6 lg:grid-cols-12 lg:items-start">
          <div className="flex items-start gap-3.5 lg:col-span-5">
            <StoreEmblem
              logoPath={settings.logo_path}
              alt={`${settings.store_name} emblem`}
              size="md"
            />
            <div className="space-y-1.5">
              <p className="font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--color-foreground)]">
                {settings.store_name}
              </p>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                {settings.tagline}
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
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4 lg:col-span-7">
            <p className="text-base font-bold text-[var(--color-foreground)]">
              Kontakin si Lyn / Mollaneda Tari
            </p>
            <SellerContactButtons
              messengerUrl={settings.messenger_url}
              smsNumber={settings.sms_number}
              smsNumberSecondary={settings.sms_number_secondary}
              smsMessage="Magandang araw po, may katanungan ako tungkol sa order."
            />
          </div>
        </div>
      </div>
    </footer>
  );
}
