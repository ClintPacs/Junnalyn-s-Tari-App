import { z } from "zod";
import { normalizePhPhone } from "@/lib/domain/phone";
import { productMutationSchema } from "@/lib/domain/validation";
import type { CustomTariGroupKey } from "@/types/store";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const CUSTOM_TARI_GROUP_LABELS: ReadonlyArray<{
  key: CustomTariGroupKey;
  label: string;
  helper: string;
}> = [
  {
    key: "curve",
    label: "Estilo / Kurba",
    helper: "Mga pagpipilian sa korte o kurba ng talim.",
  },
  {
    key: "length",
    label: "Haba",
    helper: "Mga sukat sa pulgada na puwedeng piliin ng buyer.",
  },
  {
    key: "steel",
    label: "Klase ng Bakal",
    helper: "Mga klase ng bakal at dagdag na presyo kung meron.",
  },
  {
    key: "ring",
    label: "Ring Setup",
    helper: "Mga opsyon para sa ring o walang ring.",
  },
  {
    key: "finish",
    label: "Finish",
    helper: "Antas ng pagkakayari o polishing ng talim.",
  },
];

export function isSafeUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

/**
 * Generates a clean URL slug from a product title:
 * strips diacritics and apostrophes, lowercases, and collapses non-alphanumeric runs to "-".
 */
export function slugifyProductTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’‘]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const SAFE_STORAGE_ASSET_PATH_REGEX =
  /^(products|qr|brand)\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;
const SAFE_LOCAL_ASSET_PATH_REGEX = /^\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;

export function isSafePublicAssetPath(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }
  if (
    trimmed.includes("..") ||
    trimmed.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return false;
  }
  if (/^https:\/\//i.test(trimmed)) {
    if (/\s/.test(trimmed)) {
      return false;
    }
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }
  if (trimmed.includes("//") || trimmed.split("/").some((seg) => seg === ".")) {
    return false;
  }
  return (
    SAFE_STORAGE_ASSET_PATH_REGEX.test(trimmed) ||
    SAFE_LOCAL_ASSET_PATH_REGEX.test(trimmed)
  );
}

export function isSafeHttpsUrlOrEmpty(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  if (/[\x00-\x1f\x7f]/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export const productPatchSchema = productMutationSchema
  .partial()
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Walang pagbabagong ipinadala para sa produkto.",
  });

export type ProductPatchPayload = z.infer<typeof productPatchSchema>;

export const customTariSettingsSchema = z.object({
  custom_tari_enabled: z.boolean(),
  custom_tari_base_price: z
    .number({ invalid_type_error: "Maglagay ng tamang base price." })
    .finite("Hindi wasto ang base price.")
    .min(0, "Hindi puwedeng negatibo ang base price."),
  custom_tari_lead_time: z
    .string()
    .trim()
    .min(1, "Ilagay ang tinatayang araw ng paggawa (lead time).")
    .max(120, "Masyadong mahaba ang lead time text."),
  custom_tari_quote_only: z.boolean(),
  deposit_option_enabled: z.boolean(),
  deposit_required_for_custom: z.boolean(),
  deposit_percent: z
    .number({
      invalid_type_error: "Maglagay ng tamang porsyento ng downpayment.",
    })
    .int("Buong numero lang (10 hanggang 90%) ang puwede sa downpayment.")
    .min(
      10,
      "Ang porsyento ng downpayment ay dapat nasa pagitan ng 10% at 90%."
    )
    .max(
      90,
      "Ang porsyento ng downpayment ay dapat nasa pagitan ng 10% at 90%."
    ),
});

export type CustomTariSettingsPayload = z.infer<
  typeof customTariSettingsSchema
>;

export const customTariOptionMutationSchema = z.object({
  group_key: z.enum(["curve", "length", "steel", "ring", "finish"], {
    errorMap: () => ({
      message: "Hindi wasto ang napiling grupo ng opsyon.",
    }),
  }),
  label: z
    .string()
    .trim()
    .min(1, "Ilagay ang pangalan ng opsyon.")
    .max(120, "Masyadong mahaba ang pangalan ng opsyon."),
  price_delta: z
    .number({ invalid_type_error: "Maglagay ng tamang dagdag na presyo." })
    .finite("Hindi wasto ang dagdag na presyo.")
    .min(0, "Hindi puwedeng negatibo ang dagdag na presyo."),
  is_active: z.boolean().default(true),
  sort_order: z
    .number({ invalid_type_error: "Maglagay ng tamang pagkakasunod-sunod." })
    .int("Buong numero lang ang pagkakasunod-sunod.")
    .min(0, "Hindi puwedeng negatibo ang sort order.")
    .max(10000)
    .default(0),
});

export type CustomTariOptionMutationPayload = z.infer<
  typeof customTariOptionMutationSchema
>;

export const customTariOptionPatchSchema = customTariOptionMutationSchema
  .omit({ group_key: true })
  .partial()
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Walang pagbabagong ipinadala para sa opsyon.",
  });

export type CustomTariOptionPatchPayload = z.infer<
  typeof customTariOptionPatchSchema
>;

export const storeSettingsMutationSchema = z.object({
  store_name: z
    .string()
    .trim()
    .min(2, "Ilagay ang pangalan ng tindahan.")
    .max(120, "Masyadong mahaba ang pangalan ng tindahan."),
  tagline: z
    .string()
    .trim()
    .max(200, "Masyadong mahaba ang tagline.")
    .default(""),
  logo_path: z
    .string()
    .trim()
    .max(300, "Masyadong mahaba ang path ng logo.")
    .refine((val) => !val || isSafePublicAssetPath(val), {
      message: "Hindi wasto ang path ng logo.",
    })
    .nullable()
    .optional(),
  banner_path: z
    .string()
    .trim()
    .max(300, "Masyadong mahaba ang path ng banner.")
    .refine((val) => !val || isSafePublicAssetPath(val), {
      message: "Hindi wasto ang path ng banner.",
    })
    .nullable()
    .optional(),
  compliance_notice: z
    .string()
    .trim()
    .min(5, "Ilagay ang paalala sa mga mamimili (legal/compliance notice).")
    .max(1000, "Masyadong mahaba ang paalala."),
  messenger_url: z
    .string()
    .trim()
    .max(300, "Masyadong mahaba ang Messenger link.")
    .refine(isSafeHttpsUrlOrEmpty, {
      message:
        "Maglagay ng wastong https:// link para sa Facebook Page o Messenger (hal. https://www.facebook.com/lyn.mollaneda.1) o iwanang blangko.",
    }),
  sms_number: z
    .string()
    .trim()
    .max(40, "Masyadong mahaba ang mobile number.")
    .refine((val) => val === "" || normalizePhPhone(val) !== null, {
      message:
        "Maglagay ng tamang PH mobile number (hal. 0917 123 4567) o iwanang blangko.",
    }),
  sms_number_secondary: z
    .string()
    .trim()
    .max(40, "Masyadong mahaba ang pangalawang mobile number.")
    .refine((val) => val === "" || normalizePhPhone(val) !== null, {
      message:
        "Maglagay ng tamang pangalawang PH mobile number (hal. 0916 298 3019) o iwanang blangko.",
    })
    .optional()
    .default(""),
  owner_alert_email: z
    .string()
    .trim()
    .max(160, "Masyadong mahaba ang email address.")
    .refine(
      (val) => val === "" || z.string().email().safeParse(val).success,
      {
        message:
          "Maglagay ng wastong email address para sa order alerts o iwanang blangko.",
      }
    )
    .nullable()
    .optional(),
  pickup_address: z
    .string()
    .trim()
    .max(300, "Masyadong mahaba ang lokasyon ng tindahan.")
    .default(""),
  pickup_hours: z
    .string()
    .trim()
    .max(160, "Masyadong mahaba ang oras ng operasyon.")
    .default(""),
  pickup_instructions: z
    .string()
    .trim()
    .max(500, "Masyadong mahaba ang tagubilin sa LBC Cash on Pickup (COP).")
    .default(""),
  lbc_checkout_note: z
    .string()
    .trim()
    .min(5, "Ilagay ang paalala sa LBC / shipping fee sa checkout.")
    .max(600, "Masyadong mahaba ang LBC checkout note."),
});

export type StoreSettingsMutationPayload = z.infer<
  typeof storeSettingsMutationSchema
>;

export const paymentQrMutationSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Ilagay ang pangalan ng bangko o e-wallet (hal. GCash, Maya, BDO).")
    .max(80, "Masyadong mahaba ang label."),
  account_name: z
    .string()
    .trim()
    .min(1, "Ilagay ang pangalan ng may-ari ng account.")
    .max(120, "Masyadong mahaba ang account name."),
  account_number: z
    .string()
    .trim()
    .min(1, "Ilagay ang account o mobile number.")
    .max(80, "Masyadong mahaba ang account number."),
  image_path: z
    .string()
    .trim()
    .min(1, "Mag-upload muna ng larawan ng QR code.")
    .max(300, "Masyadong mahaba ang path ng QR image.")
    .refine(isSafePublicAssetPath, {
      message: "Hindi wasto ang path ng QR image.",
    }),
  is_active: z.boolean().default(true),
  sort_order: z
    .number({ invalid_type_error: "Maglagay ng tamang pagkakasunod-sunod." })
    .int("Buong numero lang ang sort order.")
    .min(0, "Hindi puwedeng negatibo ang sort order.")
    .max(10000)
    .default(0),
});

export type PaymentQrMutationPayload = z.infer<
  typeof paymentQrMutationSchema
>;

export const paymentQrPatchSchema = paymentQrMutationSchema
  .partial()
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Walang pagbabagong ipinadala para sa QR code.",
  });

export type PaymentQrPatchPayload = z.infer<typeof paymentQrPatchSchema>;
