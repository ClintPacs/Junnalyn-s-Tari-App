import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateServerSupabaseClient = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: () => mockCreateServerSupabaseClient(),
}));

import { DEMO_PRODUCTS, getPublicStoreData } from "@/lib/data/catalog";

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

  it("falls back cleanly to demo data when payment_qr_codes query fails (qrRes.error)", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    mockCreateServerSupabaseClient.mockResolvedValue({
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
