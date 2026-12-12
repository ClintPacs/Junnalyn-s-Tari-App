"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  Info,
  MapPin,
  PackageSearch,
  Store,
} from "lucide-react";
import {
  buildOrderCopyText,
  readOrderConfirmationSnapshot,
  type OrderConfirmationSnapshot,
} from "@/components/order/confirmation-snapshot";
import { SellerContactButtons } from "@/components/order/SellerContactButtons";
import {
  FULFILLMENT_METHOD_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_LABELS,
  formatPhp,
} from "@/lib/domain/tagalog";
import type { PublicStoreSettings } from "@/types/store";

export function OrderConfirmationActions({
  orderCode,
  settings,
}: {
  orderCode: string;
  settings: PublicStoreSettings;
}) {
  const [snapshot, setSnapshot] = useState<OrderConfirmationSnapshot | null>(
    null
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFallbackText, setCopyFallbackText] = useState<string | null>(null);

  useEffect(() => {
    setSnapshot(readOrderConfirmationSnapshot(orderCode));
    setIsHydrated(true);
  }, [orderCode]);

  if (!isHydrated) {
    return (
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
        <p className="text-lg font-bold text-[var(--color-foreground)]">
          Hinahanda ang buod ng iyong order...
        </p>
      </div>
    );
  }

  const normalizedCode = orderCode.trim().toUpperCase();
  const trackHref = `/track?code=${encodeURIComponent(normalizedCode)}`;

  if (!snapshot) {
    return (
      <section className="space-y-6 rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-6 sm:p-8">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-muted)] px-3 py-1 text-sm font-bold text-[var(--color-foreground)]">
            <Info className="h-4 w-4 text-[var(--color-accent)]" aria-hidden={true} />
            <span>Kumpirmasyon ng Order</span>
          </span>
          <h1 className="text-2xl font-bold text-[var(--color-foreground)] sm:text-3xl">
            Order Code:{" "}
            <span className="font-bold tracking-wider tabular-nums">
              {normalizedCode}
            </span>
          </h1>
          <p className="max-w-2xl text-[17px] leading-relaxed text-[var(--color-muted-foreground)]">
            Para maprotektahan ang iyong privacy at seguridad, hindi ipinapakita
            ang buong detalye ng order nang walang verification. Gamitin ang
            Order Code at ang huling 4 na numero ng iyong mobile number sa Order
            Tracker.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href={trackHref}
            className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[var(--color-primary)] px-6 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
          >
            <PackageSearch className="h-5 w-5" aria-hidden={true} />
            <span>I-track ang Order</span>
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#E7E5E4]"
          >
            <Store className="h-5 w-5" aria-hidden={true} />
            <span>Bumalik sa Tindahan</span>
          </Link>
        </div>

        <div className="space-y-3 border-t border-[var(--color-border)] pt-5">
          <p className="text-base font-bold text-[var(--color-foreground)]">
            Kailangan ng kausap tungkol sa order?
          </p>
          <SellerContactButtons
            messengerUrl={settings.messenger_url}
            smsNumber={settings.sms_number}
            smsMessage={`Magandang araw po! Tungkol po ito sa order ko na may Order Code: ${normalizedCode}.`}
          />
        </div>
      </section>
    );
  }

  const { order, items, storeSettings } = snapshot;
  const messengerUrl = storeSettings.messenger_url || settings.messenger_url;
  const smsNumber = storeSettings.sms_number || settings.sms_number;
  const storeName = storeSettings.store_name || settings.store_name;
  const lbcNote = storeSettings.lbc_checkout_note || settings.lbc_checkout_note;
  const pickupAddress = storeSettings.pickup_address || settings.pickup_address;
  const pickupHours = storeSettings.pickup_hours || settings.pickup_hours;

  const smsPrefill = `Magandang araw po! Ito po ang bagong order ko (${order.order_code}). Pangalan: ${order.buyer_name}.`;

  const handleCopyDetails = async () => {
    const text = buildOrderCopyText(order, items, storeName);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setCopyFallbackText(null);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopyFallbackText(text);
    }
  };

  return (
    <div className="space-y-6">
      {/* Big Confirmation Header & Order Code */}
      <section className="space-y-5 rounded-2xl border-2 border-[var(--color-success)] bg-[var(--color-card)] p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-success)] px-3.5 py-1.5 text-sm font-bold text-[var(--color-on-success)]">
            <CheckCircle2 className="h-4 w-4" aria-hidden={true} />
            <span>Natanggap ang Order</span>
          </span>
          <span className="inline-flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-1 text-sm font-bold text-[var(--color-foreground)]">
            {ORDER_STATUS_LABELS[order.status]}
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-[var(--color-foreground)] sm:text-3xl">
            Salamat sa iyong order, {order.buyer_name}!
          </h1>
          <p className="text-[17px] text-[var(--color-muted-foreground)]">
            I-save o i-screenshot ang iyong Order Code sa ibaba. Gagamitin ito
            kasama ng huling 4 na numero ng iyong mobile number sa pag-track.
          </p>
        </div>

        <div className="rounded-2xl border-2 border-[var(--color-accent)] bg-[var(--color-muted)] p-5 text-center sm:text-left">
          <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-accent)]">
            Iyong Order Code
          </p>
          <p className="mt-1 font-[family-name:var(--font-heading)] text-3xl font-bold tracking-wider text-[var(--color-foreground)] tabular-nums sm:text-4xl">
            {order.order_code}
          </p>
        </div>

        {/* 1-Tap Action Buttons */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleCopyDetails}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-[var(--color-primary)] px-5 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524]"
            >
              {copied ? (
                <>
                  <Check className="h-5 w-5 shrink-0" aria-hidden={true} />
                  <span>Nakopya na!</span>
                </>
              ) : (
                <>
                  <Copy className="h-5 w-5 shrink-0" aria-hidden={true} />
                  <span>Kopyahin ang Order Details</span>
                </>
              )}
            </button>

            <Link
              href={trackHref}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl border-2 border-[var(--color-accent)] bg-[var(--color-card)] px-5 text-base font-bold text-[var(--color-accent)] transition-colors hover:bg-[var(--color-muted)]"
            >
              <PackageSearch className="h-5 w-5 shrink-0" aria-hidden={true} />
              <span>I-track ang Order</span>
            </Link>
          </div>

          <SellerContactButtons
            messengerUrl={messengerUrl}
            smsNumber={smsNumber}
            smsMessage={smsPrefill}
          />
        </div>

        {copyFallbackText ? (
          <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
            <p className="text-sm font-bold text-[var(--color-foreground)]">
              Pindutin nang matagal ang kahon sa ibaba para ma-kopya ang
              detalye:
            </p>
            <textarea
              readOnly
              rows={6}
              value={copyFallbackText}
              onFocus={(event) => event.currentTarget.select()}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 text-sm text-[var(--color-foreground)]"
            />
          </div>
        ) : null}
      </section>

      {/* Complete Order Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6 lg:col-span-7">
          <h2 className="border-b border-[var(--color-border)] pb-3 text-xl font-bold text-[var(--color-foreground)]">
            Mga Inorder na Talim
          </h2>

          <ul className="divide-y divide-[var(--color-border)]">
            {items.map((item) => {
              const linePrice =
                item.is_for_quote || item.unit_price_snapshot === null
                  ? null
                  : item.unit_price_snapshot * item.quantity;
              return (
                <li key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-base font-bold text-[var(--color-foreground)]">
                        {item.quantity} × {item.title_snapshot}
                      </p>
                      {item.custom_specs_json ? (
                        <p className="text-sm text-[var(--color-muted-foreground)]">
                          {item.custom_specs_json.curve} •{" "}
                          {item.custom_specs_json.length} •{" "}
                          {item.custom_specs_json.steel} •{" "}
                          {item.custom_specs_json.ring} •{" "}
                          {item.custom_specs_json.finish}
                        </p>
                      ) : null}
                      {item.custom_specs_json?.notes ? (
                        <p className="text-sm font-medium text-[var(--color-foreground)]">
                          Note: {item.custom_specs_json.notes}
                        </p>
                      ) : null}
                      {item.unit_price_snapshot !== null && !item.is_for_quote ? (
                        <p className="text-sm text-[var(--color-muted-foreground)] tabular-nums">
                          {formatPhp(item.unit_price_snapshot)} bawat piraso
                        </p>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-base font-bold text-[var(--color-foreground)] tabular-nums">
                      {linePrice === null ? "Pa-quote pa" : formatPhp(linePrice)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6 lg:col-span-5">
          <h2 className="border-b border-[var(--color-border)] pb-3 text-xl font-bold text-[var(--color-foreground)]">
            Buod ng Bayad at Pagkuha
          </h2>

          <dl className="space-y-2.5 text-base">
            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-[var(--color-muted-foreground)]">
                Paraan ng Pagkuha:
              </dt>
              <dd className="text-right font-bold text-[var(--color-foreground)]">
                {FULFILLMENT_METHOD_LABELS[order.fulfillment_method]}
              </dd>
            </div>

            {order.fulfillment_method === "cod" && order.delivery_address ? (
              <div className="flex items-start justify-between gap-3">
                <dt className="font-semibold text-[var(--color-muted-foreground)]">
                  Address:
                </dt>
                <dd className="text-right font-semibold text-[var(--color-foreground)]">
                  {order.delivery_address}
                </dd>
              </div>
            ) : null}

            {order.fulfillment_method === "cop" && pickupAddress ? (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3 text-sm">
                <p className="flex items-start gap-2 font-bold text-[var(--color-foreground)]">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
                    aria-hidden={true}
                  />
                  <span>{pickupAddress}</span>
                </p>
                {pickupHours ? (
                  <p className="mt-1 text-[var(--color-muted-foreground)]">
                    {pickupHours}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="flex items-start justify-between gap-3 border-t border-[var(--color-border)] pt-2.5">
              <dt className="font-semibold text-[var(--color-muted-foreground)]">
                Paraan ng Bayad:
              </dt>
              <dd className="text-right font-bold text-[var(--color-foreground)]">
                {PAYMENT_MODE_LABELS[order.payment_mode]}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-[var(--color-muted-foreground)]">
                Status ng Bayad:
              </dt>
              <dd className="text-right font-bold text-[var(--color-foreground)]">
                {PAYMENT_STATUS_LABELS[order.payment_status]}
              </dd>
            </div>

            {order.payment_reference ? (
              <div className="flex items-start justify-between gap-3">
                <dt className="font-semibold text-[var(--color-muted-foreground)]">
                  Reference Number:
                </dt>
                <dd className="text-right font-bold text-[var(--color-foreground)] tabular-nums">
                  {order.payment_reference}
                </dd>
              </div>
            ) : null}

            <div className="flex items-baseline justify-between gap-3 border-t border-[var(--color-border)] pt-2.5">
              <dt className="font-semibold text-[var(--color-muted-foreground)]">
                Subtotal ng mga Talim:
              </dt>
              <dd className="text-lg font-bold text-[var(--color-foreground)] tabular-nums">
                {formatPhp(order.items_subtotal)}
              </dd>
            </div>

            {order.deposit_required !== null ? (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="font-bold text-[var(--color-accent)]">
                  Downpayment (QR):
                </dt>
                <dd className="text-lg font-bold text-[var(--color-accent)] tabular-nums">
                  {formatPhp(order.deposit_required)}
                </dd>
              </div>
            ) : null}

            <div className="flex items-baseline justify-between gap-3 border-t border-[var(--color-border)] pt-2.5">
              <dt className="text-base font-bold text-[var(--color-foreground)]">
                Natitirang Balanse:
              </dt>
              <dd className="text-2xl font-bold text-[var(--color-foreground)] tabular-nums">
                {formatPhp(order.balance_due)}
              </dd>
            </div>
          </dl>

          {order.payment_mode === "for_quote_pending" ? (
            <p className="rounded-xl border border-[var(--color-warning)] bg-[#FFFBEB] p-3 text-sm font-semibold text-[#92400E]">
              Ire-review muna ng seller ang iyong custom request at magse-send
              ng final presyo bago magbayad.
            </p>
          ) : order.fulfillment_method === "cod" && lbcNote ? (
            <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-3 text-sm text-[var(--color-muted-foreground)]">
              {lbcNote}
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
