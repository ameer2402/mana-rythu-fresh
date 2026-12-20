import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  IndianRupee,
  ShoppingBasket,
  PlusCircle,
  Settings,
  MessageCircle,
  Printer,
  Check,
  Search,
  Copy,
  RotateCcw,
  Trash2,
  X,
  Phone,
  MapPin,
  Bell,
  BellOff,
  BarChart3,
  Download,
  Tag,
  Pencil,
  QrCode,
  UserPlus,
} from 'lucide-react';
import { playNewOrderChime } from '../utils/sound';
import { StoreQrPanel } from './StoreQrPanel';
import {
  Category,
  Coupon,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  StoreSettings,
} from '../types';
import {
  buildDailyPriceListWhatsApp,
  buildStatusWhatsAppMessage,
  buildWhatsAppUrl,
  exportOrdersToCsv,
  formatINR,
  formatTimeAgo,
  STATUS_META,
} from '../utils/format';

interface AdminDashboardProps {
  categories: Category[];
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  settings: StoreSettings;
  onUpdateOrder: (
    orderId: string,
    patch: Partial<{ status: OrderStatus; payment_status: PaymentStatus; delivery_agent: string | null }>
  ) => void;
  onBulkUpdateVariants: (
    updates: Array<{ variant_id: string; price_inr: number; mrp_inr: number; in_stock: boolean }>
  ) => void;
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onSaveCoupons: (coupons: Coupon[]) => void;
  onSaveSettings: (settings: StoreSettings) => void;
  onResetDemo: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  newOrderAlert: Order | null;
  onDismissAlert: () => void;
}

type AdminTab = 'orders' | 'prices' | 'procurement' | 'analytics' | 'coupons' | 'products' | 'qr' | 'settings';

export function AdminDashboard({
  categories,
  products,
  orders,
  coupons,
  settings,
  onUpdateOrder,
  onBulkUpdateVariants,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onSaveCoupons,
  onSaveSettings,
  onResetDemo,
  soundEnabled,
  onToggleSound,
  newOrderAlert,
  onDismissAlert,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('orders');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [priceSearch, setPriceSearch] = useState('');
  const [draftVariants, setDraftVariants] = useState<
    Record<string, { price_inr: number; mrp_inr: number; in_stock: boolean }>
  >({});
  const [savedToast, setSavedToast] = useState('');
  const [printOrder, setPrintOrder] = useState<Order | null>(null);

  // Add Product form state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newNameEn, setNewNameEn] = useState('');
  const [newNameTe, setNewNameTe] = useState('');
  const [newEmoji, setNewEmoji] = useState('🥦');
  const [newCategoryId, setNewCategoryId] = useState(categories[0]?.id ?? 'daily');
  const [newUnit, setNewUnit] = useState('500g');
  const [newPrice, setNewPrice] = useState('30');
  const [newMrp, setNewMrp] = useState('38');

  // Edit Product state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Coupon form state
  const [cpnCode, setCpnCode] = useState('');
  const [cpnTitle, setCpnTitle] = useState('');
  const [cpnType, setCpnType] = useState<'flat' | 'free_delivery'>('flat');
  const [cpnValue, setCpnValue] = useState('30');
  const [cpnMin, setCpnMin] = useState('199');

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentPhone, setNewAgentPhone] = useState('');
  const [newAreaName, setNewAreaName] = useState('');

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(''), 2500);
  };

  // KPI metrics
  const kpis = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const revenue = activeOrders.reduce((s, o) => s + o.total_amount, 0);
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const outOfStockCount = products.reduce(
      (sum, p) => sum + p.variants.filter((v) => !v.in_stock).length,
      0
    );
    return {
      totalOrders: orders.length,
      pendingCount,
      revenue,
      outOfStockCount,
    };
  }, [orders, products]);

  const filteredOrders = useMemo(
    () => (statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter)),
    [orders, statusFilter]
  );

  // Analytics aggregation
  const analytics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled');
    const byArea = new Map<string, { area: string; count: number; revenue: number }>();
    const byItem = new Map<string, { name: string; emoji: string; qty: number; revenue: number }>();
    let codCount = 0;
    let upiCount = 0;
    let codRev = 0;
    let upiRev = 0;

    valid.forEach((o) => {
      const area = o.address_snapshot.area || 'Other';
      const prevArea = byArea.get(area) ?? { area, count: 0, revenue: 0 };
      prevArea.count += 1;
      prevArea.revenue += o.total_amount;
      byArea.set(area, prevArea);

      if (o.payment_method === 'cod') {
        codCount += 1;
        codRev += o.total_amount;
      } else {
        upiCount += 1;
        upiRev += o.total_amount;
      }

      o.items.forEach((it) => {
        const key = it.product_name_snapshot;
        const prevItem = byItem.get(key) ?? {
          name: it.product_name_snapshot,
          emoji: it.emoji_snapshot,
          qty: 0,
          revenue: 0,
        };
        prevItem.qty += it.quantity;
        prevItem.revenue += it.line_total;
        byItem.set(key, prevItem);
      });
    });

    const areas = Array.from(byArea.values()).sort((a, b) => b.revenue - a.revenue);
    const topItems = Array.from(byItem.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
    const maxAreaRev = Math.max(1, ...areas.map((a) => a.revenue));
    const maxItemRev = Math.max(1, ...topItems.map((i) => i.revenue));
    const avgOrder = valid.length > 0 ? valid.reduce((s, o) => s + o.total_amount, 0) / valid.length : 0;

    return { areas, topItems, maxAreaRev, maxItemRev, codCount, upiCount, codRev, upiRev, avgOrder };
  }, [orders]);

  const handleAddCoupon = (e: FormEvent) => {
    e.preventDefault();
    const code = cpnCode.trim().toUpperCase();
    if (!code) return;
    const next: Coupon = {
      id: `cpn-${Date.now()}`,
      code,
      title:
        cpnTitle.trim() ||
        (cpnType === 'free_delivery'
          ? `Free delivery on orders ₹${cpnMin}+`
          : `Flat ₹${cpnValue} off on orders ₹${cpnMin}+`),
      type: cpnType,
      value: cpnType === 'free_delivery' ? 0 : Math.max(1, Number(cpnValue) || 10),
      min_order: Math.max(0, Number(cpnMin) || 0),
      is_active: true,
    };
    onSaveCoupons([next, ...coupons]);
    setCpnCode('');
    setCpnTitle('');
    showToast(`Coupon ${code} created!`);
  };

  const handleToggleCoupon = (id: string) => {
    onSaveCoupons(coupons.map((c) => (c.id === id ? { ...c, is_active: !c.is_active } : c)));
  };

  const handleDeleteCoupon = (id: string) => {
    onSaveCoupons(coupons.filter((c) => c.id !== id));
    showToast('Coupon deleted.');
  };

  // Morning Mandi Procurement aggregation across pending + confirmed + packed orders
  const procurementList = useMemo(() => {
    const map = new Map<
      string,
      { name: string; nameTe: string; emoji: string; unit: string; totalQty: number; ordersCount: number }
    >();
    orders
      .filter((o) => ['pending', 'confirmed', 'packed'].includes(o.status))
      .forEach((order) => {
        order.items.forEach((item) => {
          const key = `${item.product_id}__${item.unit_label_snapshot}`;
          const prev = map.get(key);
          if (prev) {
            prev.totalQty += item.quantity;
            prev.ordersCount += 1;
          } else {
            map.set(key, {
              name: item.product_name_snapshot,
              nameTe: item.product_name_te_snapshot,
              emoji: item.emoji_snapshot,
              unit: item.unit_label_snapshot,
              totalQty: item.quantity,
              ordersCount: 1,
            });
          }
        });
      });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [orders]);

  const procurementText = useMemo(() => {
    const header = `🧺 *${settings.store_name_en} — Mandi Buy List*\nDate: ${new Date().toLocaleDateString('en-IN')}\n`;
    const lines = procurementList.map(
      (item) => `• ${item.name}${item.nameTe ? ` (${item.nameTe})` : ''} — ${item.totalQty} × ${item.unit}`
    );
    return [header, ...lines].join('\n');
  }, [procurementList, settings.store_name_en]);

  const dirtyCount = Object.keys(draftVariants).length;

  const getDraft = (v: Product['variants'][number]) =>
    draftVariants[v.id] ?? { price_inr: v.price_inr, mrp_inr: v.mrp_inr, in_stock: v.in_stock };

  const patchDraft = (
    v: Product['variants'][number],
    patch: Partial<{ price_inr: number; mrp_inr: number; in_stock: boolean }>
  ) => {
    const current = getDraft(v);
    setDraftVariants((prev) => ({ ...prev, [v.id]: { ...current, ...patch } }));
  };

  const handleSaveBulkPrices = () => {
    const updates = Object.entries(draftVariants).map(([variant_id, data]) => ({
      variant_id,
      price_inr: Math.max(0, Number(data.price_inr) || 0),
      mrp_inr: Math.max(0, Number(data.mrp_inr) || 0),
      in_stock: data.in_stock,
    }));
    if (updates.length === 0) return;
    onBulkUpdateVariants(updates);
    setDraftVariants({});
    showToast(`Saved ${updates.length} price/stock updates!`);
  };

  const handleAddProduct = (e: FormEvent) => {
    e.preventDefault();
    if (!newNameEn.trim()) return;
    const id = `prod-${Date.now()}`;
    const price = Math.max(1, Number(newPrice) || 20);
    const mrp = Math.max(price, Number(newMrp) || price);
    const newProd: Product = {
      id,
      category_id: newCategoryId,
      name_en: newNameEn.trim(),
      name_te: newNameTe.trim(),
      emoji: newEmoji || '🥬',
      bg_tint: '#f0fdf4',
      is_available: true,
      is_featured: false,
      variants: [
        {
          id: `${id}-v1`,
          product_id: id,
          unit_label: newUnit.trim() || '500g',
          weight_grams: 500,
          price_inr: price,
          mrp_inr: mrp,
          in_stock: true,
        },
      ],
    };
    onAddProduct(newProd);
    setNewNameEn('');
    setNewNameTe('');
    setShowAddProduct(false);
    showToast(`Added "${newProd.name_en}" to store!`);
  };

  const handleDeleteProduct = (id: string) => {
    onDeleteProduct(id);
    showToast('Product removed.');
  };

  const handleSaveSettingsSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveSettings(settingsDraft);
    showToast('Store settings saved!');
  };

  const filteredProductsForPrices = products.filter((p) => {
    const q = priceSearch.trim().toLowerCase();
    if (!q) return true;
    return p.name_en.toLowerCase().includes(q) || p.name_te.toLowerCase().includes(q);
  });

  return (
    <section className="mx-auto max-w-6xl px-3 py-5 sm:px-4">
      {/* Toast */}
      {savedToast && (
        <div className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white shadow-lg">
          <Check className="h-4 w-4 text-emerald-400" />
          {savedToast}
        </div>
      )}

      {/* Live New Order Banner */}
      {newOrderAlert && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white">
              <Bell className="h-4 w-4 animate-bounce" />
            </span>
            <div>
              <div className="text-sm font-extrabold text-amber-950">
                New Order #{newOrderAlert.order_number} — {formatINR(newOrderAlert.total_amount)}
              </div>
              <div className="text-xs font-medium text-amber-800">
                {newOrderAlert.customer_name} • {newOrderAlert.address_snapshot.area} ({newOrderAlert.payment_method.toUpperCase()})
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('orders');
                setStatusFilter('pending');
                onDismissAlert();
              }}
              className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
            >
              View Order
            </button>
            <button
              type="button"
              onClick={onDismissAlert}
              className="rounded-lg p-1.5 text-amber-700 hover:bg-amber-100"
              aria-label="Dismiss alert"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header & KPI strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-stone-900 sm:text-2xl">
            Shopkeeper Admin Dashboard
          </h1>
          <p className="text-xs text-stone-500">
            Manage incoming orders, update daily morning mandi prices, and view buy lists.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onToggleSound();
              if (!soundEnabled) playNewOrderChime();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              soundEnabled
                ? 'border-market-300 bg-market-50 text-market-800'
                : 'border-stone-200 bg-white text-stone-600'
            }`}
            title="Toggle new order bell sound"
          >
            {soundEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
            {soundEnabled ? 'Bell On' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={() => playNewOrderChime()}
            className="rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-bold text-stone-600 hover:bg-stone-50"
            title="Test order chime"
          >
            Test Bell
          </button>
          <button
            type="button"
            onClick={() => {
              const next = { ...settings, is_store_open: !settings.is_store_open };
              onSaveSettings(next);
              setSettingsDraft(next);
              showToast(next.is_store_open ? 'Store is now OPEN' : 'Store is now CLOSED');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold shadow-sm transition ${
              settings.is_store_open
                ? 'bg-emerald-700 text-white hover:bg-emerald-600'
                : 'bg-rose-600 text-white hover:bg-rose-500'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-white" />
            {settings.is_store_open ? 'Store OPEN' : 'Store CLOSED'}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-card">
          <div className="text-xs font-semibold text-stone-500">Total Orders</div>
          <div className="mt-1 text-2xl font-extrabold text-stone-900">{kpis.totalOrders}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 shadow-card">
          <div className="text-xs font-semibold text-amber-700">Pending Accept</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-900">{kpis.pendingCount}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 shadow-card">
          <div className="text-xs font-semibold text-emerald-700">Order Revenue</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-900">
            {formatINR(kpis.revenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-card">
          <div className="text-xs font-semibold text-stone-500">Out of Stock Packs</div>
          <div className="mt-1 text-2xl font-extrabold text-stone-900">{kpis.outOfStockCount}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar mb-5 flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'orders', label: `Orders (${orders.length})`, icon: ClipboardList },
            { id: 'prices', label: "Today's Price Sheet", icon: IndianRupee },
            { id: 'procurement', label: 'Mandi Buy List', icon: ShoppingBasket },
            { id: 'analytics', label: 'Analytics', icon: BarChart3 },
            { id: 'coupons', label: `Coupons (${coupons.length})`, icon: Tag },
            { id: 'products', label: 'Products', icon: PlusCircle },
            { id: 'qr', label: 'Store QR', icon: QrCode },
            { id: 'settings', label: 'Settings', icon: Settings },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === id
                ? 'bg-market-800 text-white shadow-sm'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {(['all', 'pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered', 'cancelled'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    statusFilter === st
                      ? 'border-market-600 bg-market-50 text-market-800'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {st === 'all' ? 'All' : STATUS_META[st].label}
                </button>
              )
            )}
          </div>

          <div className="space-y-3">
            {filteredOrders.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
                No orders in this status.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const meta = STATUS_META[order.status];
                return (
                  <article
                    key={order.id}
                    className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold text-stone-900">
                            #{order.order_number}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.bg} ${meta.color}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-xs text-stone-400">
                            {formatTimeAgo(order.created_at)}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-stone-800">
                          {order.customer_name}{' '}
                          <a
                            href={`tel:${order.customer_phone}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-market-700 hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {order.customer_phone}
                          </a>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-stone-500">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span>
                            {order.address_snapshot.house_no}, {order.address_snapshot.area} (
                            {order.address_snapshot.pincode}) • {order.delivery_slot}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-extrabold text-stone-900">
                          {formatINR(order.total_amount)}
                        </div>
                        <div className="text-[11px] font-bold uppercase text-stone-500">
                          {order.payment_method === 'cod' ? 'COD' : `UPI ${order.upi_ref ? `(${order.upi_ref})` : ''}`}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateOrder(order.id, {
                              payment_status: order.payment_status === 'paid' ? 'unpaid' : 'paid',
                            })
                          }
                          className={`mt-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            order.payment_status === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {order.payment_status === 'paid' ? 'PAID ✓' : 'Mark Paid'}
                        </button>
                      </div>
                    </div>

                    <div className="my-3 flex flex-wrap gap-1.5 text-xs">
                      {order.items.map((it) => (
                        <span
                          key={it.id}
                          className="rounded-lg bg-stone-100 px-2 py-1 font-medium text-stone-700"
                        >
                          {it.emoji_snapshot} {it.product_name_snapshot} ({it.unit_label_snapshot}) ×{' '}
                          <strong>{it.quantity}</strong>
                        </span>
                      ))}
                    </div>

                    {order.notes && (
                      <div className="mb-3 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                        Note: {order.notes}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {meta.next && (
                        <button
                          type="button"
                          onClick={() => onUpdateOrder(order.id, { status: meta.next })}
                          className="rounded-xl bg-market-800 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-market-700"
                        >
                          {meta.nextLabel} →
                        </button>
                      )}

                      <select
                        value={order.delivery_agent ?? ''}
                        onChange={(e) =>
                          onUpdateOrder(order.id, {
                            delivery_agent: e.target.value || null,
                          })
                        }
                        className="rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-semibold text-stone-700 outline-none focus:border-market-600"
                      >
                        <option value="">Assign Delivery Boy</option>
                        {settings.delivery_agents.map((ag) => (
                          <option key={ag.id} value={ag.name}>
                            {ag.name} ({ag.phone})
                          </option>
                        ))}
                      </select>

                      <a
                        href={buildWhatsAppUrl(
                          order.customer_phone,
                          buildStatusWhatsAppMessage(order, settings)
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[#25D366] bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>

                      <button
                        type="button"
                        onClick={() => setPrintOrder(order)}
                        className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Bill
                      </button>

                      {order.status !== 'cancelled' && order.status !== 'delivered' && (
                        <button
                          type="button"
                          onClick={() => onUpdateOrder(order.id, { status: 'cancelled' })}
                          className="ml-auto text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* BULK MORNING PRICE SHEET TAB */}
      {tab === 'prices' && (
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-stone-900">
                Daily Morning Price & Stock Sheet
              </h2>
              <p className="text-xs text-stone-500">
                Update today's mandi prices in seconds and tap Save All.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
                <input
                  type="text"
                  value={priceSearch}
                  onChange={(e) => setPriceSearch(e.target.value)}
                  placeholder="Filter veg..."
                  className="rounded-xl border border-stone-200 py-2 pl-8 pr-3 text-xs outline-none focus:border-market-600"
                />
              </div>
              <button
                type="button"
                disabled={dirtyCount === 0}
                onClick={handleSaveBulkPrices}
                className="rounded-xl bg-market-800 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-market-700 disabled:bg-stone-300"
              >
                Save Changes {dirtyCount > 0 ? `(${dirtyCount})` : ''}
              </button>
              <a
                href={buildWhatsAppUrl(
                  settings.whatsapp_number,
                  buildDailyPriceListWhatsApp(products, settings)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white hover:bg-[#1ebe5d]"
                title="Share today's fresh rates on WhatsApp"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Share Rates
              </a>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500">
                  <th className="py-2 pr-3 font-bold">Item</th>
                  <th className="px-2 py-2 font-bold">Pack</th>
                  <th className="px-2 py-2 font-bold">Selling ₹</th>
                  <th className="px-2 py-2 font-bold">MRP ₹</th>
                  <th className="px-2 py-2 text-right font-bold">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredProductsForPrices.flatMap((product) =>
                  product.variants.map((variant) => {
                    const draft = getDraft(variant);
                    const isDirty = Boolean(draftVariants[variant.id]);
                    return (
                      <tr key={variant.id} className={isDirty ? 'bg-amber-50/50' : ''}>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{product.emoji}</span>
                            <div>
                              <div className="font-bold text-stone-900">{product.name_en}</div>
                              <div className="text-[11px] text-stone-500">{product.name_te}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 font-semibold text-stone-700">
                          {variant.unit_label}
                        </td>
                        <td className="px-2 py-2.5">
                          <input
                            type="number"
                            min={0}
                            value={draft.price_inr}
                            onChange={(e) =>
                              patchDraft(variant, { price_inr: Number(e.target.value) })
                            }
                            className="w-20 rounded-lg border border-stone-200 px-2 py-1.5 font-bold outline-none focus:border-market-600"
                          />
                        </td>
                        <td className="px-2 py-2.5">
                          <input
                            type="number"
                            min={0}
                            value={draft.mrp_inr}
                            onChange={(e) =>
                              patchDraft(variant, { mrp_inr: Number(e.target.value) })
                            }
                            className="w-20 rounded-lg border border-stone-200 px-2 py-1.5 outline-none focus:border-market-600"
                          />
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => patchDraft(variant, { in_stock: !draft.in_stock })}
                            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                              draft.in_stock
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {draft.in_stock ? 'In Stock' : 'Out of Stock'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MORNING MANDI PROCUREMENT LIST */}
      {tab === 'procurement' && (
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-stone-900">
                Morning Mandi Buy List (Rythu Bazar Summary)
              </h2>
              <p className="text-xs text-stone-500">
                Auto-aggregated quantities from all Pending, Confirmed & Packed orders.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(procurementText);
                  showToast('Buy list copied!');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy List
              </button>
              <a
                href={buildWhatsAppUrl(settings.whatsapp_number, procurementText)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1ebe5d]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Send to WhatsApp
              </a>
            </div>
          </div>

          {procurementList.length === 0 ? (
            <p className="py-10 text-center text-sm text-stone-500">
              No active pending/confirmed orders to aggregate yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {procurementList.map((item) => (
                <div
                  key={`${item.name}-${item.unit}`}
                  className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 p-3"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{item.emoji}</span>
                    <div>
                      <div className="text-sm font-bold text-stone-900">{item.name}</div>
                      <div className="text-[11px] text-stone-500">
                        {item.nameTe} • {item.ordersCount} order{item.ordersCount > 1 ? 's' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-extrabold text-market-800">
                      × {item.totalQty}
                    </div>
                    <div className="text-[11px] font-semibold text-stone-600">{item.unit}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ANALYTICS & CSV EXPORT TAB */}
      {tab === 'analytics' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
            <div>
              <h2 className="text-base font-extrabold text-stone-900">
                Sales & Karimnagar Area Analytics
              </h2>
              <p className="text-xs text-stone-500">
                Average Order Value: <strong>{formatINR(analytics.avgOrder)}</strong> • COD: {analytics.codCount} ({formatINR(analytics.codRev)}) • UPI: {analytics.upiCount} ({formatINR(analytics.upiRev)})
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                exportOrdersToCsv(orders, settings.store_name_en);
                showToast('Orders exported to CSV!');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-market-800 px-4 py-2 text-xs font-extrabold text-white hover:bg-market-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export Orders CSV
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Revenue by Area */}
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
              <h3 className="mb-3 text-sm font-extrabold text-stone-900">
                Revenue by Karimnagar Colony
              </h3>
              {analytics.areas.length === 0 ? (
                <p className="py-6 text-center text-xs text-stone-500">No orders yet.</p>
              ) : (
                <div className="space-y-3">
                  {analytics.areas.map((a) => (
                    <div key={a.area}>
                      <div className="mb-1 flex justify-between text-xs font-bold">
                        <span className="text-stone-800">
                          {a.area} <span className="font-medium text-stone-400">({a.count} orders)</span>
                        </span>
                        <span className="text-market-800">{formatINR(a.revenue)}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-market-600 transition-all"
                          style={{ width: `${(a.revenue / analytics.maxAreaRev) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top Selling Veggies */}
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
              <h3 className="mb-3 text-sm font-extrabold text-stone-900">Top Selling Vegetables</h3>
              {analytics.topItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-stone-500">No orders yet.</p>
              ) : (
                <div className="space-y-3">
                  {analytics.topItems.map((item) => (
                    <div key={item.name}>
                      <div className="mb-1 flex justify-between text-xs font-bold">
                        <span className="text-stone-800">
                          {item.emoji} {item.name}{' '}
                          <span className="font-medium text-stone-400">({item.qty} packs)</span>
                        </span>
                        <span className="text-amber-700">{formatINR(item.revenue)}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{ width: `${(item.revenue / analytics.maxItemRev) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COUPONS / OFFERS TAB */}
      {tab === 'coupons' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddCoupon}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-market-200 bg-market-50/60 p-4 sm:grid-cols-5"
          >
            <input
              required
              value={cpnCode}
              onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
              placeholder="Code (e.g. SUNDAY30)"
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-bold uppercase outline-none focus:border-market-600"
            />
            <select
              value={cpnType}
              onChange={(e) => setCpnType(e.target.value as 'flat' | 'free_delivery')}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-semibold outline-none"
            >
              <option value="flat">Flat ₹ Off</option>
              <option value="free_delivery">Free Delivery</option>
            </select>
            <input
              type="number"
              disabled={cpnType === 'free_delivery'}
              value={cpnValue}
              onChange={(e) => setCpnValue(e.target.value)}
              placeholder="Discount ₹"
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none disabled:bg-stone-100"
            />
            <input
              type="number"
              value={cpnMin}
              onChange={(e) => setCpnMin(e.target.value)}
              placeholder="Min Order ₹"
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-market-800 px-4 py-2 text-xs font-extrabold text-white hover:bg-market-700"
            >
              + Create Coupon
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {coupons.map((cpn) => (
              <div
                key={cpn.id}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-card"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg border border-dashed border-market-400 bg-market-50 px-2.5 py-1 text-sm font-extrabold text-market-900">
                      {cpn.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleCoupon(cpn.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        cpn.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {cpn.is_active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                  <p className="mt-2 text-xs font-medium text-stone-600">{cpn.title}</p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2 text-[11px] text-stone-500">
                  <span>Min order: {formatINR(cpn.min_order)}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoupon(cpn.id)}
                    className="inline-flex items-center gap-1 font-bold text-rose-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRODUCTS TAB */}
      {tab === 'products' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-stone-900">
              Catalog ({products.length} items)
            </h2>
            <button
              type="button"
              onClick={() => setShowAddProduct((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-market-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-market-700"
            >
              <PlusCircle className="h-4 w-4" />
              Add New Item
            </button>
          </div>

          {showAddProduct && (
            <form
              onSubmit={handleAddProduct}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-market-200 bg-market-50/70 p-4 sm:grid-cols-3"
            >
              <input
                required
                value={newNameEn}
                onChange={(e) => setNewNameEn(e.target.value)}
                placeholder="English Name (e.g. Beetroot)"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-market-600"
              />
              <input
                value={newNameTe}
                onChange={(e) => setNewNameTe(e.target.value)}
                placeholder="Telugu Name (e.g. బీట్‌రూట్)"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-market-600"
              />
              <select
                value={newCategoryId}
                onChange={(e) => setNewCategoryId(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name_en}
                  </option>
                ))}
              </select>
              <input
                value={newEmoji}
                onChange={(e) => setNewEmoji(e.target.value)}
                placeholder="Emoji (e.g. 🫜)"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none"
              />
              <input
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="Pack size (e.g. 500g)"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Price ₹"
                  className="w-1/2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none"
                />
                <input
                  type="number"
                  value={newMrp}
                  onChange={(e) => setNewMrp(e.target.value)}
                  placeholder="MRP ₹"
                  className="w-1/2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none"
                />
              </div>
              <div className="flex gap-2 sm:col-span-3">
                <button
                  type="submit"
                  className="rounded-xl bg-market-800 px-4 py-2 text-xs font-bold text-white"
                >
                  Save Product
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-card"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
                    style={{ backgroundColor: p.bg_tint }}
                  >
                    {p.emoji}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-stone-900">{p.name_en}</div>
                    <div className="text-xs text-stone-500">
                      {p.name_te} • {p.variants.length} pack{p.variants.length > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(p)}
                    className="rounded-lg p-2 text-stone-400 hover:bg-market-50 hover:text-market-700"
                    title="Edit item"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p.id)}
                    className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {editingProduct && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-sm">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateProduct(editingProduct);
                  setEditingProduct(null);
                  showToast(`Updated "${editingProduct.name_en}"!`);
                }}
                className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-stone-900">Edit Product</h3>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    value={editingProduct.name_en}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name_en: e.target.value })
                    }
                    placeholder="English Name"
                    className="rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-market-600"
                  />
                  <input
                    value={editingProduct.name_te}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name_te: e.target.value })
                    }
                    placeholder="Telugu Name"
                    className="rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-market-600"
                  />
                  <input
                    value={editingProduct.emoji}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, emoji: e.target.value })
                    }
                    placeholder="Emoji"
                    className="rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none"
                  />
                  <input
                    value={editingProduct.tag ?? ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, tag: e.target.value || undefined })
                    }
                    placeholder="Badge (e.g. Today Special)"
                    className="rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <input
                  value={editingProduct.image_url ?? ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      image_url: e.target.value.trim() || undefined,
                    })
                  }
                  placeholder="Optional Photo URL (WebP/JPG)"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-market-600"
                />
                <textarea
                  rows={2}
                  value={editingProduct.description ?? ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  placeholder="Description (e.g. items inside combo pack)"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-market-600"
                />
                <div className="flex items-center gap-4 text-xs font-semibold text-stone-700">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editingProduct.is_featured}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, is_featured: e.target.checked })
                      }
                      className="accent-market-700"
                    />
                    Featured pick
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editingProduct.is_available}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, is_available: e.target.checked })
                      }
                      className="accent-market-700"
                    />
                    Available
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-market-800 px-4 py-2 text-xs font-extrabold text-white"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* STORE QR POSTER TAB */}
      {tab === 'qr' && <StoreQrPanel settings={settings} />}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettingsSubmit}
          className="max-w-2xl space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
        >
          <h2 className="text-base font-extrabold text-stone-900">Store Configuration</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-bold text-stone-600">
              Store Name (English)
              <input
                value={settingsDraft.store_name_en}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, store_name_en: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-600">
              Store Name (Telugu)
              <input
                value={settingsDraft.store_name_te}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, store_name_te: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-600">
              WhatsApp Number (with 91)
              <input
                value={settingsDraft.whatsapp_number}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsapp_number: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-600">
              Store UPI ID
              <input
                value={settingsDraft.upi_id}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, upi_id: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-600">
              Min Order Amount (₹)
              <input
                type="number"
                value={settingsDraft.min_order_amount}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, min_order_amount: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-600">
              Free Delivery Above (₹)
              <input
                type="number"
                value={settingsDraft.free_delivery_above}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, free_delivery_above: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-600">
              Delivery Charge (₹)
              <input
                type="number"
                value={settingsDraft.delivery_fee}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, delivery_fee: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-600">
              Cutoff Notice
              <input
                value={settingsDraft.cutoff_notice}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, cutoff_notice: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
              />
            </label>
          </div>
          <label className="block text-xs font-bold text-stone-600">
            Serviceable PIN Codes (comma-separated)
            <input
              value={settingsDraft.serviceable_pincodes.join(', ')}
              onChange={(e) =>
                setSettingsDraft({
                  ...settingsDraft,
                  serviceable_pincodes: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium outline-none focus:border-market-600"
            />
          </label>

          {/* Serviceable Areas / Colonies Manager */}
          <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <div className="text-xs font-extrabold uppercase tracking-wide text-stone-600">
              Serviceable Areas / Colonies ({settingsDraft.serviceable_areas.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {settingsDraft.serviceable_areas.map((area) => (
                <span
                  key={area}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-800"
                >
                  {area}
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsDraft({
                        ...settingsDraft,
                        serviceable_areas: settingsDraft.serviceable_areas.filter((a) => a !== area),
                      })
                    }
                    className="rounded-full p-0.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Remove ${area}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newAreaName}
                onChange={(e) => setNewAreaName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const trimmed = newAreaName.trim();
                    if (!trimmed) return;
                    if (
                      settingsDraft.serviceable_areas.some(
                        (a) => a.toLowerCase() === trimmed.toLowerCase()
                      )
                    ) {
                      showToast(`"${trimmed}" is already added.`);
                      return;
                    }
                    setSettingsDraft({
                      ...settingsDraft,
                      serviceable_areas: [...settingsDraft.serviceable_areas, trimmed],
                    });
                    setNewAreaName('');
                  }
                }}
                placeholder="Add new area (e.g. Padmanagar)"
                className="flex-1 rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-market-600"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = newAreaName.trim();
                  if (!trimmed) return;
                  if (
                    settingsDraft.serviceable_areas.some(
                      (a) => a.toLowerCase() === trimmed.toLowerCase()
                    )
                  ) {
                    showToast(`"${trimmed}" is already added.`);
                    return;
                  }
                  setSettingsDraft({
                    ...settingsDraft,
                    serviceable_areas: [...settingsDraft.serviceable_areas, trimmed],
                  });
                  setNewAreaName('');
                }}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-market-800 px-3 py-2 text-xs font-bold text-white hover:bg-market-700"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            <p className="text-[11px] text-stone-500">
              Remember to click <strong>Save Settings</strong> below after adding or removing areas.
            </p>
          </div>

          {/* Delivery Team Manager */}
          <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
            <div className="text-xs font-extrabold uppercase tracking-wide text-stone-600">
              Delivery Boys ({settingsDraft.delivery_agents.length})
            </div>
            <div className="space-y-2">
              {settingsDraft.delivery_agents.map((ag) => (
                <div
                  key={ag.id}
                  className="flex items-center justify-between rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-stone-900">{ag.name}</span>
                    <span className="ml-2 text-stone-500">{ag.phone}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsDraft({
                        ...settingsDraft,
                        delivery_agents: settingsDraft.delivery_agents.filter((x) => x.id !== ag.id),
                      })
                    }
                    className="rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Remove delivery boy"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={newAgentName}
                onChange={(e) => setNewAgentName(e.target.value)}
                placeholder="Name (e.g. Imad)"
                className="flex-1 rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-market-600"
              />
              <input
                type="tel"
                maxLength={10}
                value={newAgentPhone}
                onChange={(e) => setNewAgentPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="10-digit Phone"
                className="flex-1 rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-market-600"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newAgentName.trim() || newAgentPhone.length < 10) return;
                  setSettingsDraft({
                    ...settingsDraft,
                    delivery_agents: [
                      ...settingsDraft.delivery_agents,
                      {
                        id: `ag-${Date.now()}`,
                        name: newAgentName.trim(),
                        phone: newAgentPhone.trim(),
                      },
                    ],
                  });
                  setNewAgentName('');
                  setNewAgentPhone('');
                }}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-market-800 px-3 py-2 text-xs font-bold text-white hover:bg-market-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            <p className="text-[11px] text-stone-500">
              Remember to click <strong>Save Settings</strong> below after adding or removing delivery boys.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
            <label className="block text-xs font-bold text-stone-600">
              Demo Admin PIN
              <input
                value={settingsDraft.admin_pin}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, admin_pin: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-bold tracking-widest outline-none focus:border-market-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-600">
              Demo Delivery PIN
              <input
                value={settingsDraft.delivery_pin}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, delivery_pin: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-bold tracking-widest outline-none focus:border-market-600"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="submit"
              className="rounded-xl bg-market-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-market-700"
            >
              Save Settings
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemo();
                showToast('Demo data restored!');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-bold text-stone-600 hover:bg-stone-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          </div>
        </form>
      )}

      {/* Printable Packing Slip Modal */}
      {printOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <div className="no-print mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-stone-700">Packing Slip / Bill</span>
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border-b border-dashed border-stone-300 pb-3 text-center">
              <div className="text-lg font-extrabold">{settings.store_name_en}</div>
              <div className="text-xs text-stone-500">Karimnagar • Fresh Daily Vegetables</div>
              <div className="mt-1 text-xs font-bold">Order #{printOrder.order_number}</div>
            </div>
            <div className="border-b border-dashed border-stone-300 py-3 text-xs">
              <div className="font-bold">{printOrder.customer_name}</div>
              <div>{printOrder.customer_phone}</div>
              <div className="text-stone-600">
                {printOrder.address_snapshot.house_no}, {printOrder.address_snapshot.area} -{' '}
                {printOrder.address_snapshot.pincode}
              </div>
              <div className="mt-1 font-semibold">Slot: {printOrder.delivery_slot}</div>
            </div>
            <div className="space-y-1 border-b border-dashed border-stone-300 py-3 text-xs">
              {printOrder.items.map((it) => (
                <div key={it.id} className="flex justify-between">
                  <span>
                    {it.product_name_snapshot} ({it.unit_label_snapshot}) × {it.quantity}
                  </span>
                  <span className="font-bold">{formatINR(it.line_total)}</span>
                </div>
              ))}
            </div>
            <div className="py-3 text-sm">
              <div className="flex justify-between text-xs text-stone-600">
                <span>Delivery</span>
                <span>{printOrder.delivery_fee === 0 ? 'FREE' : formatINR(printOrder.delivery_fee)}</span>
              </div>
              <div className="mt-1 flex justify-between font-extrabold">
                <span>TOTAL ({printOrder.payment_method.toUpperCase()})</span>
                <span>{formatINR(printOrder.total_amount)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-market-800 py-2.5 text-xs font-bold text-white"
            >
              <Printer className="h-4 w-4" />
              Print Bill
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

