import type { FulfillmentMethod } from "@/types/store";

export const RECENT_ORDERS_STORAGE_KEY = "mollaneda_recent_orders_v1";
export const MAX_RECENT_ORDERS = 5;

export interface RecentOrderEntry {
  orderCode: string;
  buyerName: string;
  createdAt: string;
  fulfillmentMethod: FulfillmentMethod;
  statusLabel?: string;
  finalTotal: number | null;
}

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "getItem" | "setItem">;

function getBrowserStorage(
  provided?: ReadableStorage | WritableStorage | null
): Storage | ReadableStorage | WritableStorage | null {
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

function sanitizeRecentOrderEntry(raw: unknown): RecentOrderEntry | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const orderCode =
    typeof record.orderCode === "string"
      ? record.orderCode.trim().toUpperCase()
      : "";
  if (!orderCode) {
    return null;
  }

  const buyerName =
    typeof record.buyerName === "string" && record.buyerName.trim()
      ? record.buyerName.trim()
      : "Mamimili";

  const createdAt =
    typeof record.createdAt === "string" ? record.createdAt.trim() : "";

  const fulfillmentMethod: FulfillmentMethod =
    record.fulfillmentMethod === "cop" ? "cop" : "cod";

  const finalTotal =
    typeof record.finalTotal === "number" && Number.isFinite(record.finalTotal)
      ? record.finalTotal
      : null;

  const entry: RecentOrderEntry = {
    orderCode,
    buyerName,
    createdAt,
    fulfillmentMethod,
    finalTotal,
  };

  if (typeof record.statusLabel === "string" && record.statusLabel.trim()) {
    entry.statusLabel = record.statusLabel.trim();
  }

  return entry;
}

function dedupeAndCapEntries(entries: RecentOrderEntry[]): RecentOrderEntry[] {
  const seen = new Set<string>();
  const result: RecentOrderEntry[] = [];

  for (const entry of entries) {
    if (seen.has(entry.orderCode)) {
      continue;
    }
    seen.add(entry.orderCode);
    result.push(entry);
    if (result.length >= MAX_RECENT_ORDERS) {
      break;
    }
  }

  return result;
}

function writeRecentOrdersToStorage(
  entries: RecentOrderEntry[],
  storage: WritableStorage
): void {
  try {
    storage.setItem(RECENT_ORDERS_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore quota or private-mode restrictions cleanly.
  }
}

/**
 * Reads up to 5 non-PII recent order shortcuts from localStorage.
 */
export function loadRecentOrders(
  provided?: ReadableStorage | null
): RecentOrderEntry[] {
  const storage = getBrowserStorage(provided);
  if (!storage) {
    return [];
  }

  try {
    const raw = storage.getItem(RECENT_ORDERS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const sanitized = parsed
      .map(sanitizeRecentOrderEntry)
      .filter((item): item is RecentOrderEntry => item !== null);

    return dedupeAndCapEntries(sanitized);
  } catch {
    return [];
  }
}

/**
 * Saves or moves a recent order shortcut to the front (deduped by uppercase
 * orderCode, capped at 5, strictly stripped of any phone/address/PII fields).
 */
export function saveRecentOrder(
  entry: RecentOrderEntry,
  provided?: WritableStorage | null
): RecentOrderEntry[] {
  const clean = sanitizeRecentOrderEntry(entry);
  const existing = loadRecentOrders(provided);
  if (!clean) {
    return existing;
  }

  const next = dedupeAndCapEntries([
    clean,
    ...existing.filter((item) => item.orderCode !== clean.orderCode),
  ]);

  const storage = getBrowserStorage(provided);
  if (storage && "setItem" in storage) {
    writeRecentOrdersToStorage(next, storage);
  }

  return next;
}

/**
 * Removes a single orderCode from the saved recent orders list.
 */
export function removeRecentOrder(
  orderCode: string,
  provided?: WritableStorage | null
): RecentOrderEntry[] {
  const normalized = orderCode.trim().toUpperCase();
  const existing = loadRecentOrders(provided);
  if (!normalized) {
    return existing;
  }

  const next = existing.filter((item) => item.orderCode !== normalized);
  const storage = getBrowserStorage(provided);
  if (storage && "setItem" in storage) {
    writeRecentOrdersToStorage(next, storage);
  }

  return next;
}
