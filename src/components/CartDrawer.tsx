import { FormEvent, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  MapPin,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  MessageCircle,
  Smartphone,
  Banknote,
  ShoppingBag,
  ArrowRight,
  Tag,
  Sparkles,
} from 'lucide-react';
import {
  CartEntry,
  Coupon,
  CreateOrderInput,
  Language,
  Order,
  PaymentMethod,
  Product,
  StoreSettings,
} from '../types';
import {
  buildOrderWhatsAppMessage,
  buildUpiDeepLink,
  buildWhatsAppUrl,
  evaluateCoupon,
  formatINR,
} from '../utils/format';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartEntry[];
  products: Product[];
  coupons: Coupon[];
  settings: StoreSettings;
  lang: Language;
  onSetQty: (productId: string, variantId: string, qty: number) => void;
  onClearCart: () => void;
  onPlaceOrder: (input: CreateOrderInput) => Promise<Order>;
  onViewOrders: () => void;
}

const SAVED_ADDR_KEY = 'knr_fresh_last_address_v1';
const NOTE_CHIPS = [
  'Call before reaching',
  'Leave at gate',
  'Ring doorbell',
  'Pack leafy greens separately',
];

export function CartDrawer({
  open,
  onClose,
  cart,
  products,
  coupons,
  settings,
  lang,
  onSetQty,
  onClearCart,
  onPlaceOrder,
  onViewOrders,
}: CartDrawerProps) {
  const savedAddr = (() => {
    try {
      const raw = localStorage.getItem(SAVED_ADDR_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [name, setName] = useState<string>(savedAddr?.full_name ?? '');
  const [phone, setPhone] = useState<string>(savedAddr?.phone ?? '');
  const [houseNo, setHouseNo] = useState<string>(savedAddr?.house_no ?? '');
  const [landmark, setLandmark] = useState<string>(savedAddr?.landmark ?? '');
  const [area, setArea] = useState<string>(
    savedAddr?.area ?? settings.serviceable_areas[0] ?? 'Mankammathota'
  );
  const [pincode, setPincode] = useState<string>(
    savedAddr?.pincode ?? settings.serviceable_pincodes[0] ?? '505001'
  );
  const [slot, setSlot] = useState<string>(settings.delivery_slots[0] ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [upiRef, setUpiRef] = useState('');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string>('');
  const [couponMsg, setCouponMsg] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  if (!open) return null;

  const cartDetails = cart
    .map((entry) => {
      const product = products.find((p) => p.id === entry.product_id);
      const variant = product?.variants.find((v) => v.id === entry.variant_id);
      if (!product || !variant) return null;
      return {
        entry,
        product,
        variant,
        lineTotal: variant.price_inr * entry.quantity,
        mrpTotal: Math.max(variant.price_inr, variant.mrp_inr) * entry.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = cartDetails.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalMrp = cartDetails.reduce((sum, item) => sum + item.mrpTotal, 0);
  const mrpSavings = Math.max(0, totalMrp - subtotal);

  const appliedCouponObj =
    coupons.find((c) => c.code.toUpperCase() === appliedCode.toUpperCase()) ?? null;
  const couponEval = evaluateCoupon(appliedCouponObj, subtotal);
  const discountAmount = couponEval.valid ? couponEval.discount : 0;

  const qualifiesFreeDelivery =
    subtotal >= settings.free_delivery_above || (couponEval.valid && couponEval.freeDelivery);
  const deliveryFee = subtotal === 0 ? 0 : qualifiesFreeDelivery ? 0 : settings.delivery_fee;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);
  const deliverySavings = subtotal > 0 && qualifiesFreeDelivery ? settings.delivery_fee : 0;
  const totalSavings = mrpSavings + discountAmount + deliverySavings;

  const amountForFree = Math.max(0, settings.free_delivery_above - subtotal);
  const belowMin = subtotal < settings.min_order_amount;
  const progressPct = Math.min(100, (subtotal / Math.max(1, settings.free_delivery_above)) * 100);
  const upiLink = buildUpiDeepLink(settings, total, `${settings.store_name_en} Order`);

  const activeCoupons = coupons.filter((c) => c.is_active);

  const handleApplyCoupon = (rawCode?: string) => {
    const code = (rawCode ?? couponInput).trim().toUpperCase();
    setCouponMsg('');
    if (!code) return;
    const found = coupons.find((c) => c.code.toUpperCase() === code);
    if (!found) {
      setCouponMsg(`Invalid coupon "${code}".`);
      setAppliedCode('');
      return;
    }
    const res = evaluateCoupon(found, subtotal);
    if (!res.valid) {
      setCouponMsg(res.reason || 'Cannot apply this coupon.');
      setAppliedCode('');
      return;
    }
    setAppliedCode(found.code);
    setCouponInput(found.code);
    setCouponMsg(
      found.type === 'free_delivery'
        ? `🎉 ${found.code} applied! Free delivery unlocked.`
        : `🎉 ${found.code} applied! You saved ${formatINR(res.discount)}.`
    );
  };

  const handleRemoveCoupon = () => {
    setAppliedCode('');
    setCouponInput('');
    setCouponMsg('');
  };

  const toggleNoteChip = (chip: string) => {
    setNotes((prev) => {
      if (prev.includes(chip)) {
        return prev
          .split(', ')
          .filter((x) => x !== chip)
          .join(', ');
      }
      return prev ? `${prev}, ${chip}` : chip;
    });
  };

  const handleClose = () => {
    if (step === 'success') {
      setStep('cart');
      setPlacedOrder(null);
    }
    onClose();
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(settings.upi_id);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanPhone = phone.replace(/\D/g, '');
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!houseNo.trim()) {
      setError('Please enter your house / flat number.');
      return;
    }
    if (
      settings.serviceable_pincodes.length > 0 &&
      !settings.serviceable_pincodes.includes(pincode.trim())
    ) {
      setError(
        `Currently delivering only to PIN codes: ${settings.serviceable_pincodes.join(', ')}`
      );
      return;
    }

    const address = {
      full_name: name.trim(),
      phone: cleanPhone,
      house_no: houseNo.trim(),
      landmark: landmark.trim(),
      area,
      pincode: pincode.trim(),
    };

    try {
      localStorage.setItem(SAVED_ADDR_KEY, JSON.stringify(address));
    } catch {
      // ignore
    }

    setSubmitting(true);
    try {
      const order = await onPlaceOrder({
        customer_name: name.trim(),
        customer_phone: cleanPhone,
        address,
        delivery_slot: slot || settings.delivery_slots[0],
        payment_method: paymentMethod,
        upi_ref: paymentMethod === 'upi_manual' ? upiRef.trim() : undefined,
        coupon_code: couponEval.valid && appliedCouponObj ? appliedCouponObj.code : undefined,
        discount_amount: discountAmount,
        free_delivery_override: couponEval.valid && couponEval.freeDelivery,
        notes: notes.trim() || undefined,
        cart,
      });
      setPlacedOrder(order);
      setStep('success');
      onClearCart();
      setUpiRef('');
      setNotes('');
      handleRemoveCoupon();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-stone-900/50 backdrop-blur-sm">
      <div className="fixed inset-0" onClick={handleClose} />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-market-700" />
            <h2 className="text-base font-extrabold text-stone-900">
              {step === 'cart'
                ? lang === 'en'
                  ? `Your Basket (${cartDetails.length})`
                  : `మీ బుట్ట (${cartDetails.length})`
                : step === 'checkout'
                ? lang === 'en'
                  ? 'Delivery & Payment'
                  : 'డెలివరీ & చెల్లింపు'
                : lang === 'en'
                ? 'Order Confirmed!'
                : 'ఆర్డర్ నిర్ధారించబడింది!'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {step === 'success' && placedOrder ? (
            <div className="flex flex-col items-center py-4 text-center">
              <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h3 className="text-xl font-extrabold text-stone-900">
                {lang === 'en' ? 'Order Placed!' : 'ఆర్డర్ పూర్తయింది!'}
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                Order <span className="font-bold text-market-800">#{placedOrder.order_number}</span>{' '}
                saved for {placedOrder.address_snapshot.area}
              </p>

              <div className="mt-4 w-full rounded-2xl border border-stone-200 bg-stone-50 p-4 text-left text-sm">
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">Total Amount</span>
                  <span className="font-extrabold text-stone-900">
                    {formatINR(placedOrder.total_amount)}
                  </span>
                </div>
                {placedOrder.discount_amount && placedOrder.discount_amount > 0 && (
                  <div className="flex justify-between py-1 text-emerald-700">
                    <span>Coupon Savings ({placedOrder.coupon_code})</span>
                    <span className="font-bold">-{formatINR(placedOrder.discount_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">Payment</span>
                  <span className="font-semibold text-stone-800">
                    {placedOrder.payment_method === 'cod' ? 'Cash on Delivery' : 'UPI Direct'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">Delivery Slot</span>
                  <span className="text-right font-semibold text-stone-800">
                    {placedOrder.delivery_slot}
                  </span>
                </div>
              </div>

              <a
                href={buildWhatsAppUrl(
                  settings.whatsapp_number,
                  buildOrderWhatsAppMessage(placedOrder, settings)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1ebe5d]"
              >
                <MessageCircle className="h-5 w-5" />
                <span>
                  {lang === 'en'
                    ? 'Send Order on WhatsApp (Fast Confirm)'
                    : 'వాట్సాప్‌లో ఆర్డర్ పంపండి'}
                </span>
              </a>
              <p className="mt-2 text-[11px] text-stone-500">
                Opens WhatsApp with your complete bill pre-filled (₹0 fee).
              </p>

              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewOrders();
                }}
                className="mt-4 w-full rounded-xl border border-stone-200 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-50"
              >
                Track My Orders
              </button>
            </div>
          ) : cartDetails.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-3 text-5xl">🧺</div>
              <p className="text-base font-bold text-stone-800">
                {lang === 'en' ? 'Your basket is empty' : 'మీ బుట్ట ఖాళీగా ఉంది'}
              </p>
              <p className="mt-1 max-w-xs text-sm text-stone-500">
                {lang === 'en'
                  ? 'Add fresh Karimnagar veggies, leafy greens, or combo packs to get started.'
                  : 'తాజా కూరగాయలు, ఆకుకూరలు లేదా కాంబో ప్యాక్‌లను జోడించండి.'}
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-5 rounded-xl bg-market-800 px-5 py-2.5 text-sm font-bold text-white"
              >
                {lang === 'en' ? 'Browse Vegetables' : 'కూరగాయలు చూడండి'}
              </button>
            </div>
          ) : step === 'cart' ? (
            <>
              {/* Total savings celebration banner */}
              {totalSavings > 0 && (
                <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800">
                  <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>You are saving {formatINR(totalSavings)} on this order!</span>
                </div>
              )}

              {/* Free delivery progress */}
              <div className="mb-4 rounded-xl border border-market-200 bg-market-50 p-3">
                <div className="flex items-center justify-between text-xs font-bold text-market-900">
                  <span>
                    {qualifiesFreeDelivery
                      ? '🎉 FREE local delivery unlocked!'
                      : `Add ${formatINR(amountForFree)} more for FREE delivery!`}
                  </span>
                  <span>{formatINR(settings.free_delivery_above)}</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-market-200/70">
                  <div
                    className="h-full rounded-full bg-market-600 transition-all duration-300"
                    style={{ width: `${qualifiesFreeDelivery ? 100 : progressPct}%` }}
                  />
                </div>
              </div>

              {/* Cart Items */}
              <div className="divide-y divide-stone-100">
                {cartDetails.map(({ entry, product, variant, lineTotal }) => (
                  <div
                    key={`${entry.product_id}-${entry.variant_id}`}
                    className="flex items-center gap-3 py-3"
                  >
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl"
                      style={{ backgroundColor: product.bg_tint || '#f0fdf4' }}
                    >
                      {product.emoji}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-stone-900">
                        {lang === 'en' ? product.name_en : product.name_te || product.name_en}
                      </div>
                      <div className="text-xs text-stone-500">
                        {variant.unit_label} • {formatINR(variant.price_inr)}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className="inline-flex items-center overflow-hidden rounded-lg border border-market-200 bg-market-50">
                        <button
                          type="button"
                          onClick={() => onSetQty(entry.product_id, entry.variant_id, entry.quantity - 1)}
                          className="flex h-7 w-7 items-center justify-center text-market-800 hover:bg-market-100"
                        >
                          {entry.quantity === 1 ? (
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          ) : (
                            <Minus className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <span className="min-w-[22px] text-center text-xs font-extrabold text-market-900">
                          {entry.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSetQty(entry.product_id, entry.variant_id, entry.quantity + 1)}
                          className="flex h-7 w-7 items-center justify-center text-market-800 hover:bg-market-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-xs font-extrabold text-stone-900">
                        {formatINR(lineTotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon box */}
              {activeCoupons.length > 0 && (
                <div className="mt-4 rounded-2xl border border-dashed border-market-300 bg-market-50/40 p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-market-900">
                    <Tag className="h-3.5 w-3.5 text-market-700" />
                    <span>Apply Offer / Coupon</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter code (e.g. FRESH50)"
                      className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold uppercase outline-none focus:border-market-600"
                    />
                    {appliedCode && couponEval.valid ? (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleApplyCoupon()}
                        className="rounded-xl bg-market-800 px-3.5 py-2 text-xs font-bold text-white"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                  {couponMsg && (
                    <p
                      className={`mt-1.5 text-[11px] font-semibold ${
                        couponEval.valid ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {couponMsg}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeCoupons.map((cpn) => (
                      <button
                        key={cpn.id}
                        type="button"
                        onClick={() => handleApplyCoupon(cpn.code)}
                        className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                          appliedCode === cpn.code && couponEval.valid
                            ? 'border-market-600 bg-market-700 text-white'
                            : 'border-stone-200 bg-white text-stone-700 hover:border-market-400'
                        }`}
                      >
                        {cpn.code} •{' '}
                        {cpn.type === 'free_delivery'
                          ? 'Free Delivery'
                          : `${formatINR(cpn.value)} off ₹${cpn.min_order}+`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Bill summary */}
              <div className="mt-4 space-y-1.5 rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-sm">
                <div className="flex justify-between text-stone-600">
                  <span>Items Total</span>
                  <span className="font-semibold text-stone-900">{formatINR(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({appliedCode})</span>
                    <span className="font-bold">-{formatINR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-600">
                  <span>Delivery Charge</span>
                  <span className={deliveryFee === 0 ? 'font-bold text-market-700' : 'font-semibold'}>
                    {deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Platform / Handling Fee</span>
                  <span className="font-bold text-market-700">₹0</span>
                </div>
                <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-extrabold text-stone-900">
                  <span>To Pay</span>
                  <span>{formatINR(total)}</span>
                </div>
              </div>

              {belowMin && (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  Minimum order value is {formatINR(settings.min_order_amount)}. Add{' '}
                  {formatINR(settings.min_order_amount - subtotal)} more to checkout.
                </p>
              )}
            </>
          ) : (
            <form id="checkout-form" onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              {/* Contact */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-stone-500">
                  <MapPin className="h-3.5 w-3.5 text-market-700" />
                  <span>Karimnagar Delivery Address</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name *"
                    className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-market-600 focus:ring-2 focus:ring-market-100"
                  />
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit Phone *"
                    className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-market-600 focus:ring-2 focus:ring-market-100"
                  />
                </div>
                <input
                  required
                  type="text"
                  value={houseNo}
                  onChange={(e) => setHouseNo(e.target.value)}
                  placeholder="House / Flat No, Street *"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-market-600 focus:ring-2 focus:ring-market-100"
                />
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Landmark (e.g. Near Sai Baba Temple)"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-market-600 focus:ring-2 focus:ring-market-100"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-market-600"
                  >
                    {settings.serviceable_areas.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <select
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-market-600"
                  >
                    {settings.serviceable_pincodes.map((pin) => (
                      <option key={pin} value={pin}>
                        PIN {pin}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Slot */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-stone-500">
                  <Clock className="h-3.5 w-3.5 text-market-700" />
                  <span>Delivery Slot</span>
                </div>
                <div className="space-y-2">
                  {settings.delivery_slots.map((s) => (
                    <label
                      key={s}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm font-semibold transition ${
                        slot === s
                          ? 'border-market-600 bg-market-50 text-market-900'
                          : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="slot"
                        checked={slot === s}
                        onChange={() => setSlot(s)}
                        className="accent-market-700"
                      />
                      <span>{s}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Payment method + Live Scannable UPI QR Code */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wide text-stone-500">
                  Payment Method (₹0 Gateway Fee)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      paymentMethod === 'cod'
                        ? 'border-market-600 bg-market-50 text-market-900'
                        : 'border-stone-200 bg-white text-stone-700'
                    }`}
                  >
                    <Banknote className="mb-1 h-5 w-5 text-market-700" />
                    <span className="text-xs font-extrabold">Cash on Delivery</span>
                    <span className="text-[11px] text-stone-500">Cash or QR at door</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi_manual')}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      paymentMethod === 'upi_manual'
                        ? 'border-market-600 bg-market-50 text-market-900'
                        : 'border-stone-200 bg-white text-stone-700'
                    }`}
                  >
                    <Smartphone className="mb-1 h-5 w-5 text-market-700" />
                    <span className="text-xs font-extrabold">Pay via UPI QR</span>
                    <span className="text-[11px] text-stone-500">GPay / PhonePe / Paytm</span>
                  </button>
                </div>

                {paymentMethod === 'upi_manual' && (
                  <div className="space-y-3 rounded-2xl border border-market-200 bg-market-50/70 p-3.5 text-xs">
                    <div className="flex flex-col items-center rounded-xl bg-white p-3 shadow-sm">
                      <QRCodeSVG
                        value={upiLink}
                        size={148}
                        level="M"
                        includeMargin={false}
                      />
                      <div className="mt-2 text-[11px] font-bold text-stone-700">
                        Scan with any UPI app to pay{' '}
                        <span className="text-market-800">{formatINR(total)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-stone-500">Store UPI ID</div>
                        <div className="text-sm font-extrabold text-stone-900">
                          {settings.upi_id}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="inline-flex items-center gap-1 rounded-lg border border-market-300 bg-white px-2.5 py-1.5 text-xs font-bold text-market-800 hover:bg-market-100"
                      >
                        {copiedUpi ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedUpi ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <a
                      href={upiLink}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-stone-900 py-2.5 text-xs font-bold text-white hover:bg-stone-800"
                    >
                      Open UPI App to Pay {formatINR(total)}
                    </a>
                    <input
                      type="text"
                      value={upiRef}
                      onChange={(e) => setUpiRef(e.target.value)}
                      placeholder="Optional: Last 6 digits of UTR / Ref No."
                      className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-market-600"
                    />
                  </div>
                )}
              </div>

              {/* Delivery Notes + Quick Chips */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {NOTE_CHIPS.map((chip) => {
                    const active = notes.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => toggleNoteChip(chip)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'border-market-600 bg-market-50 text-market-800'
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        + {chip}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional note (e.g., tender bhindi, firm tomatoes)"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-market-600"
                />
              </div>
            </form>
          )}
        </div>

        {/* Footer CTA */}
        {cartDetails.length > 0 && step !== 'success' && (
          <div className="border-t border-stone-200 bg-white p-4 shadow-[0_-4px_20px_rgba(0,0,0,0.04)]">
            {step === 'cart' ? (
              <button
                type="button"
                disabled={belowMin || !settings.is_store_open}
                onClick={() => setStep('checkout')}
                className="flex w-full items-center justify-between rounded-xl bg-market-800 px-4 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-market-700 disabled:cursor-not-allowed disabled:bg-stone-300"
              >
                <span>{formatINR(total)}</span>
                <span className="inline-flex items-center gap-1">
                  Proceed to Checkout <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="rounded-xl border border-stone-200 px-4 py-3 text-sm font-bold text-stone-700 hover:bg-stone-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="flex-1 rounded-xl bg-market-800 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-market-700 disabled:bg-stone-400"
                >
                  {submitting ? 'Placing Order...' : `Place Order • ${formatINR(total)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
