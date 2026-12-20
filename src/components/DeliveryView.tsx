import { useMemo, useState } from 'react';
import { Phone, MapPin, Navigation, CheckCircle2, Banknote, PackageCheck } from 'lucide-react';
import { Order, OrderStatus, PaymentStatus, StoreSettings } from '../types';
import { buildGoogleMapsLink, formatINR, STATUS_META } from '../utils/format';

interface DeliveryViewProps {
  orders: Order[];
  settings: StoreSettings;
  onUpdateOrder: (
    orderId: string,
    patch: Partial<{ status: OrderStatus; payment_status: PaymentStatus }>
  ) => void;
}

export function DeliveryView({ orders, settings, onUpdateOrder }: DeliveryViewProps) {
  const [selectedAgent, setSelectedAgent] = useState<string>('all');

  const activeDeliveries = useMemo(() => {
    return orders.filter((o) => {
      const relevant = ['confirmed', 'packed', 'out_for_delivery'].includes(o.status);
      if (!relevant) return false;
      if (selectedAgent === 'all') return true;
      return o.delivery_agent === selectedAgent;
    });
  }, [orders, selectedAgent]);

  const codToCollect = useMemo(() => {
    return activeDeliveries
      .filter((o) => o.payment_method === 'cod' && o.payment_status !== 'paid')
      .reduce((sum, o) => sum + o.total_amount, 0);
  }, [activeDeliveries]);

  return (
    <section className="mx-auto max-w-3xl px-3 py-5 sm:px-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-stone-900">Delivery Partner View</h1>
          <p className="text-xs text-stone-500">
            Mobile route list with tap-to-call, Google Maps & COD tracker.
          </p>
        </div>
        <select
          value={selectedAgent}
          onChange={(e) => setSelectedAgent(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-800 outline-none focus:border-market-600"
        >
          <option value="all">All Assigned</option>
          {settings.delivery_agents.map((ag) => (
            <option key={ag.id} value={ag.name}>
              {ag.name}
            </option>
          ))}
        </select>
      </div>

      {/* Cash-in-hand summary */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-market-200 bg-market-50 p-3.5">
          <div className="text-xs font-semibold text-market-800">Active Stops</div>
          <div className="mt-1 text-2xl font-extrabold text-market-900">
            {activeDeliveries.length}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
            <Banknote className="h-3.5 w-3.5" />
            Cash to Collect
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-900">
            {formatINR(codToCollect)}
          </div>
        </div>
      </div>

      {activeDeliveries.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center">
          <PackageCheck className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
          <p className="text-sm font-bold text-stone-800">All caught up!</p>
          <p className="text-xs text-stone-500">No pending deliveries assigned right now.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeDeliveries.map((order) => {
            const meta = STATUS_META[order.status];
            const mustCollect = order.payment_method === 'cod' && order.payment_status !== 'paid';

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-stone-900">
                        #{order.order_number}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.bg} ${meta.color}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-bold text-stone-800">
                      {order.customer_name}
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                        mustCollect
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {mustCollect
                        ? `Collect ${formatINR(order.total_amount)}`
                        : 'PAID ONLINE ✓'}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-stone-50 p-2.5 text-xs text-stone-700">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-market-700" />
                  <div>
                    <div className="font-bold text-stone-900">{order.address_snapshot.area}</div>
                    <div>
                      {order.address_snapshot.house_no}
                      {order.address_snapshot.landmark
                        ? `, ${order.address_snapshot.landmark}`
                        : ''}
                      , Karimnagar - {order.address_snapshot.pincode}
                    </div>
                  </div>
                </div>

                <div className="mt-2 text-xs text-stone-500">
                  Items: {order.items.map((i) => `${i.product_name_snapshot} ×${i.quantity}`).join(', ')}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${order.customer_phone}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
                  >
                    <Phone className="h-4 w-4 text-market-700" />
                    Call Customer
                  </a>
                  <a
                    href={buildGoogleMapsLink(order.address_snapshot)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
                  >
                    <Navigation className="h-4 w-4 text-blue-600" />
                    Open Maps
                  </a>
                </div>

                <div className="mt-2">
                  {order.status !== 'out_for_delivery' ? (
                    <button
                      type="button"
                      onClick={() => onUpdateOrder(order.id, { status: 'out_for_delivery' })}
                      className="w-full rounded-xl bg-orange-600 py-2.5 text-xs font-extrabold text-white hover:bg-orange-500"
                    >
                      Start Delivery (Out for Delivery)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateOrder(order.id, {
                          status: 'delivered',
                          payment_status: 'paid',
                        })
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-market-800 py-2.5 text-xs font-extrabold text-white hover:bg-market-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Delivered {mustCollect ? '& Cash Collected' : ''}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

