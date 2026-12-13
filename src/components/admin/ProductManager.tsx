"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Package,
  Plus,
  Search,
  Star,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  AdminStatusFeedback,
  AdminUnconfiguredBanner,
} from "@/components/admin/AdminStatusFeedback";
import { uploadAdminPublicImage } from "@/components/admin/admin-upload-client";
import {
  getBladeFallbackArt,
  getPublicAssetUrl,
} from "@/lib/data/catalog-utils";
import { formatPhp, PRODUCT_CATEGORY_LABELS } from "@/lib/domain/tagalog";
import { productMutationSchema } from "@/lib/domain/validation";
import type { Product, ProductCategory } from "@/types/store";

type ProductFilterKey = "all" | "pre_cut_blade" | "garol" | "tari" | "sold_out";

const PRODUCT_FILTERS: ReadonlyArray<{ key: ProductFilterKey; label: string }> = [
  { key: "all", label: "Lahat" },
  { key: "pre_cut_blade", label: "Pre-Cut Blade" },
  { key: "garol", label: "Garol" },
  { key: "tari", label: "Tari" },
  { key: "sold_out", label: "Sold Out" },
];

interface ProductDraft {
  title: string;
  category: ProductCategory;
  finish_stage: string;
  steel_type: string;
  length: string;
  curve_style: string;
  ring_setup: string;
  unit_price: string;
  in_stock: boolean;
  stock_note: string;
  description: string;
  images: string[];
}

function createEmptyDraft(): ProductDraft {
  return {
    title: "",
    category: "pre_cut_blade",
    finish_stage: "Pre-Cut / Rough",
    steel_type: "Molye",
    length: '3.0"',
    curve_style: "Single Curve",
    ring_setup: "Walang Ring",
    unit_price: "",
    in_stock: true,
    stock_note: "",
    description: "",
    images: [],
  };
}

function draftFromProduct(product: Product): ProductDraft {
  return {
    title: product.title,
    category: product.category,
    finish_stage: product.finish_stage,
    steel_type: product.steel_type,
    length: product.length,
    curve_style: product.curve_style,
    ring_setup: product.ring_setup,
    unit_price: String(product.unit_price),
    in_stock: product.in_stock,
    stock_note: product.stock_note ?? "",
    description: product.description,
    images: [...product.images],
  };
}

function QuickPresetChips({
  presets,
  currentValue,
  onPick,
}: {
  presets: string[];
  currentValue: string;
  onPick: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3 pt-1">
      {presets.map((preset) => {
        const active = currentValue.trim() === preset;
        return (
          <button
            key={preset}
            type="button"
            onClick={() => onPick(preset)}
            className={`min-h-[48px] rounded-lg border px-3 text-sm font-semibold transition-colors ${
              active
                ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
            }`}
          >
            {preset}
          </button>
        );
      })}
    </div>
  );
}

export function ProductManager({
  initialProducts,
  supabaseConfigured,
}: {
  initialProducts: Product[];
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [filter, setFilter] = useState<ProductFilterKey>("all");
  const [search, setSearch] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageSuccess, setPageSuccess] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProductDraft>(() => createEmptyDraft());
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  useEffect(() => {
    if (!modalOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      if (product.is_archived) {
        return false;
      }
      if (filter === "pre_cut_blade" && product.category !== "pre_cut_blade") {
        return false;
      }
      if (filter === "garol" && product.category !== "garol") {
        return false;
      }
      if (filter === "tari" && product.category !== "tari") {
        return false;
      }
      if (filter === "sold_out" && product.in_stock) {
        return false;
      }
      if (query) {
        const hay = `${product.title} ${product.steel_type} ${product.finish_stage} ${product.curve_style}`.toLowerCase();
        if (!hay.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [products, filter, search]);

  function openAddModal() {
    setEditingProductId(null);
    setDraft(createEmptyDraft());
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(product: Product) {
    setEditingProductId(product.id);
    setDraft(draftFromProduct(product));
    setFormError(null);
    setModalOpen(true);
  }

  async function handleToggleStock(product: Product) {
    setPageError(null);
    setPageSuccess(null);
    setTogglingId(product.id);

    const nextStock = !product.in_stock;
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ in_stock: nextStock }),
      });

      const data = (await response.json().catch(() => null)) as
        | { product?: Product; error?: string }
        | null;

      if (!response.ok || !data?.product) {
        setPageError(
          data?.error ??
            "Hindi na-update ang stock status ng produkto. Pakisubukan muli."
        );
        return;
      }

      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? data.product! : item))
      );
      setPageSuccess(
        nextStock
          ? `Ibinalik sa "May Stock" ang "${data.product.title}".`
          : `Minarkahang "Sold Out" ang "${data.product.title}".`
      );
      router.refresh();
    } catch {
      setPageError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleArchiveProduct(product: Product) {
    setPageError(null);
    setPageSuccess(null);
    setArchivingId(product.id);

    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as
        | { product?: Product; error?: string }
        | null;

      if (!response.ok) {
        setPageError(
          data?.error ?? "Hindi na-archive ang produkto. Pakisubukan muli."
        );
        return;
      }

      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      setConfirmArchiveId(null);
      setPageSuccess(`Na-archive na ang "${product.title}".`);
      router.refresh();
    } catch {
      setPageError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setArchivingId(null);
    }
  }

  async function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    setFormError(null);
    setUploadingPhotos(true);
    const uploadedPaths: string[] = [];

    for (const file of Array.from(fileList)) {
      const res = await uploadAdminPublicImage(file, "products");
      if (!res.ok) {
        setFormError(res.error);
        break;
      }
      uploadedPaths.push(res.path);
    }

    if (uploadedPaths.length > 0) {
      setDraft((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedPaths],
      }));
    }

    event.target.value = "";
    setUploadingPhotos(false);
  }

  function makePrimaryPhoto(index: number) {
    setDraft((prev) => {
      if (index <= 0 || index >= prev.images.length) {
        return prev;
      }
      const next = [...prev.images];
      const [picked] = next.splice(index, 1);
      return { ...prev, images: [picked, ...next] };
    });
  }

  function removePhoto(index: number) {
    setDraft((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }));
  }

  async function handleSubmitProduct(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const trimmedPrice = draft.unit_price.trim();
    const numericPrice = trimmedPrice === "" ? Number.NaN : Number(trimmedPrice);

    const parsed = productMutationSchema.safeParse({
      title: draft.title,
      category: draft.category,
      finish_stage: draft.finish_stage,
      steel_type: draft.steel_type,
      length: draft.length,
      curve_style: draft.curve_style,
      ring_setup: draft.ring_setup,
      unit_price: numericPrice,
      in_stock: draft.in_stock,
      stock_note: draft.stock_note.trim() || null,
      description: draft.description,
      images: draft.images,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ??
          "Pakisuri ang mga detalye ng produkto."
      );
      return;
    }

    setSavingForm(true);
    try {
      const isEditing = Boolean(editingProductId);
      const endpoint = isEditing
        ? `/api/admin/products/${editingProductId}`
        : "/api/admin/products";
      const method = isEditing ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await response.json().catch(() => null)) as
        | { product?: Product; error?: string }
        | null;

      if (!response.ok || !data?.product) {
        setFormError(
          data?.error ?? "Hindi na-save ang produkto. Pakisubukan muli."
        );
        return;
      }

      if (isEditing) {
        setProducts((prev) =>
          prev.map((item) =>
            item.id === data.product!.id ? data.product! : item
          )
        );
        setPageSuccess(`Na-save ang pagbabago sa "${data.product.title}".`);
      } else {
        setProducts((prev) => [data.product!, ...prev]);
        setPageSuccess(`Naidagdag na ang "${data.product.title}".`);
      }

      setPageError(null);
      setModalOpen(false);
      router.refresh();
    } catch {
      setFormError("Nagkaroon ng problema sa koneksyon. Pakisubukan muli.");
    } finally {
      setSavingForm(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <Package
              className="h-7 w-7 text-[var(--color-accent)]"
              aria-hidden={true}
            />
            <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--color-foreground)] sm:text-3xl">
              Mga Produkto ng Tindahan
            </h1>
          </div>
          <p className="text-base text-[var(--color-muted-foreground)]">
            1-tap para palitan ang{" "}
            <strong className="text-[var(--color-foreground)]">May Stock</strong>{" "}
            o{" "}
            <strong className="text-[var(--color-foreground)]">Sold Out</strong>
            , o magdagdag ng bagong Pre-Cut Blade, Garol, at Tari.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-base font-bold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-accent-hover)]"
        >
          <Plus className="h-5 w-5" aria-hidden={true} />
          <span>Magdagdag ng Produkto</span>
        </button>
      </header>

      {!supabaseConfigured ? <AdminUnconfiguredBanner /> : null}

      {/* Search & Filters */}
      <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:p-5">
        <div className="space-y-1.5">
          <label
            htmlFor="admin-product-search"
            className="block text-base font-bold text-[var(--color-foreground)]"
          >
            Maghanap ng Produkto o Klase ng Bakal
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--color-muted-foreground)]"
              aria-hidden={true}
            />
            <input
              id="admin-product-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Hal. Rough Garol, Molye, Double Slasher..."
              className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] pl-11 pr-4 text-base text-[var(--color-foreground)] placeholder:text-[#78716C]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3" role="group" aria-label="Salain ang mga produkto">
          {PRODUCT_FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.key)}
                className={`inline-flex min-h-[48px] items-center justify-center rounded-xl border px-4 text-base font-bold transition-colors ${
                  active
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      <AdminStatusFeedback error={pageError} success={pageSuccess} />

      {filteredProducts.length === 0 ? (
        <section className="space-y-3 rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
          <Package
            className="mx-auto h-10 w-10 text-[var(--color-muted-foreground)]"
            aria-hidden={true}
          />
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
            Walang nakitang produkto
          </h2>
          <p className="text-base text-[var(--color-muted-foreground)]">
            Subukan ibang filter o pindutin ang &ldquo;Magdagdag ng Produkto&rdquo;.
          </p>
        </section>
      ) : (
        <ul className="space-y-4">
          {filteredProducts.map((product) => {
            const thumbUrl =
              product.images.length > 0
                ? getPublicAssetUrl(product.images[0])
                : getBladeFallbackArt(product.category, product.title);
            const isToggling = togglingId === product.id;
            const isConfirmingArchive = confirmArchiveId === product.id;
            const isArchiving = archivingId === product.id;

            return (
              <li
                key={product.id}
                className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <img
                      src={thumbUrl}
                      alt={product.title}
                      className="h-24 w-24 shrink-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] object-cover"
                    />

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-foreground)]">
                          {PRODUCT_CATEGORY_LABELS[product.category]}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${
                            product.in_stock
                              ? "bg-[var(--color-success)] text-[var(--color-on-success)]"
                              : "bg-[var(--color-destructive)] text-[var(--color-on-destructive)]"
                          }`}
                        >
                          {product.in_stock ? "May Stock" : "Sold Out"}
                        </span>
                      </div>

                      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--color-foreground)] sm:text-xl">
                        {product.title}
                      </h2>

                      <p className="text-sm font-semibold text-[var(--color-muted-foreground)]">
                        {product.finish_stage} • {product.steel_type} •{" "}
                        {product.length} • {product.curve_style} •{" "}
                        {product.ring_setup}
                      </p>

                      <p className="text-xl font-bold text-[var(--color-foreground)] tabular-nums">
                        {formatPhp(product.unit_price)}{" "}
                        <span className="text-sm font-medium text-[var(--color-muted-foreground)]">
                          bawat piraso
                        </span>
                      </p>

                      {product.stock_note ? (
                        <p className="text-sm font-semibold text-[var(--color-accent)]">
                          Note: {product.stock_note}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Action buttons — >=48px touch target & gap-3 */}
                  <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
                    <button
                      type="button"
                      disabled={isToggling}
                      aria-pressed={product.in_stock}
                      aria-label={
                        product.in_stock
                          ? `May Stock — ${product.title}. Pindutin para gawing Sold Out`
                          : `Sold Out — ${product.title}. Pindutin para ibalik sa May Stock`
                      }
                      onClick={() => handleToggleStock(product)}
                      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-base font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        product.in_stock
                          ? "bg-[var(--color-success)] text-[var(--color-on-success)] hover:bg-[#166534]"
                          : "bg-[var(--color-destructive)] text-[var(--color-on-destructive)] hover:bg-[#B91C1C]"
                      }`}
                    >
                      {product.in_stock ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden={true} />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0" aria-hidden={true} />
                      )}
                      <span>
                        {isToggling
                          ? "Pinapalitan..."
                          : product.in_stock
                            ? "May Stock (Gawing Sold Out)"
                            : "Sold Out (Ibalik sa Stock)"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] transition-colors hover:bg-[#EDE5D6]"
                    >
                      <Edit3 className="h-5 w-5 shrink-0" aria-hidden={true} />
                      <span>I-edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirmArchiveId((prev) =>
                          prev === product.id ? null : product.id
                        )
                      }
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-destructive)] transition-colors hover:border-[var(--color-destructive)] hover:bg-[#FEF2F2]"
                    >
                      <Archive className="h-5 w-5 shrink-0" aria-hidden={true} />
                      <span>I-archive</span>
                    </button>
                  </div>
                </div>

                {isConfirmingArchive ? (
                  <div
                    role="alert"
                    className="mt-4 flex flex-col justify-between gap-3 rounded-xl border-2 border-[var(--color-destructive)] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center"
                  >
                    <p className="text-base font-bold text-[#991B1B]">
                      Sigurado ka bang ia-archive ang &ldquo;{product.title}
                      &rdquo;? Mawawala ito sa pampublikong tindahan.
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={isArchiving}
                        onClick={() => handleArchiveProduct(product)}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-destructive)] px-4 text-base font-bold text-[var(--color-on-destructive)] hover:bg-[#B91C1C] disabled:opacity-60"
                      >
                        <span>
                          {isArchiving ? "Ina-archive..." : "Oo, I-archive"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmArchiveId(null)}
                        className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-base font-bold text-[var(--color-foreground)]"
                      >
                        <span>Huwag Muna</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70"
            aria-hidden="true"
            onClick={() => setModalOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              editingProductId
                ? "I-edit ang Produkto"
                : "Magdagdag ng Bagong Produkto"
            }
            className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
              <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--color-foreground)]">
                {editingProductId
                  ? "I-edit ang Produkto"
                  : "Magdagdag ng Bagong Produkto"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-4 text-base font-bold text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
              >
                <X className="h-5 w-5" aria-hidden={true} />
                <span>Isara</span>
              </button>
            </div>

            <form
              onSubmit={handleSubmitProduct}
              noValidate
              className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="prod-title"
                  className="block text-base font-bold text-[var(--color-foreground)]"
                >
                  Pangalan ng Produkto
                </label>
                <input
                  id="prod-title"
                  type="text"
                  value={draft.title}
                  onChange={(event) => {
                    setDraft((prev) => ({ ...prev, title: event.target.value }));
                    setFormError(null);
                  }}
                  placeholder='Hal. Pre-Cut Blade 3" Molye (Walang Ring)'
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-semibold text-[var(--color-foreground)]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-category"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Kategorya
                  </label>
                  <select
                    id="prod-category"
                    value={draft.category}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        category: event.target.value as ProductCategory,
                      }))
                    }
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-bold text-[var(--color-foreground)]"
                  >
                    <option value="pre_cut_blade">Pre-Cut Blade</option>
                    <option value="garol">Garol</option>
                    <option value="tari">Tari</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-unit-price"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Presyo Bawat Piraso (₱)
                  </label>
                  <input
                    id="prod-unit-price"
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    value={draft.unit_price}
                    onChange={(event) => {
                      setDraft((prev) => ({
                        ...prev,
                        unit_price: event.target.value,
                      }));
                      setFormError(null);
                    }}
                    placeholder="Hal. 180"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-lg font-bold text-[var(--color-foreground)] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-finish-stage"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Stage / Finish
                  </label>
                  <input
                    id="prod-finish-stage"
                    type="text"
                    value={draft.finish_stage}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        finish_stage: event.target.value,
                      }))
                    }
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-semibold text-[var(--color-foreground)]"
                  />
                  <QuickPresetChips
                    presets={["Pre-Cut / Rough", "Semi-Finish", "Finish"]}
                    currentValue={draft.finish_stage}
                    onPick={(val) =>
                      setDraft((prev) => ({ ...prev, finish_stage: val }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-steel-type"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Klase ng Bakal
                  </label>
                  <input
                    id="prod-steel-type"
                    type="text"
                    value={draft.steel_type}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        steel_type: event.target.value,
                      }))
                    }
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-semibold text-[var(--color-foreground)]"
                  />
                  <QuickPresetChips
                    presets={["Molye", "Spring Steel", "Japanese Steel"]}
                    currentValue={draft.steel_type}
                    onPick={(val) =>
                      setDraft((prev) => ({ ...prev, steel_type: val }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-length"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Haba ng Talim
                  </label>
                  <input
                    id="prod-length"
                    type="text"
                    value={draft.length}
                    onChange={(event) =>
                      setDraft((prev) => ({ ...prev, length: event.target.value }))
                    }
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-semibold text-[var(--color-foreground)]"
                  />
                  <QuickPresetChips
                    presets={['2.5"', '2.75"', '3.0"', '3.25"']}
                    currentValue={draft.length}
                    onPick={(val) =>
                      setDraft((prev) => ({ ...prev, length: val }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prod-curve-style"
                    className="block text-base font-bold text-[var(--color-foreground)]"
                  >
                    Kurba / Estilo
                  </label>
                  <input
                    id="prod-curve-style"
                    type="text"
                    value={draft.curve_style}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        curve_style: event.target.value,
                      }))
                    }
                    className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-semibold text-[var(--color-foreground)]"
                  />
                  <QuickPresetChips
                    presets={[
                      "Straight / Tuwid",
                      "Single Curve",
                      "Double Slasher",
                    ]}
                    currentValue={draft.curve_style}
                    onPick={(val) =>
                      setDraft((prev) => ({ ...prev, curve_style: val }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="prod-ring-setup"
                  className="block text-base font-bold text-[var(--color-foreground)]"
                >
                  Ring Setup
                </label>
                <input
                  id="prod-ring-setup"
                  type="text"
                  value={draft.ring_setup}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      ring_setup: event.target.value,
                    }))
                  }
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base font-semibold text-[var(--color-foreground)]"
                />
                <QuickPresetChips
                  presets={["May Ring", "Walang Ring"]}
                  currentValue={draft.ring_setup}
                  onPick={(val) =>
                    setDraft((prev) => ({ ...prev, ring_setup: val }))
                  }
                />
              </div>

              <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-muted)] p-3.5">
                <input
                  type="checkbox"
                  checked={draft.in_stock}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      in_stock: event.target.checked,
                    }))
                  }
                  className="h-5 w-5 shrink-0 accent-[#15803D]"
                />
                <span className="text-base font-bold text-[var(--color-foreground)]">
                  May Stock (Handa nang i-order sa tindahan)
                </span>
              </label>

              <div className="space-y-1.5">
                <label
                  htmlFor="prod-stock-note"
                  className="block text-base font-bold text-[var(--color-foreground)]"
                >
                  Paalala sa Stock (Optional)
                </label>
                <input
                  id="prod-stock-note"
                  type="text"
                  value={draft.stock_note}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      stock_note: event.target.value,
                    }))
                  }
                  placeholder="Hal. Last 3 pcs sa batch na ito"
                  className="min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-base text-[var(--color-foreground)]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="prod-description"
                  className="block text-base font-bold text-[var(--color-foreground)]"
                >
                  Deskripsyon ng Produkto
                </label>
                <textarea
                  id="prod-description"
                  rows={3}
                  value={draft.description}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Ilagay ang detalye ng pagkakagawa o paalala sa buyer..."
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-base text-[var(--color-foreground)]"
                />
              </div>

              {/* Multi-photo upload + primary picker */}
              <div className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-[var(--color-foreground)]">
                      Mga Larawan ng Produkto
                    </p>
                    <p className="text-sm text-[var(--color-muted-foreground)]">
                      Awtomatikong pinapaliit ang photo bago i-upload (JPG, PNG, WebP).
                    </p>
                  </div>

                  <label
                    htmlFor="product-photo-upload"
                    className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 text-base font-bold text-[var(--color-on-primary)] transition-colors hover:bg-[#292524] ${
                      uploadingPhotos ? "pointer-events-none opacity-60" : ""
                    }`}
                  >
                    <ImagePlus className="h-5 w-5" aria-hidden={true} />
                    <span>
                      {uploadingPhotos
                        ? "Ina-upload..."
                        : "Magdagdag ng Larawan"}
                    </span>
                    <input
                      id="product-photo-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={uploadingPhotos}
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                {draft.images.length > 0 ? (
                  <ul className="space-y-3">
                    {draft.images.map((imagePath, idx) => (
                      <li
                        key={`${imagePath}-${idx}`}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={getPublicAssetUrl(imagePath)}
                            alt={`Larawan ${idx + 1}`}
                            className="h-16 w-16 shrink-0 rounded-lg border border-[var(--color-border)] object-cover"
                          />
                          <div>
                            {idx === 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-accent)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-on-accent)]">
                                <Star className="h-3.5 w-3.5" aria-hidden={true} />
                                <span>Pangunahing Larawan</span>
                              </span>
                            ) : (
                              <span className="text-sm font-semibold text-[var(--color-muted-foreground)]">
                                Larawan #{idx + 1}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3">
                          {idx > 0 ? (
                            <button
                              type="button"
                              onClick={() => makePrimaryPhoto(idx)}
                              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-3.5 text-sm font-bold text-[var(--color-foreground)] hover:bg-[#EDE5D6]"
                            >
                              <Star className="h-4 w-4 text-[var(--color-accent)]" aria-hidden={true} />
                              <span>Gawing Pangunahing Larawan</span>
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => removePhoto(idx)}
                            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[var(--color-destructive)] bg-[#FEF2F2] px-3.5 text-sm font-bold text-[#991B1B] hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden={true} />
                            <span>Alisin</span>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm font-medium text-[var(--color-muted-foreground)]">
                    Wala pang na-upload na larawan. Gagamit ng default blade graphic
                    kapag walang photo.
                  </p>
                )}
              </div>

              <AdminStatusFeedback error={formError} success={null} />

              <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--color-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] px-5 text-base font-bold text-[var(--color-foreground)]"
                >
                  <span>Kanselahin</span>
                </button>
                <button
                  type="submit"
                  disabled={savingForm || uploadingPhotos}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-6 text-base font-bold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {savingForm
                      ? "Sine-save..."
                      : editingProductId
                        ? "I-save ang Pagbabago"
                        : "Idagdag ang Produkto"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
