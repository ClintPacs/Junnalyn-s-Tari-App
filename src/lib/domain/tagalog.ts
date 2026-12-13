import type {
  FulfillmentMethod,
  OrderStatus,
  PaymentMode,
  PaymentStatus,
  ProductCategory,
  ShippingPayer,
} from "@/types/store";

export function formatPhp(amount: number | null): string {
  if (amount === null || Number.isNaN(amount)) {
    return "Pa-quote pa";
  }

  const formatted = new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);

  return `₱${formatted}`;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: "Bago / Hinihintay ang Review",
  confirmed: "Nakumpirma",
  crafting: "Ginagawa na (Crafting)",
  ready_for_pickup: "Handa na sa LBC Branch (COP)",
  shipped: "Ipinadala na (Shipped)",
  completed: "Kumpleto",
  cancelled: "Kinansela",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "COD / COP",
  pending_qr_verification: "Hinihintay ang Verification ng QR",
  deposit_verified: "Verified ang Downpayment",
  paid: "Bayad na",
  reupload_requested: "Paki-send ulit ng Receipt sa Messenger/SMS",
};

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  cod_full: "Cash on Delivery (COD)",
  cop_full: "LBC Cash on Pickup (Branch)",
  qr_deposit_plus_cod: "Partial QR Downpayment + COD",
  qr_deposit_plus_cop: "QR Downpayment + Balanse sa LBC Branch (COP)",
  qr_full: "Full Payment via QR Code",
  for_quote_pending: "Pa-quote muna sa Seller",
};

export const FULFILLMENT_METHOD_LABELS: Record<FulfillmentMethod, string> = {
  cod: "LBC Cash on Delivery (Door-to-Door)",
  cop: "LBC Cash on Pickup (LBC Branch)",
};

export const SHIPPING_PAYER_LABELS: Record<ShippingPayer, string> = {
  buyer_direct: "Buyer ang magbabayad direkta sa courier (hindi dagdag sa total)",
  seller_paid_lbc: "Seller ang nagbayad sa LBC (idagdag sa balanse ng buyer)",
};

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  pre_cut_blade: "Pre-Cut Blade",
  garol: "Garol",
  tari: "Tari",
};
