import { useEffect, useState } from 'react';
import { X, Heart, Minus, Plus, Leaf, ShieldCheck, Truck } from 'lucide-react';
import { CartEntry, Language, Product } from '../types';
import { formatINR } from '../utils/format';

interface ProductQuickViewProps {
  product: Product | null;
  onClose: () => void;
  lang: Language;
  cart: CartEntry[];
  onSetQty: (productId: string, variantId: string, qty: number) => void;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  storeOpen: boolean;
}

export function ProductQuickView({
  product,
  onClose,
  lang,
  cart,
  onSetQty,
  isFavorite,
  onToggleFavorite,
  storeOpen,
}: ProductQuickViewProps) {
  const defaultVariant =
    product?.variants.find((v) => v.in_stock) ?? product?.variants[0] ?? null;
  const [selectedVariantId, setSelectedVariantId] = useState<string>(defaultVariant?.id ?? '');

  useEffect(() => {
    if (product) {
      const def = product.variants.find((v) => v.in_stock) ?? product.variants[0];
      setSelectedVariantId(def?.id ?? '');
    }
  }, [product]);

  if (!product) return null;

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants.find((v) => v.in_stock) ??
    product.variants[0];

  if (!variant) return null;

  const qty =
    cart.find((c) => c.product_id === product.id && c.variant_id === variant.id)?.quantity ?? 0;
  const discountPct =
    variant.mrp_inr > variant.price_inr
      ? Math.round(((variant.mrp_inr - variant.price_inr) / variant.mrp_inr) * 100)
      : 0;
  const available = product.is_available && variant.in_stock;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/50 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Visual header */}
        <div
          className="relative flex h-48 items-center justify-center"
          style={{ backgroundColor: product.bg_tint || '#f0fdf4' }}
        >
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name_en}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-8xl" aria-hidden="true">
              {product.emoji}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur-sm hover:bg-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(product.id)}
            className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur-sm transition hover:scale-105"
            aria-label="Toggle favorite"
          >
            <Heart
              className={`h-4 w-4 ${
                isFavorite ? 'fill-rose-500 text-rose-500' : 'text-stone-500'
              }`}
            />
          </button>

          {discountPct > 0 && (
            <span className="absolute bottom-3 left-3 rounded-lg bg-market-800 px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
              Save {discountPct}% ({formatINR(variant.mrp_inr - variant.price_inr)})
            </span>
          )}
        </div>

        {/* Details */}
        <div className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-stone-900">
                {lang === 'en' ? product.name_en : product.name_te || product.name_en}
              </h2>
              <p className="text-sm font-medium text-stone-500">
                {lang === 'en' ? product.name_te : product.name_en}
              </p>
            </div>
            {product.tag && (
              <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                {product.tag}
              </span>
            )}
          </div>

          <p className="mt-3 text-sm leading-relaxed text-stone-600">
            {product.description ||
              `Handpicked every morning from Karimnagar Rythu Bazar. Fresh, clean, and weighed accurately before dispatch.`}
          </p>

          {/* Trust micro-badges */}
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-market-800">
            <span className="inline-flex items-center gap-1 rounded-lg bg-market-50 px-2 py-1">
              <Leaf className="h-3.5 w-3.5" />
              {product.origin || 'Karimnagar Local'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-market-50 px-2 py-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Quality Checked
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-market-50 px-2 py-1">
              <Truck className="h-3.5 w-3.5" />
              Same/Next Day
            </span>
          </div>

          {/* Pack Selector */}
          <div className="mt-4">
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wide text-stone-500">
              Select Pack Size
            </div>
            <div className="grid grid-cols-3 gap-2">
              {product.variants.map((v) => {
                const active = v.id === variant.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-market-600 bg-market-50 ring-1 ring-market-600'
                        : 'border-stone-200 bg-white hover:border-stone-300'
                    }`}
                  >
                    <div className="text-xs font-bold text-stone-900">{v.unit_label}</div>
                    <div className="mt-0.5 flex items-baseline gap-1">
                      <span className="text-sm font-extrabold text-market-800">
                        {formatINR(v.price_inr)}
                      </span>
                      {v.mrp_inr > v.price_inr && (
                        <span className="text-[10px] text-stone-400 line-through">
                          {formatINR(v.mrp_inr)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Price + Add */}
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-stone-100 pt-4">
            <div>
              <div className="text-[11px] font-medium text-stone-500">Total for {variant.unit_label}</div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-stone-900">
                  {formatINR(variant.price_inr)}
                </span>
                {variant.mrp_inr > variant.price_inr && (
                  <span className="text-xs font-medium text-stone-400 line-through">
                    {formatINR(variant.mrp_inr)}
                  </span>
                )}
              </div>
            </div>

            {!available || !storeOpen ? (
              <button
                type="button"
                disabled
                className="rounded-xl bg-stone-200 px-6 py-3 text-sm font-bold text-stone-500"
              >
                {!storeOpen ? 'Store Closed' : 'Out of Stock'}
              </button>
            ) : qty === 0 ? (
              <button
                type="button"
                onClick={() => onSetQty(product.id, variant.id, 1)}
                className="rounded-xl bg-market-800 px-7 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-market-700 active:scale-95"
              >
                Add to Basket
              </button>
            ) : (
              <div className="inline-flex items-center overflow-hidden rounded-xl bg-market-800 text-white shadow-sm">
                <button
                  type="button"
                  onClick={() => onSetQty(product.id, variant.id, qty - 1)}
                  className="flex h-11 w-11 items-center justify-center hover:bg-market-700"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-[32px] text-center text-sm font-extrabold">{qty}</span>
                <button
                  type="button"
                  onClick={() => onSetQty(product.id, variant.id, qty + 1)}
                  className="flex h-11 w-11 items-center justify-center hover:bg-market-700"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
