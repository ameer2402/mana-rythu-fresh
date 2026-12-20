import { FormEvent, useState } from 'react';
import { MessageCircle, RotateCcw, MapPin, Clock, Check, Search } from 'lucide-react';
import { Language, Order, StoreSettings } from '../types';
import {
  buildOrderWhatsAppMessage,
  buildWhatsAppUrl,
  formatINR,
  formatTimeAgo,
  ORDER_STEPS,
  STATUS_META,
} from '../utils/format';

interface MyOrdersViewProps {
  orders: Order[];
  settings: StoreSettings;
  lang: Language;
  onReorder: (order: Order) => void;
  onLookupOrder: (orderNumber: string, phone: string) => Promise<Order | null>;
  onBackToShop: () => void;
}

export function MyOrdersView({
  orders,
  settings,
  lang,
  onReorder,
  onLookupOrder,
  onBackToShop,
}: MyOrdersViewProps) {
  const [lookupNumber, setLookupNumber] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError('');
    if (!lookupNumber.trim() || lookupPhone.replace(/\D/g, '').length < 10) {
      setLookupError('Enter both Order ID (e.g. KNR-1042) and your 10-digit phone.');
      return;
    }
    setLookingUp(true);
    try {
      const found = await onLookupOrder(lookupNumber, lookupPhone);
      if (!found) {
        setLookupError('No matching order found. Please check the Order ID and phone number.');
      } else {
        setLookupNumber('');
        setLookupPhone('');
      }
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <section className="mx-auto max-w-4xl px-3 py-6 sm:px-4">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900">
            {lang === 'en' ? 'My Orders' : 'నా ఆర్డర్లు'}
          </h2>
          <p className="text-xs text-stone-500">
            Live tracking & one-tap reorder for your orders on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToShop}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
        >
          ← {lang === 'en' ? 'Shop' : 'షాప్'}
        </button>
      </div>

      {/* Secure Order Lookup (works across devices once Supabase is live) */}
      <form
        onSubmit={handleLookup}
        className="mb-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-card"
      >
        <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-stone-600">
          <Search className="h-3.5 w-3.5 text-market-700" />
          <span>Track an Order by ID & Phone</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={lookupNumber}
            onChange={(e) => setLookupNumber(e.target.value.toUpperCase())}
            placeholder="Order ID (e.g. KNR-1042)"
            className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-market-600"
          />
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={lookupPhone}
            onChange={(e) => setLookupPhone(e.target.value.replace(/\D/g, ''))}
            placeholder="10-digit Phone"
            className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-market-600"
          />
          <button
            type="submit"
            disabled={lookingUp}
            className="rounded-xl bg-market-800 px-4 py-2 text-xs font-extrabold text-white hover:bg-market-700 disabled:bg-stone-300"
          >
            {lookingUp ? 'Finding...' : 'Track Order'}
          </button>
        </div>
        {lookupError && <p className="mt-2 text-xs font-semibold text-rose-600">{lookupError}</p>}
      </form>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-4 py-14 text-center shadow-card">
          <div className="mb-3 text-5xl">📦</div>
          <h3 className="text-lg font-extrabold text-stone-900">
            {lang === 'en' ? 'No orders placed on this device yet' : 'ఈ ఫోన్‌లో ఇంకా ఆర్డర్లు లేవు'}
          </h3>
          <p className="mt-1 text-sm text-stone-500">
            Place a fresh order or enter your Order ID & phone above to track one.
          </p>
          <button
            type="button"
            onClick={onBackToShop}
            className="mt-5 rounded-xl bg-market-800 px-5 py-2.5 text-sm font-bold text-white"
          >
            Start Shopping
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const meta = STATUS_META[order.status];
            const stepIndex = ORDER_STEPS.indexOf(order.status);

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-stone-900">
                        #{order.order_number}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.bg} ${meta.color}`}
                      >
                        {lang === 'en' ? meta.label : meta.label_te}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {formatTimeAgo(order.created_at)} • {order.delivery_slot}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {order.address_snapshot.area}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-stone-900">
                      {formatINR(order.total_amount)}
                    </div>
                    <div className="text-[11px] font-semibold uppercase text-stone-500">
                      {order.payment_method === 'cod' ? 'COD' : 'UPI'} •{' '}
                      <span
                        className={
                          order.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                        }
                      >
                        {order.payment_status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status progress stepper */}
                {order.status !== 'cancelled' && (
                  <div className="my-4 flex items-center justify-between gap-1 overflow-x-auto pb-1">
                    {ORDER_STEPS.map((st, idx) => {
                      const done = stepIndex >= idx;
                      return (
                        <div key={st} className="flex flex-1 items-center last:flex-none">
                          <div className="flex flex-col items-center">
                            <div
                              className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                                done
                                  ? 'bg-market-700 text-white'
                                  : 'border border-stone-300 bg-stone-50 text-stone-400'
                              }`}
                            >
                              {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                            </div>
                            <span
                              className={`mt-1 whitespace-nowrap text-[10px] font-semibold ${
                                done ? 'text-market-800' : 'text-stone-400'
                              }`}
                            >
                              {STATUS_META[st].label}
                            </span>
                          </div>
                          {idx < ORDER_STEPS.length - 1 && (
                            <div
                              className={`mx-1 h-0.5 flex-1 ${
                                stepIndex > idx ? 'bg-market-600' : 'bg-stone-200'
                              }`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items list */}
                <div className="space-y-1 rounded-xl bg-stone-50 p-3 text-xs">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2">
                      <span className="font-medium text-stone-700">
                        {item.emoji_snapshot}{' '}
                        {lang === 'en'
                          ? item.product_name_snapshot
                          : item.product_name_te_snapshot || item.product_name_snapshot}{' '}
                        <span className="text-stone-500">
                          ({item.unit_label_snapshot}) × {item.quantity}
                        </span>
                      </span>
                      <span className="font-bold text-stone-900">{formatINR(item.line_total)}</span>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onReorder(order)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-market-800 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-market-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{lang === 'en' ? 'Reorder Basket' : 'మళ్ళీ ఆర్డర్ చేయండి'}</span>
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      settings.whatsapp_number,
                      buildOrderWhatsAppMessage(order, settings)
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#25D366] bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp Store</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
