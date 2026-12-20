import {
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_ORDERS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from '../data/seed';
import {
  Category,
  Coupon,
  CreateOrderInput,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductVariant,
  StoreSettings,
} from '../types';
import { isSupabaseConfigured, supabase } from './supabase';

export const STORAGE_KEYS = {
  categories: 'knr_fresh_categories_v1',
  products: 'knr_fresh_products_v2',
  orders: 'knr_fresh_orders_v1',
  settings: 'knr_fresh_settings_v2',
  coupons: 'knr_fresh_coupons_v1',
  favorites: 'knr_fresh_favorites_v1',
  orderSeq: 'knr_fresh_order_seq_v1',
  myOrderIds: 'knr_fresh_my_order_ids_v1',
};

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota issues
  }
}

export function getMyOrderIds(): string[] {
  return readLS<string[]>(STORAGE_KEYS.myOrderIds, []);
}

export function recordMyOrderId(orderId: string): void {
  const prev = getMyOrderIds();
  if (!prev.includes(orderId)) {
    writeLS(STORAGE_KEYS.myOrderIds, [orderId, ...prev]);
  }
}

export function getFavoriteIds(): string[] {
  return readLS<string[]>(STORAGE_KEYS.favorites, []);
}

export function saveFavoriteIds(ids: string[]): string[] {
  writeLS(STORAGE_KEYS.favorites, ids);
  return ids;
}

export function loadCoupons(): Coupon[] {
  return readLS<Coupon[]>(STORAGE_KEYS.coupons, SEED_COUPONS);
}

export async function saveCouponsToSupabase(coupons: Coupon[]): Promise<Coupon[]> {
  if (isSupabaseConfigured && supabase) {
    const { data: existing } = await supabase.from('coupons').select('id');
    const keepIds = new Set(coupons.map((c) => c.id));
    const toDelete = (existing ?? [])
      .map((r: { id: string }) => r.id)
      .filter((id: string) => !keepIds.has(id));
    if (toDelete.length > 0) {
      await supabase.from('coupons').delete().in('id', toDelete);
    }
    if (coupons.length > 0) {
      await supabase.from('coupons').upsert(
        coupons.map((c) => ({
          id: c.id,
          code: c.code,
          title: c.title,
          type: c.type,
          value: c.value,
          min_order: c.min_order,
          is_active: c.is_active,
        }))
      );
    }
  }
  writeLS(STORAGE_KEYS.coupons, coupons);
  return coupons;
}

export function saveCoupons(coupons: Coupon[]): Coupon[] {
  void saveCouponsToSupabase(coupons);
  return coupons;
}

export interface AppStateSnapshot {
  categories: Category[];
  products: Product[];
  orders: Order[];
  settings: StoreSettings;
  coupons: Coupon[];
  mode: 'demo' | 'supabase';
}

export async function loadStorefrontData(): Promise<AppStateSnapshot> {
  if (isSupabaseConfigured && supabase) {
    try {
      const [catRes, prodRes, cpnRes, settingsRes] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order'),
        supabase.from('products').select('*, product_variants(*)').order('name_en'),
        supabase.from('coupons').select('*').order('created_at', { ascending: false }),
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      ]);

      if (!catRes.error && !prodRes.error) {
        const products: Product[] = (prodRes.data ?? []).map((p: Record<string, unknown>) => ({
          id: String(p.id),
          category_id: String(p.category_id),
          name_en: String(p.name_en),
          name_te: String(p.name_te ?? ''),
          emoji: String(p.emoji ?? '🥬'),
          bg_tint: String(p.bg_tint ?? '#f0fdf4'),
          image_url: p.image_url ? String(p.image_url) : undefined,
          tag: p.tag ? String(p.tag) : undefined,
          description: p.description ? String(p.description) : undefined,
          origin: p.origin ? String(p.origin) : undefined,
          is_available: Boolean(p.is_available),
          is_featured: Boolean(p.is_featured),
          variants: ((p.product_variants as ProductVariant[]) ?? []).sort(
            (a, b) => a.weight_grams - b.weight_grams
          ),
        }));

        const settings: StoreSettings = settingsRes.data
          ? { ...SEED_SETTINGS, ...(settingsRes.data as Partial<StoreSettings>) }
          : SEED_SETTINGS;

        return {
          categories: (catRes.data as Category[]) ?? SEED_CATEGORIES,
          products,
          orders: await loadOrdersFromSupabase(),
          settings,
          coupons: !cpnRes.error && cpnRes.data ? (cpnRes.data as Coupon[]) : loadCoupons(),
          mode: 'supabase',
        };
      }
    } catch (err) {
      console.warn('Supabase fetch failed, falling back to local demo mode:', err);
    }
  }

  return {
    categories: readLS(STORAGE_KEYS.categories, SEED_CATEGORIES),
    products: readLS(STORAGE_KEYS.products, SEED_PRODUCTS),
    orders: readLS(STORAGE_KEYS.orders, SEED_ORDERS),
    settings: { ...SEED_SETTINGS, ...readLS(STORAGE_KEYS.settings, SEED_SETTINGS) },
    coupons: loadCoupons(),
    mode: 'demo',
  };
}

export async function loadOrdersFromSupabase(): Promise<Order[]> {
  if (!isSupabaseConfigured || !supabase) {
    return readLS(STORAGE_KEYS.orders, SEED_ORDERS);
  }
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map((o: Record<string, unknown>) => ({
    ...(o as unknown as Order),
    items: (o.order_items as Order['items']) ?? [],
  }));
}

export function loadLocalOrders(): Order[] {
  return readLS(STORAGE_KEYS.orders, SEED_ORDERS);
}

export async function lookupOrderByNumberAndPhone(
  orderNumber: string,
  phone: string
): Promise<Order | null> {
  const cleanNum = orderNumber.trim().toUpperCase();
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('lookup_order', {
      p_order_number: cleanNum,
      p_phone: cleanPhone,
    });
    if (!error && data) {
      recordMyOrderId((data as Order).id);
      return data as Order;
    }
    return null;
  }

  const all = readLS<Order[]>(STORAGE_KEYS.orders, SEED_ORDERS);
  const found = all.find(
    (o) =>
      o.order_number.toUpperCase() === cleanNum &&
      o.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone
  );
  if (found) {
    recordMyOrderId(found.id);
    return found;
  }
  return null;
}

export async function createOrder(
  input: CreateOrderInput,
  products: Product[],
  settings: StoreSettings,
  existingOrders: Order[]
): Promise<{ order: Order; orders: Order[] }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('place_order', {
      p_customer_name: input.customer_name,
      p_customer_phone: input.customer_phone,
      p_address_snapshot: input.address,
      p_delivery_slot: input.delivery_slot,
      p_payment_method: input.payment_method,
      p_upi_ref: input.upi_ref ?? null,
      p_notes: input.notes ?? null,
      p_coupon_code: input.coupon_code ?? null,
      p_items: input.cart.map((c) => ({
        product_id: c.product_id,
        variant_id: c.variant_id,
        quantity: c.quantity,
      })),
    });
    if (error || !data) {
      throw new Error(error?.message || 'Could not place order on server.');
    }
    const order = data as Order;
    // Hydrate items locally for immediate confirmation UI & WhatsApp link
    if (!order.items || order.items.length === 0) {
      order.items = input.cart
        .map((entry, idx) => {
          const p = products.find((prod) => prod.id === entry.product_id);
          const v = p?.variants.find((vr) => vr.id === entry.variant_id);
          if (!p || !v) return null;
          return {
            id: `local-${idx}`,
            order_id: order.id,
            product_id: p.id,
            variant_id: v.id,
            product_name_snapshot: p.name_en,
            product_name_te_snapshot: p.name_te,
            emoji_snapshot: p.emoji,
            unit_label_snapshot: v.unit_label,
            unit_price_snapshot: v.price_inr,
            quantity: entry.quantity,
            line_total: v.price_inr * entry.quantity,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }
    recordMyOrderId(order.id);
    return { order, orders: [order, ...existingOrders] };
  }

  const nextSeq = readLS<number>(STORAGE_KEYS.orderSeq, 1042);
  writeLS(STORAGE_KEYS.orderSeq, nextSeq + 1);
  const now = new Date().toISOString();
  const orderId = `ord-${Date.now()}`;

  const items = input.cart
    .map((entry, idx) => {
      const product = products.find((p) => p.id === entry.product_id);
      const variant = product?.variants.find((v) => v.id === entry.variant_id);
      if (!product || !variant) return null;
      return {
        id: `oi-${Date.now()}-${idx}`,
        order_id: orderId,
        product_id: product.id,
        variant_id: variant.id,
        product_name_snapshot: product.name_en,
        product_name_te_snapshot: product.name_te,
        emoji_snapshot: product.emoji,
        unit_label_snapshot: variant.unit_label,
        unit_price_snapshot: variant.price_inr,
        quantity: entry.quantity,
        line_total: variant.price_inr * entry.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = items.reduce((sum, item) => sum + item.line_total, 0);
  const discount = Math.min(subtotal, Math.max(0, input.discount_amount ?? 0));
  const deliveryFee =
    input.free_delivery_override || subtotal >= settings.free_delivery_above
      ? 0
      : settings.delivery_fee;

  const order: Order = {
    id: orderId,
    order_number: `KNR-${nextSeq}`,
    customer_name: input.customer_name,
    customer_phone: input.customer_phone,
    delivery_agent: null,
    status: 'pending',
    payment_method: input.payment_method,
    payment_status: input.payment_method === 'upi_manual' ? 'pending_verify' : 'unpaid',
    upi_ref: input.upi_ref?.trim() || undefined,
    delivery_slot: input.delivery_slot,
    address_snapshot: input.address,
    subtotal,
    discount_amount: discount > 0 ? discount : undefined,
    coupon_code: input.coupon_code || undefined,
    delivery_fee: deliveryFee,
    total_amount: Math.max(0, subtotal - discount + deliveryFee),
    notes: input.notes?.trim() || undefined,
    items,
    created_at: now,
    updated_at: now,
  };

  recordMyOrderId(order.id);
  const nextOrders = [order, ...existingOrders];
  writeLS(STORAGE_KEYS.orders, nextOrders);
  return { order, orders: nextOrders };
}

export async function updateOrder(
  orderId: string,
  patch: Partial<{
    status: OrderStatus;
    payment_status: PaymentStatus;
    delivery_agent: string | null;
  }>,
  existingOrders: Order[]
): Promise<Order[]> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('orders')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', orderId);
    if (error) console.error('Order update error:', error);
  }
  const nextOrders = existingOrders.map((o) =>
    o.id === orderId ? { ...o, ...patch, updated_at: new Date().toISOString() } : o
  );
  if (!isSupabaseConfigured) writeLS(STORAGE_KEYS.orders, nextOrders);
  return nextOrders;
}

export async function addProduct(product: Product, existingProducts: Product[]): Promise<Product[]> {
  if (isSupabaseConfigured && supabase) {
    const { error: pErr } = await supabase.from('products').insert({
      id: product.id,
      category_id: product.category_id,
      name_en: product.name_en,
      name_te: product.name_te,
      emoji: product.emoji,
      bg_tint: product.bg_tint,
      tag: product.tag ?? null,
      description: product.description ?? null,
      origin: product.origin ?? null,
      is_available: product.is_available,
      is_featured: product.is_featured,
    });
    if (!pErr && product.variants.length > 0) {
      await supabase.from('product_variants').insert(
        product.variants.map((v) => ({
          id: v.id,
          product_id: product.id,
          unit_label: v.unit_label,
          weight_grams: v.weight_grams,
          price_inr: v.price_inr,
          mrp_inr: v.mrp_inr,
          in_stock: v.in_stock,
        }))
      );
    }
  }
  const next = [product, ...existingProducts];
  if (!isSupabaseConfigured) writeLS(STORAGE_KEYS.products, next);
  return next;
}

export async function updateProduct(
  product: Product,
  existingProducts: Product[]
): Promise<Product[]> {
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('products')
      .update({
        category_id: product.category_id,
        name_en: product.name_en,
        name_te: product.name_te,
        emoji: product.emoji,
        tag: product.tag ?? null,
        description: product.description ?? null,
        origin: product.origin ?? null,
        image_url: product.image_url ?? null,
        is_available: product.is_available,
        is_featured: product.is_featured,
      })
      .eq('id', product.id);
    for (const v of product.variants) {
      await supabase.from('product_variants').upsert({
        id: v.id,
        product_id: product.id,
        unit_label: v.unit_label,
        weight_grams: v.weight_grams,
        price_inr: v.price_inr,
        mrp_inr: v.mrp_inr,
        in_stock: v.in_stock,
      });
    }
  }
  const next = existingProducts.map((p) => (p.id === product.id ? product : p));
  if (!isSupabaseConfigured) writeLS(STORAGE_KEYS.products, next);
  return next;
}

export async function deleteProduct(productId: string, existingProducts: Product[]): Promise<Product[]> {
  if (isSupabaseConfigured && supabase) {
    await supabase.from('products').delete().eq('id', productId);
  }
  const next = existingProducts.filter((p) => p.id !== productId);
  if (!isSupabaseConfigured) writeLS(STORAGE_KEYS.products, next);
  return next;
}

export async function updateBulkVariants(
  updates: Array<{ variant_id: string; price_inr: number; mrp_inr: number; in_stock: boolean }>,
  existingProducts: Product[]
): Promise<Product[]> {
  if (isSupabaseConfigured && supabase) {
    await Promise.all(
      updates.map((u) =>
        supabase!
          .from('product_variants')
          .update({ price_inr: u.price_inr, mrp_inr: u.mrp_inr, in_stock: u.in_stock })
          .eq('id', u.variant_id)
      )
    );
  }
  const map = new Map(updates.map((u) => [u.variant_id, u]));
  const next = existingProducts.map((p) => ({
    ...p,
    variants: p.variants.map((v) => {
      const upd = map.get(v.id);
      return upd ? { ...v, ...upd } : v;
    }),
  }));
  if (!isSupabaseConfigured) writeLS(STORAGE_KEYS.products, next);
  return next;
}

export async function saveSettings(settings: StoreSettings): Promise<StoreSettings> {
  if (isSupabaseConfigured && supabase) {
    const { admin_pin: _a, delivery_pin: _d, ...dbSettings } = settings;
    await supabase.from('store_settings').upsert({ id: 1, ...dbSettings });
  } else {
    writeLS(STORAGE_KEYS.settings, settings);
  }
  return settings;
}

export function subscribeToOrdersRealtime(
  onNewOrder: (order: Order) => void,
  onOrderChanged: () => void
): () => void {
  if (isSupabaseConfigured && supabase) {
    const channel = supabase
      .channel('orders-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        async (payload) => {
          const newId = String((payload.new as { id?: string }).id ?? '');
          if (!newId || !supabase) return;
          const { data } = await supabase
            .from('orders')
            .select('*, order_items(*)')
            .eq('id', newId)
            .maybeSingle();
          if (data) {
            onNewOrder({
              ...(data as unknown as Order),
              items: (data.order_items as Order['items']) ?? [],
            });
          } else {
            onOrderChanged();
          }
        }
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, () => {
        onOrderChanged();
      })
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }

  // Cross-tab live sync in Demo Mode (so opening / and /admin in 2 tabs plays the live bell!)
  const handleStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEYS.orders || !e.newValue) return;
    try {
      const next = JSON.parse(e.newValue) as Order[];
      const prev = e.oldValue ? (JSON.parse(e.oldValue) as Order[]) : [];
      if (next.length > prev.length && next[0]) {
        onNewOrder(next[0]);
      } else {
        onOrderChanged();
      }
    } catch {
      onOrderChanged();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => window.removeEventListener('storage', handleStorage);
}

export function resetDemoData(): AppStateSnapshot {
  writeLS(STORAGE_KEYS.categories, SEED_CATEGORIES);
  writeLS(STORAGE_KEYS.products, SEED_PRODUCTS);
  writeLS(STORAGE_KEYS.orders, SEED_ORDERS);
  writeLS(STORAGE_KEYS.settings, SEED_SETTINGS);
  writeLS(STORAGE_KEYS.coupons, SEED_COUPONS);
  writeLS(STORAGE_KEYS.orderSeq, 1042);
  writeLS(STORAGE_KEYS.myOrderIds, []);
  return {
    categories: SEED_CATEGORIES,
    products: SEED_PRODUCTS,
    orders: SEED_ORDERS,
    settings: SEED_SETTINGS,
    coupons: SEED_COUPONS,
    mode: 'demo',
  };
}
