# Mollaneda Tari v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the live **Mollaneda Tari** storefront and Admin workspace with the official emblem & crimson/gold/ivory palette, 3 separate categories (`Pre-Cut Blade`, `Garol`, `Tari`), `Pagawa ng Tari` locked to `Finish Garol`, LBC Branch COP fix, dual owner phone numbers + Facebook link, zero-scroll Home page, 3-step Wizards for Custom *Tari* and Checkout, HTML5 Canvas PNG Receipt with scannable `/track` QR, and Recent Orders `/track` shortcut — then migrate live Supabase and deploy to Vercel.

**Architecture:** Extends the existing Next.js 15 App Router + Supabase + Tailwind CSS v4 codebase cleanly without breaking historical order records. Migration `003_mollaneda_v2.sql` safely transitions `products.category` to 3 categories, adds `sms_number_secondary` to `store_settings` and the `security_invoker = true` `public_store_settings` view, updates real Mollaneda Tari contact/logo defaults, and deactivates legacy `finish` options. Client-side Canvas rendering (`src/lib/media/receipt-image.ts` + pure-JS `qrcode`) generates high-contrast PNG receipts that work across Android Chrome, iOS Safari, and Facebook Messenger's in-app browser, paired with zero-PII `localStorage` recent-order shortcuts on `/track`.

**Tech Stack:** Next.js 15, React 19, TypeScript 5, Tailwind CSS 4, Supabase Postgres + Auth + Storage, Zod, `lucide-react`, `qrcode`, Vitest, React Testing Library.

**Project Root:** `C:\Users\Clint\.gemini\antigravity\scratch\gaff-garol-store`

**Spec:** `docs/superpowers/specs/2026-12-13-mollaneda-tari-v2-design.md`

## Global Constraints

- **Brand & Palette (Older-Adult AAA Readability):** Official store name is **`Mollaneda Tari`** using emblem `/images/mollaneda-tari-logo.jpg` and square PNG PWA icons (`icon-192.png`, `icon-512.png`). Warm Ivory `#FDFBF7` canvas, `#FFFFFF` cards (`#E5DDD0` borders), `#F7F2E8` muted, `#0C0A09` sharp ink, `#1C1917` charcoal primary, `#991B1B` (`#7F1D1D` hover) heritage crimson accent (`8:1` AAA contrast with `#FFFFFF` text), `#B45309` readable gold text (`#FEF3C7` soft tint / `#F59E0B` border — NEVER faint yellow text on white), `#15803D` success, `#DC2626` destructive. Maintain `Lexend` + `Source Sans 3`, `17px`+ body, `tabular-nums`, `min-h-[48px]` touch targets, `gap-3` spacing, Lucide SVGs paired with Tagalog text, zero AI neon/glassmorphism, zero emojis.
- **Categories & `Finish Garol` Lock:** Exactly 3 catalog categories (`pre_cut_blade` → `"Pre-Cut Blade"`, `garol` → `"Garol"`, `tari` → `"Tari"`). New `Pagawa ng Tari` orders always lock `finish: "Finish Garol"` server-side and hide the Finish picker (4 active groups: `curve`, `length`, `steel`, `ring`); `003_mollaneda_v2.sql` leaves `custom_tari_base_price` untouched.
- **LBC COD & LBC COP:** Both fulfillment methods are LBC shipments (`cod`: *LBC Cash on Delivery (Door-to-Door)* requiring `deliveryAddress >= 8 chars`; `cop`: *LBC Cash on Pickup (LBC Branch)* requiring `pickupNote >= 4 chars` as **LBC Branch**). Remove all workshop-pickup copy and remove hardcoded `"₱0 (Pickup)"` on `/track` while keeping `/api/track` (`TrackedOrderDTO`) strictly stripped of `delivery_address`, `buyer_phone`, `buyer_messenger`, `pickup_note`, and image paths.
- **Dual Owner Contact Info:** `0932 574 4332` (`sms_number = '09325744332'`), `0916 298 3019` (`sms_number_secondary = '09162983019'`), and Facebook `https://www.facebook.com/lyn.mollaneda.1` displayed everywhere (Sidebar, Footer, Order Confirmation, Tracker, PNG Receipt, Admin Settings).
- **Security & Shell:** `public_store_settings` must remain `security_invoker = true` with `owner_alert_email` blocked from `anon` (`0` Supabase Security Advisor lints). On Windows PowerShell, always run `npm.cmd` and `npx.cmd`.

## Review Focus

1. **Zero-data-loss category migration & `security_invoker` view preservation:** `003_mollaneda_v2.sql` must migrate existing `pre_cut_garol` / `ready_made_tari` rows before tightening the check constraint, and recreating `public_store_settings` with `sms_number_secondary` must preserve `security_invoker = true` and `anon` column grants without exposing `owner_alert_email`. *(Pinned in Task 1)*
2. **`Finish Garol` server-side enforcement against tampered payloads:** Even if a client sends a legacy `finish` option ID or `specsSnapshot.finish = "Semi-Finish"` on `POST /api/orders`, `createOrderService` must ignore `finish` option deltas, require only active groups among `curve`/`length`/`steel`/`ring`, and persist `custom_specs_json.finish = "Finish Garol"`. *(Pinned in Task 2)*
3. **LBC COP missing branch validation & real shipping fee display on `/track`:** Submitting `fulfillmentMethod: "cop"` without an LBC Branch (`pickupNote` empty or `< 4` chars) must fail with `400` in Tagalog; `/track` must show the real LBC shipping fee (not `"₱0 (Pickup)"`) while continuing to omit `pickup_note` and `delivery_address` from `TrackedOrderDTO`. *(Pinned in Task 2 & Task 4)*
4. **Wizard state retention & mobile zero-scroll ergonomics:** Stepping back (`Bumalik`) in both `CustomTariBuilder` and `CheckoutForm` must never clear user selections, inputs, or uploaded photos; Home `CatalogBrowser` must render filters collapsed by default with active-count badge so blades sit at the top of Screen 1. *(Pinned in Task 3 & Task 4)*
5. **Canvas PNG Receipt resilience & zero-PII Recent Orders:** `renderOrderReceiptDataUrl` must still succeed with a valid PNG data URL even if logo loading fails, include a scannable `/track?code=...` QR, offer download + Web Share + long-press preview `<img>`, and `recent-orders.ts` must never store phone numbers or addresses in `localStorage`. *(Pinned in Task 4)*

---

### Task 1: Brand Emblem Assets, PWA PNG Icons, Crimson/Gold/Ivory Palette, & Migration `003_mollaneda_v2.sql`

**Files:**
- Create: `public/images/mollaneda-tari-logo.jpg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`
- Create: `supabase/migrations/003_mollaneda_v2.sql`
- Modify: `design-system/gaff-garol-store/MASTER.md`, `design-system/gaff-garol-store/tokens.css`, `src/app/globals.css`, `public/manifest.json`, `src/app/layout.tsx`, `src/app/admin/layout.tsx`, `supabase/seed.sql`
- Test: `tests/schema.test.ts`

**Interfaces:**
- Consumes: Existing `supabase/migrations/001_initial_schema.sql`, `002_security_invoker_public_store_settings.sql`, and uploaded emblem `C:\Users\Clint\.gemini\antigravity\brain\01f9ab17-7e6f-4da2-aefa-1c838870f9d7\.user_uploaded\media_1797145949988_ba87f640.jpg`.
- Produces:
  - Public logo `/images/mollaneda-tari-logo.jpg` and square PNG PWA icons `/icons/icon-192.png`, `/icons/icon-512.png`.
  - Updated CSS custom properties in `src/app/globals.css` (adding `--color-gold`, `--color-gold-soft`, `--color-gold-border` and updating canvas/border/muted/accent/ring tokens to the Mollaneda Tari crimson/gold/ivory palette).
  - Migration `supabase/migrations/003_mollaneda_v2.sql` with 3 categories, `sms_number_secondary`, `security_invoker = true` view, real Mollaneda Tari contact settings, and deactivated `finish` options.

- [ ] **Step 1: Write failing tests in `tests/schema.test.ts`**
Assert:
- `public/images/mollaneda-tari-logo.jpg`, `public/icons/icon-192.png`, and `public/icons/icon-512.png` exist with valid JPEG/PNG magic headers.
- `public/manifest.json` has `name` containing `"Mollaneda Tari"`, `short_name: "Mollaneda Tari"`, and includes PNG icons (`192x192`, `512x512`).
- `supabase/migrations/003_mollaneda_v2.sql` updates `products.category` to `('pre_cut_blade', 'garol', 'tari')`, adds `sms_number_secondary`, keeps `security_invoker = true` on `public_store_settings`, never grants `owner_alert_email` to `anon`, deactivates `group_key = 'finish'`, updates store contacts (`09325744332`, `09162983019`, `https://www.facebook.com/lyn.mollaneda.1`), and does NOT overwrite `custom_tari_base_price`.

- [ ] **Step 2: Run test to verify it fails**
Run: `npm.cmd run test -- tests/schema.test.ts`
Expected: FAIL on missing files / `003_mollaneda_v2.sql`.

- [ ] **Step 3: Copy emblem, generate square PNG PWA icons, update palette & `003_mollaneda_v2.sql` + `seed.sql`**
- Copy `media_1797145949988_ba87f640.jpg` → `public/images/mollaneda-tari-logo.jpg` and generate padded `192x192` and `512x512` PNG icons on `#FDFBF7` (using Python Pillow or pure-Python/PowerShell System.Drawing — zero extra npm bloat!).
- Update `MASTER.md`, `tokens.css`, `src/app/globals.css`, `public/manifest.json`, `src/app/layout.tsx` (titles `"Mollaneda Tari"` + PNG icons + `apple-touch-icon`), `src/app/admin/layout.tsx` (`"Admin — Mollaneda Tari"`).
- Write idempotent `supabase/migrations/003_mollaneda_v2.sql` (including dynamic constraint drop/recreate on `products.category`, migrating existing rows, ensuring all 3 categories have sample items when seed IDs exist, adding `sms_number_secondary` to table + view + `anon` column grants, setting Mollaneda Tari real details, and deactivating `finish` options) and update `supabase/seed.sql` to match cleanly.

- [ ] **Step 4: Run tests and typecheck to verify they pass**
Run: `npm.cmd run test -- tests/schema.test.ts` and `npm.cmd run typecheck`
Expected: PASS, 0 errors.

- [ ] **Step 5: Commit**
```powershell
git add public/images public/icons public/manifest.json design-system src/app/globals.css src/app/layout.tsx src/app/admin/layout.tsx supabase/migrations/003_mollaneda_v2.sql supabase/seed.sql tests/schema.test.ts
git commit -m "feat: add Mollaneda Tari emblem, crimson-gold palette, PWA icons, and v2 migration"
```

---

### Task 2: Domain Rules — 3 Categories, Dual Phone Contact, `Finish Garol` Server Lock, & LBC COP Validation

**Files:**
- Modify: `src/types/store.ts`
- Modify: `src/lib/domain/phone.ts`, `src/lib/domain/tagalog.ts`, `src/lib/domain/validation.ts`
- Modify: `src/lib/orders/create-order.ts`, `src/lib/email/resend.ts`
- Modify: `src/lib/data/catalog.ts`, `src/lib/data/catalog-utils.ts`
- Modify: `src/lib/admin/catalog-schemas.ts`, `src/lib/admin/catalog.ts`, `src/lib/admin/orders.ts`
- Test: `tests/domain/validation.test.ts`, `tests/api/create-order.test.ts`, `tests/catalog/filter.test.ts`, `tests/catalog/public-store-data.test.ts`, `tests/admin/settings-and-products.test.ts`

**Interfaces:**
- Consumes: Task 1 migration & brand defaults.
- Produces:
  - `ProductCategory = "pre_cut_blade" | "garol" | "tari"` in `src/types/store.ts`, plus `sms_number_secondary: string` on `PublicStoreSettings` & `StoreSettings`.
  - `ACTIVE_CUSTOM_TARI_GROUPS = ["curve", "length", "steel", "ring"] as const` and `FIXED_CUSTOM_TARI_FINISH = "Finish Garol"` in `src/lib/orders/create-order.ts` (and shared client-safe constant in `src/lib/data/catalog-utils.ts`).
  - `formatPhPhoneDisplay(raw: string): string` in `src/lib/domain/phone.ts` (`"09325744332"` → `"0932 574 4332"`).
  - Updated `PRODUCT_CATEGORY_LABELS`, `FULFILLMENT_METHOD_LABELS`, `ORDER_STATUS_LABELS.ready_for_pickup`, `PAYMENT_MODE_LABELS` in `src/lib/domain/tagalog.ts`.
  - Updated `createOrderPayloadSchema` requiring `pickupNote` (`>= 4` chars) when `fulfillmentMethod === "cop"` and `productMutationSchema` accepting `pre_cut_blade | garol | tari`.

- [ ] **Step 1: Update and add failing domain/API/filter tests**
Pin Review Focus #2 & #3:
- `tests/domain/validation.test.ts`: rejects `fulfillmentMethod: "cop"` with empty or 2-char `pickupNote` (LBC Branch required); accepts `cop` with `"LBC SM Calamba"`; accepts `pre_cut_blade`, `garol`, `tari` and rejects legacy `pre_cut_garol` / `ready_made_tari`.
- `tests/api/create-order.test.ts`: fixed-price `custom_tari` requires ONLY `curve`, `length`, `steel`, `ring` (succeeds with 4 optionIds), ALWAYS sets `custom_specs_json.finish = "Finish Garol"`, and ignores any client-submitted `finish` optionId delta or `specsSnapshot.finish = "Semi-Finish"`; rejects `cop` without LBC Branch (`400`); email content uses `"Mollaneda Tari"` and labels COP as `"LBC Branch (COP)"`.
- `tests/catalog/filter.test.ts` & `tests/catalog/public-store-data.test.ts`: filter across all 3 categories (`pre_cut_blade`, `garol`, `tari`), verify `DEMO_STORE_SETTINGS` carries `store_name: "Mollaneda Tari"`, `sms_number: "09325744332"`, `sms_number_secondary: "09162983019"`, `messenger_url: "https://www.facebook.com/lyn.mollaneda.1"`, and `logo_path: "/images/mollaneda-tari-logo.jpg"`.

- [ ] **Step 2: Run targeted tests to verify they fail**
Run: `npm.cmd run test -- tests/domain/ tests/api/create-order.test.ts tests/catalog/filter.test.ts tests/catalog/public-store-data.test.ts`
Expected: FAIL on outdated categories / Finish requirement / COP branch validation.

- [ ] **Step 3: Implement domain, order creation, catalog data, email, and admin schema updates**
- Update `src/types/store.ts`, `phone.ts` (`formatPhPhoneDisplay`), `tagalog.ts`, `validation.ts`, `create-order.ts` (`ACTIVE_CUSTOM_TARI_GROUPS`, forced `"Finish Garol"`, COP LBC branch validation), `resend.ts` (Mollaneda Tari + LBC Branch COP label), `catalog.ts` & `catalog-utils.ts` (select `sms_number_secondary`, 3-category demo items & filter types), and `admin/catalog-schemas.ts` / `admin/catalog.ts` (`sms_number_secondary`, 3 categories).
- Update temporary references in UI components if needed strictly to keep TypeScript compiling cleanly (UI polish happens in Tasks 3–5).

- [ ] **Step 4: Run tests and typecheck to verify they pass**
Run: `npm.cmd run test -- tests/domain/ tests/api/create-order.test.ts tests/catalog/filter.test.ts tests/catalog/public-store-data.test.ts` and `npm.cmd run typecheck`
Expected: PASS, 0 type errors.

- [ ] **Step 5: Commit**
```powershell
git add src/ tests/
git commit -m "feat: split 3 product categories, lock Finish Garol, enforce LBC COP branch, and add secondary phone"
```

---

### Task 3: Zero-Scroll Home Page, Dual-Contact Sidebar/Footer/Tour, & 3-Step `Pagawa ng Tari` Wizard

**Files:**
- Modify: `src/components/order/SellerContactButtons.tsx`
- Modify: `src/components/layout/StoreSidebar.tsx`, `src/components/layout/StoreShell.tsx`, `src/components/layout/StoreFooter.tsx`, `src/components/layout/OnboardingTour.tsx`
- Modify: `src/components/catalog/CatalogBrowser.tsx`, `src/app/(store)/page.tsx`
- Modify: `src/components/custom-tari/CustomTariBuilder.tsx`, `src/app/(store)/custom-tari/page.tsx`
- Modify: `src/components/catalog/ProductPurchaseBox.tsx`, `src/app/(store)/products/[slug]/page.tsx`
- Test: `tests/catalog/sidebar-sync.test.ts`, `tests/catalog/onboarding.test.ts`, Create `tests/catalog/v2-storefront-ux.test.tsx`

**Interfaces:**
- Consumes: Task 1 palette/emblem, Task 2 `ProductCategory` (`pre_cut_blade | garol | tari`), `sms_number_secondary`, `formatPhPhoneDisplay`, `FIXED_CUSTOM_TARI_FINISH`.
- Produces:
  - `SellerContactButtons` supporting `messengerUrl`, `smsNumber`, `smsNumberSecondary`, `smsBody`, rendering big 1-tap buttons for Facebook (`Message sa Facebook`) and BOTH phone numbers (Call/SMS).
  - Zero-scroll `CatalogBrowser` (slim Brand Strip, single-row 3-category tabs + `Pagawa ng Tari`, collapsed-by-default **Filter** button with active count badge).
  - 3-step `CustomTariBuilder` wizard (`Hakbang 1 ng 3`: *Kurba & Haba* → `Hakbang 2 ng 3`: *Bakal & Ring* → `Hakbang 3 ng 3`: *Dami, Pa-quote, Notes, Sample Photo & Recap*) locked to `Finish Garol` with pinned bottom total + **Bumalik / Susunod** bar.

- [ ] **Step 1: Write failing tests in `tests/catalog/v2-storefront-ux.test.tsx` and update `sidebar-sync.test.ts` / `onboarding.test.ts`**
Pin Review Focus #4:
- `CatalogBrowser`: renders tabs `Lahat`, `Pre-Cut Blade`, `Garol`, `Tari`, `Pagawa ng Tari`; Stage/Bakal/Ring chips are hidden by default until clicking `"Filter"`; active filter count badge updates cleanly when a filter is picked.
- `StoreSidebar` & `SellerContactButtons`: displays official emblem `/images/mollaneda-tari-logo.jpg`, `"Mollaneda Tari"`, BOTH phone numbers (`0932 574 4332`, `0916 298 3019`), and Facebook link `https://www.facebook.com/lyn.mollaneda.1`.
- `CustomTariBuilder`: starts on `Hakbang 1 ng 3` (Kurba + Haba only, with `"Finish Garol"` badge and NO Finish selector), advances to `Hakbang 2 ng 3` (Bakal + Ring), advances to `Hakbang 3 ng 3` (Dami + Notes + Sample Photo + Idagdag sa Cart), stepping back with `"Bumalik"` preserves prior selections, and submitting adds a cart item with `specs.finish === "Finish Garol"` and 4 option IDs.

- [ ] **Step 2: Run tests to verify they fail**
Run: `npm.cmd run test -- tests/catalog/`
Expected: FAIL on collapsed filters / 3-step wizard / dual phone contacts.

- [ ] **Step 3: Implement zero-scroll Home, dual-contact Sidebar/Footer/Tour, and 3-step `Pagawa ng Tari` Wizard**
- Update `SellerContactButtons.tsx`, `StoreSidebar.tsx`, `StoreShell.tsx`, `StoreFooter.tsx`, and `OnboardingTour.tsx` using the official **MOLLANEDA TARI** emblem, crimson/gold/ivory tokens, 3 category links (`Pre-Cut Blade`, `Garol`, `Tari`), dual phone Call/SMS controls, and updated Tagalog guide copy.
- Refactor `CatalogBrowser.tsx` to put products right on Screen 1 (compact 1-row Brand Strip, single-row category tabs, compact Search + `May Stock Lang` + collapsed `"Filter"` toggle button opening the Stage/Bakal/Ring panel).
- Refactor `CustomTariBuilder.tsx` into the clean 3-step wizard with `Finish Garol` gold banner, step progress indicator (`Hakbang 1 ng 3` … `3 ng 3`), pinned bottom live price + `Bumalik` / `Susunod →` / `Idagdag sa Cart` bar, and clean scroll-to-top on step change.

- [ ] **Step 4: Run tests and typecheck to verify they pass**
Run: `npm.cmd run test -- tests/catalog/` and `npm.cmd run typecheck`
Expected: PASS, 0 errors.

- [ ] **Step 5: Commit**
```powershell
git add src/components/layout src/components/order/SellerContactButtons.tsx src/components/catalog src/components/custom-tari "src/app/(store)/page.tsx" "src/app/(store)/custom-tari" "src/app/(store)/products" tests/catalog
git commit -m "feat: add zero-scroll Home, dual-contact Mollaneda Tari shell, and 3-step Custom Tari wizard"
```

---

### Task 4: 3-Step LBC Checkout Wizard, HTML5 Canvas PNG Receipt (`qrcode`), & Recent Orders `/track` Shortcut

**Files:**
- Modify: `package.json`, `package-lock.json` (install `qrcode` + `@types/qrcode`)
- Create: `src/lib/media/receipt-image.ts`
- Create: `src/lib/orders/recent-orders.ts`
- Modify: `src/components/order/confirmation-snapshot.ts`
- Modify: `src/components/checkout/CheckoutForm.tsx`
- Modify: `src/components/order/OrderConfirmationActions.tsx`, `src/app/(store)/order/[code]/page.tsx`
- Modify: `src/components/track/OrderTracker.tsx`, `src/app/(store)/track/page.tsx`
- Create: `tests/store/receipt-and-recent-orders.test.ts`
- Modify: `tests/store/checkout-track-ui.test.tsx`

**Interfaces:**
- Consumes: Task 1–3 brand emblem, dual contacts, `SellerContactButtons`, `createOrderPayloadSchema`, `POST /api/orders`, `POST /api/track`.
- Produces:
  - `saveRecentOrder(entry: RecentOrderEntry)`, `loadRecentOrders(): RecentOrderEntry[]`, `removeRecentOrder(orderCode: string)` in `src/lib/orders/recent-orders.ts` (zero PII, `localStorage` key `"mollaneda_recent_orders_v1"`, max 5).
  - `buildReceiptSummaryData(input)` and `renderOrderReceiptDataUrl(input): Promise<string>` in `src/lib/media/receipt-image.ts` (HTML5 Canvas `800px` PNG with emblem, Order Code, LBC COD/COP details, items, totals, scannable `/track?code=...` QR, and Mollaneda Tari dual numbers + FB).
  - 3-step `CheckoutForm` wizard (`Hakbang 1`: *Detalye Mo* → `Hakbang 2`: *LBC COD o LBC COP Branch* → `Hakbang 3`: *Bayad & Kumpirma*).
  - Updated `OrderConfirmationActions` with big crimson **"I-save ang Resibo (Larawan)"** button (PNG download + native Web Share fallback + long-press `<img>` preview box) and updated `OrderTracker` with Recent Orders chips + real LBC COP shipping fee display.

- [ ] **Step 1: Install `qrcode` + `@types/qrcode` and write failing tests**
Install via `npm.cmd install qrcode` and `npm.cmd install -D @types/qrcode`.
Pin Review Focus #3, #4, #5:
- Create `tests/store/receipt-and-recent-orders.test.ts`:
  - `recent-orders.ts`: saves up to 5 recent orders, dedupes by uppercase `orderCode`, never persists phone/address fields.
  - `receipt-image.ts`: `buildReceiptSummaryData` builds exact Mollaneda Tari receipt lines (Order Code, `LBC Cash on Pickup (LBC Branch)` + branch name, `Finish Garol` custom specs, dual numbers `0932 574 4332` / `0916 298 3019`, tracking URL `.../track?code=...`), and `renderOrderReceiptDataUrl` generates a `data:image/png;base64,...` data URL cleanly (even when emblem `Image` load errors out!).
- Update `tests/store/checkout-track-ui.test.tsx`:
  - `CheckoutForm`: renders 3-step wizard (`Hakbang 1 ng 3` → `2 ng 3` → `3 ng 3`), validates Step 1 before advancing, requires LBC Branch on Step 2 when `LBC Cash on Pickup (COP)` is chosen, preserves inputs when clicking `"Bumalik"`, and saves a recent order entry on `201`.
  - `OrderConfirmationActions`: renders **"I-save ang Resibo (Larawan)"** button + `LBC Branch (COP)` label + dual contact buttons.
  - `OrderTracker`: displays saved Recent Order pills (tapping fills `Order Code`), renders real LBC shipping fee on `cop` orders (NEVER `"₱0 (Pickup)"`!), and keeps `pickup_note` omitted from `TrackedOrderDTO`.

- [ ] **Step 2: Run tests to verify they fail**
Run: `npm.cmd run test -- tests/store/`
Expected: FAIL on missing `receipt-image.ts`, `recent-orders.ts`, and 3-step checkout wizard.

- [ ] **Step 3: Implement `recent-orders.ts`, `receipt-image.ts`, 3-step `CheckoutForm`, `OrderConfirmationActions`, and `OrderTracker`**
- Implement `src/lib/orders/recent-orders.ts`.
- Implement `src/lib/media/receipt-image.ts` using HTML5 Canvas + `QRCode.toCanvas` / `QRCode.toDataURL` (`qrcode`), with crisp multi-line text wrapping, dynamic height, crimson/gold/ivory styling, graceful logo-failure fallback, and helper `downloadOrShareReceiptPng`.
- Refactor `CheckoutForm.tsx` into the 3-step wizard preserving all fields, uploaded QR receipt, and validation rules; include `pickup_note` and `sms_number_secondary` in `confirmation-snapshot.ts` and call `saveRecentOrder` on `201`.
- Update `OrderConfirmationActions.tsx` with **"I-save ang Resibo (Larawan)"**, conditional **"I-share / I-save sa Gallery"** (`navigator.canShare`), and clean inline preview `<img>` (*"Pindutin nang matagal ang larawan para i-save sa Photos"*).
- Update `OrderTracker.tsx` with Recent Orders chips (`saveRecentOrder` on successful lookup too), LBC COP step/fee labels (removing `"₱0 (Pickup)"`), and dual owner contact buttons.

- [ ] **Step 4: Run tests and typecheck to verify they pass**
Run: `npm.cmd run test -- tests/store/ tests/api/track-order.test.ts` and `npm.cmd run typecheck`
Expected: PASS, 0 errors.

- [ ] **Step 5: Commit**
```powershell
git add package.json package-lock.json src/lib/media/receipt-image.ts src/lib/orders/recent-orders.ts src/components/checkout src/components/order src/components/track "src/app/(store)/order" "src/app/(store)/track" tests/store
git commit -m "feat: add 3-step LBC checkout wizard, Canvas PNG receipt with QR, and recent order shortcuts"
```

---

### Task 5: Admin v2 Alignment, Full Verification, Live Supabase Migration `003`, & Vercel Production Deploy

**Files:**
- Modify: `src/components/admin/AdminNav.tsx`, `src/app/admin/login/AdminLoginForm.tsx`
- Modify: `src/components/admin/ProductManager.tsx`
- Modify: `src/components/admin/CustomTariSettingsManager.tsx`
- Modify: `src/components/admin/StoreSettingsManager.tsx`, `src/app/admin/settings/page.tsx`
- Modify: `src/components/admin/OrderDetailManager.tsx`, `src/app/admin/orders/page.tsx`
- Test: `tests/admin/settings-and-products.test.ts`, `tests/admin/orders-update.test.ts`, `tests/admin/auth-guard.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4 emblem, palette, 3 categories, `sms_number_secondary`, `Finish Garol` lock, LBC COP labels.
- Produces: Fully aligned Admin workspace, clean full test/typecheck/lint/build suite, live Supabase migration `003` verified with `0` Security Advisor lints, merged `main` pushed to GitHub, and verified live Vercel production deployment.

- [ ] **Step 1: Update Admin tests for 3 categories, `sms_number_secondary`, `Finish Garol` lock, and `LBC Branch (COP)` labels**
Update `tests/admin/settings-and-products.test.ts` and `tests/admin/orders-update.test.ts` asserting:
- `ProductManager` uses `Pre-Cut Blade`, `Garol`, `Tari` filters & form options.
- `CustomTariSettingsManager` displays `"Finish Garol"` fixed-finish banner and 4 editable groups (`curve`, `length`, `steel`, `ring`).
- `StoreSettingsManager` renders and submits `sms_number_secondary`.
- `OrderDetailManager` labels `pickup_note` as `"LBC Branch (COP)"` (no workshop pickup wording).

- [ ] **Step 2: Run Admin tests to verify failures**
Run: `npm.cmd run test -- tests/admin/`
Expected: FAIL on outdated 2-category / 5-group / pickup wording assertions.

- [ ] **Step 3: Update all Admin UI components**
- Show the **MOLLANEDA TARI** emblem (`/images/mollaneda-tari-logo.jpg`) on `AdminLoginForm.tsx` and `AdminNav.tsx` with the harmonized crimson/gold/ivory palette.
- Update `ProductManager.tsx` (3 categories `Pre-Cut Blade`, `Garol`, `Tari`), `CustomTariSettingsManager.tsx` (`Finish Garol` locked banner + 4 active groups), `StoreSettingsManager.tsx` (`sms_number_secondary` field, Facebook Page/Profile label, LBC COP instructions instead of workshop pickup), and `OrderDetailManager.tsx` / `admin/orders/page.tsx` (`LBC Branch (COP)` label + LBC COP SMS templates).

- [ ] **Step 4: Run full local verification suite**
Run:
```powershell
npm.cmd run test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
```
Expected: All test files PASS, `0` TS errors, `0` lint errors, clean `next build`.

- [ ] **Step 5: Commit**
```powershell
git add src/components/admin src/app/admin tests/admin
git commit -m "feat: align Admin UI with Mollaneda Tari v2 categories, dual contacts, Finish Garol, and LBC COP"
```
