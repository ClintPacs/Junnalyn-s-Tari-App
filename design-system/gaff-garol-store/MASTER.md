# Design System Master — Gaff & Garol Store

> Generated and tailored with `ui-ux-pro-max` for an older-adult-friendly (mga tito / tatay / mananari) Filipino blade-craft storefront and private Admin workspace.
> **Anti-AI-Slop Mandate:** Grounded heritage workshop craft aesthetic — NO purple/cyan neon gradients, NO glassmorphism, NO emoji icons, NO faint grey micro-text.

## 1. Visual Direction & Style
- **Style:** Minimalism & Swiss Clarity + Heritage Workshop Craft (high-contrast light paper surfaces, deep forge-iron ink, warm brass craft accents).
- **Design Dials:** Variance `2/10` (calm, structured, predictable), Motion `2/10` (gentle 150–250ms feedback, `prefers-reduced-motion` respected), Density `3/10` (spacious, generous padding, zero crowding).
- **Accessibility Target:** WCAG AAA text contrast where possible (`>= 7:1` body text, `>= 4.5:1` badges/muted copy), minimum `17px` body font, minimum `48px` touch targets, minimum `12px` spacing between clickable actions, always pair icons with clear Tagalog labels.

## 2. Color Tokens (Verified from `ui-ux-pro-max` Luxury Heritage Craft Palette)
| Role | Hex | CSS Variable | Usage |
| :--- | :--- | :--- | :--- |
| Background (Canvas) | `#FAFAF9` | `--color-background` | Warm stone paper page background (zero glare) |
| Surface (Card / Sidebar) | `#FFFFFF` | `--color-card` | Crisp white cards, sidebar, modals with clear borders |
| Surface Muted | `#F5F5F4` | `--color-muted` | Subtle section bands, filter pill resting fill, spec tables |
| Foreground (Ink) | `#0C0A09` | `--color-foreground` | Primary headings, body text, prices (AAA contrast) |
| Muted Foreground | `#44403C` | `--color-muted-foreground` | Secondary labels, helper copy (still `>= 8:1` on white) |
| Border | `#D6D3D1` | `--color-border` | Crisp, unmistakable card/input borders (never faint) |
| Primary | `#1C1917` | `--color-primary` | Deep Forge Iron — primary buttons, active sidebar tab |
| On Primary | `#FFFFFF` | `--color-on-primary` | Crisp white button text |
| Secondary | `#44403C` | `--color-secondary` | Tempered Steel — secondary controls |
| Accent / Craft CTA | `#A16207` | `--color-accent` | Warm Brass Gold — highlight CTA, "Pagawa ng Tari", badges |
| Accent Hover | `#854D0E` | `--color-accent-hover` | Darker brass hover/active state |
| On Accent | `#FFFFFF` | `--color-on-accent` | High-contrast white on brass |
| Success / In Stock | `#15803D` | `--color-success` | "May Stock", "Bayad na", verified payment badges |
| Warning / Pending | `#B45309` | `--color-warning` | "Pending QR", "Pa-quote", crafting alerts |
| Destructive / Sold Out | `#DC2626` | `--color-destructive` | "Sold Out", delete, error alerts |
| Focus Ring | `#A16207` | `--color-ring` | 3px visible keyboard/tap focus ring |

## 3. Typography (`ui-ux-pro-max` Corporate Trust Accessibility Pairing)
- **Heading Font:** `Lexend` (engineered for reading clarity and older eyes; weights 500, 600, 700)
- **Body & Price Font:** `Source Sans 3` (crisp numerals with `tabular-nums` for `₱` prices and Order Codes; weights 400, 500, 600, 700)
- **Sizes:** Base body `17px` (`line-height: 1.6`), buttons `16px–17px` semibold, prices `20px–24px` bold `tabular-nums`, form labels `16px` semibold above every input (NEVER placeholder-only).

## 4. Navigation & Onboarding Architecture
- **Storefront Navigation:**
  - **Desktop/Tablet (`lg:`+):** Fixed left **Sidebar** (`272px` wide) with shop logo/name, clear large-text nav links (*Tindahan*, *Pre-Cut / Garol*, *Ready-Made Tari*, *Pagawa ng Tari*, *I-track ang Order*, *Cart* with count badge), prominent **"Paano Gamitin? (Gabay)"** tutorial button, and a direct Messenger/SMS help card at the bottom.
  - **Mobile (`< lg`):** Clean top header with big labeled **"Menu"** button (opens full slide-out **Sidebar Drawer**) + shop name + Cart badge, AND a sticky bottom navigation bar with 4 large labeled items (`Tindahan`, `Pagawa`, `Cart`, `Track`, `>= 56px` tap height, `pb-safe`).
- **First-Time Interactive Tutorial (`OnboardingTour`):**
  - Auto-opens once for first-time visitors (`localStorage` key `"gg_store_tour_seen_v1"`).
  - Re-openable anytime from the Sidebar / Mobile Drawer **"Paano Gamitin? (Gabay)"** button.
  - 4 clear big-text Tagalog steps (*Pumili ng Talim*, *Pagawa ng Custom Tari*, *Madaling Pag-order: COD/Pickup/QR*, *I-track ang Order*) with `Bumalik`, `Laktawan`, and `Susunod / Simulan na!` buttons (always skippable, Esc/close friendly).
- **Admin Navigation:**
  - Persistent left **Sidebar** on desktop/tablet (`Mga Order`, `Mga Produkto`, `Custom Tari`, `Settings`, `Tingnan ang Tindahan`, `Mag-logout`) + slide-out Sidebar drawer and sticky bottom tabs on mobile.

## 5. Pre-Delivery Checklist (Enforced on Every UI Task)
- [ ] Crisp Lucide SVG icons only — zero emojis used as UI icons.
- [ ] Every icon button has a visible Tagalog text label (or unmistakable aria-label + visible caption).
- [ ] All clickable buttons, inputs, checkboxes, and filter chips have `min-h-[48px]` touch targets and `gap-3` spacing.
- [ ] Sticky mobile header/bottom bars never cover page content (`pb-24 lg:pb-10`).
- [ ] Visible labels above every form field, inline Tagalog errors right next to the invalid field.
- [ ] `prefers-reduced-motion: reduce` disables non-essential transitions.
