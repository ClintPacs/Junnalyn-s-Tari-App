"use client";

import React from "react";
import { MessageCircle, MessageSquare, Phone } from "lucide-react";
import {
  formatPhPhoneDisplay,
  normalizePhPhone,
  type NormalizedPhPhone,
} from "@/lib/domain/phone";

export function SellerContactButtons({
  messengerUrl,
  smsNumber,
  smsNumberSecondary,
  smsMessage = "",
  messengerLabel = "Message sa Facebook",
  smsLabel = "Mag-text (SMS)",
  callLabel = "Tawag",
  highlight = false,
  layout = "row",
}: {
  messengerUrl?: string | null;
  smsNumber?: string | null;
  smsNumberSecondary?: string | null;
  smsMessage?: string;
  messengerLabel?: string;
  smsLabel?: string;
  callLabel?: string;
  highlight?: boolean;
  layout?: "row" | "stack";
}) {
  const trimmedMessenger = messengerUrl?.trim() ?? "";

  const phoneEntries = [smsNumber, smsNumberSecondary]
    .map((raw) => (raw ? normalizePhPhone(raw) : null))
    .filter((parsed, index, list): parsed is NormalizedPhPhone => {
      if (!parsed) {
        return false;
      }
      return (
        list.findIndex((other) => other?.normalized === parsed.normalized) ===
        index
      );
    })
    .map((parsed) => ({
      parsed,
      display: formatPhPhoneDisplay(parsed.normalized),
    }));

  if (!trimmedMessenger && phoneEntries.length === 0) {
    return null;
  }

  const messengerClasses = highlight
    ? "inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[var(--color-accent)] px-4 text-base font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)]"
    : "inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[var(--color-muted)]";

  return (
    <div className="space-y-3">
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

      {phoneEntries.length > 0 ? (
        <div
          className={
            layout === "stack"
              ? "space-y-3"
              : "grid grid-cols-1 gap-3 sm:grid-cols-2"
          }
        >
          {phoneEntries.map((entry, index) => (
            <div
              key={entry.parsed.normalized}
              className="space-y-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3"
            >
              <p className="text-base font-bold text-[var(--color-foreground)] tabular-nums">
                {entry.display}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <a
                  href={entry.parsed.telHref}
                  aria-label={`${callLabel} sa ${entry.display}`}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden={true} />
                  <span>{callLabel}</span>
                </a>
                <a
                  href={entry.parsed.buildSmsHref(smsMessage)}
                  aria-label={
                    index === 0
                      ? `${smsLabel} sa ${entry.display}`
                      : `Text (SMS) sa ${entry.display}`
                  }
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
                >
                  <MessageSquare
                    className="h-4 w-4 shrink-0"
                    aria-hidden={true}
                  />
                  <span>Text</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
