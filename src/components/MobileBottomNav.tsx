import { Home, Flame, ClipboardList, ShoppingBag } from 'lucide-react';
import { Language } from '../types';

interface MobileBottomNavProps {
  lang: Language;
  activeTab: 'home' | 'deals' | 'orders';
  cartCount: number;
  onGoHome: () => void;
  onGoDeals: () => void;
  onGoOrders: () => void;
  onOpenCart: () => void;
}

export function MobileBottomNav({
  lang,
  activeTab,
  cartCount,
  onGoHome,
  onGoDeals,
  onGoOrders,
  onOpenCart,
}: MobileBottomNavProps) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-safe backdrop-blur-md sm:hidden no-print">
      <div className="grid grid-cols-4 px-2 py-1.5">
        <button
          type="button"
          onClick={onGoHome}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition ${
            activeTab === 'home' ? 'text-market-800' : 'text-stone-500'
          }`}
        >
          <Home className="h-5 w-5" />
          <span>{lang === 'en' ? 'Home' : 'హోమ్'}</span>
        </button>

        <button
          type="button"
          onClick={onGoDeals}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition ${
            activeTab === 'deals' ? 'text-amber-700' : 'text-stone-500'
          }`}
        >
          <Flame className="h-5 w-5" />
          <span>{lang === 'en' ? 'Deals' : 'ఆఫర్లు'}</span>
        </button>

        <button
          type="button"
          onClick={onGoOrders}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition ${
            activeTab === 'orders' ? 'text-market-800' : 'text-stone-500'
          }`}
        >
          <ClipboardList className="h-5 w-5" />
          <span>{lang === 'en' ? 'Orders' : 'ఆర్డర్లు'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCart}
          className="relative flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-bold text-stone-700"
        >
          <div className="relative">
            <ShoppingBag className="h-5 w-5 text-market-800" />
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-extrabold text-stone-900">
                {cartCount}
              </span>
            )}
          </div>
          <span>{lang === 'en' ? 'Cart' : 'కార్ట్'}</span>
        </button>
      </div>
    </nav>
  );
}

