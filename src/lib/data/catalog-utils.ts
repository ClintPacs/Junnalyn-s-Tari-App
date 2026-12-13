import type {
  CustomTariOption,
  PaymentQrCode,
  Product,
  ProductCategory,
  PublicStoreSettings,
} from "@/types/store";

export type CatalogCategoryFilter = "all" | ProductCategory;

export const STORE_CATEGORY_CHANGE_EVENT = "gg-category-change";

export const ACTIVE_CUSTOM_TARI_GROUPS = [
  "curve",
  "length",
  "steel",
  "ring",
] as const;

export const FIXED_CUSTOM_TARI_FINISH = "Finish Garol";

export const DEFAULT_STORE_LOGO_PATH = "/images/mollaneda-tari-logo.jpg";

export interface CatalogFilters {
  category?: CatalogCategoryFilter;
  finishStage?: string;
  steelType?: string;
  ringSetup?: string;
  inStockOnly?: boolean;
  search?: string;
}

export interface CatalogFilterOptions {
  finishStages: string[];
  steelTypes: string[];
  ringSetups: string[];
}

function buildBladePlaceholderSvg(
  variant: "rough" | "semi" | "slasher" | "straight"
): string {
  const badgeText =
    variant === "rough"
      ? "PRE-CUT BLADE"
      : variant === "semi"
        ? "SEMI-FINISH GAROL"
        : variant === "slasher"
          ? "DOUBLE SLASHER TARI"
          : "STRAIGHT TARI";

  const showRing = variant !== "rough";
  const bladePath =
    variant === "slasher"
      ? "M96 178 C154 148 198 118 258 46 C248 118 212 164 128 196 Z"
      : variant === "straight"
        ? "M94 176 L262 56 L132 198 Z"
        : variant === "semi"
          ? "M96 176 C152 156 202 120 256 54 C236 122 198 164 124 194 Z"
          : "M88 178 L244 62 L252 72 L118 196 Z";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="440" viewBox="0 0 320 220" fill="none">
    <rect width="320" height="220" fill="#F5F5F4"/>
    <rect x="10" y="10" width="300" height="200" rx="14" fill="#FFFFFF" stroke="#D6D3D1" stroke-width="2"/>
    <path d="M26 168 H294" stroke="#E7E5E4" stroke-width="1.5" stroke-dasharray="6 6"/>
    ${showRing ? '<circle cx="88" cy="182" r="20" stroke="#A16207" stroke-width="8" fill="#FAFAF9"/>' : '<rect x="64" y="168" width="44" height="20" rx="4" fill="#E7E5E4" stroke="#78716C" stroke-width="2"/>'}
    <path d="${bladePath}" fill="#1C1917"/>
    <path d="${bladePath}" stroke="#A16207" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="22" y="22" width="166" height="26" rx="6" fill="#1C1917"/>
    <text x="32" y="39" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="0.06em">${badgeText}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getBladeFallbackArt(
  category: ProductCategory,
  hint = ""
): string {
  const lower = hint.toLowerCase();
  if (category === "pre_cut_blade") {
    return buildBladePlaceholderSvg("rough");
  }
  if (category === "garol") {
    return lower.includes("rough")
      ? buildBladePlaceholderSvg("rough")
      : buildBladePlaceholderSvg("semi");
  }
  return lower.includes("straight") || lower.includes("tuwid")
    ? buildBladePlaceholderSvg("straight")
    : buildBladePlaceholderSvg("slasher");
}

export const DEMO_STORE_SETTINGS: PublicStoreSettings = {
  id: 1,
  store_name: "Mollaneda Tari",
  tagline: "Matibay na Pre-Cut Blade, Garol, Tari, at Custom Pagawa",
  logo_path: "/images/mollaneda-tari-logo.jpg",
  banner_path: null,
  messenger_url: "https://www.facebook.com/lyn.mollaneda.1",
  sms_number: "09325744332",
  sms_number_secondary: "09162983019",
  pickup_address: "",
  pickup_hours: "Lunes hanggang Sabado, 8:00 AM – 6:00 PM",
  pickup_instructions:
    "Para sa LBC Cash on Pickup (COP), ilagay ang eksaktong LBC Branch na malapit sa iyo.",
  lbc_checkout_note:
    "Parehong LBC ang COD at COP. Hindi pa kasama ang LBC shipping fee sa total — babayaran direkta sa LBC o ia-update ng seller kapag naipadala na.",
  compliance_notice:
    "Paalala: Ang mga order at padala ay para lamang sa mga lugar kung saan legal ang pagbebenta at pagmamay-ari ng tari at garol.",
  custom_tari_enabled: true,
  custom_tari_base_price: 1200,
  custom_tari_lead_time: "3–5 araw ang paggawa",
  custom_tari_quote_only: false,
  deposit_option_enabled: true,
  deposit_required_for_custom: false,
  deposit_percent: 50,
  updated_at: "2026-12-13T00:00:00Z",
};

export const DEMO_PRODUCTS: Product[] = [
  {
    id: "10000000-0000-4000-8000-000000000101",
    slug: "rough-garol-3-molye-walang-ring",
    title: 'Pre-Cut Blade 3" Molye (Walang Ring)',
    category: "pre_cut_blade",
    finish_stage: "Pre-Cut / Rough",
    steel_type: "Molye",
    length: '3.0"',
    curve_style: "Single Curve",
    ring_setup: "Walang Ring",
    unit_price: 180,
    in_stock: true,
    stock_note: "Fresh cut mula sa pandayan — puwede sa bulk order",
    description:
      "Bagong tabas na pre-cut blade gamit ang matibay na bakal na molye. Handa para sa sariling paghubog, paghasa, at pagkabit ng mananari.",
    images: [buildBladePlaceholderSvg("rough")],
    is_archived: false,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "10000000-0000-4000-8000-000000000102",
    slug: "semi-finish-garol-275-spring-steel-may-ring",
    title: 'Semi-Finish Garol 2.75" Spring Steel (May Ring)',
    category: "garol",
    finish_stage: "Semi-Finish",
    steel_type: "Spring Steel",
    length: '2.75"',
    curve_style: "Double Slasher",
    ring_setup: "May Ring",
    unit_price: 320,
    in_stock: true,
    stock_note: "May nakakabit nang ring — fine finishing na lang",
    description:
      "Nakahubog at may bevel na semi-finish garol na gawa sa high-carbon spring steel. May matibay na ring na naka-kabit.",
    images: [buildBladePlaceholderSvg("semi")],
    is_archived: false,
    created_at: "2026-12-12T00:00:00Z",
  },
  {
    id: "10000000-0000-4000-8000-000000000103",
    slug: "ready-made-tari-3-double-slasher-may-ring",
    title: 'Ready-Made Tari 3" Double Slasher (May Ring)',
    category: "tari",
    finish_stage: "Finish",
    steel_type: "Spring Steel",
    length: '3.0"',
    curve_style: "Double Slasher",
    ring_setup: "May Ring",
    unit_price: 1450,
    in_stock: true,
    stock_note: "Last 3 pcs sa batch na ito",
    description:
      "Tapos nang gawin, pinakintab, at may matalas na talim. Gawa sa spring steel at handa nang gamitin.",
    images: [buildBladePlaceholderSvg("slasher")],
    is_archived: false,
    created_at: "2026-12-11T00:00:00Z",
  },
  {
    id: "10000000-0000-4000-8000-000000000104",
    slug: "ready-made-tari-25-straight-molye-sold-out",
    title: 'Ready-Made Tari 2.5" Straight Blade (Molye)',
    category: "tari",
    finish_stage: "Finish",
    steel_type: "Molye",
    length: '2.5"',
    curve_style: "Straight / Tuwid",
    ring_setup: "May Ring",
    unit_price: 1350,
    in_stock: false,
    stock_note: "Sold Out muna — magpareserba sa Custom Tari",
    description:
      "Klasikong tuwid na tari na 2.5 pulgada gawa sa piling bakal na molye. Pansamantalang ubos na ang ready-made stock.",
    images: [buildBladePlaceholderSvg("straight")],
    is_archived: false,
    created_at: "2026-12-10T00:00:00Z",
  },
];

export const DEMO_CUSTOM_TARI_OPTIONS: CustomTariOption[] = [
  {
    id: "20000000-0000-4000-8000-000000000001",
    group_key: "curve",
    label: "Straight / Tuwid",
    price_delta: 0,
    is_active: true,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    group_key: "curve",
    label: "Single Curve / Katamtamang Kurba",
    price_delta: 100,
    is_active: true,
    sort_order: 2,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    group_key: "curve",
    label: "Double Slasher / Malalim na Kurba",
    price_delta: 200,
    is_active: true,
    sort_order: 3,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000004",
    group_key: "curve",
    label: "Full Moon / Bihis",
    price_delta: 250,
    is_active: true,
    sort_order: 4,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000011",
    group_key: "length",
    label: '2.25"',
    price_delta: 0,
    is_active: true,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000012",
    group_key: "length",
    label: '2.5"',
    price_delta: 0,
    is_active: true,
    sort_order: 2,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000013",
    group_key: "length",
    label: '2.75"',
    price_delta: 50,
    is_active: true,
    sort_order: 3,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000014",
    group_key: "length",
    label: '3.0"',
    price_delta: 100,
    is_active: true,
    sort_order: 4,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000015",
    group_key: "length",
    label: '3.25"',
    price_delta: 150,
    is_active: true,
    sort_order: 5,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000021",
    group_key: "steel",
    label: "Molye (Leaf Spring)",
    price_delta: 0,
    is_active: true,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000022",
    group_key: "steel",
    label: "High-Carbon Spring Steel",
    price_delta: 150,
    is_active: true,
    sort_order: 2,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000023",
    group_key: "steel",
    label: "Japanese Steel (Imported)",
    price_delta: 350,
    is_active: true,
    sort_order: 3,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000031",
    group_key: "ring",
    label: "Walang Ring",
    price_delta: 0,
    is_active: true,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000032",
    group_key: "ring",
    label: "May Ring — Standard Size",
    price_delta: 100,
    is_active: true,
    sort_order: 2,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000033",
    group_key: "ring",
    label: "May Ring — Custom Socket",
    price_delta: 200,
    is_active: true,
    sort_order: 3,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000041",
    group_key: "finish",
    label: "Semi-Finish (Pang-Finishing ng Mananari)",
    price_delta: 0,
    is_active: false,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000042",
    group_key: "finish",
    label: "Finish / Handa na sa Laban",
    price_delta: 200,
    is_active: false,
    sort_order: 2,
    created_at: "2026-12-13T00:00:00Z",
  },
  {
    id: "20000000-0000-4000-8000-000000000043",
    group_key: "finish",
    label: "Mirror Polish + Pro Edge",
    price_delta: 400,
    is_active: false,
    sort_order: 3,
    created_at: "2026-12-13T00:00:00Z",
  },
];

export const DEMO_PAYMENT_QR_CODES: PaymentQrCode[] = [];

export function getPublicAssetUrl(imagePath: string | null | undefined): string {
  if (!imagePath) {
    return "";
  }
  const trimmed = imagePath.trim();
  if (!trimmed) {
    return "";
  }
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }

  const normalizedPath = trimmed.replace(/^\/+/, "").replace(/^public-assets\//, "");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");

  if (supabaseUrl) {
    return `${supabaseUrl}/storage/v1/object/public/public-assets/${normalizedPath}`;
  }

  return `/${normalizedPath}`;
}

export function filterCatalogProducts(
  products: Product[],
  filters: CatalogFilters = {}
): Product[] {
  const normalizedCategory = filters.category ?? "all";
  const normalizedStage = filters.finishStage?.trim().toLowerCase() ?? "";
  const normalizedSteel = filters.steelType?.trim().toLowerCase() ?? "";
  const normalizedRing = filters.ringSetup?.trim().toLowerCase() ?? "";
  const normalizedSearch = filters.search?.trim().toLowerCase() ?? "";

  return products.filter((product) => {
    if (product.is_archived) {
      return false;
    }
    if (
      normalizedCategory !== "all" &&
      product.category !== normalizedCategory
    ) {
      return false;
    }
    if (
      normalizedStage &&
      normalizedStage !== "all" &&
      product.finish_stage.trim().toLowerCase() !== normalizedStage
    ) {
      return false;
    }
    if (
      normalizedSteel &&
      normalizedSteel !== "all" &&
      product.steel_type.trim().toLowerCase() !== normalizedSteel
    ) {
      return false;
    }
    if (
      normalizedRing &&
      normalizedRing !== "all" &&
      product.ring_setup.trim().toLowerCase() !== normalizedRing
    ) {
      return false;
    }
    if (filters.inStockOnly && !product.in_stock) {
      return false;
    }
    if (normalizedSearch) {
      const matchesTitle = product.title
        .toLowerCase()
        .includes(normalizedSearch);
      const matchesSteel = product.steel_type
        .toLowerCase()
        .includes(normalizedSearch);
      if (!matchesTitle && !matchesSteel) {
        return false;
      }
    }
    return true;
  });
}

export function getCatalogFilterOptions(
  products: Product[]
): CatalogFilterOptions {
  const finishStages: string[] = [];
  const steelTypes: string[] = [];
  const ringSetups: string[] = [];

  for (const product of products) {
    if (product.is_archived) {
      continue;
    }
    if (product.finish_stage && !finishStages.includes(product.finish_stage)) {
      finishStages.push(product.finish_stage);
    }
    if (product.steel_type && !steelTypes.includes(product.steel_type)) {
      steelTypes.push(product.steel_type);
    }
    if (product.ring_setup && !ringSetups.includes(product.ring_setup)) {
      ringSetups.push(product.ring_setup);
    }
  }

  return { finishStages, steelTypes, ringSetups };
}
