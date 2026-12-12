import { describe, expect, it } from "vitest";
import { normalizePhPhone } from "@/lib/domain/phone";

describe("normalizePhPhone", () => {
  it("normalizes 09XX, +63, 63, and bare 10-digit PH mobile variants", () => {
    const inputs = [
      "0917 123 4567",
      "+63 917-123-4567",
      "639171234567",
      "9171234567",
      "(0917) 123-4567",
      " +63 (917) 123 4567 ",
    ];

    for (const raw of inputs) {
      const result = normalizePhPhone(raw);
      expect(result).not.toBeNull();
      expect(result?.normalized).toBe("09171234567");
      expect(result?.last4).toBe("4567");
      expect(result?.telHref).toBe("tel:+639171234567");
      expect(result?.buildSmsHref("Hi")).toBe("sms:+639171234567?body=Hi");
      expect(result?.buildSmsHref("")).toBe("sms:+639171234567");
    }
  });

  it("encodes SMS body safely for pre-filled Tagalog messages", () => {
    const result = normalizePhPhone("09171234567");
    expect(result).not.toBeNull();
    expect(result?.buildSmsHref("Kumusta po, order GG-2612-0042")).toBe(
      "sms:+639171234567?body=Kumusta%20po%2C%20order%20GG-2612-0042"
    );
  });

  it("rejects invalid or non-09 phone strings with null", () => {
    const invalidInputs = [
      "12345",
      "08171234567",
      "091712345678",
      "+638171234567",
      "0917-abc-4567",
      "",
      "   ",
    ];

    for (const raw of invalidInputs) {
      expect(normalizePhPhone(raw)).toBeNull();
    }
  });
});
