export type Language = 'en' | 'te';

export type AppRole = 'customer' | 'admin' | 'delivery';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'upi_manual' | 'razorpay';
export type PaymentStatus = 'unpaid' | 'pending_verify' | 'paid';

export interface Category {
  id: string;
  name_en: string;
  name_te: string;
  emoji: string;
  sort_order: number;
  is_active: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  unit_label: string;
  weight_grams: number;
  price_inr: number;
  mrp_inr: number;
  in_stock: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  name_en: string;
  name_te: string;
  emoji: string;
  bg_tint: string;
  image_url?: string;
  tag?: string;
  description?: string;
  origin?: string;
  is_available: boolean;
  is_featured: boolean;
  variants: ProductVariant[];
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  type: 'flat' | 'free_delivery';
  value: number;
  min_order: number;
  is_active: boolean;
}

export interface AddressSnapshot {
  full_name: string;
  phone: string;
  house_no: string;
  landmark: string;
  area: string;
  pincode: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  variant_id: string;
  product_name_snapshot: string;
  product_name_te_snapshot: string;
  emoji_snapshot: string;
  unit_label_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  delivery_agent: string | null;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  upi_ref?: string;
  delivery_slot: string;
  address_snapshot: AddressSnapshot;
  subtotal: number;
  delivery_fee: number;
  discount_amount?: number;
  coupon_code?: string;
  total_amount: number;
  notes?: string;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface DeliveryAgent {
  id: string;
  name: string;
  phone: string;
}

export interface StoreSettings {
  store_name_en: string;
  store_name_te: string;
  tagline: string;
  is_store_open: boolean;
  cutoff_notice: string;
  min_order_amount: number;
  free_delivery_above: number;
  delivery_fee: number;
  upi_id: string;
  upi_payee_name: string;
  whatsapp_number: string;
  serviceable_areas: string[];
  serviceable_pincodes: string[];
  delivery_slots: string[];
  delivery_agents: DeliveryAgent[];
  admin_pin: string;
  delivery_pin: string;
}

export interface CartEntry {
  product_id: string;
  variant_id: string;
  quantity: number;
}

export interface CreateOrderInput {
  customer_name: string;
  customer_phone: string;
  address: AddressSnapshot;
  delivery_slot: string;
  payment_method: PaymentMethod;
  upi_ref?: string;
  coupon_code?: string;
  discount_amount?: number;
  free_delivery_override?: boolean;
  notes?: string;
  cart: CartEntry[];
}

