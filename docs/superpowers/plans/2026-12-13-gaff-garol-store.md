# Gaff & Garol Store App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a mobile-first Tagalog PWA storefront, made-to-order *tari* builder, COD/COP/QR checkout with read-only order tracking, automatic owner email alerts, and a private Admin screen for a solo gaff (*tari*) and *garol* blade shop.

**Architecture:** Next.js App Router (TypeScript + Tailwind CSS) deployed on Vercel serves both the public Tagalog PWA storefront and the authenticated `/admin` workspace. Supabase provides Postgres with RLS, single-owner email/password Auth, a public asset bucket (`public-assets`), and a private upload bucket (`order-uploads`) read via short-lived admin signed URLs; Resend sends non-blocking new-order email alerts from the server order-creation route. Core business rules (PH phone normalization, flat unit pricing, partial QR downpayment, mixed `"For Quote"` carts, and LBC fee balance recalculation) live in pure testable TypeScript modules invoked by Next.js Route Handlers.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript 5, Tailwind CSS 4, `@supabase/supabase-js`, `@supabase/ssr`, Zod, Resend, `lucide-react`, Vitest, `@testing-library/react`.

**Project Root:** `C:\Users\Clint\.gemini\antigravity\scratch\gaff-garol-store`

**Spec:** `docs/superpowers/specs/2026-12-13-gaff-garol-store-design.md` (mirror artifact: `C:\Users\Clint\.gemini\antigravity\brain\01f9ab17-7e6f-4da2-aefa-1c838870f9d7\2026-12-13-gaff-garol-store-design.md`)

## Global Constraints

- **Platform & Hosting Budget:** Standalone mobile-first web app / PWA targeting Vercel Hobby (free), Supabase Free, and Resend Free (₱0/month launch baseline); no Apple App Store / Google Play packaging and no third-party payment gateways.
- **Locale, Currency, & Language:** Philippine Peso (`₱` / PHP), PH mobile format (`09XXXXXXXXX` / `+639XXXXXXXXX`), natural Tagalog copy across storefront and Admin (retaining everyday terms *Garol*, *Tari*, *Molye*, *COD*, *Cash on Pickup*, *QR Code*, *LBC*, *Messenger*, *Sold Out*).
- **Pricing & Inventory Policy:** Flat per-piece pricing on all bulk/dozen orders (no automatic wholesale tier discounts); manual 1-tap `in_stock` toggle only (never auto-decrementing inventory on checkout).
- **Security & Privacy:** Public checkout has no buyer accounts; `/track` is strictly read-only (`order_code` + `last4`) and never leaks `delivery_address`, full `buyer_phone`, or `receipt_image_path`; `order-uploads` bucket is private and viewed only in `/admin` via short-lived signed URLs; public Supabase signups disabled.
- **Compliance & Reliability:** Storefront footer displays Tagalog regional-legality notice; email alerts must never block or fail order creation; uploaded images are compressed client-side and server-capped at 5 MB (`image/jpeg`, `image/png`, `image/webp`).
- **Windows Shell Environment:** Local Node is `v24.11.0`, npm `8.19.4`; PowerShell ExecutionPolicy blocks `npm.ps1`, so all local commands MUST invoke `npm.cmd` and `npx.cmd`.
- **UI & Older-User UX Mandate (Owner-Approved):** Target users are mostly older Filipino men (*mga tito / tatay / mananari*). Follow `design-system/gaff-garol-store/MASTER.md` and `tokens.css` (generated via `ui-ux-pro-max`): grounded Heritage Workshop Craft palette (`#FAFAF9` warm stone canvas, `#FFFFFF` bordered cards, `#0C0A09` sharp ink, `#1C1917` Forge Iron primary, `#A16207` Warm Brass accent, `#15803D` success, `#DC2626` destructive), `Lexend` headings + `Source Sans 3` body (`17px` base, `line-height 1.6`, `tabular-nums` for `₱` and codes). NO generic AI purple/cyan gradients, NO glassmorphism, NO emoji icons (crisp Lucide SVGs ALWAYS paired with clear Tagalog text labels). All clickable targets `>= 48px` height with `>= 12px` spacing (`gap-3`).
- **Modern Sidebar & First-Time Tutorial:** Both Storefront and Admin use a persistent left **Sidebar** on desktop/tablet (`lg:`+) and a slide-out **Sidebar Drawer** + sticky 4-item labeled mobile bottom bar (`< lg`). First-time storefront visitors see a skippable 4-step interactive Tagalog tutorial (`OnboardingTour`, persisted in `localStorage` `"gg_store_tour_seen_v1"`) that can be reopened anytime via the Sidebar **"Paano Gamitin? (Gabay)"** button.

## Review Focus

1. **PH mobile formatting variants & `/track` verification:** Buyers enter `0917 123 4567`, `+63 917-123-4567`, `639171234567`, or invalid strings like `12345`; valid formats must normalize to `09171234567` (`last4 = "4567"`) while invalid numbers are rejected in Tagalog. *(Pinned in Task 2)*
2. **Mixed cart with `"For Quote"` item, tampered client prices, or newly Sold-Out catalog item:** Server-side `POST /api/orders` must ignore client prices, reject `in_stock = false` items with a Tagalog error naming the item, and force `payment_mode = "for_quote_pending"` whenever any item has `is_for_quote = true`. *(Pinned in Task 4)*
3. **Partial QR downpayment isolation on mixed carts & strict deposit toggle:** With ₱1,000 ready-made *garol* + ₱2,000 fixed-price custom *tari* and `deposit_percent = 50`, `deposit_required` must equal `₱1,000` (50% of custom *tari* only) and `balance_due` must equal `₱2,000`; when `deposit_required_for_custom = true`, cash-only `cod_full`/`cop_full` must be rejected server-side. *(Pinned in Task 2 & Task 4)*
4. **Blank QR submission & non-blocking Resend failure:** Choosing any QR payment mode with neither `receipt_image_path` nor `payment_reference` must fail validation in Tagalog; if Resend throws or `RESEND_API_KEY` is unset, `POST /api/orders` must still save the order and return `201`. *(Pinned in Task 4)*
5. **Post-shipment LBC fee recalculation & `/track` PII masking:** Setting `delivery_fee = 250` with `shipping_payer = "buyer_direct"` must leave `final_total` and `balance_due` unchanged, while `"seller_paid_lbc"` must add `₱250` (clamping `balance_due >= 0`); `POST /api/track` must return `404` on wrong `last4` and omit `delivery_address`, full `buyer_phone`, and `receipt_image_path`. *(Pinned in Task 5 & Task 7)*

---

## File Structure Map

```text
gaff-garol-store/
├── public/
│   ├── manifest.json
│   └── icons/ (icon-192.svg, icon-512.svg)
├── supabase/
│   ├── migrations/001_initial_schema.sql
│   └── seed.sql
├── src/
│   ├── middleware.ts
│   ├── types/store.ts
│   ├── lib/
│   │   ├── supabase/ (client.ts, server.ts, admin.ts)
│   │   ├── domain/ (phone.ts, pricing.ts, tagalog.ts, validation.ts)
│   │   ├── media/compress.ts
│   │   ├── cart/storage.ts
│   │   ├── data/catalog.ts
│   │   ├── email/resend.ts
│   │   ├── orders/ (create-order.ts, track-order.ts)
│   │   ├── auth/admin.ts
│   │   └── admin/ (orders.ts, catalog.ts)
│   ├── components/
│   │   ├── layout/ (StoreShell.tsx, StoreSidebar.tsx, StoreFooter.tsx, OnboardingTour.tsx)
│   │   ├── cart/CartProvider.tsx
│   │   ├── catalog/ (CatalogBrowser.tsx, ProductPurchaseBox.tsx)
│   │   ├── custom-tari/CustomTariBuilder.tsx
│   │   ├── checkout/CheckoutForm.tsx
│   │   ├── order/OrderConfirmationActions.tsx
│   │   ├── track/OrderTracker.tsx
│   │   └── admin/ (AdminNav.tsx, OrderDetailManager.tsx, ProductManager.tsx, CustomTariSettingsManager.tsx, StoreSettingsManager.tsx)
│   └── app/
│       ├── layout.tsx, globals.css
│       ├── (store)/
│       │   ├── layout.tsx, page.tsx
│       │   ├── products/[slug]/page.tsx
│       │   ├── custom-tari/page.tsx
│       │   ├── checkout/page.tsx
│       │   ├── order/[code]/page.tsx
│       │   └── track/page.tsx
│       ├── admin/ (layout.tsx, page.tsx, login/page.tsx, orders/page.tsx, orders/[id]/page.tsx, products/page.tsx, custom-tari/page.tsx, settings/page.tsx)
│       └── api/
│           ├── orders/route.ts
│           ├── track/route.ts
│           ├── uploads/order-file/route.ts
│           └── admin/ (auth/logout/route.ts, orders/route.ts, orders/[id]/route.ts, products/route.ts, products/[id]/route.ts, custom-tari/route.ts, settings/route.ts, qr-codes/route.ts, qr-codes/[id]/route.ts, uploads/public-asset/route.ts)
├── tests/
│   ├── schema.test.ts
│   ├── domain/ (phone.test.ts, pricing.test.ts)
│   ├── catalog/ (cart.test.ts, filter.test.ts)
│   ├── api/ (create-order.test.ts, upload-order-file.test.ts, track-order.test.ts)
│   └── admin/ (auth-guard.test.ts, orders-update.test.ts, settings-and-products.test.ts)
├── .env.example
└── README.md
```

---

### Task 1: Project Scaffold, PWA Setup, Supabase Schema & Domain Types

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `.env.example`, `.gitignore`
- Create: `public/manifest.json`, `public/icons/icon-192.svg`, `public/icons/icon-512.svg`
- Create: `src/app/layout.tsx`, `src/app/globals.css`
- Create: `src/types/store.ts`
- Create: `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts`
- Create: `supabase/migrations/001_initial_schema.sql`, `supabase/seed.sql`
- Test: `tests/schema.test.ts`

**Interfaces:**
- Consumes: None (foundation task).
- Produces:
  - Types in `src/types/store.ts`: `ProductCategory`, `FulfillmentMethod`, `ShippingPayer`, `PaymentMode`, `PaymentStatus`, `OrderStatus`, `CustomTariGroupKey`, `StoreSettings`, `PaymentQrCode`, `Product`, `CustomTariOption`, `CustomTariSpecs`, `Order`, `OrderItem`, `TrackedOrderDTO`.
  - Supabase factories: `createBrowserSupabaseClient()`, `createServerSupabaseClient()`, `createAdminSupabaseClient()`.
  - Database tables in `supabase/migrations/001_initial_schema.sql`: `store_settings`, `payment_qr_codes`, `products`, `custom_tari_options`, `orders`, `order_items`, public view `public_store_settings` (omitting `owner_alert_email`), plus storage buckets `public-assets` and `order-uploads`.

- [ ] **Step 1: Scaffold Next.js + Vitest dependencies**

In `C:\Users\Clint\.gemini\antigravity\scratch\gaff-garol-store` (already initialized on branch `feat/gaff-garol-store`), create `package.json` with scripts (`dev`, `build`, `start`, `lint`, `typecheck`: `tsc --noEmit`, `test`: `vitest run`), and install `next`, `react`, `react-dom`, `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `resend`, `lucide-react`, plus dev dependencies `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `vitest`, `@vitejs/plugin-react`, `@testing-library/react`, `jsdom`. Create `tsconfig.json` (with `@/*` → `./src/*`), `next.config.ts` (allowing Supabase remote images), `vitest.config.ts`, `.gitignore`, and `.env.example` listing `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, `RESEND_API_KEY`, `ALERT_FROM_EMAIL`, `OWNER_ALERT_EMAIL`, `NEXT_PUBLIC_APP_URL`.

- [ ] **Step 2: Write the failing schema verification test**

Create `tests/schema.test.ts`:
```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.join(process.cwd(), "supabase/migrations/001_initial_schema.sql");
const manifestPath = path.join(process.cwd(), "public/manifest.json");

describe("initial schema and PWA manifest", () => {
  it("defines all six core tables with RLS enabled and private order-uploads bucket", () => {
    const sql = readFileSync(migrationPath, "utf8");
    for (const table of [
      "store_settings",
      "payment_qr_codes",
      "products",
      "custom_tari_options",
      "orders",
      "order_items",
    ]) {
      expect(sql).toMatch(new RegExp(`create table\\s+(if not exists\\s+)?public\\.${table}`, "i"));
      expect(sql).toMatch(new RegExp(`alter table\\s+public\\.${table}\\s+enable row level security`, "i"));
    }
    expect(sql).toMatch(/'public-assets'/);
    expect(sql).toMatch(/'order-uploads'/);
    expect(sql).toMatch(/shipping_payer/);
    expect(sql).toMatch(/deposit_required/);
    expect(sql).toMatch(/buyer_phone_last4/);
  });

  it("provides a valid installable Tagalog PWA manifest", () => {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm.cmd run test -- tests/schema.test.ts`
Expected: FAIL with `ENOENT` on `001_initial_schema.sql` / `manifest.json`.

- [ ] **Step 4: Implement SQL migration, seed data, PWA manifest/icons, Supabase helpers, and `src/types/store.ts`**

- Write `supabase/migrations/001_initial_schema.sql` with exact columns from Spec §6, check constraints on enums (`category`, `fulfillment_method`, `shipping_payer`, `payment_mode`, `payment_status`, `status`, `item_type`, `group_key`), `updated_at` trigger on `orders` and `store_settings`, RLS policies (anon `SELECT` only on active `products`, active `custom_tari_options`, active `payment_qr_codes`, and `public_store_settings` view which omits `owner_alert_email`; `authenticated` full access on all tables; `orders` & `order_items` have NO anon `SELECT`/`INSERT` policy because public routes use service role server-side), and storage buckets (`public-assets` with `public = true`, `order-uploads` with `public = false`).
- Write `supabase/seed.sql` with default Tagalog `store_settings` (`deposit_option_enabled = true`, `deposit_required_for_custom = false`, `deposit_percent = 50`, `custom_tari_base_price = 1200`, `custom_tari_lead_time = '3–5 araw ang paggawa'`), 4 sample products (rough garol, semi-finish garol, finished ready-made tari, sold-out sample), and default `custom_tari_options` across `curve`, `length`, `steel`, `ring`, `finish`.
- Write `public/manifest.json` (`lang: "tl"`, `display: "standalone"`, `start_url: "/"`) and clean high-contrast SVG icons (`icon-192.svg`, `icon-512.svg`).
- Write `src/types/store.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts`, and base `src/app/layout.tsx` (loading Google Fonts `Lexend` + `Source Sans 3` via `next/font/google`, linking manifest + Tagalog metadata) and `src/app/globals.css` (importing Tailwind v4 + exact CSS custom properties from `design-system/gaff-garol-store/tokens.css`, `17px` base body, `prefers-reduced-motion` support, and visible focus ring rules).

- [ ] **Step 5: Run test and typecheck to verify they pass**

Run: `npm.cmd run test -- tests/schema.test.ts` and `npm.cmd run typecheck`
Expected: Both PASS with 0 errors.

- [ ] **Step 6: Commit**

```powershell
git add .
git commit -m "feat: scaffold Next.js PWA, Supabase schema, seed data, and core types"
```

---

### Task 2: Domain Rules Engine — PH Phone Normalization, Flat Pricing, Deposit & LBC Balance Math

**Files:**
- Create: `src/lib/domain/phone.ts`
- Create: `src/lib/domain/pricing.ts`
- Create: `src/lib/domain/tagalog.ts`
- Create: `src/lib/domain/validation.ts`
- Test: `tests/domain/phone.test.ts`
- Test: `tests/domain/pricing.test.ts`

**Interfaces:**
- Consumes: `src/types/store.ts` (`CustomTariOption`, `FulfillmentMethod`, `OrderStatus`, `PaymentMode`, `PaymentStatus`, `ShippingPayer`).
- Produces:
  - `normalizePhPhone(raw: string): { normalized: string; last4: string; telHref: string; buildSmsHref: (body: string) => string } | null`
  - `calculateCustomTariUnitPrice(basePrice: number, selectedOptions: Pick<CustomTariOption, "price_delta">[]): number`
  - `calculateOrderFinancials(input: { catalogItems: Array<{ unitPrice: number; quantity: number }>; customItems: Array<{ unitPrice: number | null; quantity: number; isForQuote: boolean }>; fulfillmentMethod: FulfillmentMethod; requestedPaymentChoice: "cash" | "qr_deposit" | "qr_full"; depositOptionEnabled: boolean; depositRequiredForCustom: boolean; depositPercent: number }): { ok: true; paymentMode: PaymentMode; itemsSubtotal: number | null; depositRequired: number | null; balanceDue: number | null; hasQuoteItems: boolean; hasCustomItems: boolean } | { ok: false; error: string }`
  - `recalculateOrderTotals(input: { itemsSubtotal: number | null; deliveryFee: number | null; shippingPayer: ShippingPayer; amountPaid: number }): { finalTotal: number | null; balanceDue: number | null }`
  - `formatPhp(amount: number | null): string`
  - `ORDER_STATUS_LABELS`, `PAYMENT_STATUS_LABELS`, `PAYMENT_MODE_LABELS`
  - `MAX_UPLOAD_BYTES = 5 * 1024 * 1024`, `ALLOWED_IMAGE_MIME_TYPES`, Zod schemas & inferred types (`createOrderPayloadSchema` / `CreateOrderPayload`, `trackOrderPayloadSchema`, `productMutationSchema` / `ProductMutationPayload`, `adminOrderUpdateSchema` / `AdminOrderUpdatePayload`).

- [ ] **Step 1: Write failing tests for PH phone normalization and pricing/deposit/LBC math**

Create `tests/domain/phone.test.ts` pinning Review Focus #1:
- Accepts `"0917 123 4567"`, `"+63 917-123-4567"`, `"639171234567"`, `"9171234567"` → all normalize to `normalized: "09171234567"`, `last4: "4567"`, `telHref: "tel:+639171234567"`, `buildSmsHref("Hi")` starts with `"sms:+639171234567"`.
- Rejects `"12345"`, `"08171234567"`, `"091712345678"`, `""` → returns `null`.

Create `tests/domain/pricing.test.ts` pinning flat bulk pricing, Review Focus #3, and Review Focus #5 math:
- Flat bulk pricing: `12` pcs at `₱150` = `₱1,800` (no wholesale discount).
- `calculateCustomTariUnitPrice(1200, [{ price_delta: 200 }, { price_delta: 150 }])` === `1550`.
- Mixed cart (`₱1,000` ready-made garol + `₱2,000` fixed custom tari, `depositPercent = 50`, `requestedPaymentChoice = "qr_deposit"`, `fulfillmentMethod = "cod"`): returns `paymentMode: "qr_deposit_plus_cod"`, `itemsSubtotal: 3000`, `depositRequired: 1000`, `balanceDue: 2000`.
- Strict deposit toggle: when `depositRequiredForCustom = true` and cart has fixed custom tari, `requestedPaymentChoice: "cash"` returns `{ ok: false, error: ... }` in Tagalog.
- Mixed `"For Quote"` cart (`₱500` catalog + 1 quote custom tari): regardless of `requestedPaymentChoice`, returns `paymentMode: "for_quote_pending"`, `itemsSubtotal: null`, `depositRequired: null`, `balanceDue: null`, `hasQuoteItems: true`.
- `recalculateOrderTotals({ itemsSubtotal: 2000, deliveryFee: 250, shippingPayer: "buyer_direct", amountPaid: 500 })` → `{ finalTotal: 2000, balanceDue: 1500 }`.
- `recalculateOrderTotals({ itemsSubtotal: 2000, deliveryFee: 250, shippingPayer: "seller_paid_lbc", amountPaid: 500 })` → `{ finalTotal: 2250, balanceDue: 1750 }`.
- Overpayment clamp: `amountPaid: 3000` on `finalTotal: 2250` → `balanceDue: 0`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm.cmd run test -- tests/domain/`
Expected: FAIL with missing modules `src/lib/domain/phone.ts` and `src/lib/domain/pricing.ts`.

- [ ] **Step 3: Implement `phone.ts`, `pricing.ts`, `tagalog.ts`, and `validation.ts`**

- Implement `normalizePhPhone` stripping spaces/dashes/parens and handling `09XXXXXXXXX`, `+639XXXXXXXXX`, `639XXXXXXXXX`, and `9XXXXXXXXX`.
- Implement `calculateCustomTariUnitPrice`, `calculateOrderFinancials` (rounding partial deposit via `Math.round`), and `recalculateOrderTotals`.
- Implement `tagalog.ts` with `formatPhp` (`₱1,250`, `"Pa-quote pa"` when `null`), and exact Spec §5.1 Tagalog status/payment labels.
- Implement `validation.ts` with Zod schemas and Tagalog error messages (including `MAX_UPLOAD_BYTES = 5 * 1024 * 1024` and `ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"]`).

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run: `npm.cmd run test -- tests/domain/` and `npm.cmd run typecheck`
Expected: All domain tests PASS, 0 type errors.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/domain tests/domain
git commit -m "feat: add PH phone normalization, pricing, deposit, and LBC domain engine"
```

---

### Task 3: Public Storefront — Catalog, Filters, Product Detail, Custom *Tari* Builder, & Cart

**Files:**
- Create: `src/lib/cart/storage.ts`
- Create: `src/lib/data/catalog.ts`
- Create: `src/lib/media/compress.ts`
- Create: `src/components/cart/CartProvider.tsx`
- Create: `src/components/layout/StoreShell.tsx`, `src/components/layout/StoreSidebar.tsx`, `src/components/layout/StoreFooter.tsx`, `src/components/layout/OnboardingTour.tsx`
- Create: `src/components/catalog/CatalogBrowser.tsx`, `src/components/catalog/ProductPurchaseBox.tsx`
- Create: `src/components/custom-tari/CustomTariBuilder.tsx`
- Create: `src/app/(store)/layout.tsx`, `src/app/(store)/page.tsx`, `src/app/(store)/products/[slug]/page.tsx`, `src/app/(store)/custom-tari/page.tsx`
- Test: `tests/catalog/cart.test.ts`
- Test: `tests/catalog/filter.test.ts`
- Test: `tests/catalog/onboarding.test.ts`

**Interfaces:**
- Consumes: `src/types/store.ts`, `src/lib/supabase/server.ts`, `src/lib/domain/pricing.ts`, `src/lib/domain/tagalog.ts`.
- Produces:
  - `CartItem` (`CatalogCartItem | CustomTariCartItem`) and `useCart()` hook (`items`, `addCatalogItem`, `addCustomTariItem`, `updateQuantity`, `removeItem`, `clearCart`, `itemCount`).
  - `filterCatalogProducts(products: Product[], filters: CatalogFilters): Product[]` in `src/lib/data/catalog.ts`.
  - `getPublicStoreData()`, `getProductBySlug(slug: string)` in `src/lib/data/catalog.ts`.
  - `compressImageFile(file: File, maxDimension?: number, quality?: number): Promise<File>` in `src/lib/media/compress.ts`.

- [ ] **Step 1: Write failing tests for catalog filtering and flat-price cart logic**

Create `tests/catalog/filter.test.ts`:
- Filters products by `category` (`"pre_cut_garol"` | `"ready_made_tari"` | `"all"`), `finishStage`, `steelType`, `ringSetup`, and `inStockOnly: true` (excluding `in_stock: false`).
- Search query matches `title` and `steel_type` case-insensitively.

Create `tests/catalog/cart.test.ts`:
- Adding the same catalog product twice merges quantities (`6 + 6 = 12`) at the same flat `unitPrice` (`12 * 180 = 2160`, no discount).
- Adding two custom *tari* items with different specs keeps them as separate line items (`id` unique).
- Removing an item and `clearCart()` update serialized storage cleanly.

Create `tests/catalog/onboarding.test.ts`:
- First-time visit (empty `localStorage`) opens `OnboardingTour` automatically on Step 1 of 4 (`"Hakbang 1 ng 4"`).
- Clicking `"Susunod"` advances to Step 2 and `"Bumalik"` returns to Step 1.
- Clicking `"Laktawan"` (Skip) or `"Simulan na!"` closes the tour and writes `"gg_store_tour_seen_v1" = "1"` so subsequent mounts stay closed unless reopened via the `open` prop / `"Paano Gamitin?"` trigger.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm.cmd run test -- tests/catalog/`
Expected: FAIL with missing modules `src/lib/data/catalog.ts` and `src/lib/cart/storage.ts`.

- [ ] **Step 3: Implement catalog data layer, cart storage/provider, image compressor, and Tagalog storefront pages**

- Implement `src/lib/cart/storage.ts` (`CartItem`, pure reducer/helpers, `localStorage` persistence under key `"gg_store_cart_v1"`) and `CartProvider.tsx`.
- Implement `src/lib/data/catalog.ts` (`filterCatalogProducts`, `getPublicStoreData` reading `public_store_settings`, `getProductBySlug`, plus public storage URL helper).
- Implement `src/lib/media/compress.ts` using HTMLCanvasElement resize (max `1600px`, JPEG/WebP quality `0.82`) with safe fallback to original file when canvas is unavailable.
- Follow `design-system/gaff-garol-store/MASTER.md` strictly (older-adult-friendly high contrast `#FAFAF9`/`#FFFFFF`/`#0C0A09`/`#1C1917`/`#A16207`, `17px` readable body, `>= 48px` buttons with `gap-3`, Lucide icons ALWAYS paired with clear Tagalog text labels, zero AI neon/purple/glassmorphism, zero emoji icons), then build:
  - `src/app/(store)/layout.tsx` wrapping buyer routes with `CartProvider` and `StoreShell` (keeping `/admin` cleanly isolated).
  - `StoreShell.tsx` + `StoreSidebar.tsx`: Persistent modern left **Sidebar** (`272px` on `lg:`+) + mobile top bar with a big labeled **"Menu"** button opening the slide-out **Sidebar Drawer** + sticky 4-item labeled mobile bottom bar (*Tindahan*, *Pagawa*, *Cart*, *Track*, `pb-24 lg:pb-10` content padding). Sidebar includes big labeled links (*Lahat ng Talim*, *Pre-Cut / Garol*, *Ready-Made Tari*, *Pagawa ng Custom Tari*, *Cart*, *I-track ang Order*), prominent **"Paano Gamitin? (Gabay)"** button that opens `OnboardingTour`, and a direct Messenger/SMS contact card.
  - `OnboardingTour.tsx`: First-time 4-step interactive Tagalog guide modal (`localStorage` `"gg_store_tour_seen_v1"`) with large text, clear step indicator (`Hakbang 1 ng 4`), **Bumalik**, **Laktawan**, and **Susunod / Simulan na!** buttons (never trapping users).
  - `StoreFooter.tsx` (Tagalog regional-legality notice + Messenger/SMS quick links).
  - `src/app/(store)/page.tsx` + `CatalogBrowser.tsx` (friendly welcoming banner + clear category tabs: *Lahat*, *Pre-Cut / Garol*, *Ready-Made Tari*, *Pagawa ng Tari*; large easy-to-tap filters: stage, bakal, ring, *May Stock Lang*; flat price `₱` in bold tabular numerals, optional stock note, unmistakable **May Stock / Sold Out** badge).
  - `src/app/(store)/products/[slug]/page.tsx` + `ProductPurchaseBox.tsx` (swipeable photo gallery, clean specs table, large quick-pick buttons `1` / `6` / `12` + big `-` / `+` and bulk numeric input, live flat total, clear disabled button when Sold Out).
  - `src/app/(store)/custom-tari/page.tsx` + `CustomTariBuilder.tsx` (step-by-step large tap-pill pickers for curve, length, steel, ring, finish; big quantity control; optional notes & reference photo uploaded via `/api/uploads/order-file`; live price via `calculateCustomTariUnitPrice`; large *"May espesyal na request — pa-quote muna sa seller"* toggle card; lead time banner; **Idagdag sa Cart**).

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run: `npm.cmd run test -- tests/catalog/` and `npm.cmd run typecheck`
Expected: PASS, 0 type errors.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/cart src/lib/data src/lib/media src/components/layout src/components/cart src/components/catalog src/components/custom-tari "src/app/(store)" tests/catalog
git commit -m "feat: build Tagalog storefront catalog, product detail, custom tari builder, and cart"
```

---

### Task 4: Order Creation API, Private File Upload Endpoint, & Resend Email Alerts

**Files:**
- Create: `src/lib/email/resend.ts`
- Create: `src/lib/orders/create-order.ts`
- Create: `src/app/api/uploads/order-file/route.ts`
- Create: `src/app/api/orders/route.ts`
- Test: `tests/api/create-order.test.ts`
- Test: `tests/api/upload-order-file.test.ts`

**Interfaces:**
- Consumes: `src/types/store.ts`, `src/lib/domain/phone.ts`, `src/lib/domain/pricing.ts`, `src/lib/domain/validation.ts`, `src/lib/supabase/admin.ts`.
- Produces:
  - `sendNewOrderEmail(order: Order, items: OrderItem[], settings: StoreSettings): Promise<{ sent: boolean; error?: string }>` in `src/lib/email/resend.ts`.
  - `createOrderService(payload: CreateOrderPayload, deps: CreateOrderDeps): Promise<{ ok: true; status: 201; order: Order; items: OrderItem[]; emailSent: boolean } | { ok: false; status: 400 | 409 | 500; error: string }>` in `src/lib/orders/create-order.ts`.
  - `POST /api/uploads/order-file` (`multipart/form-data`: `file`, `kind: "receipt" | "reference"`) → `{ path: string }`.
  - `POST /api/orders` → `201 { orderCode, order, items }` or `400/409 { error }`.

- [ ] **Step 1: Write failing tests for order creation, validation, and private file uploads**

Create `tests/api/create-order.test.ts` pinning Review Focus #2, #3, and #4:
- Recomputes catalog prices from DB rows (ignoring any tampered client prices) and rejects `in_stock: false` catalog items with `409` and a Tagalog message containing the product title.
- Mixed cart (fixed catalog item + `"For Quote"` custom tari) forces `payment_mode: "for_quote_pending"`, `payment_status: "unpaid"`, `items_subtotal: null`, `deposit_required: null`, even if client passed `"qr_full"`.
- Mixed fixed cart (`₱1,000` garol + `₱2,000` custom tari, `deposit_percent = 50`, `requestedPaymentChoice: "qr_deposit"`) persists `deposit_required: 1000`, `balance_due: 2000`, `payment_status: "pending_qr_verification"`.
- When `deposit_required_for_custom = true` and cart has fixed custom tari, `requestedPaymentChoice: "cash"` returns `400` in Tagalog.
- Choosing `"qr_full"` or `"qr_deposit"` with NEITHER `receiptImagePath` NOR `paymentReference` returns `400` in Tagalog; providing only `paymentReference` OR only `receiptImagePath` succeeds (`201`).
- When `deps.sendEmail` rejects with `new Error("Resend down")`, `createOrderService` still returns `{ ok: true, status: 201, emailSent: false }` with the persisted `order_code` (`/^GG-\d{4}-[A-Z0-9]{4}$/`).

Create `tests/api/upload-order-file.test.ts`:
- Rejects non-image MIME (`application/pdf`, `text/html`) with `400`.
- Rejects file larger than `5 * 1024 * 1024` bytes with `400`.
- Accepts valid `image/jpeg` under 5 MB and stores under `receipts/...` or `references/...` path without path traversal.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm.cmd run test -- tests/api/create-order.test.ts tests/api/upload-order-file.test.ts`
Expected: FAIL with missing modules.

- [ ] **Step 3: Implement `resend.ts`, `create-order.ts`, `/api/uploads/order-file`, and `/api/orders`**

- Implement `sendNewOrderEmail` using Resend SDK (`RESEND_API_KEY`, `ALERT_FROM_EMAIL`, `settings.owner_alert_email || process.env.OWNER_ALERT_EMAIL`); format clear Tagalog HTML + text summary with link `${NEXT_PUBLIC_APP_URL}/admin/orders/${order.id}`; wrap in `try/catch` so it never throws.
- Implement `createOrderService` validating PH phone via `normalizePhPhone`, fetching authoritative `products`, `custom_tari_options`, and `store_settings`, enforcing `in_stock`, computing totals via `calculateOrderFinancials`, validating QR receipt-or-reference requirement, generating `GG-YYMM-XXXX` code, inserting `orders` + `order_items`, and calling `sendEmail` non-blockingly.
- Implement `POST /api/uploads/order-file` validating file MIME/size and uploading to private bucket `order-uploads` via `createAdminSupabaseClient()`.
- Implement `POST /api/orders` parsing JSON with `createOrderPayloadSchema` and delegating to `createOrderService`.

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run: `npm.cmd run test -- tests/api/create-order.test.ts tests/api/upload-order-file.test.ts` and `npm.cmd run typecheck`
Expected: PASS, 0 type errors.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/email src/lib/orders/create-order.ts src/app/api/orders src/app/api/uploads tests/api/create-order.test.ts tests/api/upload-order-file.test.ts
git commit -m "feat: add order creation API, private upload endpoint, and Resend email alerts"
```

---

### Task 5: Guest Checkout UI, Order Confirmation, & Read-Only Public Tracker

**Files:**
- Create: `src/lib/orders/track-order.ts`
- Create: `src/app/api/track/route.ts`
- Create: `src/components/checkout/CheckoutForm.tsx`
- Create: `src/components/order/OrderConfirmationActions.tsx`
- Create: `src/components/track/OrderTracker.tsx`
- Create: `src/app/(store)/checkout/page.tsx`
- Create: `src/app/(store)/order/[code]/page.tsx`
- Create: `src/app/(store)/track/page.tsx`
- Test: `tests/api/track-order.test.ts`

**Interfaces:**
- Consumes: `src/components/cart/CartProvider.tsx`, `src/lib/domain/pricing.ts`, `src/lib/domain/tagalog.ts`, `src/lib/media/compress.ts`, `POST /api/orders`, `POST /api/uploads/order-file`.
- Produces:
  - `lookupTrackedOrder(input: { orderCode: string; last4: string }, deps: TrackOrderDeps): Promise<{ ok: true; data: TrackedOrderDTO } | { ok: false; status: 400 | 404 | 429; error: string }>` in `src/lib/orders/track-order.ts`.
  - `POST /api/track` → sanitized `TrackedOrderDTO` (read-only).

- [ ] **Step 1: Write failing test for read-only `/track` lookup and PII masking**

Create `tests/api/track-order.test.ts` pinning Review Focus #5:
- Returns `404` in Tagalog when `orderCode` exists but `last4` does not match `buyer_phone_last4`.
- Returns `200` with `TrackedOrderDTO` when `orderCode` (case-insensitive trimmed) and `last4` match, including Tagalog status, `items_subtotal`, `delivery_fee`, `shipping_payer`, `final_total`, `amount_paid`, `balance_due`, `tracking_number`, `seller_note`, and item summaries.
- Asserts `Object.keys(result.data)` does NOT contain `delivery_address`, `buyer_phone`, `receipt_image_path`, or `reference_image_path`.
- Rate limiter returns `429` after exceeding 15 attempts per minute per IP key.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd run test -- tests/api/track-order.test.ts`
Expected: FAIL with missing module `src/lib/orders/track-order.ts`.

- [ ] **Step 3: Implement `track-order.ts`, `/api/track`, Checkout UI, Confirmation UI, and Tracker UI**

- Implement `lookupTrackedOrder` (case-insensitive uppercase `orderCode`, exact 4-digit check, lightweight sliding-window rate limiter, strict DTO projection stripping PII) and `POST /api/track`.
- Build `src/app/(store)/checkout/page.tsx` + `CheckoutForm.tsx`:
  - Guest buyer form (*Buong Pangalan*, *Mobile Number*, optional *Facebook / Messenger Name*).
  - Fulfillment toggle (*Cash on Delivery / Padala (LBC)* with address + exact Tagalog LBC notice from Spec §5.1, or *Cash on Pickup* showing store pickup address + schedule note).
  - Dynamic payment options driven by `calculateOrderFinancials`: handles `for_quote_pending` banner, Cash full (disabled if `deposit_required_for_custom` applies), Partial QR Downpayment + Cash Balance (showing exact `deposit_required` & `balance_due`), and Full QR Transfer.
  - Active QR code cards with **I-download ang QR** button, compressed receipt upload via `/api/uploads/order-file`, and reference number field (requiring at least one).
  - On `201`, stores confirmation snapshot in `sessionStorage`, clears cart, and navigates to `/order/[code]`.
- Build `src/app/(store)/order/[code]/page.tsx` + `OrderConfirmationActions.tsx`: displays Order Code, summary, and 1-tap **Kopyahin ang Order Details**, **Mag-message sa Messenger**, **Mag-text (SMS)**, and **I-track ang Order** buttons.
- Build `src/app/(store)/track/page.tsx` + `OrderTracker.tsx`: strictly read-only lookup (`Order Code` + `Huling 4 na numero ng mobile`), visual Tagalog status steps, quote/LBC/balance breakdown, LBC tracking badge, seller note, and 1-tap Messenger/SMS button for follow-up receipts.

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run: `npm.cmd run test -- tests/api/track-order.test.ts` and `npm.cmd run typecheck`
Expected: PASS, 0 type errors.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/orders/track-order.ts src/app/api/track src/components/checkout src/components/order src/components/track "src/app/(store)/checkout" "src/app/(store)/order" "src/app/(store)/track" tests/api/track-order.test.ts
git commit -m "feat: build Tagalog checkout flow, order confirmation, and read-only order tracker"
```

---

### Task 6: Private Admin Authentication & Mobile Admin Shell

**Files:**
- Create: `src/lib/auth/admin.ts`
- Create: `src/middleware.ts`
- Create: `src/app/api/admin/auth/logout/route.ts`
- Create: `src/components/admin/AdminNav.tsx`
- Create: `src/app/admin/login/page.tsx`
- Create: `src/app/admin/layout.tsx`
- Create: `src/app/admin/page.tsx` (redirects to `/admin/orders`)
- Test: `tests/admin/auth-guard.test.ts`

**Interfaces:**
- Consumes: `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`.
- Produces:
  - `verifyAdminUser(user: { id: string; email?: string | null } | null, allowedEmail?: string): { ok: true; userId: string; email: string } | { ok: false; status: 401 | 403; error: string }`
  - `requireAdminSession(): Promise<{ ok: true; userId: string; email: string } | { ok: false; status: 401 | 403; error: string }>` in `src/lib/auth/admin.ts`.

- [ ] **Step 1: Write failing test for admin auth guard**

Create `tests/admin/auth-guard.test.ts`:
- `verifyAdminUser(null, "owner@shop.ph")` returns `{ ok: false, status: 401 }`.
- `verifyAdminUser({ id: "u1", email: "intruder@example.com" }, "owner@shop.ph")` returns `{ ok: false, status: 403 }`.
- `verifyAdminUser({ id: "u2", email: "OWNER@shop.ph" }, "owner@shop.ph")` returns `{ ok: true, userId: "u2", email: "OWNER@shop.ph" }` (case-insensitive match).
- When `allowedEmail` is empty/unset, any authenticated Supabase user passes (`ok: true`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd run test -- tests/admin/auth-guard.test.ts`
Expected: FAIL with missing `src/lib/auth/admin.ts`.

- [ ] **Step 3: Implement `src/lib/auth/admin.ts`, `src/middleware.ts`, Admin Login, Logout API, and Admin Shell**

- Implement `verifyAdminUser` and `requireAdminSession` (reading session via `createServerSupabaseClient()` and comparing against `process.env.ADMIN_EMAIL`).
- Implement `src/middleware.ts` refreshing Supabase session cookies on `/admin/:path*` and redirecting unauthenticated visitors (except `/admin/login`) to `/admin/login`.
- Build `/admin/login/page.tsx` (high-contrast Tagalog email + password form — no signup link — calling `supabase.auth.signInWithPassword`), `/api/admin/auth/logout/route.ts`, `/admin/layout.tsx` (modern persistent left **Sidebar** on `lg:`+ + slide-out **Sidebar Drawer** & sticky mobile bottom bar via `AdminNav.tsx` with large labeled tabs: *Mga Order*, *Mga Produkto*, *Custom Tari*, *Settings*, *Tingnan ang Tindahan*, *Mag-logout*), and `/admin/page.tsx` redirecting to `/admin/orders`.

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run: `npm.cmd run test -- tests/admin/auth-guard.test.ts` and `npm.cmd run typecheck`
Expected: PASS, 0 type errors.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/auth src/middleware.ts src/app/api/admin/auth src/components/admin/AdminNav.tsx src/app/admin/layout.tsx src/app/admin/page.tsx src/app/admin/login tests/admin/auth-guard.test.ts
git commit -m "feat: add Supabase admin authentication, middleware guard, and mobile admin layout"
```

---

### Task 7: Admin Orders Queue, Quote Editor, QR Receipt Verification, & LBC Fee Manager

**Files:**
- Create: `src/lib/admin/orders.ts`
- Create: `src/app/api/admin/orders/route.ts`
- Create: `src/app/api/admin/orders/[id]/route.ts`
- Create: `src/components/admin/OrderDetailManager.tsx`
- Create: `src/app/admin/orders/page.tsx`
- Create: `src/app/admin/orders/[id]/page.tsx`
- Test: `tests/admin/orders-update.test.ts`

**Interfaces:**
- Consumes: `src/lib/auth/admin.ts` (`requireAdminSession`), `src/lib/domain/pricing.ts` (`recalculateOrderTotals`), `src/lib/domain/phone.ts`, `src/lib/domain/tagalog.ts`, `src/lib/supabase/admin.ts`.
- Produces:
  - `updateAdminOrderService(orderId: string, patch: AdminOrderUpdatePayload, deps: AdminOrderUpdateDeps): Promise<{ ok: true; order: Order } | { ok: false; status: 400 | 404; error: string }>` in `src/lib/admin/orders.ts`.
  - `GET /api/admin/orders?status=...`
  - `GET /api/admin/orders/[id]` (includes `receiptSignedUrl` and item `referenceSignedUrl` with 10-minute TTL) & `PATCH /api/admin/orders/[id]`.

- [ ] **Step 1: Write failing tests for Admin order quote, LBC fee, and QR verification updates**

Create `tests/admin/orders-update.test.ts` pinning Review Focus #5:
- Setting `deliveryFee: 250` with `shippingPayer: "buyer_direct"` on a `₱2,000` order (`amountPaid: 500`) keeps `final_total: 2000`, `balance_due: 1500`.
- Switching `shippingPayer: "seller_paid_lbc"` with `deliveryFee: 250` updates `final_total: 2250`, `balance_due: 1750` and saves `tracking_number: "LBC-998877"`.
- Finalizing a `"For Quote"` order by supplying item quote prices (`1500` × 1 + existing `500` catalog item) computes `items_subtotal: 2000`, sets `is_for_quote: false` on quoted items, and sets `balance_due: 2000`.
- Action `paymentAction: "verify_deposit"` sets `payment_status: "deposit_verified"` and sets `amount_paid` to `deposit_required`, updating `balance_due`; `paymentAction: "mark_paid"` sets `payment_status: "paid"`, `amount_paid: final_total`, `balance_due: 0`; `paymentAction: "request_reupload"` sets `payment_status: "reupload_requested"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd run test -- tests/admin/orders-update.test.ts`
Expected: FAIL with missing `src/lib/admin/orders.ts`.

- [ ] **Step 3: Implement Admin orders service, API routes, and mobile-first Order Queue + Detail UI**

- Implement `updateAdminOrderService` in `src/lib/admin/orders.ts` calling `recalculateOrderTotals` consistently for every quote, LBC fee, or payment action change.
- Implement `GET /api/admin/orders` and `GET`/`PATCH /api/admin/orders/[id]` (all guarded by `requireAdminSession()`; `GET [id]` generates 600s signed URLs from `order-uploads` for `receipt_image_path` and each item's `reference_image_path`).
- Build `/admin/orders/page.tsx` with Tagalog filter chips (*Lahat*, *Bago*, *For Quote*, *Pending QR*, *Ginagawa*, *Ready / Ipinadala*, *Kumpleto*, *Kinansela*) and scannable mobile order cards showing Order Code, buyer, status/payment badges, and total/balance.
- Build `/admin/orders/[id]/page.tsx` + `OrderDetailManager.tsx`:
  - Buyer contact header with 1-tap **Tawag** (`tel:`) and pre-filled Tagalog **SMS** (`sms:`) templates (Quote Ready, LBC Tracking & Fee, Re-upload Receipt).
  - Full item & custom *tari* spec list + clickable reference photo modal.
  - Quote editor (for unquoted items), LBC / Shipping section (`shipping_payer`, `delivery_fee`, `tracking_number`), QR receipt viewer + verification buttons (**Kumpirmahin ang Downpayment**, **Bayad na (Full)**, **Magpa-send Ulit ng Receipt**), Order Status dropdown, and Seller Note field.

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run: `npm.cmd run test -- tests/admin/orders-update.test.ts` and `npm.cmd run typecheck`
Expected: PASS, 0 type errors.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/admin/orders.ts src/app/api/admin/orders src/components/admin/OrderDetailManager.tsx src/app/admin/orders tests/admin/orders-update.test.ts
git commit -m "feat: add admin orders queue, quote editor, QR verification, and LBC fee controls"
```

---

### Task 8: Admin Products, Custom *Tari* Config, Store/QR Settings, & Deployment Guide

**Files:**
- Create: `src/lib/admin/catalog.ts`
- Create: `src/app/api/admin/uploads/public-asset/route.ts`
- Create: `src/app/api/admin/products/route.ts`, `src/app/api/admin/products/[id]/route.ts`
- Create: `src/app/api/admin/custom-tari/route.ts`
- Create: `src/app/api/admin/settings/route.ts`
- Create: `src/app/api/admin/qr-codes/route.ts`, `src/app/api/admin/qr-codes/[id]/route.ts`
- Create: `src/components/admin/ProductManager.tsx`
- Create: `src/components/admin/CustomTariSettingsManager.tsx`
- Create: `src/components/admin/StoreSettingsManager.tsx`
- Create: `src/app/admin/products/page.tsx`
- Create: `src/app/admin/custom-tari/page.tsx`
- Create: `src/app/admin/settings/page.tsx`
- Create: `README.md`
- Test: `tests/admin/settings-and-products.test.ts`

**Interfaces:**
- Consumes: `src/lib/auth/admin.ts` (`requireAdminSession`), `src/lib/domain/validation.ts`, `src/lib/media/compress.ts`, `src/lib/supabase/admin.ts`.
- Produces:
  - `slugifyProductTitle(title: string): string` and validated admin CRUD handlers for products, custom *tari* options, store settings, and payment QR codes.
  - `POST /api/admin/uploads/public-asset` (authenticated upload to `public-assets`).
  - Complete `README.md` setup and Vercel/Supabase/Resend launch walkthrough.

- [ ] **Step 1: Write failing tests for product slugging, product validation, and settings/QR validation**

Create `tests/admin/settings-and-products.test.ts`:
- `slugifyProductTitle("Rough Garol 3\" Molye (With Ring)")` → `"rough-garol-3-molye-with-ring"`.
- `productMutationSchema` rejects negative `unit_price` and empty `title`, accepts valid flat-priced pre-cut garol with manual `in_stock: false` and optional `stock_note`.
- Deposit percentage validation rejects `0`, `-10`, and `100`, accepts `10`–`90` (default `50`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd run test -- tests/admin/settings-and-products.test.ts`
Expected: FAIL with missing `src/lib/admin/catalog.ts`.

- [ ] **Step 3: Implement Admin catalog/settings APIs, UI screens, and `README.md`**

- Implement `src/lib/admin/catalog.ts` (`slugifyProductTitle`, Zod schemas for custom *tari* config, store settings, and QR codes).
- Implement all authenticated Admin API routes (`/api/admin/uploads/public-asset`, `/api/admin/products`, `/api/admin/products/[id]`, `/api/admin/custom-tari`, `/api/admin/settings`, `/api/admin/qr-codes`, `/api/admin/qr-codes/[id]`), each starting with `requireAdminSession()`.
- Build `/admin/products/page.tsx` + `ProductManager.tsx` (search bar, fast **1-tap `May Stock / Sold Out` toggle**, Add/Edit product drawer with multi-photo upload via `compressImageFile` + primary photo picker, flat unit price, optional `stock_note`, archive button).
- Build `/admin/custom-tari/page.tsx` + `CustomTariSettingsManager.tsx` (enable toggle, base price, lead time, global quote-only toggle, Partial QR Downpayment enabled/required/% controls, and CRUD for `curve`, `length`, `steel`, `ring`, `finish` option lists with `price_delta`).
- Build `/admin/settings/page.tsx` + `StoreSettingsManager.tsx` (store name/tagline/logo, Tagalog legal notice, Messenger link, SMS phone, owner alert email, pickup address/hours, checkout LBC note, and multi-QR uploader with active/inactive toggle).
- Write clear `README.md` covering: creating Supabase project, running `001_initial_schema.sql` and `seed.sql`, disabling public signup & creating the owner Admin user, setting up Resend free API key, setting `.env.local`, deploying on Vercel, and adding the PWA to a phone home screen.

- [ ] **Step 4: Run full verification suite (tests, typecheck, production build)**

Run:
```powershell
npm.cmd run test
npm.cmd run typecheck
npm.cmd run build
```
Expected: All test suites PASS, `tsc --noEmit` exits `0`, `next build` exits `0` with all routes compiled cleanly.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/admin/catalog.ts src/app/api/admin src/components/admin src/app/admin/products src/app/admin/custom-tari src/app/admin/settings tests/admin/settings-and-products.test.ts README.md
git commit -m "feat: add admin product, custom tari, QR settings managers and deployment guide"
```
