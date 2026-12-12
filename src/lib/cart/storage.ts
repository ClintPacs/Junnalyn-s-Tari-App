import type { CustomTariSpecs, ProductCategory } from "@/types/store";

export const CART_STORAGE_KEY = "gg_store_cart_v1";
export const MAX_ITEM_QUANTITY = 1000;

export interface CatalogCartItem {
  id: string;
  itemType: "catalog";
  productId: string;
  slug: string;
  title: string;
  category: ProductCategory;
  unitPrice: number;
  quantity: number;
  imagePath: string | null;
  specsSummary: string;
}

export interface CustomTariCartItem {
  id: string;
  itemType: "custom_tari";
  title: string;
  optionIds: string[];
  specs: CustomTariSpecs;
  unitPrice: number | null;
  quantity: number;
  isForQuote: boolean;
  notes?: string;
  referenceImagePath?: string;
}

export type CartItem = CatalogCartItem | CustomTariCartItem;

export type AddCatalogCartInput = Omit<CatalogCartItem, "id" | "itemType">;
export type AddCustomTariCartInput = Omit<CustomTariCartItem, "id" | "itemType"> & {
  id?: string;
};

let customItemSequence = 0;

function createUniqueCustomCartId(): string {
  customItemSequence += 1;
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `custom:${crypto.randomUUID()}`;
  }
  return `custom:${Date.now()}-${customItemSequence}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) {
    return 1;
  }
  const rounded = Math.floor(quantity);
  if (rounded < 1) {
    return 1;
  }
  return Math.min(MAX_ITEM_QUANTITY, rounded);
}

/**
 * Adds a catalog item at flat per-piece pricing; identical products merge
 * quantities without any wholesale or volume discount.
 */
export function addCatalogItemToCart(
  items: CartItem[],
  input: AddCatalogCartInput
): CartItem[] {
  const normalizedQty = clampQuantity(input.quantity);
  const existingIndex = items.findIndex(
    (item) => item.itemType === "catalog" && item.productId === input.productId
  );

  if (existingIndex === -1) {
    const nextItem: CatalogCartItem = {
      id: `catalog:${input.productId}`,
      itemType: "catalog",
      productId: input.productId,
      slug: input.slug,
      title: input.title,
      category: input.category,
      unitPrice: input.unitPrice,
      quantity: normalizedQty,
      imagePath: input.imagePath,
      specsSummary: input.specsSummary,
    };
    return [...items, nextItem];
  }

  return items.map((item, idx) => {
    if (idx !== existingIndex || item.itemType !== "catalog") {
      return item;
    }
    return {
      ...item,
      slug: input.slug,
      title: input.title,
      category: input.category,
      unitPrice: input.unitPrice,
      imagePath: input.imagePath,
      specsSummary: input.specsSummary,
      quantity: Math.min(MAX_ITEM_QUANTITY, item.quantity + normalizedQty),
    };
  });
}

/**
 * Adds a configured custom tari item as its own line item with a unique ID.
 */
export function addCustomTariItemToCart(
  items: CartItem[],
  input: AddCustomTariCartInput
): CartItem[] {
  const normalizedQty = clampQuantity(input.quantity);
  const candidateId =
    input.id && !items.some((existing) => existing.id === input.id)
      ? input.id
      : createUniqueCustomCartId();

  const nextItem: CustomTariCartItem = {
    id: candidateId,
    itemType: "custom_tari",
    title: input.title,
    optionIds: [...input.optionIds],
    specs: { ...input.specs },
    unitPrice: input.isForQuote ? null : input.unitPrice,
    quantity: normalizedQty,
    isForQuote: input.isForQuote,
    ...(input.notes ? { notes: input.notes } : {}),
    ...(input.referenceImagePath
      ? { referenceImagePath: input.referenceImagePath }
      : {}),
  };

  return [...items, nextItem];
}

export function updateCartItemQuantity(
  items: CartItem[],
  id: string,
  quantity: number
): CartItem[] {
  if (!Number.isFinite(quantity) || Math.floor(quantity) <= 0) {
    return removeCartItem(items, id);
  }
  const normalizedQty = clampQuantity(quantity);
  return items.map((item) =>
    item.id === id ? { ...item, quantity: normalizedQty } : item
  );
}

export function removeCartItem(items: CartItem[], id: string): CartItem[] {
  return items.filter((item) => item.id !== id);
}

export function clearCartItems(): CartItem[] {
  return [];
}

export function getCartItemCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function getCartFixedSubtotal(items: CartItem[]): {
  subtotal: number;
  hasQuoteItems: boolean;
} {
  let subtotal = 0;
  let hasQuoteItems = false;

  for (const item of items) {
    if (
      item.itemType === "custom_tari" &&
      (item.isForQuote || item.unitPrice === null)
    ) {
      hasQuoteItems = true;
      continue;
    }
    subtotal += (item.unitPrice ?? 0) * item.quantity;
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    hasQuoteItems,
  };
}

function getBrowserStorage(
  provided?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null
): Pick<Storage, "getItem" | "setItem" | "removeItem"> | null {
  if (provided) {
    return provided;
  }
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    typeof record.title !== "string" ||
    typeof record.quantity !== "number" ||
    !Number.isInteger(record.quantity) ||
    record.quantity <= 0
  ) {
    return false;
  }

  if (record.itemType === "catalog") {
    return (
      typeof record.productId === "string" &&
      typeof record.slug === "string" &&
      typeof record.unitPrice === "number" &&
      Number.isFinite(record.unitPrice)
    );
  }

  if (record.itemType === "custom_tari") {
    return (
      Array.isArray(record.optionIds) &&
      typeof record.specs === "object" &&
      record.specs !== null &&
      typeof record.isForQuote === "boolean"
    );
  }

  return false;
}

export function readCartFromStorage(
  provided?: Pick<Storage, "getItem"> | null
): CartItem[] {
  const storage = provided ?? getBrowserStorage();
  if (!storage) {
    return [];
  }

  try {
    const raw = storage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidCartItem);
  } catch {
    return [];
  }
}

export function writeCartToStorage(
  items: CartItem[],
  provided?: Pick<Storage, "setItem" | "removeItem"> | null
): void {
  const storage = provided ?? getBrowserStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota or storage restriction errors cleanly.
  }
}

export function clearCartStorage(
  provided?: Pick<Storage, "removeItem"> | null
): void {
  const storage = provided ?? getBrowserStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Ignore storage restriction errors cleanly.
  }
}
