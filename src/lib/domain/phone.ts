export interface NormalizedPhPhone {
  normalized: string;
  last4: string;
  telHref: string;
  buildSmsHref: (body: string) => string;
}

/**
 * Normalizes Philippine mobile numbers (`09XXXXXXXXX`, `+639XXXXXXXXX`,
 * `639XXXXXXXXX`, or `9XXXXXXXXX`) into canonical local `09XXXXXXXXX` format
 * along with `last4`, `tel:`, and `sms:` helpers. Returns `null` if invalid.
 */
export function normalizePhPhone(raw: string): NormalizedPhPhone | null {
  if (typeof raw !== "string") {
    return null;
  }

  const cleaned = raw.trim().replace(/[\s\-()]/g, "");
  if (!cleaned) {
    return null;
  }

  let localNumber: string | null = null;

  if (/^\+639\d{9}$/.test(cleaned)) {
    localNumber = `0${cleaned.slice(3)}`;
  } else if (/^639\d{9}$/.test(cleaned)) {
    localNumber = `0${cleaned.slice(2)}`;
  } else if (/^09\d{9}$/.test(cleaned)) {
    localNumber = cleaned;
  } else if (/^9\d{9}$/.test(cleaned)) {
    localNumber = `0${cleaned}`;
  }

  if (!localNumber) {
    return null;
  }

  const e164 = `+63${localNumber.slice(1)}`;

  return {
    normalized: localNumber,
    last4: localNumber.slice(-4),
    telHref: `tel:${e164}`,
    buildSmsHref: (body: string) => {
      const trimmed = body.trim();
      return trimmed
        ? `sms:${e164}?body=${encodeURIComponent(trimmed)}`
        : `sms:${e164}`;
    },
  };
}

/**
 * Formats a Philippine mobile number into readable `09XX XXX XXXX` spacing
 * (e.g. `"09325744332"` -> `"0932 574 4332"`), falling back to the trimmed
 * raw string if the input is not a valid Philippine mobile number.
 */
export function formatPhPhoneDisplay(raw: string): string {
  if (typeof raw !== "string") {
    return "";
  }

  const trimmed = raw.trim();
  const parsed = normalizePhPhone(trimmed);
  if (!parsed) {
    return trimmed;
  }

  const local = parsed.normalized;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}
