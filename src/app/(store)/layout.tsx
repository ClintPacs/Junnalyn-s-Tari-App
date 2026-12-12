import React from "react";
import { CartProvider } from "@/components/cart/CartProvider";
import { StoreShell } from "@/components/layout/StoreShell";
import { getPublicStoreData } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export default async function StoreLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { settings } = await getPublicStoreData();

  return (
    <CartProvider>
      <StoreShell settings={settings}>{children}</StoreShell>
    </CartProvider>
  );
}
