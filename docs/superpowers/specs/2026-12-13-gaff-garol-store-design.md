# Gaff & Garol Store App — Design Document

**Date:** 2026-12-13  
**Project Size:** Full Project  
**Status:** Ready for Approval

---

## 1. Intent & The Why

A solo maker/seller of cockfighting gaffs (*tari*) and pre-cut *garol* blades currently handles all inquiries and orders manually across Facebook, Messenger, and SMS. Manually repeating specs, prices, availability, and bank details in chat takes time and makes orders easy to lose track of.

This app gives the seller a dedicated, mobile-first online store in **Tagalog** that they own and share via a single link on Facebook, Messenger, and SMS. Buyers can browse ready-made stock, order pre-cut *garol* blades (including bulk quantities at flat per-piece pricing), configure made-to-order *tari* blades (either fixed-price specs or custom quote requests), and check out quickly using **Cash on Delivery (COD)**, **Cash on Pickup (COP)**, or an optional **direct bank/e-wallet QR transfer** (full payment or optional partial downpayment on custom *tari*). The seller receives an automatic email alert on every new order and manages products, custom *tari* options, QR codes, LBC fees/tracking, and order statuses from a private **Admin screen**.

---

## 2. Goals, Non-Goals, & Anti-Goals

### Goals
- **Frictionless mobile buying in Tagalog:** Buyers tap a link from Facebook, Messenger, or SMS and place an order in under two minutes without creating an account, using clear, natural Tagalog UI copy.
- **Installable phone experience (PWA):** Buyers and the seller can pin the web app onto their phone home screen without using Google Play or the Apple App Store.
- **Purpose-built catalog for blades:** Support **Pre-Cut Blades (*Garol*)**, **Ready-Made *Tari***, and **Made-to-Order *Tari*** with blade-specific attributes (finish stage, steel type, length, curve/style, ring setup).
- **Flat unit pricing on bulk:** Buyers can easily order multiple pieces or dozens, always calculated at the regular per-piece unit price (no automatic wholesale discounts).
- **Zero-gateway payment flexibility:** Support **Cash on Delivery (COD)**, **Cash on Pickup (COP)**, optional **Full Direct QR Transfer**, and an owner-toggleable **Partial QR Downpayment + Cash Balance** option for made-to-order *tari*.
- **Real-world LBC shipping workflow:** Checkout totals blades only (since LBC fees are often unknown until drop-off), while Admin lets the owner record the actual LBC fee, who shouldered it, and tracking number once shipped.
- **Instant owner visibility:** Automatic email alert on every new order plus a mobile-first private **Admin screen** to manage inventory, QR codes, receipts, quotes, and statuses.
- **Smooth bridge to existing channels:** Keep Facebook Messenger and SMS one tap away on order confirmation, order tracking, and inside Admin order details.

### Non-Goals (Out of Scope for v1)
- Multi-seller marketplace features (strictly single-seller).
- Automated third-party payment gateways (Stripe, PayPal, PayMongo, Xendit, etc.).
- Automatic wholesale / tiered bulk discounts.
- Native Apple App Store / Google Play Store apps or standalone Android `.apk` packaging.
- Customer accounts, logins, wishlists, reviews, or loyalty points.
- Automated SMS blasts to buyers (paid service) or live courier rate APIs (LBC/J&T auto-booking).
- Automatic stock-count reservation/decrementing (availability is manually toggled by the owner so offline Messenger/SMS/walk-in sales never cause inventory drift).

### Anti-Goals (Failure Modes to Avoid)
- **Account wall before checkout:** Requiring registration/login before ordering kills mobile conversion from Facebook/Messenger.
- **Heavy or desktop-only UI:** Slow photos or cramped forms on budget Android phones over mobile data make the store unusable.
- **Developer-dependent admin tasks:** The owner must never need to touch code or Supabase dashboards to swap a QR code, flip *Sold Out*, add a blade, update an LBC fee, or verify a payment.
- **Vague custom orders:** Leaving custom *tari* as unstructured free text would recreate the Messenger back-and-forth problem.
- **Public data exposure:** Buyer phone numbers, home addresses, custom reference photos, and uploaded payment receipt screenshots must never be publicly accessible or guessable.
- **Email failure breaking checkout:** If the email alert service has a temporary hiccup, the buyer's order must still succeed and save cleanly in the database.

---

## 3. Constraints

- **Platform & Payment Policy Compliance:** Apple App Store, Google Play, and international gateways (Stripe/PayPal) restrict blades and cockfighting goods. Delivering as a standalone web app / PWA with COD, COP, and manual bank/e-wallet QR avoids platform bans. The storefront displays a clear Tagalog notice restricting orders and delivery to regions where sales are legal.
- **Hosting Budget:** Must run comfortably within **Vercel Hobby (free)**, **Supabase Free**, and **Resend Free** (up to 3,000 emails/month) at launch (₱0/month infrastructure baseline). Uploaded photos (products, QR codes, receipts, reference images) are client-side compressed/resized and size-capped before upload.
- **Primary Device:** Smartphones first for both buyers and owner.
- **Locale, Currency, & Language:**
  - **Currency:** Philippine Peso (`₱` / PHP).
  - **Phone format:** Philippine mobile numbers (`09XXXXXXXXX` or `+639XXXXXXXXX`), normalized consistently for `/track` verification and `sms:` / `tel:` links.
  - **Language:** **Tagalog** across the entire storefront (keeping familiar everyday craft/commerce words buyers naturally use: *Garol*, *Tari*, *Molye*, *COD*, *Cash on Pickup*, *QR Code*, *LBC*, *Messenger*, *Sold Out*).
  - **Admin language *(Builder/Designer call — confirm)*:** Tagalog with concise familiar labels so the whole app feels consistent (can switch Admin to English if the owner prefers).

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Outcome |
| :--- | :--- | :--- | :--- |
| **A. Cloud Web App / PWA (Next.js + Supabase + Vercel)** | Mobile-first installable PWA. Supabase handles Postgres database, single-owner Admin auth, and cloud storage for blade photos, QR codes, and receipts. Resend sends automatic order emails. Hosted on Vercel. | Requires creating free Vercel, Supabase, and Resend accounts (~15 min total setup) and depends on hosted free tiers. Gives ₱0/month launch cost, reliable cloud storage, instant HTTPS link for Facebook/Messenger/SMS, and zero server upkeep. | **Picked by user** |
| **B. Self-Contained Web App (PWA + SQLite)** | Same storefront and Admin screen backed by a single local SQLite file and local disk uploads. | Zero external accounts to test locally, single-file data ownership; requires a paid persistent-disk server (~₱250–₱350/month) and manual backups to go live. | Not picked |
| **C. Web App (PWA) + Android `.apk` Wrapper (Capacitor)** | Approach A or B plus a sideloadable Android `.apk` installer outside Google Play. | Gives a standalone Android APK file; adds Android build/update overhead, "unknown sources" install friction, and iPhone users still use the web/PWA link. | Not picked |

---

## 5. Product & Functional Specification

### 5.1 Public Storefront (Buyer Experience — Tagalog)

#### Home & Product Catalog (`/`)
- Mobile-first header with store name/logo, Cart badge (*Cart*), **I-track ang Order** link, and category tabs:
  - **Lahat** (*All*)
  - **Pre-Cut / Garol**
  - **Ready-Made Tari**
  - **Pagawa ng Tari** (*Made-to-Order Tari* — opens `/custom-tari`)
- Filter chips for catalog listings:
  - Stage (*Rough Garol*, *Semi-Finish*, *Finish*)
  - Bakal / Steel type (owner-defined, e.g., *Molye*, *Spring Steel*)
  - Ring setup (*May Ring*, *Walang Ring*)
  - Availability (*May Stock Lang*)
- Product cards display primary photo, title, key spec tags (stage, haba, ring), flat per-piece price (`₱`), optional owner stock note (e.g., *"Last 3 pcs"*), and clear **May Stock / Sold Out** badge.
- Footer includes a concise Tagalog regional-legality notice.

#### Product Detail Page (`/products/[slug]`)
- Swipeable photo gallery showing blade profile, bevel, and ring details.
- Structured specs table: Kategorya (*Pre-Cut / Garol* o *Ready-Made Tari*), Stage, Klase ng Bakal, Haba, Kurba / Estilo, Ring, at Deskripsyon / Note ng Seller.
- Quantity selector with quick-pick shortcuts (`1`, `6`, `12`) plus free numeric input for bulk orders — **subtotal is always `unit_price × quantity`** (no wholesale discount).
- **Idagdag sa Cart** button (disabled when `in_stock = false`).

#### Made-to-Order *Tari* Builder (`/custom-tari`)
- Guided configurator using owner-managed option lists:
  - **Estilo / Kurba ng Talim** (required)
  - **Haba** (required)
  - **Klase ng Bakal** (required)
  - **Ring Setup** (*May Ring* + sukat, o *Walang Ring*) (required)
  - **Finish** (*Semi-Finish*, *Finish / Ready to Fight*, etc.) (required)
  - **Dami (Quantity)** (required, flat per-piece pricing)
  - **Karagdagang Detalye / Request** (optional notes)
  - **Sample Photo** (optional single image upload)
- Shows owner's configured estimated crafting lead time (e.g., *"3–5 araw ang paggawa"*).
- **Two Pricing Modes Supported (Owner-Confirmed):**
  1. **Fixed Price per Spec (Default):** Live calculated price (`custom_base_price + sum(selected option price deltas)`) multiplied by quantity.
  2. **Magpa-Quote / Custom Request:** Buyer can check **"May espesyal na request — pa-quote muna sa seller"** (or the owner can toggle global quote-only mode in Admin). When checked, the item is flagged `is_for_quote = true` with no fixed price yet until the owner reviews and quotes it in `/admin`.
- Adds the configured item into the shared cart so buyers can submit pre-cut *garols* and custom *tari* together or separately.

#### Cart & Guest Checkout (`/checkout`)
- No login or registration required.
- **Buyer Details:**
  - **Buong Pangalan** (required)
  - **Mobile Number** (required; validated PH format `09XX` / `+639XX`)
  - **Pangalan sa Facebook / Messenger** (optional, helps owner match chats)
- **Fulfillment Method (`fulfillment_method`):**
  - **Cash on Delivery / Padala (LBC / Courier):** Full delivery address + landmark / delivery notes. Shows clear Tagalog shipping fee notice: *"Hindi pa kasama ang shipping/LBC fee sa total. Puwedeng bayaran direkta sa courier o ia-update ng seller kapag naipadala na sa LBC."*
  - **Cash on Pickup (COP):** Shows owner's pickup location & hours + buyer's preferred pickup date/time note.
- **Payment Rules & Choices (`payment_mode`) *(Settled Design Call)*:**
  - **Case 1 — Cart contains ANY `"For Quote"` item (alone or mixed):**
    - `payment_mode = for_quote_pending`.
    - QR payment is **deferred** until the seller reviews the request and sets the final price. Checkout clearly explains: *"Ire-review muna ng seller ang iyong custom request at magse-send ng final presyo bago magbayad."*
  - **Case 2 — All items have fixed prices:**
    - **Cash on Delivery (Full Cash)** / **Cash on Pickup (Full Cash)** (`cod_full` / `cop_full`): Available by default. *Disabled ONLY if the cart contains a custom *tari* AND the owner turned ON "Require QR Downpayment on Custom Tari" in Admin.*
    - **Partial QR Downpayment + Cash Balance** (`qr_deposit_plus_cod` / `qr_deposit_plus_cop`): Shown whenever the cart contains a custom *tari* AND the owner has Partial Downpayment enabled in Admin (default `50%`, configurable).
      - **Mixed-cart rule:** The downpayment % applies **only to the custom *tari* subtotal**; any ready-made/pre-cut items in the same cart stay part of the cash balance on delivery/pickup.
      - Checkout clearly displays: **Downpayment via QR ngayon (`deposit_required`)** + **Balanse sa Delivery/Pickup (`balance_due`)**.
    - **Bayad agad via Bank / E-Wallet QR (Full Payment)** (`qr_full`): Available for both Delivery and Pickup so buyers who want to pay the full item subtotal upfront can do so anytime.
- **QR Transfer Step (when `qr_full`, `qr_deposit_plus_cod`, or `qr_deposit_plus_cop` is selected):**
  - Displays all active owner QR codes (e.g., GCash, Maya, BDO, BPI) with Account Name, Account Number, and a **I-download ang QR** button.
  - Clearly highlights the exact amount to transfer (`deposit_required` for partial downpayment, or `items_subtotal` for full QR).
  - **Submission rule *(Settled Call)*:** Buyer must provide **at least a Payment Receipt Screenshot OR a Reference Number** (or both) before submitting.

#### Order Confirmation (`/order/[code]`) & Read-Only Public Tracker (`/track`)
- **Confirmation screen** immediately after checkout displays:
  - Human-friendly Order Code (e.g., `GG-2612-0042`)
  - Complete item/custom-spec summary, payment breakdown (`items_subtotal`, `deposit_required`, `balance_due`), and current status
  - One-tap buttons: **Kopyahin ang Order Details**, **Mag-message sa Messenger**, and **Mag-text (SMS)** (pre-filled with Order Code).
- **Order Lookup (`/track`) — Strictly Read-Only *(Settled Call)*:**
  - Returning buyer enters **Order Code + huling 4 na numero ng mobile number** (`last 4 digits`).
  - Displays:
    - Order status in Tagalog:
      - `Bago / Hinihintay ang Review` (`new`)
      - `Nakumpirma` (`confirmed`)
      - `Ginagawa na (Crafting)` (`crafting`)
      - `Handa na para sa Pickup` (`ready_for_pickup`) / `Ipinadala na (Shipped)` (`shipped`)
      - `Kumpleto` (`completed`) / `Kinansela` (`cancelled`)
    - Payment status in Tagalog (`COD / COP`, `Hinihintay ang Verification ng QR`, `Verified ang Downpayment`, `Bayad na`, `Paki-send ulit ng Receipt sa Messenger/SMS`).
    - Price breakdown: Blade Subtotal, Quoted Final Price (if updated), Shipping/LBC Fee (if seller paid at LBC and added it to the balance), Amount Paid, and Remaining Balance (`balance_due`).
    - LBC Tracking Number & Seller Note (when entered by owner).
    - 1-tap **Messenger / SMS** button for sending a follow-up receipt (after a quote is finalized or if a re-upload is requested). *Keeping `/track` strictly read-only prevents public upload abuse while fitting the owner's existing Messenger/SMS workflow.*

---

### 5.2 Private Owner Admin Screen (`/admin`)

- Protected by **Supabase Auth** (single owner email + password; public signup disabled).
- Mobile-first navigation with 4 tabs:

1. **Mga Order (`/admin/orders`)** *(Default landing screen)*
   - Filter chips: *Lahat*, *Bago*, *For Quote*, *Pending QR*, *Ginagawa*, *Ready / Ipinadala*, *Kumpleto*, *Kinansela*.
   - Order Detail view:
     - Buyer name, mobile number (with 1-tap **Tawag** & **SMS** buttons, with pre-filled status/quote/LBC message template), Messenger name, delivery address or pickup note.
     - Line items including full custom *tari* specs and clickable reference photo (loaded via private signed URL).
     - **Quote editor:** For `For Quote` items, enter the confirmed unit/item price (and optional required deposit amount) to finalize `items_subtotal` and `balance_due`.
     - **LBC / Shipping Fee & Tracking section:**
       - `Shipping Payer`: `Buyer pays courier directly (hindi dagdag sa total)` vs. `Seller paid at LBC (idagdag sa balanse ng buyer)`
       - `LBC / Shipping Fee (₱)` (optional numeric, entered once shipped at LBC)
       - `LBC Tracking Number` (optional text)
       - Automatically recalculates `final_total` and `balance_due` whenever updated.
     - **Payment verification controls:** View uploaded QR receipt photo + reference number; buttons for **Kumpirmahin ang Downpayment** (records `amount_paid = deposit_required`), **Markahan bilang Bayad na (Full Paid)**, or **Magpa-send Ulit ng Receipt** (`reupload_requested` — prompts owner to tap SMS/Messenger to notify buyer).
     - **Order status selector** + **Note ng Seller** (visible on `/track`).

2. **Mga Produkto (`/admin/products`)**
   - List of all pre-cut *garol* and ready-made *tari* items with search and a **1-tap `May Stock / Sold Out` toggle** (manual availability control — never auto-decremented, so off-app sales stay cleanly in sync).
   - Add / Edit product form: Pangalan, Kategorya (*Pre-Cut / Garol* vs. *Ready-Made Tari*), Stage, Klase ng Bakal, Haba, Kurba/Estilo, Ring Setup, Flat Unit Price (`₱`), `May Stock` toggle, optional **Stock Note** (informational text like *"Last 2 pcs"*), Deskripsyon, and Multi-Photo upload (with primary image picker).

3. **Custom *Tari* Settings (`/admin/custom-tari`)**
   - Enable/disable Made-to-Order *Tari* form.
   - Base price for fixed-spec custom *tari* + editable option lists (Curves/Styles, Lengths, Steel Types, Ring Setups, Finishes) with per-option price delta (`₱`).
   - Default lead time text (e.g., *"3–5 araw"*).
   - **Partial QR Downpayment Settings:**
     - Toggle: **Enable Partial QR Downpayment option on Custom *Tari*** (default: `ON`)
     - Toggle: **Require Downpayment (disable cash-only checkout on fixed-price Custom *Tari*)** (default: `OFF`, so buyers can choose cash or partial QR unless owner turns strict mode on)
     - Percentage input (default: `50%`)

4. **Store, Email Alerts, & Payment QR (`/admin/settings`)**
   - Store Name, Tagline, Logo/Banner, Tagalog Legal/Compliance Notice.
   - Contact details: Facebook Messenger link (`m.me/...`), Mobile Number for SMS/Call, Alert Email recipient (defaults to `OWNER_ALERT_EMAIL` env var or DB override).
   - Fulfillment text: Pickup Address & hours/instructions, COD / LBC shipping note shown at checkout.
   - **Payment QR Manager:** Upload one or more QR code images, label each (e.g., *GCash*, *Maya*, *BDO*, *BPI*), Account Name, Account Number, and Active/Inactive toggle.

---

### 5.3 Automatic Owner Email Alerts

- Triggered server-side inside the order-creation API route immediately after the order is committed to Postgres.
- Sent via **Resend** (free tier: 3,000 emails/month) using `RESEND_API_KEY`, `ALERT_FROM_EMAIL`, and `OWNER_ALERT_EMAIL`.
- Email contains:
  - Subject: `[Bagong Order] <Order Code> — <Buyer Name> (<Payment Mode / For Quote>)`
  - Body: Buyer Name, Mobile Number, Messenger Name, Fulfillment method + Address/Pickup note, itemized blades & custom *tari* specs, subtotal / deposit / payment reference (indicating whether a QR receipt photo was uploaded), and a direct link to `/admin/orders/[id]`.
- **Non-blocking reliability:** Email delivery is wrapped in `try/catch`; if Resend fails or isn't configured yet during local dev, the error is logged server-side and the buyer's order still succeeds cleanly.
- Buyer status updates remain pull-based via `/track` plus the owner's 1-tap SMS/Messenger buttons in `/admin`.

---

## 6. Technical Architecture (Approach A)

- **Framework:** Next.js (App Router, TypeScript) + Tailwind CSS, deployed on **Vercel**.
- **PWA Support:** Web App Manifest (`manifest.json`), app icons, mobile-first layout, installable to Android/iOS home screens.
- **Database, Auth, & Storage:** **Supabase**
  - **Auth:** Single owner email/password account; public signups disabled.
  - **Storage Buckets:**
    - `public-assets` (public read, owner-only write): Product photos, store logo/banner, active payment QR code images.
    - `order-uploads` (private bucket — no public reads): Buyer QR receipt screenshots and custom *tari* reference photos. Uploaded via server-validated checkout upload route (strict MIME type & max file size); viewed exclusively by the authenticated owner in `/admin` via short-lived signed URLs.
  - **Core Tables:**
    - `store_settings`: singleton config row (store metadata, Messenger URL, SMS number, pickup instructions, LBC checkout note, compliance notice, `custom_tari_enabled`, `custom_tari_base_price`, `custom_tari_lead_time`, `custom_tari_quote_only`, `deposit_option_enabled`, `deposit_required_for_custom`, `deposit_percent`, `owner_alert_email`).
    - `payment_qr_codes`: `id`, `label`, `account_name`, `account_number`, `image_path`, `is_active`, `sort_order`.
    - `products`: `id`, `slug`, `title`, `category` (`pre_cut_garol` | `ready_made_tari`), `finish_stage`, `steel_type`, `length`, `curve_style`, `ring_setup`, `unit_price`, `in_stock` (manual boolean), `stock_note` (optional display text), `description`, `images` (JSONB paths), `is_archived`, `created_at`.
    - `custom_tari_options`: `id`, `group_key` (`curve` | `length` | `steel` | `ring` | `finish`), `label`, `price_delta`, `is_active`, `sort_order`.
    - `orders`:
      - Identity & buyer: `id`, `order_code` (unique), `buyer_name`, `buyer_phone` (normalized), `buyer_phone_last4`, `buyer_messenger`
      - Fulfillment & LBC: `fulfillment_method` (`cod` | `cop`), `delivery_address`, `pickup_note`, `shipping_payer` (`buyer_direct` | `seller_paid_lbc`), `delivery_fee` (nullable numeric), `tracking_number`
      - Payment & totals: `payment_mode` (`cod_full` | `cop_full` | `qr_deposit_plus_cod` | `qr_deposit_plus_cop` | `qr_full` | `for_quote_pending`), `payment_status` (`unpaid` | `pending_qr_verification` | `deposit_verified` | `paid` | `reupload_requested`), `qr_code_label`, `receipt_image_path`, `payment_reference`, `items_subtotal` (nullable while unquoted), `deposit_required` (nullable numeric), `amount_paid` (numeric, default `0`), `final_total` (nullable numeric), `balance_due` (nullable numeric)
      - Lifecycle: `status` (`new` | `confirmed` | `crafting` | `ready_for_pickup` | `shipped` | `completed` | `cancelled`), `seller_note`, `created_at`, `updated_at`
    - `order_items`: `id`, `order_id`, `item_type` (`catalog` | `custom_tari`), `product_id` (nullable FK), `title_snapshot`, `unit_price_snapshot` (nullable if `is_for_quote`), `quantity`, `custom_specs_json`, `reference_image_path`, `is_for_quote`.
  - **Security / RLS:**
    - Public/anon can `SELECT` active `products`, `custom_tari_options`, `payment_qr_codes`, and public columns of `store_settings`.
    - Public `POST /api/orders` validates inputs with Zod, computes fixed prices server-side from current `products` and `custom_tari_options` rows (never trusting client totals), checks that manual `in_stock = true` for catalog items, enforces payment rules (including QR receipt-or-reference requirement), saves order + items, and fires the non-blocking Resend email alert.
    - Public `POST /api/track` validates `order_code` + `last4` digits against `orders.buyer_phone_last4` (with basic rate limiting) and returns a sanitized, read-only DTO (no full street address, no raw phone number, no receipt image URL).
    - All `/admin` routes and mutation APIs verify the authenticated Supabase owner session server-side.

---

## 7. Owner-Approved UI/UX & Accessibility Addendum

- **Target Audience Ergonomics (Older Adult Buyers):** Most buyers are older Filipino men. All Storefront and Admin screens must prioritize effortless legibility and navigation: `17px` base body font (`Lexend` headings + `Source Sans 3` body with `tabular-nums`), AAA-level high contrast (`#FAFAF9` warm stone background, `#FFFFFF` bordered cards, `#0C0A09` sharp ink, `#1C1917` Forge Iron primary, `#A16207` Warm Brass accent), `>= 48px` tap targets with `>= 12px` spacing, crisp Lucide icons ALWAYS paired with clear Tagalog labels, and zero generic AI purple/neon gradients, glassmorphism, or emoji icons. Full tokens live in `design-system/gaff-garol-store/MASTER.md` and `tokens.css`.
- **Modern Sidebar Navigation:** Both Storefront and Admin use a persistent left **Sidebar** on desktop/tablet (`lg:`+) and a slide-out **Sidebar Drawer** (big labeled **"Menu"** button) plus a sticky 4-item labeled mobile bottom bar (`< lg`).
- **First-Time Interactive Tagalog Tutorial (`OnboardingTour`):** Automatically opens once on a buyer's first visit (`localStorage` `"gg_store_tour_seen_v1"`), walking through 4 big-text steps (*Pumili ng Talim*, *Pagawa ng Custom Tari*, *Madaling Pag-order: COD / Pickup / QR*, *I-track ang Order*) with **Bumalik**, **Laktawan (Skip)**, and **Susunod / Simulan na!** controls. Re-openable anytime from the Sidebar **"Paano Gamitin? (Gabay)"** button.

## 8. What's Left to the Builder

- Visual design system (palette, typography, craft/workshop aesthetic — leveraging `ui-ux-pro-max` for a sharp mobile-first storefront & Admin UI).
- Exact Next.js folder layout, component structure, Zod schemas, and client cart persistence (`localStorage`).
- Client-side image compression/resize before uploading product photos, QR codes, receipts, and reference photos.
- Exact Supabase SQL migration scripts, RLS policies, and Tagalog seed data (sample *rough/semi-finish garol* and *tari* items + default custom *tari* options) so the owner can test right away.
- Step-by-step setup & deployment guide (`README.md`) covering Supabase, Resend, and Vercel environment variables.
