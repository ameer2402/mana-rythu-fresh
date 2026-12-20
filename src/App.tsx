import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Sparkles,
  Truck,
  BadgeIndianRupee,
  Clock,
  MessageCircle,
  X,
  Lock,
  Heart,
  Flame,
  RotateCcw,
  Tag,
  Check,
  ArrowUpDown,
  QrCode,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  AppRole,
  CartEntry,
  Category,
  Coupon,
  CreateOrderInput,
  Language,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  StoreSettings,
} from './types';
import {
  addProduct,
  createOrder,
  deleteProduct,
  getFavoriteIds,
  getMyOrderIds,
  loadLocalOrders,
  loadOrdersFromSupabase,
  loadStorefrontData,
  lookupOrderByNumberAndPhone,
  resetDemoData,
  saveCoupons,
  saveFavoriteIds,
  saveSettings,
  subscribeToOrdersRealtime,
  updateBulkVariants,
  updateOrder,
  updateProduct,
} from './lib/dataService';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_ORDERS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from './data/seed';
import { Navbar } from './components/Navbar';
import { ProductCard } from './components/ProductCard';
import { ProductQuickView } from './components/ProductQuickView';
import { CartDrawer } from './components/CartDrawer';
import { MyOrdersView } from './components/MyOrdersView';
import { AdminDashboard } from './components/AdminDashboard';
import { DeliveryView } from './components/DeliveryView';
import { StaffLogin } from './components/StaffLogin';
import { MobileBottomNav } from './components/MobileBottomNav';
import { buildWhatsAppUrl, formatINR } from './utils/format';
import { playNewOrderChime } from './utils/sound';

const CART_KEY = 'knr_fresh_cart_v1';
const SOUND_KEY = 'knr_fresh_admin_sound_v1';
const SESSION_ADMIN_KEY = 'knr_fresh_admin_auth_v1';
const SESSION_DELIVERY_KEY = 'knr_fresh_delivery_auth_v1';

type RoutePath = '/' | '/orders' | '/admin' | '/delivery';
type QuickFilter = 'all' | 'favorites' | 'deals' | 'under30';
type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'discount';

function readRoute(): RoutePath {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin')) return '/admin';
  if (path.startsWith('/delivery')) return '/delivery';
  if (path.startsWith('/orders')) return '/orders';
  return '/';
}

function getMinVariant(product: Product) {
  return product.variants.reduce(
    (min, v) => (v.price_inr < min.price_inr ? v : min),
    product.variants[0]
  );
}

function getMaxDiscountPct(product: Product): number {
  return product.variants.reduce((max, v) => {
    if (v.mrp_inr <= v.price_inr) return max;
    return Math.max(max, Math.round(((v.mrp_inr - v.price_inr) / v.mrp_inr) * 100));
  }, 0);
}

export default function App() {
  const [route, setRoute] = useState<RoutePath>(() => readRoute());
  const [lang, setLang] = useState<Language>('en');
  const [mode, setMode] = useState<'demo' | 'supabase'>('demo');
  const [loading, setLoading] = useState(true);

  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [orders, setOrders] = useState<Order[]>(SEED_ORDERS);
  const [coupons, setCoupons] = useState<Coupon[]>(SEED_COUPONS);
  const [favorites, setFavorites] = useState<string[]>(() => getFavoriteIds());
  const [myOrderIds, setMyOrderIds] = useState<string[]>(() => getMyOrderIds());
  const [lookedUpOrders, setLookedUpOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(SEED_SETTINGS);

  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => {
    if (isSupabaseConfigured) return false;
    return sessionStorage.getItem(SESSION_ADMIN_KEY) === '1';
  });
  const [deliveryUnlocked, setDeliveryUnlocked] = useState<boolean>(() => {
    if (isSupabaseConfigured) return false;
    return sessionStorage.getItem(SESSION_DELIVERY_KEY) === '1';
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem(SOUND_KEY) !== '0';
  });
  const [newOrderAlert, setNewOrderAlert] = useState<Order | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [search, setSearch] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [showStoreQrModal, setShowStoreQrModal] = useState(false);
  const [toast, setToast] = useState('');
  const [copiedCoupon, setCopiedCoupon] = useState('');
  const catalogRef = useRef<HTMLDivElement>(null);

  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? (JSON.parse(raw) as CartEntry[]) : [];
    } catch {
      return [];
    }
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 2200);
  };

  const role: AppRole =
    route === '/admin' ? 'admin' : route === '/delivery' ? 'delivery' : 'customer';
  const customerTab: 'shop' | 'orders' = route === '/orders' ? 'orders' : 'shop';

  const navigate = (nextPath: RoutePath) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPop = () => setRoute(readRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    (async () => {
      const snap = await loadStorefrontData();
      setCategories(snap.categories);
      setProducts(snap.products);
      setOrders(snap.orders);
      setSettings(snap.settings);
      setCoupons(snap.coupons);
      setMode(snap.mode);

      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', data.session.user.id)
            .maybeSingle();
          if (profile?.role === 'admin') {
            setAdminUnlocked(true);
            setDeliveryUnlocked(true);
          } else if (profile?.role === 'delivery') {
            setDeliveryUnlocked(true);
          }
        }
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToOrdersRealtime(
      (incomingOrder) => {
        setOrders((prev) => {
          if (prev.some((o) => o.id === incomingOrder.id)) return prev;
          return [incomingOrder, ...prev];
        });
        if (route === '/admin') {
          setNewOrderAlert(incomingOrder);
          if (soundEnabledRef.current) {
            playNewOrderChime();
          }
        }
      },
      async () => {
        if (isSupabaseConfigured) {
          setOrders(await loadOrdersFromSupabase());
        } else {
          setOrders(loadLocalOrders());
        }
      }
    );
    return unsubscribe;
  }, [route]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const handleToggleFavorite = (productId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
      saveFavoriteIds(next);
      showToast(exists ? 'Removed from favorites' : 'Saved to favorites ♥');
      return next;
    });
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(SOUND_KEY, next ? '1' : '0');
      return next;
    });
  };

  const handleStaffLogout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    sessionStorage.removeItem(SESSION_ADMIN_KEY);
    sessionStorage.removeItem(SESSION_DELIVERY_KEY);
    setAdminUnlocked(false);
    setDeliveryUnlocked(false);
    navigate('/');
  };

  const handleSetQty = (productId: string, variantId: string, quantity: number) => {
    setCart((prev) => {
      const prod = products.find((p) => p.id === productId);
      const variant = prod?.variants.find((v) => v.id === variantId);

      if (quantity <= 0) {
        return prev.filter((c) => !(c.product_id === productId && c.variant_id === variantId));
      }
      const exists = prev.find((c) => c.product_id === productId && c.variant_id === variantId);
      if (!exists && prod && variant) {
        showToast(`Added ${prod.name_en} (${variant.unit_label})`);
      }
      if (exists) {
        return prev.map((c) =>
          c.product_id === productId && c.variant_id === variantId ? { ...c, quantity } : c
        );
      }
      return [...prev, { product_id: productId, variant_id: variantId, quantity }];
    });
  };

  const handlePlaceOrder = async (input: CreateOrderInput): Promise<Order> => {
    const res = await createOrder(input, products, settings, orders);
    setOrders(res.orders);
    setMyOrderIds(getMyOrderIds());
    return res.order;
  };

  const handleLookupOrder = async (orderNumber: string, phone: string): Promise<Order | null> => {
    const found = await lookupOrderByNumberAndPhone(orderNumber, phone);
    if (found) {
      setMyOrderIds(getMyOrderIds());
      setLookedUpOrders((prev) => (prev.some((o) => o.id === found.id) ? prev : [found, ...prev]));
    }
    return found;
  };

  const handleUpdateOrder = async (
    orderId: string,
    patch: Partial<{ status: OrderStatus; payment_status: PaymentStatus; delivery_agent: string | null }>
  ) => {
    const next = await updateOrder(orderId, patch, orders);
    setOrders(next);
  };

  const handleBulkUpdateVariants = async (
    updates: Array<{ variant_id: string; price_inr: number; mrp_inr: number; in_stock: boolean }>
  ) => {
    const next = await updateBulkVariants(updates, products);
    setProducts(next);
  };

  const handleAddProduct = async (product: Product) => {
    const next = await addProduct(product, products);
    setProducts(next);
  };

  const handleUpdateProduct = async (product: Product) => {
    const next = await updateProduct(product, products);
    setProducts(next);
  };

  const handleDeleteProduct = async (productId: string) => {
    const next = await deleteProduct(productId, products);
    setProducts(next);
  };

  const handleSaveCoupons = (nextCoupons: Coupon[]) => {
    setCoupons(saveCoupons(nextCoupons));
  };

  const handleSaveSettings = async (nextSettings: StoreSettings) => {
    const saved = await saveSettings(nextSettings);
    setSettings(saved);
  };

  const handleResetDemo = () => {
    const snap = resetDemoData();
    setCategories(snap.categories);
    setProducts(snap.products);
    setOrders(snap.orders);
    setSettings(snap.settings);
    setCoupons(snap.coupons);
    setMyOrderIds([]);
    setLookedUpOrders([]);
    setFavorites([]);
    saveFavoriteIds([]);
    setCart([]);
  };

  const handleReorder = (order: Order) => {
    const nextCart: CartEntry[] = [];
    order.items.forEach((item) => {
      const prod = products.find((p) => p.id === item.product_id);
      const variant = prod?.variants.find((v) => v.id === item.variant_id);
      if (prod && variant && prod.is_available && variant.in_stock) {
        nextCart.push({
          product_id: prod.id,
          variant_id: variant.id,
          quantity: item.quantity,
        });
      }
    });
    if (nextCart.length > 0) {
      setCart(nextCart);
      navigate('/');
      setCartOpen(true);
    }
  };

  const scrollToCatalog = (cat?: string, filter?: QuickFilter) => {
    if (cat !== undefined) setSelectedCategory(cat);
    if (filter !== undefined) setQuickFilter(filter);
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyCoupon = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCoupon(code);
    showToast(`Coupon ${code} copied!`);
    setTimeout(() => setCopiedCoupon(''), 1800);
  };

  const customerVisibleOrders = useMemo(() => {
    const merged = new Map<string, Order>();
    orders.forEach((o) => {
      if (myOrderIds.includes(o.id)) merged.set(o.id, o);
    });
    lookedUpOrders.forEach((o) => {
      if (!merged.has(o.id)) merged.set(o.id, o);
    });
    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [orders, myOrderIds, lookedUpOrders]);

  const lastOrder = customerVisibleOrders[0] ?? null;
  const activeCoupons = useMemo(() => coupons.filter((c) => c.is_active), [coupons]);
  const featuredProducts = useMemo(
    () => products.filter((p) => p.is_featured && p.is_available),
    [products]
  );

  const cartStats = useMemo(() => {
    let count = 0;
    let total = 0;
    cart.forEach((c) => {
      const prod = products.find((p) => p.id === c.product_id);
      const variant = prod?.variants.find((v) => v.id === c.variant_id);
      if (variant) {
        count += c.quantity;
        total += variant.price_inr * c.quantity;
      }
    });
    return { count, total };
  }, [cart, products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const catOk = selectedCategory === 'all' || p.category_id === selectedCategory;
      const searchOk =
        !q || p.name_en.toLowerCase().includes(q) || p.name_te.toLowerCase().includes(q);
      const quickOk =
        quickFilter === 'all'
          ? true
          : quickFilter === 'favorites'
          ? favorites.includes(p.id)
          : quickFilter === 'deals'
          ? getMaxDiscountPct(p) >= 22 || Boolean(p.tag)
          : (getMinVariant(p)?.price_inr ?? 999) <= 30;
      return catOk && searchOk && quickOk;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') {
        return (getMinVariant(a)?.price_inr ?? 0) - (getMinVariant(b)?.price_inr ?? 0);
      }
      if (sortBy === 'price_desc') {
        return (getMinVariant(b)?.price_inr ?? 0) - (getMinVariant(a)?.price_inr ?? 0);
      }
      if (sortBy === 'discount') {
        return getMaxDiscountPct(b) - getMaxDiscountPct(a);
      }
      return Number(b.is_featured) - Number(a.is_featured);
    });
  }, [products, selectedCategory, search, quickFilter, favorites, sortBy]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <div className="text-center">
          <div className="mb-2 text-4xl animate-bounce">🥬</div>
          <p className="text-sm font-bold text-market-800">Loading Mana Rythu Fresh...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      {/* Live Toast */}
      {toast && (
        <div className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full bg-stone-900 px-4 py-2 text-xs font-bold text-white shadow-xl no-print">
          {toast}
        </div>
      )}

      <Navbar
        settings={settings}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'te' : 'en'))}
        role={role}
        onNavigate={navigate}
        cartCount={cartStats.count}
        onOpenCart={() => setCartOpen(true)}
        customerTab={customerTab}
        mode={mode}
        isStaffAuthenticated={route === '/admin' ? adminUnlocked : deliveryUnlocked}
        onStaffLogout={handleStaffLogout}
      />

      <main className="flex-1 pb-28 sm:pb-16">
        {route === '/admin' ? (
          adminUnlocked ? (
            <AdminDashboard
              categories={categories}
              products={products}
              orders={orders}
              coupons={coupons}
              settings={settings}
              onUpdateOrder={handleUpdateOrder}
              onBulkUpdateVariants={handleBulkUpdateVariants}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onSaveCoupons={handleSaveCoupons}
              onSaveSettings={handleSaveSettings}
              onResetDemo={handleResetDemo}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              newOrderAlert={newOrderAlert}
              onDismissAlert={() => setNewOrderAlert(null)}
            />
          ) : (
            <StaffLogin
              area="admin"
              storeName={settings.store_name_en}
              expectedPin={settings.admin_pin || '1234'}
              onSuccess={async () => {
                sessionStorage.setItem(SESSION_ADMIN_KEY, '1');
                setAdminUnlocked(true);
                if (isSupabaseConfigured) {
                  setOrders(await loadOrdersFromSupabase());
                }
              }}
              onBackToStore={() => navigate('/')}
            />
          )
        ) : route === '/delivery' ? (
          deliveryUnlocked ? (
            <DeliveryView
              orders={orders}
              settings={settings}
              onUpdateOrder={handleUpdateOrder}
            />
          ) : (
            <StaffLogin
              area="delivery"
              storeName={settings.store_name_en}
              expectedPin={settings.delivery_pin || '5678'}
              onSuccess={async () => {
                sessionStorage.setItem(SESSION_DELIVERY_KEY, '1');
                setDeliveryUnlocked(true);
                if (isSupabaseConfigured) {
                  setOrders(await loadOrdersFromSupabase());
                }
              }}
              onBackToStore={() => navigate('/')}
            />
          )
        ) : route === '/orders' ? (
          <MyOrdersView
            orders={customerVisibleOrders}
            settings={settings}
            lang={lang}
            onReorder={handleReorder}
            onLookupOrder={handleLookupOrder}
            onBackToShop={() => navigate('/')}
          />
        ) : (
          <div className="mx-auto max-w-6xl px-3 pt-4 sm:px-4">
            {/* Upgraded Hero Banner */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-market-900 via-market-800 to-emerald-700 p-5 text-white shadow-soft sm:p-8">
              <div className="relative z-10 max-w-xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-amber-200 backdrop-blur-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                  {lang === 'en'
                    ? 'Fresh from Karimnagar Rythu Bazar'
                    : 'కరీంనగర్ రైతు బజార్ నుండి నేరుగా తాజాగా'}
                </span>
                <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                  {lang === 'en'
                    ? 'Fresh vegetables, delivered straight to your home.'
                    : 'తాజా కూరగాయలు, నేరుగా మీ ఇంటి వద్దకే.'}
                </h1>
                <p className="mt-2 text-sm text-emerald-100/95 sm:text-base">
                  {lang === 'en'
                    ? settings.tagline
                    : 'తక్కువ ధరలు, జీరో ప్లాట్‌ఫారమ్ ఫీజు, క్యాష్ ఆన్ డెలివరీ & UPI QR సదుపాయం.'}
                </p>

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => scrollToCatalog('all', 'deals')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-stone-900 shadow-sm transition hover:bg-amber-300"
                  >
                    <Flame className="h-4 w-4" />
                    {lang === 'en' ? "Today's Best Deals" : 'నేటి ఆఫర్లు'}
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog('combos', 'all')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white backdrop-blur-sm transition hover:bg-white/25"
                  >
                    🧺 {lang === 'en' ? 'Shop Combo Kits' : 'కాంబో ప్యాక్స్'}
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-black/15 px-2.5 py-1.5">
                    <Truck className="h-3.5 w-3.5 text-amber-300" />
                    Free above {formatINR(settings.free_delivery_above)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-black/15 px-2.5 py-1.5">
                    <BadgeIndianRupee className="h-3.5 w-3.5 text-amber-300" />
                    ₹0 Platform Fee
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-black/15 px-2.5 py-1.5">
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                    {settings.serviceable_areas.length}+ Karimnagar Areas
                  </span>
                </div>
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-8 -right-4 hidden text-[165px] leading-none opacity-20 md:block"
              >
                🧺
              </div>
            </section>

            {/* Live Coupons Strip */}
            {activeCoupons.length > 0 && (
              <section className="no-scrollbar mt-4 flex gap-2.5 overflow-x-auto pb-1">
                {activeCoupons.map((cpn) => (
                  <button
                    key={cpn.id}
                    type="button"
                    onClick={() => handleCopyCoupon(cpn.code)}
                    className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-dashed border-market-300 bg-white px-3.5 py-2.5 text-left shadow-card transition hover:border-market-500 hover:bg-market-50/50"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-market-100 text-market-800">
                      {copiedCoupon === cpn.code ? (
                        <Check className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <Tag className="h-4 w-4" />
                      )}
                    </span>
                    <div className="leading-tight">
                      <div className="text-xs font-extrabold text-market-900">
                        Use <span className="underline decoration-dotted">{cpn.code}</span>
                      </div>
                      <div className="text-[11px] font-medium text-stone-500">{cpn.title}</div>
                    </div>
                  </button>
                ))}
              </section>
            )}

            {/* Quick Repeat Last Order Strip */}
            {lastOrder && (
              <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">🔁</span>
                  <div>
                    <div className="text-xs font-extrabold text-amber-950">
                      Repeat your last order (#{lastOrder.order_number})
                    </div>
                    <div className="text-[11px] font-medium text-amber-800">
                      {lastOrder.items.slice(0, 3).map((i) => i.product_name_snapshot).join(', ')}
                      {lastOrder.items.length > 3 ? ` +${lastOrder.items.length - 3} more` : ''} •{' '}
                      {formatINR(lastOrder.total_amount)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleReorder(lastOrder)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-amber-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reorder Now
                </button>
              </section>
            )}

            {/* Visual Category Icon Tiles */}
            <section className="mt-5">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-stone-900">
                  {lang === 'en' ? 'Shop by Category' : 'వర్గాలు'}
                </h2>
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="text-xs font-bold text-market-700 hover:underline"
                  >
                    Show All
                  </button>
                )}
              </div>
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setQuickFilter('all');
                  }}
                  className={`flex w-20 shrink-0 flex-col items-center gap-1.5 rounded-2xl border p-2.5 transition ${
                    selectedCategory === 'all' && quickFilter === 'all'
                      ? 'border-market-600 bg-market-50 shadow-sm'
                      : 'border-stone-200 bg-white hover:border-market-300'
                  }`}
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-market-100 text-2xl">
                    🛒
                  </span>
                  <span className="line-clamp-1 text-[11px] font-bold text-stone-800">
                    {lang === 'en' ? 'All' : 'అన్నీ'}
                  </span>
                </button>
                {categories
                  .filter((c) => c.is_active)
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => scrollToCatalog(cat.id)}
                      className={`flex w-24 shrink-0 flex-col items-center gap-1.5 rounded-2xl border p-2.5 transition ${
                        selectedCategory === cat.id
                          ? 'border-market-600 bg-market-50 shadow-sm'
                          : 'border-stone-200 bg-white hover:border-market-300'
                      }`}
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-50 text-2xl">
                        {cat.emoji}
                      </span>
                      <span className="line-clamp-1 text-[11px] font-bold text-stone-800">
                        {lang === 'en' ? cat.name_en.split(' ')[0] : cat.name_te}
                      </span>
                    </button>
                  ))}
              </div>
            </section>

            {/* Featured / Today's Fresh Picks Carousel */}
            {!search && selectedCategory === 'all' && quickFilter === 'all' && featuredProducts.length > 0 && (
              <section className="mt-6">
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Flame className="h-4 w-4 text-amber-600" />
                    <h2 className="text-base font-extrabold text-stone-900">
                      {lang === 'en' ? "Today's Fresh Picks" : 'నేటి తాజా ఎంపికలు'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToCatalog('all', 'deals')}
                    className="text-xs font-bold text-market-700 hover:underline"
                  >
                    See deals →
                  </button>
                </div>
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
                  {featuredProducts.map((product) => (
                    <div key={`feat-${product.id}`} className="w-[170px] shrink-0 sm:w-[195px]">
                      <ProductCard
                        product={product}
                        lang={lang}
                        cart={cart}
                        onSetQty={handleSetQty}
                        storeOpen={settings.is_store_open}
                        isFavorite={favorites.includes(product.id)}
                        onToggleFavorite={handleToggleFavorite}
                        onQuickView={setQuickViewProduct}
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Sticky Search + Quick Filter + Sort Bar */}
            <div
              ref={catalogRef}
              className="sticky top-[88px] z-20 -mx-3 mt-4 scroll-mt-24 bg-cream/95 px-3 py-3 backdrop-blur-sm sm:mx-0 sm:px-0"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      lang === 'en'
                        ? 'Search tomato, palak, టమాట, గోంగూర...'
                        : 'టమాట, ఉల్లిపాయలు, ఆకుకూరలు వెతకండి...'
                    }
                    className="w-full rounded-2xl border border-stone-200 bg-white py-2.5 pl-10 pr-10 text-sm font-medium shadow-card outline-none transition placeholder:text-stone-400 focus:border-market-600 focus:ring-2 focus:ring-market-100"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="relative inline-flex items-center">
                  <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-stone-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-8 pr-3 text-xs font-bold text-stone-700 shadow-card outline-none focus:border-market-600 sm:w-auto"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="price_asc">Price: Low → High</option>
                    <option value="price_desc">Price: High → Low</option>
                    <option value="discount">Biggest Discount</option>
                  </select>
                </div>
              </div>

              {/* Quick filter chips */}
              <div className="no-scrollbar mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'all', label: lang === 'en' ? 'All Fresh' : 'అన్నీ' },
                    {
                      id: 'favorites',
                      label: `${lang === 'en' ? 'Favorites' : 'ఇష్టమైనవి'}${favorites.length > 0 ? ` (${favorites.length})` : ''}`,
                      icon: Heart,
                    },
                    { id: 'deals', label: lang === 'en' ? 'Best Deals' : 'ఆఫర్లు', icon: Flame },
                    { id: 'under30', label: 'Under ₹30' },
                  ] as Array<{ id: QuickFilter; label: string; icon?: typeof Heart }>
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setQuickFilter(id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      quickFilter === id
                        ? 'bg-market-800 text-white shadow-sm'
                        : 'border border-stone-200 bg-white text-stone-700 hover:border-market-300'
                    }`}
                  >
                    {Icon && (
                      <Icon
                        className={`h-3.5 w-3.5 ${
                          id === 'favorites' && quickFilter !== id ? 'text-rose-500' : ''
                        }`}
                      />
                    )}
                    {label}
                  </button>
                ))}
                <span className="ml-auto hidden shrink-0 text-xs font-semibold text-stone-500 sm:inline">
                  {filteredProducts.length} items
                </span>
              </div>
            </div>

            {/* Product Grid */}
            <section className="mt-2">
              {filteredProducts.length === 0 ? (
                <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center">
                  <div className="mb-2 text-4xl">
                    {quickFilter === 'favorites' ? '🤍' : '🔍'}
                  </div>
                  <p className="text-sm font-bold text-stone-800">
                    {quickFilter === 'favorites'
                      ? 'Tap the heart on any vegetable to save your weekly favorites!'
                      : `No vegetables found matching your filter.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSelectedCategory('all');
                      setQuickFilter('all');
                    }}
                    className="mt-3 rounded-xl bg-market-800 px-4 py-2 text-xs font-bold text-white"
                  >
                    Show All Vegetables
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      lang={lang}
                      cart={cart}
                      onSetQty={handleSetQty}
                      storeOpen={settings.is_store_open}
                      isFavorite={favorites.includes(product.id)}
                      onToggleFavorite={handleToggleFavorite}
                      onQuickView={setQuickViewProduct}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Trust / WhatsApp Help Card */}
            <section className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
              <div>
                <h2 className="text-sm font-extrabold text-stone-900">
                  {lang === 'en'
                    ? 'Need help or prefer ordering on WhatsApp?'
                    : 'సహాయం కావాలా? వాట్సాప్‌లో ఆర్డర్ చేయాలనుకుంటున్నారా?'}
                </h2>
                <p className="text-xs text-stone-500">
                  Serving {settings.serviceable_areas.slice(0, 6).join(', ')} & nearby Karimnagar areas.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowStoreQrModal(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-market-300 bg-market-50 px-4 py-2.5 text-xs font-extrabold text-market-800 hover:bg-market-100"
                >
                  <QrCode className="h-4 w-4" />
                  Share App QR
                </button>
                <a
                  href={buildWhatsAppUrl(
                    settings.whatsapp_number,
                    `Namaskaram ${settings.store_name_en}! I want to order fresh vegetables today.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#1ebe5d]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp
                </a>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Footer with subtle staff links */}
      <footer className="border-t border-stone-200/80 bg-white px-4 py-4 pb-20 text-center text-[11px] text-stone-500 sm:pb-4 no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <span>
            © {new Date().getFullYear()} {settings.store_name_en}, Karimnagar • Telangana
          </span>
          <div className="inline-flex items-center gap-3 font-semibold">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-1 text-stone-500 hover:text-market-800"
            >
              <Lock className="h-3 w-3" /> Admin
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => navigate('/delivery')}
              className="text-stone-500 hover:text-market-800"
            >
              Delivery Portal
            </button>
          </div>
        </div>
      </footer>

      {/* Sticky mobile cart bar (floats above bottom nav) */}
      {role === 'customer' && cartStats.count > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-16 z-30 px-3 sm:bottom-4 no-print">
          <div className="mx-auto max-w-md">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl bg-market-800 px-4 py-3 text-white shadow-xl shadow-market-900/25 transition hover:bg-market-700 active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div className="text-left leading-tight">
                  <div className="text-xs font-bold text-emerald-100">
                    {cartStats.count} item{cartStats.count > 1 ? 's' : ''} in basket
                  </div>
                  <div className="text-sm font-extrabold">{formatINR(cartStats.total)}</div>
                </div>
              </div>
              <span className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-stone-900">
                View Cart →
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      {role === 'customer' && (
        <MobileBottomNav
          lang={lang}
          activeTab={
            route === '/orders' ? 'orders' : quickFilter === 'deals' ? 'deals' : 'home'
          }
          cartCount={cartStats.count}
          onGoHome={() => {
            navigate('/');
            setSelectedCategory('all');
            setQuickFilter('all');
          }}
          onGoDeals={() => {
            if (route !== '/') navigate('/');
            setTimeout(() => scrollToCatalog('all', 'deals'), 50);
          }}
          onGoOrders={() => navigate('/orders')}
          onOpenCart={() => setCartOpen(true)}
        />
      )}

      {/* Product Quick-View Modal */}
      <ProductQuickView
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        lang={lang}
        cart={cart}
        onSetQty={handleSetQty}
        isFavorite={quickViewProduct ? favorites.includes(quickViewProduct.id) : false}
        onToggleFavorite={handleToggleFavorite}
        storeOpen={settings.is_store_open}
      />

      {/* Share Store App QR Modal */}
      {showStoreQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => setShowStoreQrModal(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-base font-extrabold text-stone-900">{settings.store_name_en}</h3>
            <p className="text-xs font-medium text-market-700">Scan to open this app directly</p>
            <div className="mx-auto my-4 inline-block rounded-2xl border-4 border-market-800 bg-white p-3">
              <QRCodeCanvas
                value={typeof window !== 'undefined' ? window.location.origin : 'https://mana-rythu-fresh.ameerkhan20241a0497.workers.dev'}
                size={180}
                level="H"
                includeMargin={false}
              />
            </div>
            <p className="break-all text-[11px] font-semibold text-stone-500">
              {typeof window !== 'undefined' ? window.location.origin : 'https://mana-rythu-fresh.ameerkhan20241a0497.workers.dev'}
            </p>
          </div>
        </div>
      )}

      {/* Cart & Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        products={products}
        coupons={coupons}
        settings={settings}
        lang={lang}
        onSetQty={handleSetQty}
        onClearCart={() => setCart([])}
        onPlaceOrder={handlePlaceOrder}
        onViewOrders={() => navigate('/orders')}
      />
    </div>
  );
}
