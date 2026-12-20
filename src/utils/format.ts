import { Coupon, Order, OrderStatus, Product, StoreSettings } from '../types';

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const clean = normalizeIndianPhone(phone);
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function buildOrderWhatsAppMessage(order: Order, store: StoreSettings): string {
  const lines = order.items.map(
    (item) => `• ${item.product_name_snapshot} (${item.unit_label_snapshot}) × ${item.quantity} = ${formatINR(item.line_total)}`
  );
  const paymentLabel =
    order.payment_method === 'cod'
      ? 'Cash on Delivery'
      : order.payment_method === 'upi_manual'
      ? `UPI${order.upi_ref ? ` (Ref: ${order.upi_ref})` : ''}`
      : 'Online Paid';

  return [
    `🛒 *New Order #${order.order_number}* — ${store.store_name_en}`,
    '',
    ...lines,
    '',
    `Subtotal: ${formatINR(order.subtotal)}`,
    order.discount_amount && order.discount_amount > 0
      ? `Discount${order.coupon_code ? ` (${order.coupon_code})` : ''}: -${formatINR(order.discount_amount)}`
      : '',
    `Delivery: ${order.delivery_fee === 0 ? 'FREE' : formatINR(order.delivery_fee)}`,
    `*Total: ${formatINR(order.total_amount)}* (${paymentLabel})`,
    `Slot: ${order.delivery_slot}`,
    `Customer: ${order.address_snapshot.full_name} (${order.address_snapshot.phone})`,
    `Address: ${order.address_snapshot.house_no}, ${order.address_snapshot.landmark ? order.address_snapshot.landmark + ', ' : ''}${order.address_snapshot.area}, Karimnagar - ${order.address_snapshot.pincode}`,
    order.notes ? `Note: ${order.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildStatusWhatsAppMessage(order: Order, store: StoreSettings): string {
  const statusText: Record<OrderStatus, string> = {
    pending: 'has been received and is awaiting confirmation.',
    confirmed: 'is CONFIRMED! We will pack fresh vegetables for your slot.',
    packed: 'is freshly PACKED and ready for dispatch.',
    out_for_delivery: `is OUT FOR DELIVERY${order.delivery_agent ? ` with ${order.delivery_agent}` : ''}. Please keep phone reachable.`,
    delivered: 'has been DELIVERED. Thank you for supporting local!',
    cancelled: 'has been cancelled. Please call us if you have questions.',
  };

  return [
    `Namaskaram ${order.customer_name}! 🙏`,
    `Your ${store.store_name_en} order *#${order.order_number}* (${formatINR(order.total_amount)}) ${statusText[order.status]}`,
    `Delivery Slot: ${order.delivery_slot}`,
  ].join('\n');
}

export function buildUpiDeepLink(settings: StoreSettings, amount: number, orderNote: string): string {
  const params = new URLSearchParams({
    pa: settings.upi_id,
    pn: settings.upi_payee_name,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: orderNote,
  });
  return `upi://pay?${params.toString()}`;
}

export function buildGoogleMapsLink(address: {
  house_no: string;
  landmark: string;
  area: string;
  pincode: string;
}): string {
  const query = `${address.house_no}, ${address.landmark}, ${address.area}, Karimnagar, Telangana ${address.pincode}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function formatTimeAgo(iso: string): string {
  const diffMins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const hrs = Math.floor(diffMins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export const STATUS_META: Record<
  OrderStatus,
  { label: string; label_te: string; color: string; bg: string; next?: OrderStatus; nextLabel?: string }
> = {
  pending: {
    label: 'Pending',
    label_te: 'పెండింగ్',
    color: 'text-amber-700',
    bg: 'bg-amber-50 border-amber-200',
    next: 'confirmed',
    nextLabel: 'Accept Order',
  },
  confirmed: {
    label: 'Confirmed',
    label_te: 'నిర్ధారించబడింది',
    color: 'text-blue-700',
    bg: 'bg-blue-50 border-blue-200',
    next: 'packed',
    nextLabel: 'Mark Packed',
  },
  packed: {
    label: 'Packed',
    label_te: 'ప్యాక్ అయింది',
    color: 'text-indigo-700',
    bg: 'bg-indigo-50 border-indigo-200',
    next: 'out_for_delivery',
    nextLabel: 'Out for Delivery',
  },
  out_for_delivery: {
    label: 'Out for Delivery',
    label_te: 'డెలివరీలో ఉంది',
    color: 'text-orange-700',
    bg: 'bg-orange-50 border-orange-200',
    next: 'delivered',
    nextLabel: 'Mark Delivered',
  },
  delivered: {
    label: 'Delivered',
    label_te: 'డెలివరీ అయింది',
    color: 'text-emerald-700',
    bg: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    label_te: 'రద్దు చేయబడింది',
    color: 'text-rose-700',
    bg: 'bg-rose-50 border-rose-200',
  },
};

export const ORDER_STEPS: OrderStatus[] = [
  'pending',
  'confirmed',
  'packed',
  'out_for_delivery',
  'delivered',
];

export function evaluateCoupon(
  coupon: Coupon | null,
  subtotal: number
): { valid: boolean; discount: number; freeDelivery: boolean; reason?: string } {
  if (!coupon) return { valid: false, discount: 0, freeDelivery: false };
  if (!coupon.is_active) {
    return { valid: false, discount: 0, freeDelivery: false, reason: 'This coupon is inactive.' };
  }
  if (subtotal < coupon.min_order) {
    return {
      valid: false,
      discount: 0,
      freeDelivery: false,
      reason: `Add ${formatINR(coupon.min_order - subtotal)} more to use ${coupon.code}.`,
    };
  }
  if (coupon.type === 'free_delivery') {
    return { valid: true, discount: 0, freeDelivery: true };
  }
  return { valid: true, discount: Math.min(coupon.value, subtotal), freeDelivery: false };
}

export function buildDailyPriceListWhatsApp(products: Product[], store: StoreSettings): string {
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const lines = products
    .filter((p) => p.is_available && p.variants.some((v) => v.in_stock))
    .slice(0, 30)
    .map((p) => {
      const v = p.variants.find((vr) => vr.in_stock);
      if (!v) return '';
      return `• ${p.emoji} ${p.name_en} (${p.name_te}) — ${formatINR(v.price_inr)} / ${v.unit_label}`;
    })
    .filter(Boolean);

  return [
    `🌿 *${store.store_name_en} (${store.store_name_te})*`,
    `📅 Today's Fresh Rates — ${dateStr}`,
    '',
    ...lines,
    '',
    `🚚 Free delivery above ${formatINR(store.free_delivery_above)} | ₹0 Handling Fee`,
    `💳 COD & UPI (${store.upi_id})`,
    `Order on WhatsApp or visit our store app!`,
  ].join('\n');
}

export function exportOrdersToCsv(orders: Order[], storeName: string): void {
  const headers = [
    'Order Number',
    'Date',
    'Customer',
    'Phone',
    'Area',
    'PIN',
    'Slot',
    'Status',
    'Payment Method',
    'Payment Status',
    'Subtotal',
    'Discount',
    'Coupon',
    'Delivery Fee',
    'Total',
    'Items',
  ];
  const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = orders.map((o) => [
    o.order_number,
    new Date(o.created_at).toLocaleString('en-IN'),
    o.customer_name,
    o.customer_phone,
    o.address_snapshot.area,
    o.address_snapshot.pincode,
    o.delivery_slot,
    o.status,
    o.payment_method,
    o.payment_status,
    o.subtotal,
    o.discount_amount ?? 0,
    o.coupon_code ?? '',
    o.delivery_fee,
    o.total_amount,
    o.items.map((i) => `${i.product_name_snapshot} (${i.unit_label_snapshot}) x${i.quantity}`).join(' | '),
  ]);
  const csv = [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${storeName.toLowerCase().replace(/\s+/g, '-')}-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

