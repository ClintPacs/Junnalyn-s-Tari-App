import React from "react";
import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";
import {
  getPublicStoreData,
  type CatalogCategoryFilter,
} from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

function resolveCategoryParam(value?: string): CatalogCategoryFilter {
  if (value === "pre_cut_blade" || value === "garol" || value === "tari") {
    return value;
  }
  return "all";
}

export default async function StoreHomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const initialCategory = resolveCategoryParam(resolvedSearchParams.category);
  const { products, settings, usingDemoData } = await getPublicStoreData();

  return (
    <CatalogBrowser
      products={products}
      settings={settings}
      initialCategory={initialCategory}
      usingDemoData={usingDemoData}
    />
  );
}
