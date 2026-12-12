"use client";

import React from "react";
import { MessageCircle, Phone } from "lucide-react";
import { normalizePhPhone } from "@/lib/domain/phone";

export function SellerContactButtons({
  messengerUrl,
  smsNumber,
  smsMessage,
  messengerLabel = "Mag-message sa Messenger",
  smsLabel = "Mag-text (SMS)",
  highlight = false,
}: {
  messengerUrl?: string | null;
  smsNumber?: string | null;
  smsMessage: string;
  messengerLabel?: string;
  smsLabel?: string;
  highlight?: boolean;
}) {
  const normalizedPhone = smsNumber ? normalizePhPhone(smsNumber) : null;
  const trimmedMessenger = messengerUrl?.trim() ?? "";

  if (!trimmedMessenger && !normalizedPhone) {
    return null;
  }

  const messengerClasses = highlight
    ? "inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-[var(--color-accent)] px-5 text-base font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)]"
    : "inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-5 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]";

  const smsClasses =
    "inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-5 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]";

  return (
    <div className="flex flex-wrap gap-3">
      {trimmedMessenger ? (
        <a
          href={trimmedMessenger}
          target="_blank"
          rel="noopener noreferrer"
          className={messengerClasses}
        >
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden={true} />
          <span>{messengerLabel}</span>
        </a>
      ) : null}

      {normalizedPhone ? (
        <a
          href={normalizedPhone.buildSmsHref(smsMessage)}
          className={smsClasses}
        >
          <Phone className="h-5 w-5 shrink-0" aria-hidden={true} />
          <span>
            {smsLabel} ({normalizedPhone.normalized})
          </span>
        </a>
      ) : null}
    </div>
  );
}
