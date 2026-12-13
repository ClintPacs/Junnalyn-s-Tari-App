export type ProductCategory = "pre_cut_blade" | "garol" | "tari";

export type FulfillmentMethod = "cod" | "cop";

export type ShippingPayer = "buyer_direct" | "seller_paid_lbc";

export type PaymentMode =
  | "cod_full"
  | "cop_full"
  | "qr_deposit_plus_cod"
  | "qr_deposit_plus_cop"
  | "qr_full"
  | "for_quote_pending";

export type PaymentStatus =
  | "unpaid"
  | "pending_qr_verification"
  | "deposit_verified"
  | "paid"
  | "reupload_requested";

export type OrderStatus =
  | "new"
  | "confirmed"
  | "crafting"
  | "ready_for_pickup"
  | "shipped"
  | "completed"
  | "cancelled";

export type CustomTariGroupKey = "curve" | "length" | "steel" | "ring" | "finish";

export type OrderItemType = "catalog" | "custom_tari";

export interface PublicStoreSettings {
  id: number;
  store_name: string;
  tagline: string;
  logo_path: string | null;
  banner_path: string | null;
  messenger_url: string;
  sms_number: string;
  sms_number_secondary: string;
  pickup_address: string;
  pickup_hours: string;
  pickup_instructions: string;
  lbc_checkout_note: string;
  compliance_notice: string;
  custom_tari_enabled: boolean;
  custom_tari_base_price: number;
  custom_tari_lead_time: string;
  custom_tari_quote_only: boolean;
  deposit_option_enabled: boolean;
  deposit_required_for_custom: boolean;
  deposit_percent: number;
  updated_at: string;
}

export interface StoreSettings extends PublicStoreSettings {
  owner_alert_email: string | null;
}

export interface PaymentQrCode {
  id: string;
  label: string;
  account_name: string;
  account_number: string;
  image_path: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  category: ProductCategory;
  finish_stage: string;
  steel_type: string;
  length: string;
  curve_style: string;
  ring_setup: string;
  unit_price: number;
  in_stock: boolean;
  stock_note: string | null;
  description: string;
  images: string[];
  is_archived: boolean;
  created_at: string;
}

export interface CustomTariOption {
  id: string;
  group_key: CustomTariGroupKey;
  label: string;
  price_delta: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface CustomTariSpecs {
  curve: string;
  length: string;
  steel: string;
  ring: string;
  finish: string;
  notes?: string;
}

export interface Order {
  id: string;
  order_code: string;
  buyer_name: string;
  buyer_phone: string;
  buyer_phone_last4: string;
  buyer_messenger: string | null;
  fulfillment_method: FulfillmentMethod;
  delivery_address: string | null;
  pickup_note: string | null;
  shipping_payer: ShippingPayer;
  delivery_fee: number | null;
  tracking_number: string | null;
  payment_mode: PaymentMode;
  payment_status: PaymentStatus;
  qr_code_label: string | null;
  receipt_image_path: string | null;
  payment_reference: string | null;
  items_subtotal: number | null;
  deposit_required: number | null;
  amount_paid: number;
  final_total: number | null;
  balance_due: number | null;
  status: OrderStatus;
  seller_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  item_type: OrderItemType;
  product_id: string | null;
  title_snapshot: string;
  unit_price_snapshot: number | null;
  quantity: number;
  custom_specs_json: CustomTariSpecs | null;
  reference_image_path: string | null;
  is_for_quote: boolean;
  created_at: string;
}

export interface TrackedOrderItemDTO {
  id: string;
  item_type: OrderItemType;
  title_snapshot: string;
  unit_price_snapshot: number | null;
  quantity: number;
  custom_specs_json: CustomTariSpecs | null;
  is_for_quote: boolean;
}

export interface TrackedOrderDTO {
  order_code: string;
  buyer_name: string;
  fulfillment_method: FulfillmentMethod;
  shipping_payer: ShippingPayer;
  payment_mode: PaymentMode;
  payment_status: PaymentStatus;
  status: OrderStatus;
  status_label: string;
  payment_status_label: string;
  payment_mode_label: string;
  items_subtotal: number | null;
  deposit_required: number | null;
  delivery_fee: number | null;
  amount_paid: number;
  final_total: number | null;
  balance_due: number | null;
  tracking_number: string | null;
  seller_note: string | null;
  created_at: string;
  updated_at: string;
  items: TrackedOrderItemDTO[];
}
