import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  ProductGallery,
  ProductPurchaseBox,
} from "@/components/catalog/ProductPurchaseBox";
import { SellerContactButtons } from "@/components/order/SellerContactButtons";
import { getProductBySlug } from "@/lib/data/catalog";
import { PRODUCT_CATEGORY_LABELS } from "@/lib/domain/tagalog";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product, settings } = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const specs = [
    { label: "Kategorya", value: PRODUCT_CATEGORY_LABELS[product.category] },
    { label: "Stage", value: product.finish_stage },
    { label: "Klase ng Bakal", value: product.steel_type },
    { label: "Haba", value: product.length },
    { label: "Kurba / Estilo", value: product.curve_style },
    { label: "Ring Setup", value: product.ring_setup },
    {
      label: "Availability",
      value: product.in_stock ? "May Stock" : "Sold Out",
    },
  ];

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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <ProductGallery
            images={product.images}
            title={product.title}
            category={product.category}
            inStock={product.in_stock}
          />

          <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
            <h2 className="text-xl font-bold text-[var(--color-foreground)]">
              Detalye at Sukat ng Talim
            </h2>

            <dl className="mt-4 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
              {specs.map((spec) => (
                <div
                  key={spec.label}
                  className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4"
                >
                  <dt className="text-base font-semibold text-[var(--color-muted-foreground)]">
                    {spec.label}
                  </dt>
                  <dd className="text-base font-bold text-[var(--color-foreground)] sm:col-span-2">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>

            {product.description ? (
              <div className="mt-5 space-y-1.5">
                <h3 className="text-base font-bold text-[var(--color-foreground)]">
                  Deskripsyon ng Seller
                </h3>
                <p className="text-[17px] leading-relaxed text-[var(--color-muted-foreground)]">
                  {product.description}
                </p>
              </div>
            ) : null}
          </section>

          <section className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[var(--color-foreground)]">
              May Tanong sa Talim na Ito?
            </h2>
            <p className="text-sm text-[var(--color-muted-foreground)]">
              Direktang kontakin si Lyn / Mollaneda Tari para sa sukat, stock, o
              LBC padala.
            </p>
            <SellerContactButtons
              messengerUrl={settings.messenger_url}
              smsNumber={settings.sms_number}
              smsNumberSecondary={settings.sms_number_secondary}
              smsMessage={`Magandang araw po, may tanong ako tungkol sa ${product.title}.`}
            />
          </section>
        </div>

        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-6">
            <ProductPurchaseBox
              product={product}
              customTariEnabled={settings.custom_tari_enabled}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
