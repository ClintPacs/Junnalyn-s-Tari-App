import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.join(process.cwd(), "supabase/migrations/001_initial_schema.sql");
const seedPath = path.join(process.cwd(), "supabase/seed.sql");
const manifestPath = path.join(process.cwd(), "public/manifest.json");

describe("initial schema and PWA manifest", () => {
  it("defines all six core tables with RLS enabled and private order-uploads bucket", () => {
    const sql = readFileSync(migrationPath, "utf8");
    for (const table of [
      "store_settings",
      "payment_qr_codes",
      "products",
      "custom_tari_options",
      "orders",
      "order_items",
    ]) {
      expect(sql).toMatch(new RegExp(`create table\\s+(if not exists\\s+)?public\\.${table}`, "i"));
      expect(sql).toMatch(new RegExp(`alter table\\s+public\\.${table}\\s+enable row level security`, "i"));
    }
    expect(sql).toMatch(/'public-assets'/);
    expect(sql).toMatch(/'order-uploads'/);
    expect(sql).toMatch(/shipping_payer/);
    expect(sql).toMatch(/deposit_required/);
    expect(sql).toMatch(/buyer_phone_last4/);
  });

  it("exposes public_store_settings without owner_alert_email and keeps orders/order-uploads private from anon", () => {
    const sql = readFileSync(migrationPath, "utf8");
    expect(sql).toMatch(/create\s+(or\s+replace\s+)?view\s+public\.public_store_settings/i);

    const viewMatch = sql.match(/create\s+(or\s+replace\s+)?view\s+public\.public_store_settings[\s\S]*?;/i);
    expect(viewMatch).not.toBeNull();
    expect(viewMatch?.[0]).not.toMatch(/owner_alert_email/i);

    expect(sql).toMatch(/grant\s+select\s+on\s+public\.public_store_settings\s+to\s+anon\s*,\s*authenticated/i);
    expect(sql).toMatch(/revoke\s+all\s+on\s+public\.store_settings\s+from\s+anon/i);
    expect(sql).not.toMatch(/create\s+policy[\s\S]*?\son\s+public\.orders\b[\s\S]*?\bto\s+anon\b/i);
    expect(sql).not.toMatch(/create\s+policy[\s\S]*?\son\s+public\.order_items\b[\s\S]*?\bto\s+anon\b/i);
  });

  it("provides default Tagalog seed data for store_settings, products, and custom_tari_options", () => {
    const seed = readFileSync(seedPath, "utf8");
    expect(seed).toMatch(/insert\s+into\s+public\.store_settings/i);
    expect(seed).toMatch(/insert\s+into\s+public\.products/i);
    expect(seed).toMatch(/insert\s+into\s+public\.custom_tari_options/i);
    expect(seed).toMatch(/3–5 araw ang paggawa/);
  });

  it("provides a valid installable Tagalog PWA manifest", () => {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    expect(manifest.lang).toBe("tl");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
    for (const icon of manifest.icons as Array<{ src: string }>) {
      const iconFile = path.join(process.cwd(), "public", icon.src.replace(/^\//, ""));
      expect(readFileSync(iconFile, "utf8")).toContain("<svg");
    }
  });
});
