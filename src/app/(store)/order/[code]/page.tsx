import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OrderConfirmationActions } from "@/components/order/OrderConfirmationActions";
import { getPublicStoreData } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  let decodedCode = code;
  try {
    decodedCode = decodeURIComponent(code);
  } catch {
    decodedCode = code;
  }
  const normalizedCode = decodedCode.trim().toUpperCase();
  const { settings } = await getPublicStoreData();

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

      <OrderConfirmationActions orderCode={normalizedCode} settings={settings} />
    </div>
  );
}
