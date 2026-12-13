import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.join(process.cwd(), "supabase/migrations/001_initial_schema.sql");
const migrationV2Path = path.join(process.cwd(), "supabase/migrations/003_mollaneda_v2.sql");
const seedPath = path.join(process.cwd(), "supabase/seed.sql");
const manifestPath = path.join(process.cwd(), "public/manifest.json");
const globalsCssPath = path.join(process.cwd(), "src/app/globals.css");
const tokensCssPath = path.join(process.cwd(), "design-system/gaff-garol-store/tokens.css");
const rootLayoutPath = path.join(process.cwd(), "src/app/layout.tsx");
const adminLayoutPath = path.join(process.cwd(), "src/app/admin/layout.tsx");

function readPngDimensions(buffer: Buffer): { width: number; height: number } {
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(buffer.subarray(0, 8).equals(pngSignature)).toBe(true);
  // IHDR chunk starts at offset 8 (length: 4, "IHDR": 4, width: 4 BE, height: 4 BE)
  expect(buffer.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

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

  it("provides a valid installable Tagalog PWA manifest with Mollaneda Tari branding and PNG icons", () => {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    expect(manifest.lang).toBe("tl");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.name).toContain("Mollaneda Tari");
    expect(manifest.short_name).toBe("Mollaneda Tari");
    expect(manifest.background_color).toBe("#FDFBF7");

    const icons = manifest.icons as Array<{ src: string; sizes?: string; type?: string }>;
    expect(icons.length).toBeGreaterThanOrEqual(2);
    expect(
      icons.some(
        (icon) => icon.src === "/icons/icon-192.png" && icon.sizes === "192x192" && icon.type === "image/png"
      )
    ).toBe(true);
    expect(
      icons.some(
        (icon) => icon.src === "/icons/icon-512.png" && icon.sizes === "512x512" && icon.type === "image/png"
      )
    ).toBe(true);

    for (const icon of icons) {
      const iconFile = path.join(process.cwd(), "public", icon.src.replace(/^\//, ""));
      if (icon.src.endsWith(".png")) {
        const expectedSize = icon.sizes === "512x512" ? 512 : 192;
        expect(readPngDimensions(readFileSync(iconFile))).toEqual({
          width: expectedSize,
          height: expectedSize,
        });
      } else {
        expect(readFileSync(iconFile, "utf8")).toContain("<svg");
      }
    }
  });
});

describe("Mollaneda Tari v2 emblem, PNG icons, palette, and migration 003", () => {
  it("stores valid emblem JPEG, square PNG PWA icons (192 & 512), and keeps fallback SVGs intact", () => {
    const logoBytes = readFileSync(path.join(process.cwd(), "public/images/mollaneda-tari-logo.jpg"));
    expect(logoBytes[0]).toBe(0xff);
    expect(logoBytes[1]).toBe(0xd8);
    expect(logoBytes[2]).toBe(0xff);

    const icon192 = readFileSync(path.join(process.cwd(), "public/icons/icon-192.png"));
    expect(readPngDimensions(icon192)).toEqual({ width: 192, height: 192 });

    const icon512 = readFileSync(path.join(process.cwd(), "public/icons/icon-512.png"));
    expect(readPngDimensions(icon512)).toEqual({ width: 512, height: 512 });

    expect(readFileSync(path.join(process.cwd(), "public/icons/icon-192.svg"), "utf8")).toContain("<svg");
    expect(readFileSync(path.join(process.cwd(), "public/icons/icon-512.svg"), "utf8")).toContain("<svg");
  });

  it("applies the crimson/gold/ivory palette tokens and Mollaneda Tari layout metadata", () => {
    const globalsCss = readFileSync(globalsCssPath, "utf8");
    const tokensCss = readFileSync(tokensCssPath, "utf8");

    for (const tokenDeclaration of [
      "--color-background: #FDFBF7;",
      "--color-card: #FFFFFF;",
      "--color-border: #E5DDD0;",
      "--color-muted: #F7F2E8;",
      "--color-foreground: #0C0A09;",
      "--color-muted-foreground: #44403C;",
      "--color-primary: #1C1917;",
      "--color-accent: #991B1B;",
      "--color-accent-hover: #7F1D1D;",
      "--color-gold: #B45309;",
      "--color-gold-soft: #FEF3C7;",
      "--color-gold-border: #F59E0B;",
      "--color-success: #15803D;",
      "--color-warning: #B45309;",
      "--color-destructive: #DC2626;",
      "--color-ring: #991B1B;",
    ]) {
      expect(globalsCss).toContain(tokenDeclaration);
      expect(tokensCss).toContain(tokenDeclaration);
    }

    expect(globalsCss).toContain("@layer base");

    const rootLayout = readFileSync(rootLayoutPath, "utf8");
    expect(rootLayout).toContain("Mollaneda Tari");
    expect(rootLayout).not.toContain("Lyn's Tari");
    expect(rootLayout).toContain("/icons/icon-192.png");
    expect(rootLayout).toContain("/icons/icon-512.png");
    expect(rootLayout).not.toContain("/icons/icon-192.svg");

    const adminLayout = readFileSync(adminLayoutPath, "utf8");
    expect(adminLayout).toContain("Admin — Mollaneda Tari");
    expect(adminLayout).not.toContain("Lyn's Tari");
  });

  it("defines idempotent 003_mollaneda_v2.sql with 3 categories, security_invoker view, contacts, and Finish lock", () => {
    const sql = readFileSync(migrationV2Path, "utf8");

    // 1. Drops existing category check constraint, migrates existing rows BEFORE adding new constraint
    const dropIdx = sql.search(/drop constraint/i);
    const migrateIdx = sql.search(/update\s+public\.products\s+set\s+category/i);
    const addCheckIdx = sql.search(/check\s*\(\s*category\s+in\s*\(\s*'pre_cut_blade'\s*,\s*'garol'\s*,\s*'tari'\s*\)\s*\)/i);
    expect(dropIdx).toBeGreaterThan(-1);
    expect(migrateIdx).toBeGreaterThan(dropIdx);
    expect(addCheckIdx).toBeGreaterThan(migrateIdx);
    expect(sql).toMatch(/pre_cut_garol/i);
    expect(sql).toMatch(/ready_made_tari/i);

    // 2. Adds sms_number_secondary and recreates public_store_settings with security_invoker = true & least-privilege grants
    expect(sql).toMatch(/alter\s+table\s+public\.store_settings\s+add\s+column\s+if\s+not\s+exists\s+sms_number_secondary\s+text\s+not\s+null\s+default\s+''/i);
    expect(sql).toMatch(/drop\s+view\s+if\s+exists\s+public\.public_store_settings/i);

    const viewCreateMatch = sql.match(/create\s+view\s+public\.public_store_settings[\s\S]*?from\s+public\.store_settings\s*;/i);
    expect(viewCreateMatch).not.toBeNull();
    expect(viewCreateMatch?.[0]).toMatch(/security_invoker\s*=\s*true/i);
    expect(viewCreateMatch?.[0]).toMatch(/\bsms_number_secondary\b/i);
    expect(viewCreateMatch?.[0]).not.toMatch(/owner_alert_email/i);

    const anonGrantMatch = sql.match(/grant\s+select\s*\([\s\S]*?\)\s+on\s+public\.store_settings\s+to\s+anon\s*;/i);
    expect(anonGrantMatch).not.toBeNull();
    expect(anonGrantMatch?.[0]).toMatch(/\bsms_number_secondary\b/i);
    expect(anonGrantMatch?.[0]).not.toMatch(/owner_alert_email/i);

    expect(sql).toMatch(/grant\s+select\s+on\s+public\.public_store_settings\s+to\s+anon\s*,\s*authenticated\s*;/i);

    // 3. Updates singleton store_settings row id = 1 without overwriting custom_tari_base_price
    const settingsUpdateMatch = sql.match(/update\s+public\.store_settings\s+set[\s\S]*?where\s+id\s*=\s*1\s*;/i);
    expect(settingsUpdateMatch).not.toBeNull();
    const settingsUpdate = settingsUpdateMatch?.[0] ?? "";
    expect(settingsUpdate).toContain("'Mollaneda Tari'");
    expect(settingsUpdate).toMatch(/tagline\s*=\s*case\s+when\s+tagline\s+in\s*\(/i);
    expect(settingsUpdate).toContain(
      "'Matibay na Pre-Cut Garol, Ready-Made, at Custom Tari'"
    );
    expect(settingsUpdate).toContain("'Matibay na Garol at Custom Tari'");
    expect(settingsUpdate).toContain(
      "'Matibay na Pre-Cut Blade, Garol, Tari, at Custom Pagawa'"
    );
    expect(settingsUpdate).toMatch(/else\s+tagline\s+end/i);
    expect(settingsUpdate).toContain("'/images/mollaneda-tari-logo.jpg'");
    expect(settingsUpdate).toContain("'https://www.facebook.com/lyn.mollaneda.1'");
    expect(settingsUpdate).toContain("'09325744332'");
    expect(settingsUpdate).toContain("'09162983019'");
    expect(settingsUpdate).toMatch(/lbc_checkout_note\s*=/i);
    expect(settingsUpdate).toMatch(/pickup_instructions\s*=/i);
    expect(settingsUpdate).not.toMatch(/custom_tari_base_price/i);

    // 4. Deactivates finish options in custom_tari_options
    expect(sql).toMatch(/update\s+public\.custom_tari_options[\s\S]*?set\s+is_active\s*=\s*false[\s\S]*?where\s+group_key\s*=\s*'finish'/i);
  });

  it("updates seed.sql to Mollaneda Tari v2 branding, contacts, 3 categories, and inactive finish options", () => {
    const seed = readFileSync(seedPath, "utf8");
    expect(seed).toContain("'Mollaneda Tari'");
    expect(seed).toContain("'/images/mollaneda-tari-logo.jpg'");
    expect(seed).toContain("'09325744332'");
    expect(seed).toContain("'09162983019'");
    expect(seed).toContain("'https://www.facebook.com/lyn.mollaneda.1'");
    expect(seed).toContain("'pre_cut_blade'");
    expect(seed).toContain("'garol'");
    expect(seed).toContain("'tari'");
    expect(seed).not.toContain("'pre_cut_garol'");
    expect(seed).not.toContain("'ready_made_tari'");
    expect(seed).toMatch(/'finish',\s*'[^']+',\s*\d+,\s*false/i);
  });
});
