# Mollaneda Tari — v2 Update Design Document

**Date:** 2026-12-13  
**Project Size:** Full Project Update (v2)  
**Base Codebase:** `C:\Users\Clint\.gemini\antigravity\scratch\gaff-garol-store` (`main` @ `9fca386`)  
**Live Deployment:** `https://lyns-tari.vercel.app` (Supabase project `naxgklhpebqzzsoiopfe`, GitHub `ClintPacs/Junnalyn-s-Tari-App`)  
**Status:** Ready for Approval

---

## 1. Intent & The Why

The live v1 storefront works end-to-end, but real-world review surfaced five important gaps for older Filipino buyers (*mga tito / tatay / mananari*) opening the app from Facebook, Messenger, and SMS:

1. **Buyers can easily lose their Order Code** after closing the browser tab — they need a 1-tap **"Save Order Receipt as Image (PNG)"** right on confirmation (for their Phone Gallery and Messenger sharing) plus a privacy-safe **"Recent Orders on This Phone"** shortcut on `/track`.
2. **Too much vertical scrolling on phones:** The v1 Home page stacks a tall intro hero + category rows + always-open filter chips before the very first blade, and both **Pagawa ng Tari** and **Checkout** are long single-scroll forms. Older buyers need blades visible immediately on Screen 1 and calm, one-screen-at-a-time **3-step wizards** for custom orders and checkout.
3. **Domain taxonomy fixes:** Products must be split into **3 separate categories** (`Pre-Cut Blade`, `Garol`, `Tari`) instead of merging Pre-Cut and Garol; **Pagawa ng Tari** must **always be `Finish Garol`** (no Semi-Finish choice); and **COP** must be corrected to an **LBC Branch Cash on Pickup** transaction (not personal workshop pickup).
4. **Authentic Brand Identity:** Adopt the official **MOLLANEDA TARI** emblem logo (`media_1797145949988_ba87f640.jpg`), update the store name to **Mollaneda Tari**, and harmonize the app palette with the emblem's deep crimson, warm amber-gold, charcoal black, and warm ivory while keeping AAA readability.
5. **Real Owner Contact Info:** Display both real phone numbers (`0932 574 4332` and `0916 298 3019`) and the official Facebook link (`https://www.facebook.com/lyn.mollaneda.1`) everywhere buyers look for help or send follow-ups.

---

## 2. Goals, Non-Goals, & Anti-Goals

### Goals
- **Zero-scroll first impression on Home:** Buyers see actual blades on Screen 1 immediately (slim top bar, clean category tabs, collapsed **Filter** toggle).
- **Calm 3-step tap-through wizards:** Both **Pagawa ng Tari** and **Checkout** present 1 short screen per step (`Hakbang 1 ng 3` → `2` → `3`) with pinned totals and large **Bumalik / Susunod** buttons.
- **Unlosable orders:** High-contrast downloadable **PNG Receipt Image** (with **MOLLANEDA TARI** emblem, giant Order Code, items/specs, totals, LBC info, owner numbers/FB, and scannable `/track?code=...` QR) + **Recent Orders on This Phone** chips on `/track` (still requiring last 4 phone digits).
- **Accurate Philippine sabong & LBC domain model:**
  - 3 fixed-price catalog categories: **`Pre-Cut Blade`**, **`Garol`**, **`Tari`**
  - **Pagawa ng Tari** locked to **`Finish Garol`** automatically
  - Both **COD** (*LBC Cash on Delivery — Door-to-Door*) and **COP** (*LBC Cash on Pickup — LBC Branch*) modeled as LBC transactions requiring either full delivery address (COD) or preferred LBC Branch name/location (COP)
- **Cohesive Mollaneda Tari brand:** Official emblem across Sidebar, Mobile Header, Admin Login, PWA icons, and PNG Receipt; complementary crimson/gold/ivory high-contrast tokens.
- **Dual-number owner contact:** Support primary (`0932 574 4332`) + secondary (`0916 298 3019`) mobile numbers and Facebook link (`https://www.facebook.com/lyn.mollaneda.1`) in DB, Admin Settings, Storefront, Tracker, Confirmation, and Receipt PNG.

### Non-Goals
- No buyer accounts/logins (guest checkout remains).
- No third-party payment gateways or automated wholesale discounts.
- No server-side Puppeteer/Playwright screenshot rendering (receipt PNG is rendered client-side on HTML5 Canvas so Vercel stays fast and ₱0/month).
- No live LBC API integration (LBC fee & tracking number remain seller-entered in `/admin`).
- No breaking changes to existing historical order rows in Supabase.

### Anti-Goals
- **Broken image downloads inside Facebook Messenger's in-app browser:** Relying solely on `<a download>` fails silently in iOS Safari and some Facebook/Messenger WebViews — we must pair PNG download with Web Share (`navigator.share({ files })` when supported) AND an expandable/visible preview `<img>` buyers can press-and-hold to save.
- **Low-contrast yellow text on white:** Pulling gold from the emblem must NEVER produce unreadable yellow text on light cards; use deep amber (`#B45309`) or heritage crimson (`#991B1B`) for text/buttons and reserve bright gold (`#F59E0B` / `#FEF3C7`) strictly for borders and soft highlight bands.
- **Regressing existing security guarantees:** Adding `sms_number_secondary` to `store_settings` and `public_store_settings` MUST keep `security_invoker = true`, keep `owner_alert_email` blocked from `anon`, and maintain `0` Supabase Security Advisor warnings.
- **Losing form state when stepping back in wizards:** Tapping **Bumalik** in Custom *Tari* or Checkout must preserve every selection, input, and uploaded photo.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Outcome |
| :--- | :--- | :--- | :--- |
| **1. Full v2 Update + Direct HTML5 Canvas Receipt Engine** | Render Receipt PNG directly on HTML5 Canvas (crisp fonts, official emblem, pure-JS scannable `/track` QR, download + Web Share + long-press preview fallback), ship Zero-Scroll Home + 3-step Wizards + 3 Categories + `Finish Garol` lock + LBC COP fix + 2 numbers/FB + live DB migration `003` in one cohesive release. | Slightly more upfront code for the Canvas receipt layout, but rock-solid across Android Chrome, iOS Safari, and Facebook Messenger's in-app browser with tiny bundle size. | **Picked (Recommended)** |
| **2. Full v2 Update + DOM Screenshot (`html-to-image`)** | Same features and schema, but screenshots a React receipt DOM element via `html-to-image`. | Faster CSS tweaking, but frequently drops web fonts, clips layouts, or produces blank images inside iPhone Safari and Facebook Messenger WebView. | Not picked |
| **3. Split into Two Releases (v2 Brand/Categories/LBC/Receipt, v3 Wizards)** | Defer zero-scroll Home and 3-step Wizards to a later cycle. | Smaller first diff, but leaves older buyers scrolling long pages even though reducing scrolling is a core v2 goal. | Not picked |

---

## 4. Detailed Functional & Technical Design

### 4.1 Brand Identity, Logo Assets, & Color Palette (`MASTER.md` + `globals.css`)
- **Store Name:** `Mollaneda Tari` (updated in `manifest.json`, root/admin `layout.tsx`, `resend.ts`, `catalog-utils.ts`, `confirmation-snapshot.ts`, `001`/`003` SQL & `seed.sql`).
- **Logo Assets:**
  - Copy `C:\Users\Clint\.gemini\antigravity\brain\01f9ab17-7e6f-4da2-aefa-1c838870f9d7\.user_uploaded\media_1797145949988_ba87f640.jpg` to `public/images/mollaneda-tari-logo.jpg`.
  - Generate crisp square PNG PWA icons `public/icons/icon-192.png` and `public/icons/icon-512.png` from the emblem (padded nicely on warm ivory `#FDFBF7` so Android/iOS home-screen icons look crisp and never clip the diamond tips!), and wire them in `public/manifest.json` and `src/app/layout.tsx` (`icons` + `apple-touch-icon`).
- **Complementary High-Contrast Palette (`tokens.css` & `src/app/globals.css`):**
  - `--color-background`: `#FDFBF7` (Warm Ivory Paper)
  - `--color-card`: `#FFFFFF`
  - `--color-border`: `#E5DDD0` (Warm Sandstone)
  - `--color-muted`: `#F7F2E8`
  - `--color-foreground`: `#0C0A09` (AAA Ink)
  - `--color-muted-foreground`: `#44403C`
  - `--color-primary`: `#1C1917` (Deep Charcoal matching emblem outline & star) / `--color-on-primary`: `#FFFFFF`
  - `--color-accent`: `#991B1B` (Heritage Crimson matching emblem rooster comb & *tari* rings) / `--color-accent-hover`: `#7F1D1D` / `--color-on-accent`: `#FFFFFF` (`8.0:1` AAA contrast)
  - `--color-gold`: `#B45309` (Readable Amber-Gold text/badge) / `--color-gold-soft`: `#FEF3C7` (Soft Gold banner tint) / `--color-gold-border`: `#F59E0B`
  - `--color-success`: `#15803D` (`May Stock` / `Bayad na`)
  - `--color-warning`: `#B45309`
  - `--color-destructive`: `#DC2626` (`Sold Out` / errors)
  - `--color-ring`: `#991B1B`

### 4.2 Database Migration (`supabase/migrations/003_mollaneda_v2.sql`)
Applied idempotently to both the repo and live Supabase (`naxgklhpebqzzsoiopfe`):
1. **3 Product Categories:**
   - Drop existing check constraint on `public.products.category` (lookup or standard `products_category_check`).
   - Migrate existing rows safely before adding the new constraint:
     - `'pre_cut_garol'` where `lower(finish_stage) like '%rough%'` or `lower(title) like '%rough%'` or `lower(title) like '%pre-cut%'` → `'pre_cut_blade'`
     - remaining `'pre_cut_garol'` → `'garol'`
     - `'ready_made_tari'` → `'tari'`
   - Add new check constraint: `category in ('pre_cut_blade', 'garol', 'tari')`.
   - Ensure seeded sample items represent all 3 categories (`Pre-Cut Blade`, `Garol`, `Tari`).
2. **Dual Owner Contact Numbers & Real Details:**
   - `alter table public.store_settings add column if not exists sms_number_secondary text not null default '';`
   - Recreate `public.public_store_settings` view (preserving `security_invoker = true`) including `sms_number_secondary` and STILL omitting `owner_alert_email`.
   - Re-apply least-privilege column grant to `anon` on `public.store_settings` adding `sms_number_secondary` (and NEVER `owner_alert_email`).
   - Update singleton row `id = 1` in `public.store_settings` with:
     - `store_name = 'Mollaneda Tari'`
     - `logo_path = '/images/mollaneda-tari-logo.jpg'`
     - `messenger_url = 'https://www.facebook.com/lyn.mollaneda.1'`
     - `sms_number = '09325744332'`
     - `sms_number_secondary = '09162983019'`
     - `lbc_checkout_note = 'Parehong LBC ang COD at COP. Hindi pa kasama ang LBC shipping fee sa total — babayaran direkta sa LBC o ia-update ng seller kapag naipadala na.'`
     - `pickup_instructions = 'Para sa LBC Cash on Pickup (COP), ilagay ang eksaktong LBC Branch na malapit sa iyo.'`
3. **Lock Custom *Tari* Finish to `Finish Garol`:**
   - Set `is_active = false` on all rows in `public.custom_tari_options` where `group_key = 'finish'` (keeping historical rows intact so no past references break).
   - **Pricing migration call:** Leave `custom_tari_base_price` untouched in `003_mollaneda_v2.sql` (preserving whatever base price the owner configures in `/admin/custom-tari`; default seed stays `₱1,200` and is editable anytime in `/admin/custom-tari`).
4. Verify with `supabase_mcp:get_advisors` (`security`) that `lints` remains `[]` (zero warnings).

### 4.3 Three Product Categories & `Finish Garol` Lock (Code)
- `src/types/store.ts`:
  - `export type ProductCategory = "pre_cut_blade" | "garol" | "tari";`
  - Add `sms_number_secondary: string;` to `PublicStoreSettings` & `StoreSettings`.
- `src/lib/domain/tagalog.ts`:
  - `PRODUCT_CATEGORY_LABELS`: `{ pre_cut_blade: "Pre-Cut Blade", garol: "Garol", tari: "Tari" }`
  - `FULFILLMENT_METHOD_LABELS`: `{ cod: "LBC Cash on Delivery (Door-to-Door)", cop: "LBC Cash on Pickup (LBC Branch)" }`
  - `ORDER_STATUS_LABELS.ready_for_pickup`: `"Handa na sa LBC Branch (COP)"` (clear for LBC COP!)
  - `PAYMENT_MODE_LABELS`: update COP descriptions cleanly to `"LBC Cash on Pickup (Branch)"` / `"QR Downpayment + Balanse sa LBC Branch (COP)"`.
- `src/lib/orders/create-order.ts` & `CustomTariBuilder.tsx`:
  - Define `ACTIVE_CUSTOM_TARI_GROUPS: CustomTariGroupKey[] = ["curve", "length", "steel", "ring"]`.
  - Server-side `createOrderService` only requires active option groups from `ACTIVE_CUSTOM_TARI_GROUPS`, ignores any `finish` option IDs on new orders (or if none sent, always sets `custom_specs_json.finish = "Finish Garol"`), and never charges a `finish` delta.
  - Admin `/admin/custom-tari`: displays a clear info banner **"Lahat ng Pagawa ng Tari ay laging Finish Garol"** and shows editable option lists for the 4 active groups (`Estilo / Kurba`, `Haba`, `Klase ng Bakal`, `Ring Setup`).

### 4.4 LBC Cash on Pickup (`COP`) Fix
- **Checkout validation (`src/lib/domain/validation.ts` & `createOrderService`):**
  - When `fulfillmentMethod === "cod"`: require `deliveryAddress` (min 8 chars) — *"Paki-lagay ang kumpletong address para sa LBC Cash on Delivery."*
  - When `fulfillmentMethod === "cop"`: require `pickupNote` (min 4 chars) storing the preferred **LBC Branch** — *"Paki-lagay ang napiling LBC Branch para sa Cash on Pickup (hal. LBC SM Calamba)."*
- **Checkout Step 2 UI:**
  - Two big equal cards:
    - **LBC Cash on Delivery (COD)** — *"Ipapadala ng LBC direkta sa iyong bahay"* → shows Delivery Address + Landmark textarea.
    - **LBC Cash on Pickup (COP)** — *"Kukunin at babayaran sa napiling LBC Branch"* → shows required **Napiling LBC Branch (hal. LBC SM Calamba / Bayan Branch)** input + optional branch notes.
  - Both COD and COP display the LBC shipping fee notice clearly.
- **Admin, Emails, Confirmation, Receipt PNG, & Tracker:**
  - Label `pickup_note` consistently as **`LBC Branch (COP)`** (instead of `"Pickup Note"` / workshop pickup) in Checkout, Confirmation, Saved PNG Receipt, Owner Email Alerts, and Admin Order Details; remove all *"Pick-up nang personal sa pandayan"* copy and remove the hardcoded `"₱0 (Pickup)"` fee display on `/track` (`OrderTracker.tsx`) so both LBC COD and LBC COP show the real LBC shipping fee (`buyer_direct` / `seller_paid_lbc`) and LBC Tracking Number identically!
  - **`/track` privacy call:** Keep `/api/track` (`TrackedOrderDTO`) strictly stripped of `delivery_address`, `buyer_phone`, `buyer_messenger`, `pickup_note`, and image paths (unchanged privacy boundary); buyers view their chosen LBC Branch on Order Confirmation and on their saved **PNG Receipt Image**, while `/track` shows the LBC COP fulfillment label, status (`Handa na sa LBC Branch (COP)`), LBC tracking number, and real LBC fee/balance.

### 4.5 Zero-Scroll Home Page & 3-Step Guided Wizards
1. **Home Page (`src/components/catalog/CatalogBrowser.tsx`):**
   - Replace the tall hero banner with a **compact Brand Strip** (slim 1-row card showing the **MOLLANEDA TARI** emblem + `Mollaneda Tari` + tagline + compact crimson **"Pagawa ng Tari"** button).
   - Single-row category tab bar: **`Lahat`**, **`Pre-Cut Blade`**, **`Garol`**, **`Tari`** (+ link to **`Pagawa ng Tari`**).
   - Compact toolbar row: Search input + `May Stock Lang` toggle + **"Filter"** button (collapsed by default! Shows active count pill like `Filter (2)`; clicking opens/closes the Stage, Bakal, Ring chips + `I-reset`).
   - Result: on a `390×844` mobile screen, the **first row of product cards is visible immediately without scrolling**.
2. **Pagawa ng Tari — 3-Step Wizard (`src/components/custom-tari/CustomTariBuilder.tsx`):**
   - Compact header with **"Lahat ng Pagawa ng Tari ay Finish Garol"** gold-accent badge + lead-time badge + 3-step progress bar (`Hakbang 1 ng 3` … `3 ng 3`, allowing tap-back to prior steps).
   - **Hakbang 1:** *Estilo / Kurba ng Talim* + *Haba*
   - **Hakbang 2:** *Klase ng Bakal* + *Ring Setup*
   - **Hakbang 3:** *Dami (Quantity)*, optional *"Pa-quote muna"* toggle, optional *Karagdagang Detalye* & *Sample Photo*, compact spec recap (showing `Finish: Finish Garol`), and **Idagdag sa Cart**.
   - Sticky/pinned bottom navigation bar inside the builder displaying live `₱` total (or `"Pa-quote pa"`) + big `>= 48px` **Bumalik** and **Susunod →** (or **Idagdag sa Cart**) buttons. All selections stay in React state across step navigation.
3. **Guest Checkout — 3-Step Wizard (`src/components/checkout/CheckoutForm.tsx`):**
   - 3-step progress indicator (`Hakbang 1 ng 3` … `3 ng 3`):
     - **Hakbang 1 — Detalye ng Umorder:** *Buong Pangalan*, *Mobile Number (PH)*, optional *Facebook / Messenger Name*. Validates Step 1 before advancing to Step 2.
     - **Hakbang 2 — LBC COD o LBC COP:** Choose **LBC Cash on Delivery** (full address) or **LBC Cash on Pickup** (required **LBC Branch**), plus LBC shipping fee notice. Validates Step 2 before advancing to Step 3.
     - **Hakbang 3 — Bayad at Kumpirma:** Collapsible/compact Order Summary + dynamic Payment Options (LBC Full Cash, Partial QR Downpayment + LBC Cash, Full QR, or For Quote deferred) + active QR cards + receipt upload / reference number + big crimson **I-submit ang Order** button.
   - Sticky/pinned step bar with live `₱` total + **Bumalik** and **Susunod →** buttons. Preserves all inputs and uploaded receipt across steps.
4. **Sidebar & Onboarding Tour Updates:**
   - `StoreSidebar.tsx`: Displays the real **MOLLANEDA TARI** emblem (`/images/mollaneda-tari-logo.jpg`), updated 3 category links (`Lahat ng Talim`, `Pre-Cut Blade`, `Garol`, `Tari`, `Pagawa ng Tari`, `Cart`, `I-track ang Order`), `"Paano Gamitin? (Gabay)"` button, and **"Kontakin si Lyn / Mollaneda Tari"** contact box showing **both numbers** (`0932 574 4332`, `0916 298 3019` with 1-tap Call/SMS) and **Message sa Facebook** (`https://www.facebook.com/lyn.mollaneda.1`).
   - `OnboardingTour.tsx`: Updates Step 1–4 text cleanly for `Pre-Cut Blade / Garol / Tari`, `Finish Garol` custom orders, `LBC COD / LBC COP / QR`, and saving the **Receipt Image**!

### 4.6 Save Order Receipt as PNG Image & Recent Orders Shortcut
1. **Canvas PNG Receipt Generator (`src/lib/media/receipt-image.ts`):**
   - Add lightweight pure-JS `qrcode` package (plus `@types/qrcode`) to render a crisp scannable QR code onto the receipt Canvas encoding `${origin}/track?code=${encodeURIComponent(orderCode)}`.
   - `renderOrderReceiptDataUrl(input: ReceiptRenderInput): Promise<string>` draws a sharp `800px`-wide PNG card (`#FDFBF7` header band with crimson `#991B1B` & gold `#F59E0B` accents, `#FFFFFF` body):
     - Top: **MOLLANEDA TARI** emblem image (gracefully skips logo if image load fails — never blocks receipt generation!) + `MOLLANEDA TARI` title + `RESIBO NG ORDER` subtitle.
     - Prominent **ORDER CODE** box (`GG-2612-XXXX`) + order date/time.
     - Buyer Name, Fulfillment (`LBC COD` + Address OR `LBC COP` + LBC Branch), Payment Mode & Status.
     - Itemized blades & custom *tari* specs (explicitly printing `Finish Garol` on custom *tari*).
     - Totals box (Subtotal, QR Downpayment if any, Balanse, + concise LBC shipping fee note).
     - Scannable QR box on bottom row next to tracking URL (`/track?code=...`) and instruction: *"I-save sa Gallery. Gamitin ang Order Code + huling 4 na numero ng mobile para i-track."*
     - Footer bar with **Mollaneda Tari** contacts (`0932 574 4332 / 0916 298 3019` and `fb.com/lyn.mollaneda.1`).
   - On `/order/[code]` (`OrderConfirmationActions.tsx`):
     - Prominent crimson primary CTA right under the Order Code: **"I-save ang Resibo (Larawan)"** (`min-h-[52px]`).
     - Triggers `<a download="Mollaneda-Tari-<OrderCode>.png">` immediately AND, on mobile devices where `navigator.canShare({ files: [pngFile] })` is supported, offers **"I-share / I-save sa Gallery"** via native Share Sheet (so iOS Safari & Messenger WebView users can save directly to Photos or send straight to Lyn in Messenger!).
     - Also offers a clean **"Tingnan ang Resibo (Pindutin nang matagal para i-save)"** rendered `<img>` preview box so even browsers that block programmatic downloads let the buyer long-press → *Save Image*!
2. **Recent Orders Shortcut (`src/lib/orders/recent-orders.ts`):**
   - Stores ONLY `{ orderCode, createdAt, itemCount, label }` (zero phone numbers, zero addresses, zero PII!) in `localStorage` under `"mollaneda_recent_orders_v1"` (max 5 most recent, deduped by `orderCode`).
   - Saved automatically on `201` in `CheckoutForm.tsx` (and when a buyer successfully tracks an order on `/track`!).
   - On `/track` (`OrderTracker.tsx`), displays a compact **"Mga Kamakailang Order sa Cellphone na Ito"** list of tappable Order Code pills (`>= 48px`) — tapping one fills `Order Code` and focuses the `Huling 4 na numero ng mobile` input so privacy verification stays 100% intact.

---

## 5. What's Left to the Builder

- Exact Canvas layout coordinates/wrapping helper in `src/lib/media/receipt-image.ts` (handling multi-line item titles, long delivery addresses, and dynamic Canvas height so nothing clips regardless of item count).
- Generating clean `public/icons/icon-192.png` and `public/icons/icon-512.png` from the uploaded logo image.
- Updating all existing unit & RTL component tests + adding new tests for: 3 categories, `Finish Garol` lock, LBC COP required branch validation, 2nd phone number exposure/validation, 3-step wizard navigation & state retention, Canvas receipt generation data-builder/fallback, and Recent Orders `localStorage` helper.
- Applying `003_mollaneda_v2.sql` to live Supabase (`naxgklhpebqzzsoiopfe`), running `get_advisors`, pushing to `ClintPacs/Junnalyn-s-Tari-App`, and verifying the live Vercel production deploy on `https://lyns-tari.vercel.app`.
