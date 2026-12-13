import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateServerSupabaseClient = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: () => mockCreateServerSupabaseClient(),
}));

import {
  DEMO_PRODUCTS,
  DEMO_STORE_SETTINGS,
  getPublicStoreData,
} from "@/lib/data/catalog";

describe("getPublicStoreData", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    };
    mockCreateServerSupabaseClient.mockReset();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("exposes Mollaneda Tari v2 demo settings, dual contacts, and all 3 product categories", () => {
    expect(DEMO_STORE_SETTINGS.store_name).toBe("Mollaneda Tari");
    expect(DEMO_STORE_SETTINGS.sms_number).toBe("09325744332");
    expect(DEMO_STORE_SETTINGS.sms_number_secondary).toBe("09162983019");
    expect(DEMO_STORE_SETTINGS.messenger_url).toBe(
      "https://www.facebook.com/lyn.mollaneda.1"
    );
    expect(DEMO_STORE_SETTINGS.logo_path).toBe(
      "/images/mollaneda-tari-logo.jpg"
    );

    const categories = new Set(DEMO_PRODUCTS.map((p) => p.category));
    expect(categories).toEqual(new Set(["pre_cut_blade", "garol", "tari"]));
  });

  it("maps sms_number_secondary from public_store_settings and falls back cleanly when qr query fails", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: (table: string) => {
        if (table === "public_store_settings") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: 1,
                    store_name: "Mollaneda Tari",
                    sms_number: "09325744332",
                    sms_number_secondary: "09162983019",
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          }),
        };
      },
    });

    const liveData = await getPublicStoreData();
    expect(liveData.usingDemoData).toBe(false);
    expect(liveData.settings.sms_number).toBe("09325744332");
    expect(liveData.settings.sms_number_secondary).toBe("09162983019");

    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: (table: string) => {
        if (table === "public_store_settings") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: 1 }, error: null }),
              }),
            }),
          };
        }
        if (table === "payment_qr_codes") {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: null,
                  error: { message: "payment_qr_codes connection failed" },
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          }),
        };
      },
    });

    const data = await getPublicStoreData();
    expect(data.usingDemoData).toBe(true);
    expect(data.products).toEqual(DEMO_PRODUCTS);
    expect(warnSpy).toHaveBeenCalledWith(
      "Supabase public catalog fallback activated:",
      "payment_qr_codes connection failed"
    );
  });
});
