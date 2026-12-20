import { useState } from 'react';
import { Minus, Plus, Heart } from 'lucide-react';
import { CartEntry, Language, Product } from '../types';
import { formatINR } from '../utils/format';

interface ProductCardProps {
  product: Product;
  lang: Language;
  cart: CartEntry[];
  onSetQty: (productId: string, variantId: string, quantity: number) => void;
  storeOpen: boolean;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  onQuickView: (product: Product) => void;
}

export function ProductCard({
  product,
  lang,
  cart,
  onSetQty,
  storeOpen,
  isFavorite,
  onToggleFavorite,
  onQuickView,
}: ProductCardProps) {
  const defaultVariant = product.variants.find((v) => v.in_stock) ?? product.variants[0];
  const [selectedVariantId, setSelectedVariantId] = useState(defaultVariant?.id ?? '');

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];

  if (!variant) return null;

  const entry = cart.find((c) => c.product_id === product.id && c.variant_id === variant.id);
  const qty = entry?.quantity ?? 0;
  const discountPct =
    variant.mrp_inr > variant.price_inr
      ? Math.round(((variant.mrp_inr - variant.price_inr) / variant.mrp_inr) * 100)
      : 0;
  const available = product.is_available && variant.in_stock;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-market-300 hover:shadow-soft">
      {/* Visual header (clickable for Quick View) */}
      <div
        className="relative flex h-28 cursor-pointer items-center justify-center sm:h-32"
        style={{ backgroundColor: product.bg_tint || '#f0fdf4' }}
        onClick={() => onQuickView(product)}
      >
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name_en}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <span
            className={`text-5xl transition-transform duration-200 sm:text-6xl ${
              available ? 'group-hover:scale-110' : 'opacity-40 grayscale'
            }`}
            aria-hidden="true"
          >
            {product.emoji}
          </span>
        )}

        {discountPct > 0 && available && (
          <span className="absolute left-2 top-2 rounded-lg bg-market-800 px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
            {discountPct}% OFF
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur-sm transition hover:scale-110"
          aria-label="Save to favorites"
        >
          <Heart
            className={`h-3.5 w-3.5 ${
              isFavorite ? 'fill-rose-500 text-rose-500' : 'text-stone-400'
            }`}
          />
        </button>

        {product.tag && available && (
          <span className="absolute bottom-2 left-2 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 shadow-sm backdrop-blur-sm">
            {product.tag}
          </span>
        )}

        {!available && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
            <span className="rounded-lg bg-stone-800 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
              {lang === 'en' ? 'Out of Stock' : 'స్టాక్ లేదు'}
            </span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col p-3">
        <button
          type="button"
          onClick={() => onQuickView(product)}
          className="text-left"
        >
          <h3 className="line-clamp-1 text-sm font-bold text-stone-900 group-hover:text-market-800">
            {lang === 'en' ? product.name_en : product.name_te || product.name_en}
          </h3>
          <p className="line-clamp-1 text-xs font-medium text-stone-500">
            {lang === 'en' ? product.name_te : product.name_en}
          </p>
        </button>

        {/* Variant selector pills */}
        <div className="mt-2.5 flex flex-wrap gap-1">
          {product.variants.map((v) => {
            const active = v.id === variant.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedVariantId(v.id)}
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                  active
                    ? 'border-market-600 bg-market-50 text-market-800'
                    : v.in_stock
                    ? 'border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300'
                    : 'border-stone-200 bg-stone-100 text-stone-400 line-through'
                }`}
              >
                {v.unit_label}
              </button>
            );
          })}
        </div>

        {/* Price + Action */}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            <div className="text-base font-extrabold leading-none text-stone-900">
              {formatINR(variant.price_inr)}
            </div>
            {variant.mrp_inr > variant.price_inr && (
              <div className="mt-0.5 text-[11px] font-medium text-stone-400 line-through">
                {formatINR(variant.mrp_inr)}
              </div>
            )}
          </div>

          {!available || !storeOpen ? (
            <button
              type="button"
              disabled
              className="rounded-xl border border-stone-200 bg-stone-100 px-3 py-1.5 text-xs font-bold text-stone-400"
            >
              {!storeOpen ? (lang === 'en' ? 'Closed' : 'మూసింది') : lang === 'en' ? 'Sold Out' : 'లేదు'}
            </button>
          ) : qty === 0 ? (
            <button
              type="button"
              onClick={() => onSetQty(product.id, variant.id, 1)}
              className="rounded-xl border border-market-600 bg-market-50 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-market-800 transition hover:bg-market-700 hover:text-white active:scale-95"
            >
              {lang === 'en' ? 'Add' : 'జోడించు'}
            </button>
          ) : (
            <div className="inline-flex items-center overflow-hidden rounded-xl bg-market-800 text-white shadow-sm">
              <button
                type="button"
                onClick={() => onSetQty(product.id, variant.id, qty - 1)}
                className="flex h-8 w-8 items-center justify-center transition hover:bg-market-700 active:scale-95"
                aria-label="Decrease quantity"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[24px] text-center text-xs font-extrabold">{qty}</span>
              <button
                type="button"
                onClick={() => onSetQty(product.id, variant.id, qty + 1)}
                className="flex h-8 w-8 items-center justify-center transition hover:bg-market-700 active:scale-95"
                aria-label="Increase quantity"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
