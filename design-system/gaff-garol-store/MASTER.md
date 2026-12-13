# Design System Master — Mollaneda Tari

> Generated and tailored with `ui-ux-pro-max` for an older-adult-friendly (mga tito / tatay / mananari) Filipino blade-craft storefront and private Admin workspace, harmonized with the official **MOLLANEDA TARI** emblem (`/images/mollaneda-tari-logo.jpg`).
> **Anti-AI-Slop Mandate:** Grounded heritage workshop craft aesthetic — NO purple/cyan neon gradients, NO glassmorphism, NO emoji icons, NO faint grey micro-text, NO unreadable yellow text on light backgrounds.

## 1. Visual Direction & Style
- **Style:** Minimalism & Swiss Clarity + Heritage Workshop Craft (warm ivory paper surfaces, deep charcoal ink, heritage crimson CTAs, and high-contrast amber-gold accents matching the **MOLLANEDA TARI** emblem).
- **Design Dials:** Variance `2/10` (calm, structured, predictable), Motion `2/10` (gentle 150–250ms feedback, `prefers-reduced-motion` respected), Density `3/10` (spacious, generous padding, zero crowding).
- **Accessibility Target:** WCAG AAA text contrast where possible (`>= 7:1` body text, `8.0:1` white on crimson accent, `>= 4.5:1` badges/muted copy), minimum `17px` body font, minimum `48px` touch targets, minimum `12px` spacing between clickable actions, always pair icons with clear Tagalog labels.

## 2. Color Tokens (Mollaneda Tari Crimson / Amber-Gold / Warm Ivory Palette)
| Role | Hex | CSS Variable | Usage |
| :--- | :--- | :--- | :--- |
| Background (Canvas) | `#FDFBF7` | `--color-background` | Warm Ivory Paper page background (zero glare) |
| Surface (Card / Sidebar) | `#FFFFFF` | `--color-card` | Crisp white cards, sidebar, modals with clear borders |
| Surface Muted | `#F7F2E8` | `--color-muted` | Warm cream section bands, filter pill resting fill, spec tables |
| Foreground (Ink) | `#0C0A09` | `--color-foreground` | Primary headings, body text, prices (AAA contrast) |
| Muted Foreground | `#44403C` | `--color-muted-foreground` | Secondary labels, helper copy (still `>= 8:1` on white) |
| Border | `#E5DDD0` | `--color-border` | Warm Sandstone crisp card/input borders (never faint) |
| Primary | `#1C1917` | `--color-primary` | Deep Charcoal matching emblem outline & star |
| On Primary | `#FFFFFF` | `--color-on-primary` | Crisp white button text |
| Secondary | `#44403C` | `--color-secondary` | Tempered Steel — secondary controls |
| Accent / Craft CTA | `#991B1B` | `--color-accent` | Heritage Crimson matching emblem rooster comb & *tari* rings (`8.0:1` AAA with white text) |
| Accent Hover | `#7F1D1D` | `--color-accent-hover` | Deeper crimson hover/active state |
| On Accent | `#FFFFFF` | `--color-on-accent` | High-contrast white on crimson |
| Gold Text / Badge | `#B45309` | `--color-gold` | Readable deep amber-gold text and badges (never faint yellow on white) |
| Gold Soft Banner | `#FEF3C7` | `--color-gold-soft` | Soft warm gold highlight tint for notice bands |
| Gold Border | `#F59E0B` | `--color-gold-border` | Crisp gold accent border for highlighted callout banners |
| Success / In Stock | `#15803D` | `--color-success` | "May Stock", "Bayad na", verified payment badges |
| Warning / Pending | `#B45309` | `--color-warning` | "Pending QR", "Pa-quote", crafting alerts |
| Destructive / Sold Out | `#DC2626` | `--color-destructive` | "Sold Out", delete, error alerts |
| Focus Ring | `#991B1B` | `--color-ring` | 3px visible keyboard/tap focus ring |

## 3. Typography (`ui-ux-pro-max` Corporate Trust Accessibility Pairing)
- **Heading Font:** `Lexend` (engineered for reading clarity and older eyes; weights 500, 600, 700)
- **Body & Price Font:** `Source Sans 3` (crisp numerals with `tabular-nums` for `₱` prices and Order Codes; weights 400, 500, 600, 700)
- **Sizes:** Base body `17px` (`line-height: 1.6`), buttons `16px–17px` semibold, prices `20px–24px` bold `tabular-nums`, form labels `16px` semibold above every input (NEVER placeholder-only).

## 4. Navigation & Onboarding Architecture
- **Storefront Navigation:**
  - **Desktop/Tablet (`lg:`+):** Fixed left **Sidebar** (`272px` wide) with the official **MOLLANEDA TARI** emblem (`/images/mollaneda-tari-logo.jpg`), clear large-text nav links (*Lahat ng Talim*, *Pre-Cut Blade*, *Garol*, *Tari*, *Pagawa ng Tari*, *I-track ang Order*, *Cart* with count badge), prominent **"Paano Gamitin? (Gabay)"** tutorial button, and **"Kontakin si Lyn / Mollaneda Tari"** box showing both mobile numbers (`0932 574 4332`, `0916 298 3019`) + Facebook link (`https://www.facebook.com/lyn.mollaneda.1`).
  - **Mobile (`< lg`):** Clean top header with big labeled **"Menu"** button (opens full slide-out **Sidebar Drawer**) + emblem/shop name + Cart badge, AND a sticky bottom navigation bar with 4 large labeled items (`Tindahan`, `Pagawa`, `Cart`, `Track`, `>= 56px` tap height, `pb-safe`).
- **First-Time Interactive Tutorial (`OnboardingTour`):**
  - Auto-opens once for first-time visitors (`localStorage` key `"gg_store_tour_seen_v1"`).
  - Re-openable anytime from the Sidebar / Mobile Drawer **"Paano Gamitin? (Gabay)"** button.
  - 4 clear big-text Tagalog steps (*Pre-Cut Blade, Garol, at Tari*, *Pagawa ng Custom Tari (Laging Finish Garol)*, *LBC COD, LBC Cash on Pickup, o QR*, *I-save ang Resibo at I-track ang Order*) with `Bumalik`, `Laktawan`, and `Susunod / Simulan na!` buttons (always skippable, Esc/close friendly).
- **Admin Navigation:**
  - Persistent left **Sidebar** on desktop/tablet (`Mga Order`, `Mga Produkto`, `Custom Tari`, `Settings`, `Tingnan ang Tindahan`, `Mag-logout`) + slide-out Sidebar drawer and sticky bottom tabs on mobile.

## 5. Pre-Delivery Checklist (Enforced on Every UI Task)
- [ ] Crisp Lucide SVG icons only — zero emojis used as UI icons.
- [ ] Every icon button has a visible Tagalog text label (or unmistakable aria-label + visible caption).
- [ ] All clickable buttons, inputs, checkboxes, and filter chips have `min-h-[48px]` touch targets and `gap-3` spacing.
- [ ] Sticky mobile header/bottom bars never cover page content (`pb-24 lg:pb-10`).
- [ ] Visible labels above every form field, inline Tagalog errors right next to the invalid field.
- [ ] `prefers-reduced-motion: reduce` disables non-essential transitions.
