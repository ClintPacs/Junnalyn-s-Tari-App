// @vitest-environment jsdom
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireAdminSession = vi.fn();
const mockCreateAdminSupabaseClient = vi.fn();
const mockRouterRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: mockRouterRefresh,
  }),
  usePathname: () => "/admin/products",
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth/admin", () => ({
  requireAdminSession: () => mockRequireAdminSession(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => mockCreateAdminSupabaseClient(),
}));

import {
  archiveAdminProductService,
  createAdminProductService,
  customTariOptionMutationSchema,
  customTariOptionPatchSchema,
  customTariSettingsSchema,
  isSafePublicAssetPath,
  isSafeUuid,
  paymentQrMutationSchema,
  paymentQrPatchSchema,
  productPatchSchema,
  slugifyProductTitle,
  storeSettingsMutationSchema,
  updateAdminProductService,
  updateAdminStoreSettingsService,
  type AdminCatalogDeps,
} from "@/lib/admin/catalog";
import {
  uploadPublicAssetService,
  type UploadPublicAssetDeps,
} from "@/lib/admin/upload-public-asset";
import { MAX_UPLOAD_BYTES, productMutationSchema } from "@/lib/domain/validation";
import { POST as uploadPublicAssetPost } from "@/app/api/admin/uploads/public-asset/route";
import {
  GET as adminProductsGet,
  POST as adminProductsPost,
} from "@/app/api/admin/products/route";
import {
  DELETE as adminProductDelete,
  PATCH as adminProductPatch,
} from "@/app/api/admin/products/[id]/route";
import {
  DELETE as adminCustomTariDelete,
  GET as adminCustomTariGet,
  PATCH as adminCustomTariPatch,
  POST as adminCustomTariPost,
} from "@/app/api/admin/custom-tari/route";
import {
  GET as adminSettingsGet,
  PATCH as adminSettingsPatch,
} from "@/app/api/admin/settings/route";
import {
  GET as adminQrCodesGet,
  POST as adminQrCodesPost,
} from "@/app/api/admin/qr-codes/route";
import {
  DELETE as adminQrCodeDelete,
  PATCH as adminQrCodePatch,
} from "@/app/api/admin/qr-codes/[id]/route";
import { ProductManager } from "@/components/admin/ProductManager";
import { CustomTariSettingsManager } from "@/components/admin/CustomTariSettingsManager";
import { StoreSettingsManager } from "@/components/admin/StoreSettingsManager";
import AdminSettingsPage from "@/app/admin/settings/page";
import type {
  CustomTariOption,
  PaymentQrCode,
  Product,
  StoreSettings,
} from "@/types/store";

const PRODUCT_UUID = "10000000-0000-4000-8000-000000000101";
const PRODUCT_2_UUID = "10000000-0000-4000-8000-000000000104";
const OPTION_UUID = "20000000-0000-4000-8000-000000000001";
const QR_UUID = "50000000-0000-4000-8000-000000000001";

function buildMagicBytes(type: string, length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(length)).fill(1);
  if (type === "image/jpeg" && length >= 3) {
    bytes[0] = 0xff;
    bytes[1] = 0xd8;
    bytes[2] = 0xff;
  } else if (type === "image/png" && length >= 4) {
    bytes[0] = 0x89;
    bytes[1] = 0x50;
    bytes[2] = 0x4e;
    bytes[3] = 0x47;
  } else if (type === "image/webp" && length >= 12) {
    bytes[0] = 0x52;
    bytes[1] = 0x49;
    bytes[2] = 0x46;
    bytes[3] = 0x46;
    bytes[8] = 0x57;
    bytes[9] = 0x45;
    bytes[10] = 0x42;
    bytes[11] = 0x50;
  }
  return bytes;
}

function makeFakeUploadFile(options: {
  name: string;
  type: string;
  size: number;
  byteLength?: number;
  rawBytes?: Uint8Array;
}) {
  const actualLength = options.byteLength ?? Math.min(options.size, 64);
  const bytes = options.rawBytes ?? buildMagicBytes(options.type, actualLength);
  return {
    name: options.name,
    type: options.type,
    size: options.size,
    arrayBuffer: async () => bytes.buffer,
  };
}

function makeSampleProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: PRODUCT_UUID,
    slug: "rough-garol-3-molye-walang-ring",
    title: 'Rough Garol 3" Molye (Walang Ring)',
    category: "pre_cut_blade",
    finish_stage: "Rough Garol",
    steel_type: "Molye",
    length: '3.0"',
    curve_style: "Single Curve",
    ring_setup: "Walang Ring",
    unit_price: 180,
    in_stock: true,
    stock_note: "Fresh cut mula sa pandayan",
    description: "Matibay na garol mula sa molye.",
    images: ["products/2026-12/sample-garol.jpg"],
    is_archived: false,
    created_at: "2026-12-13T00:00:00Z",
    ...overrides,
  };
}

function makeSampleSettings(
  overrides: Partial<StoreSettings> = {}
): StoreSettings {
  return {
    id: 1,
    store_name: "Mollaneda Tari",
    tagline: "Matibay na Pre-Cut Blade, Garol, Tari, at Custom Pagawa",
    logo_path: "/images/mollaneda-tari-logo.jpg",
    banner_path: null,
    messenger_url: "https://www.facebook.com/lyn.mollaneda.1",
    sms_number: "09325744332",
    sms_number_secondary: "09162983019",
    pickup_address: "",
    pickup_hours: "Lunes - Sabado, 8:00 AM - 6:00 PM",
    pickup_instructions: "Ilagay ang eksaktong LBC Branch.",
    lbc_checkout_note:
      "Parehong LBC ang COD at COP. Hindi pa kasama ang LBC shipping fee sa total.",
    compliance_notice:
      "Paalala: Para lamang sa mga lugar kung saan legal ang pagbebenta ng tari at garol.",
    custom_tari_enabled: true,
    custom_tari_base_price: 1200,
    custom_tari_lead_time: "3–5 araw ang paggawa",
    custom_tari_quote_only: false,
    deposit_option_enabled: true,
    deposit_required_for_custom: false,
    deposit_percent: 50,
    owner_alert_email: "owner@pandayan.ph",
    updated_at: "2026-12-13T00:00:00Z",
    ...overrides,
  };
}

function makeSampleOption(
  overrides: Partial<CustomTariOption> = {}
): CustomTariOption {
  return {
    id: OPTION_UUID,
    group_key: "curve",
    label: "Double Slasher",
    price_delta: 200,
    is_active: true,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
    ...overrides,
  };
}

function makeSampleQr(overrides: Partial<PaymentQrCode> = {}): PaymentQrCode {
  return {
    id: QR_UUID,
    label: "GCash",
    account_name: "Mang Tomas Panday",
    account_number: "09171234567",
    image_path: "qr/2026-12/gcash-qr.png",
    is_active: true,
    sort_order: 1,
    created_at: "2026-12-13T00:00:00Z",
    ...overrides,
  };
}

describe("slugifyProductTitle & validation schemas (Task 8)", () => {
  it('converts "Rough Garol 3\\" Molye (With Ring)" to "rough-garol-3-molye-with-ring" and strips diacritics/quotes', () => {
    expect(slugifyProductTitle('Rough Garol 3" Molye (With Ring)')).toBe(
      "rough-garol-3-molye-with-ring"
    );
    expect(slugifyProductTitle("  Mañoso's Special Tari — 2.75\"!!!  ")).toBe(
      "manosos-special-tari-2-75"
    );
    expect(slugifyProductTitle("---")).toBe("");
  });

  it("validates productMutationSchema and productPatchSchema", () => {
    expect(
      productMutationSchema.safeParse({
        title: "",
        category: "pre_cut_blade",
        finish_stage: "Rough",
        steel_type: "Molye",
        length: '3.0"',
        curve_style: "Single Curve",
        ring_setup: "Walang Ring",
        unit_price: 180,
      }).success
    ).toBe(false);

    expect(
      productMutationSchema.safeParse({
        title: "Valid Garol",
        category: "garol",
        finish_stage: "Semi-Finish",
        steel_type: "Molye",
        length: '3.0"',
        curve_style: "Single Curve",
        ring_setup: "Walang Ring",
        unit_price: -50,
      }).success
    ).toBe(false);

    const validGarol = productMutationSchema.safeParse({
      title: 'Rough Garol 3" Molye (With Ring)',
      category: "pre_cut_blade",
      finish_stage: "Rough Garol",
      steel_type: "Molye",
      length: '3.0"',
      curve_style: "Single Curve",
      ring_setup: "May Ring",
      unit_price: 220.5,
      in_stock: false,
      stock_note: "Sold Out muna — next batch sa Biyernes",
      description: "Pre-cut garol na matibay",
      images: ["products/2026-12/garol-1.jpg"],
    });
    expect(validGarol.success).toBe(true);

    expect(productPatchSchema.safeParse({ category: "tari" }).success).toBe(true);
    expect(
      productPatchSchema.safeParse({ category: "pre_cut_garol" }).success
    ).toBe(false);

    expect(productPatchSchema.safeParse({ in_stock: false }).success).toBe(true);
    expect(productPatchSchema.safeParse({}).success).toBe(false);
    expect(
      productPatchSchema.safeParse({ in_stock: undefined, title: undefined })
        .success
    ).toBe(false);
    expect(productPatchSchema.safeParse({ unit_price: -1 }).success).toBe(false);

    expect(
      customTariOptionPatchSchema.safeParse({ label: undefined }).success
    ).toBe(false);
    expect(
      paymentQrPatchSchema.safeParse({
        label: undefined,
        is_active: undefined,
      }).success
    ).toBe(false);
  });

  it("validates customTariSettingsSchema enforcing deposit_percent strictly between 10 and 90", () => {
    const base = {
      custom_tari_enabled: true,
      custom_tari_base_price: 1200,
      custom_tari_lead_time: "3–5 araw ang paggawa",
      custom_tari_quote_only: false,
      deposit_option_enabled: true,
      deposit_required_for_custom: false,
    };

    for (const badPercent of [0, -10, 9, 91, 100, 50.5]) {
      const res = customTariSettingsSchema.safeParse({
        ...base,
        deposit_percent: badPercent,
      });
      expect(res.success).toBe(false);
    }

    for (const goodPercent of [10, 50, 90]) {
      const res = customTariSettingsSchema.safeParse({
        ...base,
        deposit_percent: goodPercent,
      });
      expect(res.success).toBe(true);
    }

    expect(
      customTariSettingsSchema.safeParse({
        ...base,
        deposit_percent: 50,
        custom_tari_base_price: -100,
      }).success
    ).toBe(false);

    expect(
      customTariOptionMutationSchema.safeParse({
        group_key: "steel",
        label: "Japanese Steel",
        price_delta: 350,
        is_active: true,
        sort_order: 2,
      }).success
    ).toBe(true);

    expect(
      customTariOptionMutationSchema.safeParse({
        group_key: "steel",
        label: "Invalid Negative",
        price_delta: -20,
      }).success
    ).toBe(false);
  });

  it("validates storeSettingsMutationSchema (safe https messenger_url, email, dual PH phones) and paymentQrMutationSchema", async () => {
    const validSettings = {
      store_name: "Mollaneda Tari",
      tagline: "Matibay na talim",
      logo_path: "brand/2026-12/logo.png",
      banner_path: null,
      compliance_notice:
        "Paalala: Para lamang sa mga lugar kung saan legal ang tari at garol.",
      messenger_url: "https://www.facebook.com/lyn.mollaneda.1",
      sms_number: "09325744332",
      sms_number_secondary: "09162983019",
      owner_alert_email: "owner@shop.ph",
      pickup_address: "",
      pickup_hours: "8am - 6pm",
      pickup_instructions: "Ilagay ang LBC Branch",
      lbc_checkout_note: "Parehong LBC ang COD at COP.",
    };

    expect(storeSettingsMutationSchema.safeParse(validSettings).success).toBe(
      true
    );

    expect(
      storeSettingsMutationSchema.safeParse({
        ...validSettings,
        messenger_url: "",
        sms_number: "",
        sms_number_secondary: "",
        owner_alert_email: "",
      }).success
    ).toBe(true);

    for (const badUrl of [
      "http://m.me/insecure",
      "javascript:alert(1)",
      "not-a-url",
    ]) {
      expect(
        storeSettingsMutationSchema.safeParse({
          ...validSettings,
          messenger_url: badUrl,
        }).success
      ).toBe(false);
    }

    expect(
      storeSettingsMutationSchema.safeParse({
        ...validSettings,
        owner_alert_email: "not-an-email",
      }).success
    ).toBe(false);

    expect(
      storeSettingsMutationSchema.safeParse({
        ...validSettings,
        sms_number: "12345",
      }).success
    ).toBe(false);

    expect(
      storeSettingsMutationSchema.safeParse({
        ...validSettings,
        sms_number_secondary: "12345",
      }).success
    ).toBe(false);

    let savedPatch: Partial<Omit<StoreSettings, "id" | "updated_at">> = {};
    const updateRes = await updateAdminStoreSettingsService(
      {
        ...validSettings,
        sms_number: "+63 932 574 4332",
        sms_number_secondary: "+63 916-298-3019",
      },
      {
        updateStoreSettings: async (patch) => {
          savedPatch = patch;
          return makeSampleSettings(patch);
        },
      }
    );
    expect(updateRes.ok).toBe(true);
    expect(savedPatch.sms_number).toBe("09325744332");
    expect(savedPatch.sms_number_secondary).toBe("09162983019");

    expect(
      paymentQrMutationSchema.safeParse({
        label: "GCash",
        account_name: "Tomas Panday",
        account_number: "09171234567",
        image_path: "qr/2026-12/gcash.png",
        is_active: true,
        sort_order: 1,
      }).success
    ).toBe(true);

    expect(
      paymentQrMutationSchema.safeParse({
        label: "GCash",
        account_name: "Tomas",
        account_number: "09171234567",
        image_path: "",
      }).success
    ).toBe(false);

    expect(isSafeUuid(PRODUCT_UUID)).toBe(true);
    expect(isSafeUuid("not-a-uuid")).toBe(false);

    expect(isSafePublicAssetPath("products/2026-12/blade.jpg")).toBe(true);
    expect(isSafePublicAssetPath("qr/2026-12/gcash.png")).toBe(true);
    expect(isSafePublicAssetPath("brand/logo.webp")).toBe(true);
    expect(isSafePublicAssetPath("/icons/icon-192.svg")).toBe(true);
    expect(
      isSafePublicAssetPath(
        "https://example.supabase.co/storage/v1/object/public/public-assets/products/a.jpg"
      )
    ).toBe(true);

    for (const unsafePath of [
      "http://example.com/a.jpg",
      "data:image/png;base64,AAAA",
      "//evil.example.com/a.jpg",
      "receipts/2026-12/private.jpg",
      "products/.",
      "products/../secret.jpg",
      "/./secret.jpg",
    ]) {
      expect(isSafePublicAssetPath(unsafePath)).toBe(false);
    }
  });
});

describe("uploadPublicAssetService & POST /api/admin/uploads/public-asset", () => {
  beforeEach(() => {
    mockRequireAdminSession.mockReset();
    mockCreateAdminSupabaseClient.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates folder, MIME type, file size, and spoofed byteLength while ignoring original filename", async () => {
    const uploaded: Array<{
      bucket: string;
      path: string;
      contentType: string;
    }> = [];
    const deps: UploadPublicAssetDeps = {
      now: () => new Date("2026-12-13T10:00:00Z"),
      generateId: () => "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      uploadToStorage: async ({ bucket, path, contentType }) => {
        uploaded.push({ bucket, path, contentType });
        return { error: null };
      },
      getPublicUrl: (path) =>
        `https://example.supabase.co/storage/v1/object/public/public-assets/${path}`,
    };

    const badFolder = await uploadPublicAssetService(
      {
        folder: "receipts",
        file: makeFakeUploadFile({
          name: "a.jpg",
          type: "image/jpeg",
          size: 512,
        }),
      },
      deps
    );
    expect(badFolder.ok).toBe(false);
    if (!badFolder.ok) {
      expect(badFolder.status).toBe(400);
    }

    const badMime = await uploadPublicAssetService(
      {
        folder: "products",
        file: makeFakeUploadFile({
          name: "bad.svg",
          type: "image/svg+xml",
          size: 512,
        }),
      },
      deps
    );
    expect(badMime.ok).toBe(false);
    if (!badMime.ok) {
      expect(badMime.status).toBe(400);
    }

    const tooBigSize = await uploadPublicAssetService(
      {
        folder: "qr",
        file: makeFakeUploadFile({
          name: "big.png",
          type: "image/png",
          size: MAX_UPLOAD_BYTES + 1,
        }),
      },
      deps
    );
    expect(tooBigSize.ok).toBe(false);
    if (!tooBigSize.ok) {
      expect(tooBigSize.status).toBe(400);
    }

    const spoofedBody = await uploadPublicAssetService(
      {
        folder: "brand",
        file: makeFakeUploadFile({
          name: "spoof.webp",
          type: "image/webp",
          size: 100,
          byteLength: MAX_UPLOAD_BYTES + 10,
        }),
      },
      deps
    );
    expect(spoofedBody.ok).toBe(false);
    if (!spoofedBody.ok) {
      expect(spoofedBody.status).toBe(400);
    }

    const validRes = await uploadPublicAssetService(
      {
        folder: "products",
        file: makeFakeUploadFile({
          name: "../../evil.exe",
          type: "image/png",
          size: 1024,
        }),
      },
      deps
    );
    expect(validRes).toEqual({
      ok: true,
      status: 200,
      path: "products/2026-12/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.png",
      publicUrl:
        "https://example.supabase.co/storage/v1/object/public/public-assets/products/2026-12/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.png",
    });
    expect(uploaded[0]?.bucket).toBe("public-assets");
  });

  it("requires admin session (401/403) and rejects bad MIME (400) on POST /api/admin/uploads/public-asset", async () => {
    mockRequireAdminSession.mockResolvedValueOnce({
      ok: false,
      status: 401,
      error: "Kailangan mag-login bilang Admin.",
    });

    const unauthForm = new FormData();
    unauthForm.append("folder", "products");
    unauthForm.append(
      "file",
      new File(["abc"], "photo.jpg", { type: "image/jpeg" })
    );

    const unauthRes = await uploadPublicAssetPost(
      new Request("http://localhost:3000/api/admin/uploads/public-asset", {
        method: "POST",
        body: unauthForm,
      })
    );
    expect(unauthRes.status).toBe(401);

    mockRequireAdminSession.mockResolvedValueOnce({
      ok: true,
      userId: "admin-1",
      email: "owner@shop.ph",
    });
    const badMimeForm = new FormData();
    badMimeForm.append("folder", "products");
    badMimeForm.append(
      "file",
      new File(["%PDF"], "doc.pdf", { type: "application/pdf" })
    );

    const badMimeRes = await uploadPublicAssetPost(
      new Request("http://localhost:3000/api/admin/uploads/public-asset", {
        method: "POST",
        body: badMimeForm,
      })
    );
    expect(badMimeRes.status).toBe(400);

    const spoofedJpg = await uploadPublicAssetService(
      {
        folder: "products",
        file: makeFakeUploadFile({
          name: "spoof.jpg",
          type: "image/jpeg",
          size: 128,
          rawBytes: new TextEncoder().encode("<html>not a jpg</html>"),
        }),
      },
      {
        uploadToStorage: async () => ({ error: null }),
      }
    );
    expect(spoofedJpg.ok).toBe(false);
    if (!spoofedJpg.ok) {
      expect(spoofedJpg.status).toBe(400);
    }

    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      mockRequireAdminSession.mockResolvedValueOnce({
        ok: true,
        userId: "admin-1",
        email: "owner@shop.ph",
      });
      const validPngBytes = buildMagicBytes("image/png", 32);
      const validFileLike = new File([validPngBytes], "valid.png", {
        type: "image/png",
      });
      Object.defineProperty(validFileLike, "arrayBuffer", {
        value: async () => validPngBytes.buffer,
      });
      const envMissingReq = {
        formData: async () =>
          new Map<string, FormDataEntryValue>([
            ["folder", "products"],
            ["file", validFileLike],
          ]),
      } as unknown as Request;
      const envMissingRes = await uploadPublicAssetPost(envMissingReq);
      expect(envMissingRes.status).toBe(503);
      const envMissingBody = (await envMissingRes.json()) as { error?: string };
      expect(envMissingBody.error).toMatch(/service role/i);
    } finally {
      if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    }
  });
});

describe("Authenticated Admin Catalog & Settings API Routes (401/403 guards, 404 UUID safety, CRUD)", () => {
  beforeEach(() => {
    mockRequireAdminSession.mockReset();
    mockCreateAdminSupabaseClient.mockReset();
  });

  it("rejects unauthenticated (401) and forbidden (403) requests across all Task 8 admin endpoints", async () => {
    mockRequireAdminSession.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Kailangan mag-login bilang Admin.",
    });

    expect(
      (
        await adminProductsGet(
          new Request("http://localhost:3000/api/admin/products")
        )
      ).status
    ).toBe(401);
    expect(
      (
        await adminProductsPost(
          new Request("http://localhost:3000/api/admin/products", {
            method: "POST",
            body: JSON.stringify({}),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await adminProductPatch(
          new Request(`http://localhost:3000/api/admin/products/${PRODUCT_UUID}`, {
            method: "PATCH",
            body: JSON.stringify({ in_stock: false }),
          }),
          { params: Promise.resolve({ id: PRODUCT_UUID }) }
        )
      ).status
    ).toBe(401);
    expect(
      (
        await adminProductDelete(
          new Request(`http://localhost:3000/api/admin/products/${PRODUCT_UUID}`, {
            method: "DELETE",
          }),
          { params: Promise.resolve({ id: PRODUCT_UUID }) }
        )
      ).status
    ).toBe(401);
    expect((await adminCustomTariGet()).status).toBe(401);
    expect(
      (
        await adminCustomTariPatch(
          new Request("http://localhost:3000/api/admin/custom-tari", {
            method: "PATCH",
            body: JSON.stringify({}),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await adminCustomTariPost(
          new Request("http://localhost:3000/api/admin/custom-tari", {
            method: "POST",
            body: JSON.stringify({}),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await adminCustomTariDelete(
          new Request(
            `http://localhost:3000/api/admin/custom-tari?id=${OPTION_UUID}`,
            { method: "DELETE" }
          )
        )
      ).status
    ).toBe(401);
    expect((await adminSettingsGet()).status).toBe(401);
    expect(
      (
        await adminSettingsPatch(
          new Request("http://localhost:3000/api/admin/settings", {
            method: "PATCH",
            body: JSON.stringify({}),
          })
        )
      ).status
    ).toBe(401);
    expect((await adminQrCodesGet()).status).toBe(401);
    expect(
      (
        await adminQrCodesPost(
          new Request("http://localhost:3000/api/admin/qr-codes", {
            method: "POST",
            body: JSON.stringify({}),
          })
        )
      ).status
    ).toBe(401);

    mockRequireAdminSession.mockResolvedValue({
      ok: false,
      status: 403,
      error: "Walang pahintulot ang account na ito sa Admin.",
    });

    expect(
      (
        await adminQrCodePatch(
          new Request(`http://localhost:3000/api/admin/qr-codes/${QR_UUID}`, {
            method: "PATCH",
            body: JSON.stringify({ is_active: false }),
          }),
          { params: Promise.resolve({ id: QR_UUID }) }
        )
      ).status
    ).toBe(403);
    expect(
      (
        await adminQrCodeDelete(
          new Request(`http://localhost:3000/api/admin/qr-codes/${QR_UUID}`, {
            method: "DELETE",
          }),
          { params: Promise.resolve({ id: QR_UUID }) }
        )
      ).status
    ).toBe(403);
  });

  it("returns 404 on invalid/non-UUID [id] endpoints without hitting Supabase (prevents 22P02 500)", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    mockRequireAdminSession.mockResolvedValue({
      ok: true,
      userId: "admin-1",
      email: "owner@shop.ph",
    });

    const fromSpy = vi.fn();
    mockCreateAdminSupabaseClient.mockReturnValue({ from: fromSpy });

    expect(
      (
        await adminProductPatch(
          new Request("http://localhost:3000/api/admin/products/bad-id", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ in_stock: false }),
          }),
          { params: Promise.resolve({ id: "bad-id" }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await adminProductDelete(
          new Request("http://localhost:3000/api/admin/products/bad-id", {
            method: "DELETE",
          }),
          { params: Promise.resolve({ id: "bad-id" }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await adminQrCodePatch(
          new Request("http://localhost:3000/api/admin/qr-codes/bad-id", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ is_active: false }),
          }),
          { params: Promise.resolve({ id: "bad-id" }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await adminQrCodeDelete(
          new Request("http://localhost:3000/api/admin/qr-codes/bad-id", {
            method: "DELETE",
          }),
          { params: Promise.resolve({ id: "bad-id" }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await adminCustomTariDelete(
          new Request("http://localhost:3000/api/admin/custom-tari?id=bad-id", {
            method: "DELETE",
          })
        )
      ).status
    ).toBe(404);

    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("reads and updates sms_number_secondary through GET/PATCH /api/admin/settings", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    mockRequireAdminSession.mockResolvedValue({
      ok: true,
      userId: "admin-1",
      email: "owner@shop.ph",
    });

    let storedRow = makeSampleSettings();
    const fakeSupabase = {
      from: (table: string) => {
        expect(table).toBe("store_settings");
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: storedRow, error: null }),
            }),
          }),
          upsert: (payload: Record<string, unknown>) => {
            storedRow = makeSampleSettings(
              payload as Partial<StoreSettings>
            );
            return {
              select: () => ({
                single: async () => ({ data: storedRow, error: null }),
              }),
            };
          },
        };
      },
    };
    mockCreateAdminSupabaseClient.mockReturnValue(fakeSupabase);

    const getRes = await adminSettingsGet();
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as { settings: StoreSettings };
    expect(getBody.settings.sms_number_secondary).toBe("09162983019");

    const patchRes = await adminSettingsPatch(
      new Request("http://localhost:3000/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          store_name: "Mollaneda Tari",
          tagline: "Matibay na talim",
          logo_path: "/images/mollaneda-tari-logo.jpg",
          banner_path: null,
          compliance_notice:
            "Paalala: Para lamang sa mga lugar kung saan legal ang tari at garol.",
          messenger_url: "https://www.facebook.com/lyn.mollaneda.1",
          sms_number: "+63 932 574 4332",
          sms_number_secondary: "+63 917 888 9900",
          owner_alert_email: "owner@pandayan.ph",
          pickup_address: "",
          pickup_hours: "Lunes - Sabado, 8:00 AM - 6:00 PM",
          pickup_instructions: "Ilagay ang eksaktong LBC Branch.",
          lbc_checkout_note: "Parehong LBC ang COD at COP.",
        }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as { settings: StoreSettings };
    expect(patchBody.settings.sms_number).toBe("09325744332");
    expect(patchBody.settings.sms_number_secondary).toBe("09178889900");
  });

  it("returns 400 on empty update_option PATCH to /api/admin/custom-tari without hitting Supabase", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    mockRequireAdminSession.mockResolvedValue({
      ok: true,
      userId: "admin-1",
      email: "owner@shop.ph",
    });

    const fromSpy = vi.fn();
    mockCreateAdminSupabaseClient.mockReturnValue({ from: fromSpy });

    const emptyUpdateRes = await adminCustomTariPatch(
      new Request("http://localhost:3000/api/admin/custom-tari", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_option",
          optionId: OPTION_UUID,
        }),
      })
    );

    expect(emptyUpdateRes.status).toBe(400);
    const body = (await emptyUpdateRes.json()) as { error?: string };
    expect(body.error).toMatch(/walang pagbabago/i);
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("handles product creation with slug conflict suffix, 1-tap stock update, and soft-archiving", async () => {
    const existingProducts: Product[] = [makeSampleProduct()];
    const deps: Pick<
      AdminCatalogDeps,
      "findProductBySlug" | "insertProduct" | "findProductById" | "updateProduct"
    > = {
      findProductBySlug: async (slug) =>
        existingProducts.find((p) => p.slug === slug) ?? null,
      insertProduct: async (input) => {
        const created: Product = {
          id: PRODUCT_2_UUID,
          ...input,
          created_at: "2026-12-13T05:00:00Z",
        };
        existingProducts.push(created);
        return created;
      },
      findProductById: async (id) =>
        existingProducts.find((p) => p.id === id) ?? null,
      updateProduct: async (id, patch) => {
        const idx = existingProducts.findIndex((p) => p.id === id);
        if (idx === -1) return null;
        existingProducts[idx] = { ...existingProducts[idx], ...patch };
        return existingProducts[idx];
      },
    };

    const created = await createAdminProductService(
      {
        title: 'Rough Garol 3" Molye (Walang Ring)',
        category: "pre_cut_blade",
        finish_stage: "Rough Garol",
        steel_type: "Molye",
        length: '3.0"',
        curve_style: "Single Curve",
        ring_setup: "Walang Ring",
        unit_price: 195,
        in_stock: true,
        stock_note: "  ",
        description: "Bagong tabas",
        images: [],
        is_archived: false,
      },
      deps
    );

    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.product.slug).toMatch(
        /^rough-garol-3-molye-walang-ring-[a-z0-9]+$/
      );
      expect(created.product.stock_note).toBeNull();
    }

    const toggled = await updateAdminProductService(
      PRODUCT_UUID,
      { in_stock: false },
      deps
    );
    expect(toggled.ok).toBe(true);
    if (toggled.ok) {
      expect(toggled.product.in_stock).toBe(false);
    }

    const archived = await archiveAdminProductService(PRODUCT_UUID, deps);
    expect(archived.ok).toBe(true);
    if (archived.ok) {
      expect(archived.product.is_archived).toBe(true);
    }
  });
});

describe("Task 8 Admin UI Components (ProductManager, CustomTariSettingsManager, StoreSettingsManager)", () => {
  beforeEach(() => {
    mockRouterRefresh.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("ProductManager filters across Pre-Cut Blade, Garol, Tari, toggles stock in 1 tap, and submits Add Product form with 3 categories", async () => {
    const products: Product[] = [
      makeSampleProduct({
        title: 'Pre-Cut Blade 3" Molye (Walang Ring)',
        category: "pre_cut_blade",
      }),
      makeSampleProduct({
        id: "10000000-0000-4000-8000-000000000102",
        slug: "semi-finish-garol-275",
        title: 'Semi-Finish Garol 2.75" Spring Steel',
        category: "garol",
        in_stock: true,
        unit_price: 320,
      }),
      makeSampleProduct({
        id: PRODUCT_2_UUID,
        slug: "tari-sold-out",
        title: 'Double Slasher Tari 2.5" Straight',
        category: "tari",
        in_stock: false,
        unit_price: 1350,
      }),
    ];

    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        product: { ...products[0], in_stock: false },
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    render(
      React.createElement(ProductManager, {
        initialProducts: products,
        supabaseConfigured: true,
      })
    );

    expect(screen.queryByText(/pre-cut garol|ready-made tari/i)).toBeNull();
    expect(screen.getByRole("button", { name: /^Pre-Cut Blade$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Garol$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Tari$/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Garol$/i }));
    expect(screen.getByText('Semi-Finish Garol 2.75" Spring Steel')).toBeTruthy();
    expect(screen.queryByText('Pre-Cut Blade 3" Molye (Walang Ring)')).toBeNull();
    expect(screen.queryByText('Double Slasher Tari 2.5" Straight')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Pre-Cut Blade$/i }));
    expect(screen.getByText('Pre-Cut Blade 3" Molye (Walang Ring)')).toBeTruthy();
    expect(screen.queryByText('Semi-Finish Garol 2.75" Spring Steel')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Sold Out$/i }));
    expect(screen.queryByText('Pre-Cut Blade 3" Molye (Walang Ring)')).toBeNull();
    expect(screen.getByText('Double Slasher Tari 2.5" Straight')).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Lahat$/i }));
    const toggleBtn = screen.getByRole("button", {
      name: /May Stock.*Pre-Cut Blade 3" Molye/i,
    });
    fireEvent.click(toggleBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/admin/products/${PRODUCT_UUID}`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ in_stock: false }),
        })
      );
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Magdagdag ng Produkto/i })
    );
    const dialog = screen.getByRole("dialog");
    const form = dialog.querySelector("form");
    expect(form?.hasAttribute("novalidate")).toBe(true);

    const categorySelect = within(dialog).getByLabelText(
      /Kategorya/i
    ) as HTMLSelectElement;
    const optionTexts = Array.from(categorySelect.options).map(
      (opt) => opt.textContent
    );
    expect(optionTexts).toEqual(["Pre-Cut Blade", "Garol", "Tari"]);

    const priceInput = within(dialog).getByLabelText(/Presyo Bawat Piraso/i);
    expect(priceInput.getAttribute("step")).toBe("0.01");
  });

  it("CustomTariSettingsManager shows Finish Garol fixed-finish banner, exposes only 4 editable groups (no finish tab), validates deposit_percent=100, and saves valid settings", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        settings: makeSampleSettings({ deposit_percent: 40 }),
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    render(
      React.createElement(CustomTariSettingsManager, {
        initialSettings: makeSampleSettings(),
        initialOptions: [
          makeSampleOption(),
          makeSampleOption({
            id: "20000000-0000-4000-8000-000000000098",
            group_key: "finish",
            label: "Legacy Semi-Finish Option",
            price_delta: 0,
            is_active: false,
            sort_order: 1,
          }),
        ],
        supabaseConfigured: true,
      })
    );

    expect(
      screen.getByText(/Lahat ng Pagawa ng Tari ay laging Finish Garol/i)
    ).toBeTruthy();

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(4);
    expect(screen.getByRole("tab", { name: /Estilo \/ Kurba/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Haba/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Klase ng Bakal/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Ring Setup/i })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: /^Finish/i })).toBeNull();
    expect(screen.queryByText("Legacy Semi-Finish Option")).toBeNull();
    expect(screen.queryByText(/COD o Pickup/i)).toBeNull();
    expect(
      screen.getAllByText(/LBC Cash on Pickup \(COP\)/i).length
    ).toBeGreaterThanOrEqual(2);

    expect(screen.getAllByText(/₱600/).length).toBeGreaterThanOrEqual(2);

    const percentInput = screen.getByLabelText(/Porsyento ng Downpayment/i);
    fireEvent.change(percentInput, { target: { value: "100" } });
    fireEvent.click(
      screen.getByRole("button", { name: /I-save ang Custom Tari Settings/i })
    );

    expect(
      screen.getByText(/sa pagitan ng 10% at 90%/i)
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(percentInput, { target: { value: "40" } });
    fireEvent.click(
      screen.getByRole("button", { name: /I-save ang Custom Tari Settings/i })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/custom-tari",
        expect.objectContaining({ method: "PATCH" })
      );
    });
  });

  it("StoreSettingsManager renders and submits sms_number_secondary, labels Facebook Page/Profile Link, removes workshop pickup copy, and toggles Payment QR active state", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/admin/settings") {
        return {
          ok: true,
          json: async () => ({
            settings: makeSampleSettings({
              sms_number: "09325744332",
              sms_number_secondary: "09178889900",
            }),
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          qrCode: makeSampleQr({ is_active: false }),
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      React.createElement(StoreSettingsManager, {
        initialSettings: makeSampleSettings(),
        initialQrCodes: [makeSampleQr()],
        supabaseConfigured: true,
      })
    );

    expect(screen.queryAllByText(/Pickup Address/i)).toHaveLength(0);
    expect(screen.queryAllByText(/Oras ng Pickup/i)).toHaveLength(0);
    expect(screen.queryAllByText(/workshop/i)).toHaveLength(0);
    expect(
      screen.getByText(/Mga Tagubilin sa LBC Cash on Pickup \(COP\)/i)
    ).toBeTruthy();

    const primaryPhoneInput = screen.getByLabelText(
      /Pangunahing Mobile Number/i
    ) as HTMLInputElement;
    const secondaryPhoneInput = screen.getByLabelText(
      /Pangalawang Mobile Number/i
    ) as HTMLInputElement;
    expect(primaryPhoneInput.value).toBe("09325744332");
    expect(secondaryPhoneInput.value).toBe("09162983019");

    const messengerInput = screen.getByLabelText(
      /Facebook Page \/ Profile Link/i
    ) as HTMLInputElement;
    fireEvent.change(messengerInput, {
      target: { value: "http://insecure.example.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /I-save ang Settings ng Tindahan/i })
    );

    expect(
      within(screen.getByRole("alert")).getByText(/https:\/\//i)
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(messengerInput, {
      target: { value: "https://www.facebook.com/lyn.mollaneda.1" },
    });
    fireEvent.change(secondaryPhoneInput, {
      target: { value: "0917 888 9900" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /I-save ang Settings ng Tindahan/i })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/settings",
        expect.objectContaining({
          method: "PATCH",
          body: expect.stringContaining('"sms_number_secondary":"0917 888 9900"'),
        })
      );
    });

    const qrToggle = screen.getByRole("button", {
      name: /Aktibo.*GCash/i,
    });
    fireEvent.click(qrToggle);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/admin/qr-codes/${QR_UUID}`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ is_active: false }),
        })
      );
    });
  });

  it("AdminSettingsPage loads sms_number_secondary from store_settings into StoreSettingsManager", async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    mockRequireAdminSession.mockResolvedValue({
      ok: true,
      userId: "admin-1",
      email: "owner@shop.ph",
    });

    const settingsRow = makeSampleSettings({
      sms_number: "09325744332",
      sms_number_secondary: "09162983019",
    });
    mockCreateAdminSupabaseClient.mockReturnValue({
      from: (table: string) => {
        if (table === "store_settings") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: settingsRow, error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            order: () => ({
              order: async () => ({ data: [makeSampleQr()], error: null }),
            }),
          }),
        };
      },
    });

    try {
      const pageElement = await AdminSettingsPage();
      render(pageElement);

      expect(
        (
          screen.getByLabelText(
            /Pangunahing Mobile Number/i
          ) as HTMLInputElement
        ).value
      ).toBe("09325744332");
      expect(
        (
          screen.getByLabelText(
            /Pangalawang Mobile Number/i
          ) as HTMLInputElement
        ).value
      ).toBe("09162983019");
    } finally {
      if (prevUrl !== undefined) {
        process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      } else {
        delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      }
      if (prevKey !== undefined) {
        process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
      } else {
        delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      }
    }
  });

  it("ProductManager uploads photo via /api/admin/uploads/public-asset and sets primary image + submits decimal price", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/admin/uploads/public-asset") {
        return {
          ok: true,
          json: async () => ({
            path: "products/2026-12/new-garol.jpg",
            publicUrl:
              "https://example.supabase.co/storage/v1/object/public/public-assets/products/2026-12/new-garol.jpg",
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          product: makeSampleProduct({
            id: PRODUCT_2_UUID,
            title: "Bagong Garol 3.0",
            unit_price: 245.5,
            images: ["products/2026-12/new-garol.jpg"],
          }),
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      React.createElement(ProductManager, {
        initialProducts: [],
        supabaseConfigured: true,
      })
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Magdagdag ng Produkto/i })
    );
    const dialog = screen.getByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText(/Pangalan ng Produkto/i), {
      target: { value: "Bagong Garol 3.0" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Presyo Bawat Piraso/i), {
      target: { value: "245.50" },
    });

    const fileInput = dialog.querySelector(
      "#product-photo-upload"
    ) as HTMLInputElement;
    const validFile = new File(["img"], "blade.jpg", { type: "image/jpeg" });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/uploads/public-asset",
        expect.objectContaining({ method: "POST" })
      );
    });
    expect(within(dialog).getByText(/Pangunahing Larawan/i)).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole("button", { name: /^Idagdag ang Produkto$/i })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/products",
        expect.objectContaining({ method: "POST" })
      );
    });
  });

  it("CustomTariSettingsManager switches option tabs and adds a new option via POST /api/admin/custom-tari", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        option: makeSampleOption({
          id: "20000000-0000-4000-8000-000000000099",
          group_key: "steel",
          label: "Damascus Steel",
          price_delta: 450,
          sort_order: 1,
        }),
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    render(
      React.createElement(CustomTariSettingsManager, {
        initialSettings: makeSampleSettings(),
        initialOptions: [makeSampleOption()],
        supabaseConfigured: true,
      })
    );

    fireEvent.click(screen.getByRole("tab", { name: /Klase ng Bakal/i }));
    fireEvent.change(screen.getByLabelText(/Pangalan ng Opsyon/i), {
      target: { value: "Damascus Steel" },
    });
    fireEvent.change(screen.getByLabelText(/Dagdag na Presyo/i), {
      target: { value: "450" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Idagdag ang Opsyon/i })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/custom-tari",
        expect.objectContaining({ method: "POST" })
      );
    });
    expect(screen.getByText("Damascus Steel")).toBeTruthy();
  });
});
