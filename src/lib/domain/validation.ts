import { z } from "zod";
import { FIXED_CUSTOM_TARI_FINISH } from "@/lib/data/catalog-utils";
import { normalizePhPhone } from "@/lib/domain/phone";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const customTariSpecsSchema = z.object({
  curve: z.string().trim().min(1, "Pumili ng estilo o kurba ng talim."),
  length: z.string().trim().min(1, "Pumili ng haba ng talim."),
  steel: z.string().trim().min(1, "Pumili ng klase ng bakal."),
  ring: z.string().trim().min(1, "Pumili ng ring setup."),
  finish: z.string().trim().max(120).optional().default(FIXED_CUSTOM_TARI_FINISH),
  notes: z
    .string()
    .trim()
    .max(500, "Hanggang 500 characters lang ang karagdagang detalye.")
    .optional(),
});

const catalogOrderItemInputSchema = z.object({
  itemType: z.literal("catalog"),
  productId: z.string().trim().min(1, "Hindi wasto ang ID ng produkto."),
  quantity: z
    .number()
    .int("Buong numero lang ang puwedeng ilagay sa dami.")
    .min(1, "Minimum na 1 piraso ang puwedeng i-order.")
    .max(1000, "Hanggang 1,000 piraso lang bawat item."),
});

const customTariOrderItemInputSchema = z.object({
  itemType: z.literal("custom_tari"),
  quantity: z
    .number()
    .int("Buong numero lang ang puwedeng ilagay sa dami.")
    .min(1, "Minimum na 1 piraso ang puwedeng i-order.")
    .max(1000, "Hanggang 1,000 piraso lang bawat item."),
  optionIds: z.array(z.string().trim().min(1, "Hindi wasto ang napiling opsyon.")),
  specsSnapshot: customTariSpecsSchema.optional(),
  notes: z
    .string()
    .trim()
    .max(500, "Hanggang 500 characters lang ang note sa custom tari.")
    .nullable()
    .optional(),
  referenceImagePath: z
    .string()
    .trim()
    .max(300, "Masyadong mahaba ang file path ng sample photo.")
    .nullable()
    .optional(),
  isForQuote: z.boolean().default(false),
});

export const createOrderPayloadSchema = z
  .object({
    buyerName: z
      .string()
      .trim()
      .min(2, "Ilagay ang iyong buong pangalan.")
      .max(120, "Masyadong mahaba ang pangalan."),
    buyerPhone: z
      .string()
      .trim()
      .min(1, "Ilagay ang iyong mobile number.")
      .refine((val) => normalizePhPhone(val) !== null, {
        message: "Maglagay ng tamang PH mobile number (hal. 0917 123 4567).",
      }),
    buyerMessenger: z
      .string()
      .trim()
      .max(120, "Masyadong mahaba ang pangalan sa Messenger.")
      .nullable()
      .optional(),
    fulfillmentMethod: z.enum(["cod", "cop"], {
      errorMap: () => ({
        message: "Piliin kung LBC Cash on Delivery (COD) o LBC Cash on Pickup (COP).",
      }),
    }),
    deliveryAddress: z
      .string()
      .trim()
      .max(500, "Masyadong mahaba ang delivery address.")
      .nullable()
      .optional(),
    pickupNote: z
      .string()
      .trim()
      .max(300, "Masyadong mahaba ang note para sa pickup.")
      .nullable()
      .optional(),
    requestedPaymentChoice: z.enum(["cash", "qr_deposit", "qr_full"], {
      errorMap: () => ({
        message: "Pumili ng tamang paraan ng pagbabayad.",
      }),
    }),
    qrCodeLabel: z
      .string()
      .trim()
      .max(80, "Masyadong mahaba ang pangalan ng QR Code.")
      .nullable()
      .optional(),
    receiptImagePath: z
      .string()
      .trim()
      .max(300, "Masyadong mahaba ang file path ng receipt.")
      .nullable()
      .optional(),
    paymentReference: z
      .string()
      .trim()
      .max(120, "Masyadong mahaba ang reference number.")
      .nullable()
      .optional(),
    items: z
      .array(
        z.discriminatedUnion("itemType", [
          catalogOrderItemInputSchema,
          customTariOrderItemInputSchema,
        ])
      )
      .min(1, "Walang laman ang iyong cart. Magdagdag muna ng produkto."),
  })
  .superRefine((data, ctx) => {
    if (data.fulfillmentMethod === "cod") {
      const address = data.deliveryAddress?.trim() ?? "";
      if (address.length < 8) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryAddress"],
          message:
            "Paki-lagay ang kumpletong address para sa LBC Cash on Delivery.",
        });
      }
    }

    if (data.fulfillmentMethod === "cop") {
      const pickupBranch = data.pickupNote?.trim() ?? "";
      if (pickupBranch.length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["pickupNote"],
          message:
            "Paki-lagay ang napiling LBC Branch para sa Cash on Pickup (hal. LBC SM Calamba).",
        });
      }
    }
  });

export type CreateOrderPayload = z.infer<typeof createOrderPayloadSchema>;

export const trackOrderPayloadSchema = z.object({
  orderCode: z
    .string()
    .trim()
    .min(4, "Ilagay ang iyong Order Code.")
    .max(32, "Hindi wasto ang haba ng Order Code.")
    .transform((value) => value.toUpperCase()),
  last4: z
    .string()
    .trim()
    .regex(
      /^\d{4}$/,
      "Ilagay ang huling 4 na numero ng iyong mobile number (hal. 4567)."
    ),
});

export type TrackOrderPayload = z.infer<typeof trackOrderPayloadSchema>;

export const productMutationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Ilagay ang pangalan ng produkto.")
    .max(140, "Masyadong mahaba ang pangalan ng produkto."),
  slug: z.string().trim().min(1).max(160).optional(),
  category: z.enum(["pre_cut_blade", "garol", "tari"], {
    errorMap: () => ({
      message: "Piliin kung Pre-Cut Blade, Garol, o Tari.",
    }),
  }),
  finish_stage: z
    .string()
    .trim()
    .min(1, "Ilagay ang finish stage.")
    .max(80),
  steel_type: z
    .string()
    .trim()
    .min(1, "Ilagay ang klase ng bakal.")
    .max(80),
  length: z.string().trim().min(1, "Ilagay ang haba.").max(80),
  curve_style: z
    .string()
    .trim()
    .min(1, "Ilagay ang kurba o estilo.")
    .max(80),
  ring_setup: z
    .string()
    .trim()
    .min(1, "Ilagay ang ring setup.")
    .max(80),
  unit_price: z
    .number({ invalid_type_error: "Maglagay ng tamang presyo." })
    .finite("Hindi wasto ang presyo.")
    .min(0, "Hindi puwedeng negatibo ang presyo."),
  in_stock: z.boolean().default(true),
  stock_note: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(2000).default(""),
  images: z.array(z.string().trim().min(1)).default([]),
  is_archived: z.boolean().optional().default(false),
});

export type ProductMutationPayload = z.infer<typeof productMutationSchema>;

export const adminOrderUpdateSchema = z.object({
  status: z
    .enum([
      "new",
      "confirmed",
      "crafting",
      "ready_for_pickup",
      "shipped",
      "completed",
      "cancelled",
    ])
    .optional(),
  sellerNote: z.string().trim().max(1000).nullable().optional(),
  shippingPayer: z.enum(["buyer_direct", "seller_paid_lbc"]).optional(),
  deliveryFee: z
    .number({ invalid_type_error: "Maglagay ng tamang halaga para sa LBC fee." })
    .finite("Hindi wasto ang LBC fee.")
    .min(0, "Hindi puwedeng negatibo ang LBC / delivery fee.")
    .nullable()
    .optional(),
  trackingNumber: z.string().trim().max(120).nullable().optional(),
  paymentAction: z
    .enum(["verify_deposit", "mark_paid", "request_reupload", "mark_unpaid"])
    .optional(),
  depositRequired: z
    .number({ invalid_type_error: "Maglagay ng tamang halaga ng downpayment." })
    .finite("Hindi wasto ang halaga ng downpayment.")
    .min(0, "Hindi puwedeng negatibo ang downpayment.")
    .nullable()
    .optional(),
  quotedItems: z
    .array(
      z.object({
        orderItemId: z.string().trim().min(1, "Hindi wasto ang item ID."),
        unitPrice: z
          .number({ invalid_type_error: "Maglagay ng tamang presyo ng item." })
          .finite("Hindi wasto ang presyo ng item.")
          .min(0, "Hindi puwedeng negatibo ang presyo."),
      })
    )
    .optional(),
});

export type AdminOrderUpdatePayload = z.infer<typeof adminOrderUpdateSchema>;
