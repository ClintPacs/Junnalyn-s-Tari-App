import { describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  adminOrderUpdateSchema,
  createOrderPayloadSchema,
  productMutationSchema,
  trackOrderPayloadSchema,
} from "@/lib/domain/validation";

describe("domain Zod validation schemas", () => {
  it("exports upload constraints", () => {
    expect(MAX_UPLOAD_BYTES).toBe(5 * 1024 * 1024);
    expect(ALLOWED_IMAGE_MIME_TYPES).toEqual(["image/jpeg", "image/png", "image/webp"]);
  });

  it("validates createOrderPayloadSchema and enforces COD address (>=8), COP LBC branch (>=4), and PH phone", () => {
    const validCod = createOrderPayloadSchema.safeParse({
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "+63 917-123-4567",
      buyerMessenger: "Ramon Cruz",
      fulfillmentMethod: "cod",
      deliveryAddress: "Brgy. San Isidro, Lipa City, Batangas",
      requestedPaymentChoice: "qr_deposit",
      qrCodeLabel: "GCash",
      paymentReference: "REF-123456",
      items: [
        { itemType: "catalog", productId: "prod-1", quantity: 6 },
        {
          itemType: "custom_tari",
          quantity: 1,
          optionIds: ["opt-1", "opt-2", "opt-3", "opt-4"],
          specsSnapshot: {
            curve: "Half Moon",
            length: "2.5 inches",
            steel: "Molye",
            ring: "May Ring",
          },
          isForQuote: false,
        },
      ],
    });
    expect(validCod.success).toBe(true);

    const shortCodAddress = createOrderPayloadSchema.safeParse({
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09171234567",
      fulfillmentMethod: "cod",
      deliveryAddress: "Lipa",
      requestedPaymentChoice: "cash",
      items: [{ itemType: "catalog", productId: "prod-1", quantity: 1 }],
    });
    expect(shortCodAddress.success).toBe(false);
    if (!shortCodAddress.success) {
      expect(shortCodAddress.error.issues[0]?.message).toBe(
        "Paki-lagay ang kumpletong address para sa LBC Cash on Delivery."
      );
    }

    const validCop = createOrderPayloadSchema.safeParse({
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09325744332",
      fulfillmentMethod: "cop",
      pickupNote: "LBC SM Calamba",
      requestedPaymentChoice: "cash",
      items: [{ itemType: "catalog", productId: "prod-1", quantity: 1 }],
    });
    expect(validCop.success).toBe(true);

    const emptyCopBranch = createOrderPayloadSchema.safeParse({
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09325744332",
      fulfillmentMethod: "cop",
      pickupNote: "",
      requestedPaymentChoice: "cash",
      items: [{ itemType: "catalog", productId: "prod-1", quantity: 1 }],
    });
    expect(emptyCopBranch.success).toBe(false);
    if (!emptyCopBranch.success) {
      expect(emptyCopBranch.error.issues[0]?.message).toBe(
        "Paki-lagay ang napiling LBC Branch para sa Cash on Pickup (hal. LBC SM Calamba)."
      );
    }

    const shortCopBranch = createOrderPayloadSchema.safeParse({
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "09325744332",
      fulfillmentMethod: "cop",
      pickupNote: "SM",
      requestedPaymentChoice: "cash",
      items: [{ itemType: "catalog", productId: "prod-1", quantity: 1 }],
    });
    expect(shortCopBranch.success).toBe(false);

    const badPhone = createOrderPayloadSchema.safeParse({
      buyerName: "Mang Ramon Cruz",
      buyerPhone: "12345",
      fulfillmentMethod: "cop",
      pickupNote: "LBC SM Calamba",
      requestedPaymentChoice: "cash",
      items: [{ itemType: "catalog", productId: "prod-1", quantity: 1 }],
    });
    expect(badPhone.success).toBe(false);
  });

  it("validates trackOrderPayloadSchema, 3-category productMutationSchema, and adminOrderUpdateSchema", () => {
    const track = trackOrderPayloadSchema.parse({
      orderCode: " gg-2612-ab12 ",
      last4: "4567",
    });
    expect(track.orderCode).toBe("GG-2612-AB12");
    expect(track.last4).toBe("4567");

    expect(
      trackOrderPayloadSchema.safeParse({ orderCode: "GG-2612-AB12", last4: "12a4" }).success
    ).toBe(false);

    for (const validCategory of ["pre_cut_blade", "garol", "tari"] as const) {
      expect(
        productMutationSchema.safeParse({
          title: "Sample Blade",
          category: validCategory,
          finish_stage: "Finish",
          steel_type: "Molye",
          length: "3 in",
          curve_style: "Straight",
          ring_setup: "Walang Ring",
          unit_price: 500,
        }).success
      ).toBe(true);
    }

    for (const legacyCategory of ["pre_cut_garol", "ready_made_tari"]) {
      expect(
        productMutationSchema.safeParse({
          title: "Legacy Blade",
          category: legacyCategory,
          finish_stage: "Rough",
          steel_type: "Molye",
          length: "3 in",
          curve_style: "Straight",
          ring_setup: "Walang Ring",
          unit_price: 200,
        }).success
      ).toBe(false);
    }

    expect(
      productMutationSchema.safeParse({
        title: "",
        category: "pre_cut_blade",
        finish_stage: "Rough",
        steel_type: "Molye",
        length: "3 in",
        curve_style: "Straight",
        ring_setup: "Walang Ring",
        unit_price: -10,
      }).success
    ).toBe(false);

    expect(
      adminOrderUpdateSchema.safeParse({
        shippingPayer: "seller_paid_lbc",
        deliveryFee: 250,
        trackingNumber: "LBC-998877",
        paymentAction: "verify_deposit",
        quotedItems: [{ orderItemId: "item-1", unitPrice: 1500 }],
      }).success
    ).toBe(true);
  });
});
