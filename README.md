# Gaff & Garol Store (*Tindahan ng Tari at Garol*)

A mobile-first, Tagalog-language **Progressive Web App (PWA)** storefront and private **Admin workspace** built for a solo *tari* (gaff) and pre-cut *garol* blade maker/seller. Designed for high legibility on smartphones with older-adult-friendly typography (`Lexend` + `Source Sans 3`), large touch targets (`>= 48px`), zero buyer login walls, and a ₱0/month launch stack on **Vercel + Supabase + Resend**.

---

## Features at a Glance

- **Public Tagalog Storefront (`/`):**
  - Filterable catalog for **Pre-Cut / Garol** and **Ready-Made Tari** (finish stage, steel type, ring setup, stock availability, and search).
  - Flat per-piece unit pricing for single or bulk orders (e.g., `1`, `6`, `12` pieces or custom quantities).
  - Guided **Custom Tari Builder (`/custom-tari`)** with owner-managed options (*Estilo / Kurba*, *Haba*, *Klase ng Bakal*, *Ring Setup*, *Finish*), optional sample photo upload, and fixed-price or **"Pa-quote muna"** mode.
  - **Guest Checkout (`/checkout`):** Supports **Cash on Delivery / LBC (COD)**, **Cash on Pickup (COP)**, **Full QR Payment**, and **Partial QR Downpayment + Cash Balance** (GCash, Maya, BDO, BPI).
  - **Order Confirmation (`/order/[code]`) & Read-Only Tracker (`/track`):** Buyers check status using their Order Code + last 4 digits of their mobile number, with 1-tap Messenger and SMS buttons.
- **Private Single-Owner Admin (`/admin`):**
  - **Mga Order (`/admin/orders`):** Filter chips (*Bago*, *For Quote*, *Pending QR*, *Ginagawa*, *Ready / Ipinadala*, *Kumpleto*, *Kinansela*), Quote Editor, LBC fee & tracking manager, QR receipt verification (via 10-minute private signed URLs), and 1-tap Call / pre-filled Tagalog SMS templates.
  - **Mga Produkto (`/admin/products`):** Search/filter, **1-tap `May Stock / Sold Out` toggle**, Add/Edit modal with client-side image compression, multi-photo upload, primary photo picker, and soft-archive.
  - **Custom Tari Settings (`/admin/custom-tari`):** Enable/disable custom builder, base price, lead time, global quote-only toggle, Partial QR Downpayment (`10%–90%`) controls, and CRUD for all 5 option groups.
  - **Settings & Payment QR (`/admin/settings`):** Store name, tagline, logo upload, Tagalog legal/compliance notice, Messenger URL, SMS phone, owner alert email, pickup address/hours, checkout LBC note, and multi-QR code manager.
- **Automatic Order Email Alerts:** Non-blocking emails sent via **Resend** whenever a new order is submitted.

---

## Step-by-Step Setup & Launch Guide

### Step 1: Create a Free Supabase Project & Run Database Setup

1. Go to [supabase.com](https://supabase.com) and create a free account and a **New Project** (choose a nearby region such as Singapore).
2. Wait ~1–2 minutes for the database to finish provisioning.
3. In the left sidebar, open **SQL Editor → New query**.
4. Copy the entire contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql), paste it into the SQL Editor, and click **Run**.
   - This creates all tables (`store_settings`, `payment_qr_codes`, `products`, `custom_tari_options`, `orders`, `order_items`), Row Level Security (RLS) policies, the `public_store_settings` view, and the two storage buckets:
     - `public-assets` (public read, owner-only upload for product photos, store logo, and QR codes)
     - `order-uploads` (private bucket for buyer QR receipts and custom reference photos)
5. Open a second SQL query, paste the contents of [`supabase/seed.sql`](supabase/seed.sql), and click **Run**.
   - This seeds initial Tagalog store settings, 4 sample products, and default custom *tari* option lists so you can test right away.

---

### Step 2: Turn OFF Public Signups & Create Your Single Owner Admin Account

To ensure **only you** can ever log in to `/admin`:

1. In your Supabase Dashboard, go to **Authentication → Sign In / Providers** (or **Authentication → Settings**).
2. Turn **OFF** **"Allow new users to sign up"** (disable public email signups) and click **Save**.
3. Go to **Authentication → Users → Add user → Create new user**.
4. Enter your **Admin email** and a strong **password**, make sure **Auto Confirm User** is checked, and click **Create user**.
5. Keep that exact email handy — you will put it in `ADMIN_EMAIL` so the server enforces single-owner access.

---

### Step 3: Create a Free Resend API Key (Automatic Order Email Alerts)

1. Go to [resend.com](https://resend.com) and create a free account (includes **3,000 emails/month** free).
2. Go to **API Keys → Create API Key**, give it a name like `gaff-garol-store`, and copy the `re_...` key.
3. **Sender email note (`ALERT_FROM_EMAIL`):**
   - For quick testing before connecting a domain, you can set `ALERT_FROM_EMAIL="Gaff & Garol Store <onboarding@resend.dev>"` and set `OWNER_ALERT_EMAIL` to the same email address registered on your Resend account.
   - For production sending to any email address, verify your own domain in Resend (**Domains → Add Domain**) and set `ALERT_FROM_EMAIL` to an address on that domain (e.g., `"Pandayan ng Tari <orders@yourdomain.com>"`).
4. Note: Even if Resend is not configured yet, checkout still saves orders safely to Supabase without blocking buyers.

---

### Step 4: Configure Environment Variables (`.env.local`)

Copy `.env.example` to `.env.local` in the project root and fill in your values from **Supabase → Project Settings → API** and **Resend**:

```env
# Supabase Project Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Single-Owner Admin Auth (must match the owner user created in Supabase Auth)
ADMIN_EMAIL=owner@example.com

# Resend Automatic Order Email Alerts
RESEND_API_KEY=re_your_resend_api_key
ALERT_FROM_EMAIL="Gaff & Garol Store <onboarding@resend.dev>"
OWNER_ALERT_EMAIL=owner@example.com

# Public App Base URL (used in order email links & metadata)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Security reminder:** Never expose `SUPABASE_SERVICE_ROLE_KEY` or `RESEND_API_KEY` in client components or commit `.env.local` to Git.

---

### Step 5: Run & Verify Locally

#### Windows PowerShell
```powershell
npm.cmd install
npm.cmd run dev
```

Run tests, TypeScript check, and production build:
```powershell
npm.cmd run test
npm.cmd run typecheck
npm.cmd run build
```

*(On macOS / Linux, use `npm` instead of `npm.cmd`.)*

Open `http://localhost:3000` for the Tagalog storefront and `http://localhost:3000/admin/login` for the Admin workspace. *(Tip: Even before Supabase keys are filled in, the storefront runs in demo catalog preview mode so you can inspect the UI locally.)*

---

### Step 6: Deploy Free on Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Sign in to [vercel.com](https://vercel.com) (Hobby plan is free) and click **Add New… → Project**, then import your repository.
3. Under **Environment Variables**, add all variables from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_EMAIL`
   - `RESEND_API_KEY`
   - `ALERT_FROM_EMAIL`
   - `OWNER_ALERT_EMAIL`
   - `NEXT_PUBLIC_APP_URL` → set this to your deployed Vercel URL (for example, `https://gaff-garol-store.vercel.app`) so email links go straight to your live `/admin/orders/[id]` page!
4. Click **Deploy**.
5. After deployment finishes, share your live HTTPS store link directly on Facebook, Messenger, and SMS.

---

### Step 7: Install the PWA onto Android & iPhone Home Screens

Because this app ships with a Web App Manifest ([`public/manifest.json`](public/manifest.json)) and SVG app icons, both you and your buyers can pin it to a phone home screen without Google Play or the Apple App Store:

- **Android (Google Chrome):**
  1. Open your live store URL (or `/admin/orders` for yourself) in Chrome.
  2. Tap the **⋮** menu in the top-right corner.
  3. Tap **Add to Home screen** (or **Install app**) and confirm **Install**.
- **iPhone / iPad (Safari):**
  1. Open your live store URL in **Safari**.
  2. Tap the **Share** icon (square with an upward arrow at the bottom).
  3. Scroll down and tap **Add to Home Screen**, then tap **Add**.

---

## First-Launch Owner Checklist

1. Log in at `/admin/login` using the owner email and password you created in Supabase Auth.
2. Open **Settings (`/admin/settings`)**:
   - Update your store name, tagline, optional logo, Facebook Messenger link (`https://m.me/...`), SMS/call number, and pickup address/hours.
   - Upload your **GCash**, **Maya**, **BDO**, or **BPI** QR code images under **Payment QR Code Manager** and mark them **Aktibo**.
3. Open **Custom Tari (`/admin/custom-tari`)**:
   - Verify your custom *tari* base price, lead time, option lists, and Partial QR Downpayment percentage (`10%–90%`, default `50%`).
4. Open **Mga Produkto (`/admin/products`)**:
   - Edit or archive the seeded sample products, upload real blade photos, and test the **1-tap `May Stock / Sold Out` toggle**.
5. Open the storefront (`/`) on your phone, place a test order, confirm the email alert arrives in your inbox, and inspect it inside **Mga Order (`/admin/orders`)**.
