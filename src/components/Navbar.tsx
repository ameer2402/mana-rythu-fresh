import { ShoppingBag, Globe, ClipboardList, ArrowLeft, LogOut, ShieldCheck, Truck } from 'lucide-react';
import { AppRole, Language, StoreSettings } from '../types';

interface NavbarProps {
  settings: StoreSettings;
  lang: Language;
  onToggleLang: () => void;
  role: AppRole;
  onNavigate: (path: '/' | '/orders' | '/admin' | '/delivery') => void;
  cartCount: number;
  onOpenCart: () => void;
  customerTab: 'shop' | 'orders';
  mode: 'demo' | 'supabase';
  isStaffAuthenticated: boolean;
  onStaffLogout: () => void;
}

export function Navbar({
  settings,
  lang,
  onToggleLang,
  role,
  onNavigate,
  cartCount,
  onOpenCart,
  customerTab,
  mode,
  isStaffAuthenticated,
  onStaffLogout,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur-md no-print">
      {/* Top announcement strip */}
      <div className="bg-market-800 px-3 py-1.5 text-center text-xs font-medium text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                settings.is_store_open ? 'bg-emerald-300 animate-pulse' : 'bg-rose-400'
              }`}
            />
            {settings.is_store_open
              ? lang === 'en'
                ? 'Store Open • Free delivery above ₹' + settings.free_delivery_above
                : 'స్టోర్ తెరిచి ఉంది • ₹' + settings.free_delivery_above + ' పైన ఉచిత డెలివరీ'
              : lang === 'en'
              ? 'Store Closed right now'
              : 'స్టోర్ ప్రస్తుతం మూసి ఉంది'}
          </span>
          <span className="hidden text-market-200 sm:inline">•</span>
          <span className="hidden text-market-100 sm:inline">{settings.cutoff_notice}</span>
          {mode === 'demo' && (
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200">
              Demo Mode
            </span>
          )}
        </div>
      </div>

      {/* Main bar */}
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-market-800 text-xl shadow-sm">
            🥬
          </div>
          <div className="leading-tight">
            <div className="text-base font-extrabold tracking-tight text-stone-900 sm:text-lg">
              {lang === 'en' ? settings.store_name_en : settings.store_name_te || settings.store_name_en}
            </div>
            <div className="text-[11px] font-medium text-market-700">
              {role === 'admin'
                ? 'Shopkeeper Admin Portal'
                : role === 'delivery'
                ? 'Delivery Partner Portal'
                : lang === 'en'
                ? 'Karimnagar • Local Fresh'
                : 'కరీంనగర్ • తాజా కూరగాయలు'}
            </div>
          </div>
        </button>

        {/* Right controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {role === 'customer' ? (
            <>
              <button
                type="button"
                onClick={onToggleLang}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100"
                title="Switch Language"
              >
                <Globe className="h-3.5 w-3.5 text-market-700" />
                <span>{lang === 'en' ? 'తెలుగు' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(customerTab === 'orders' ? '/' : '/orders')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  customerTab === 'orders'
                    ? 'border-market-600 bg-market-50 text-market-800'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{lang === 'en' ? 'My Orders' : 'నా ఆర్డర్లు'}</span>
                <span className="sm:hidden">{lang === 'en' ? 'Orders' : 'ఆర్డర్లు'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenCart}
                className="relative inline-flex items-center gap-1.5 rounded-xl bg-market-800 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-market-700 active:scale-[0.98]"
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="hidden sm:inline">{lang === 'en' ? 'Cart' : 'కార్ట్'}</span>
                {cartCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-extrabold text-stone-900">
                    {cartCount}
                  </span>
                )}
              </button>
            </>
          ) : (
            <>
              <span className="hidden items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs font-bold text-stone-700 sm:inline-flex">
                {role === 'admin' ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-market-700" />
                ) : (
                  <Truck className="h-3.5 w-3.5 text-orange-600" />
                )}
                {role === 'admin' ? 'Admin' : 'Delivery'}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Storefront</span>
              </button>
              {isStaffAuthenticated && (
                <button
                  type="button"
                  onClick={onStaffLogout}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
