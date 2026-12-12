import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { ProductManager } from "@/components/admin/ProductManager";
import {
  createDefaultAdminCatalogDeps,
  hasSupabaseAdminEnv,
  listAdminProductsService,
} from "@/lib/admin/catalog";
import { requireAdminSession } from "@/lib/auth/admin";
import type { Product } from "@/types/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mga Produkto",
};

export default async function AdminProductsPage() {
  const session = await requireAdminSession();
  if (!session.ok) {
    redirect(
      session.status === 403 ? "/admin/login?error=forbidden" : "/admin/login"
    );
  }

  const supabaseConfigured = hasSupabaseAdminEnv();
  let products: Product[] = [];
  let loadError: string | null = null;

  if (supabaseConfigured) {
    try {
      products = await listAdminProductsService(createDefaultAdminCatalogDeps());
    } catch (error) {
      console.error("Failed to load admin products page:", error);
      loadError =
        "Hindi makuha ang listahan ng mga produkto mula sa database. Pakisubukan muli.";
    }
  }

  return (
    <div className="space-y-6">
      {loadError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-5 text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden={true} />
          <p className="text-base font-bold">{loadError}</p>
        </div>
      ) : null}

      <ProductManager
        initialProducts={products}
        supabaseConfigured={supabaseConfigured}
      />
    </div>
  );
}
