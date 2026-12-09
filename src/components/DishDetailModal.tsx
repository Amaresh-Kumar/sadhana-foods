import { useEffect } from 'react';
import { Clock, ExternalLink, Flame, Minus, Plus, X } from 'lucide-react';
import { formatINR } from '../data/defaultSadhana.ts';
import type { MenuItem, StoreSettings } from '../types/sadhana.ts';
import { DeliveryPlatformMark } from './DeliveryPlatformMark.tsx';
import { DietaryMark } from './DietaryMark.tsx';
import { DishImage } from './DishImage.tsx';

interface DishDetailModalProps {
  dish: MenuItem | null;
  qty: number;
  settings: StoreSettings;
  businessOpen: boolean;
  onClose: () => void;
  onChangeQty: (id: number, delta: number) => void;
  onOpenCart: () => void;
}

export function DishDetailModal({
  dish,
  qty,
  settings,
  businessOpen,
  onClose,
  onChangeQty,
  onOpenCart,
}: DishDetailModalProps) {
  useEffect(() => {
    if (!dish) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dish, onClose]);

  if (!dish) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-surface border border-hairline overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <DishImage imageKey={dish.imageKey} alt={dish.name} className="w-full aspect-[4/3]" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dish details"
            className="absolute top-3 right-3 w-10 h-10 rounded-lg bg-surface/95 text-ink flex items-center justify-center hover:bg-surface transition-colors shadow-sm"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-ink-muted">
            <DietaryMark type={dish.dietary} />
            <span aria-hidden="true">·</span>
            <span>{dish.category}</span>
            {dish.highlightNote && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-gold-deep">{dish.highlightNote}</span>
              </>
            )}
          </div>

          <h3
            id="dish-modal-title"
            className="mt-2 font-display text-2xl font-semibold text-ink leading-tight"
          >
            {dish.name}
          </h3>

          <p className="mt-3 text-sm sm:text-base text-ink-secondary leading-relaxed">
            {dish.description}
          </p>

          <div className="mt-5 pt-4 border-t border-hairline flex items-center gap-6 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-ink-muted" />
              <span className="tabular-nums">Ready in ~{dish.prepMinutes} mins</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-ink-muted" />
              <span>Spice: {dish.spiceLevel}</span>
            </span>
          </div>

          <div className="mt-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-ink-muted">Price</p>
              <p className="text-xl font-semibold text-ink tabular-nums">
                {formatINR(dish.price)}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {qty > 0 ? (
                <>
                  <div className="inline-flex items-center rounded-lg border border-crimson bg-crimson-soft overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onChangeQty(dish.id, -1)}
                      aria-label={`Remove one ${dish.name}`}
                      className="w-10 h-11 flex items-center justify-center text-crimson hover:bg-crimson/10 transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold text-crimson tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeQty(dish.id, 1)}
                      disabled={!businessOpen}
                      aria-label={`Add one more ${dish.name}`}
                      className="w-10 h-11 flex items-center justify-center bg-crimson text-white hover:bg-crimson-hover disabled:opacity-50 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCart();
                    }}
                    className="px-4 py-2.5 min-h-[44px] rounded-lg bg-ink text-white text-sm font-semibold hover:bg-ink/90 transition-colors whitespace-nowrap"
                  >
                    View bag
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!businessOpen || !dish.available}
                  onClick={() => onChangeQty(dish.id, 1)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {!dish.available
                      ? 'Sold out'
                      : businessOpen
                        ? `Add · ${formatINR(dish.price)}`
                        : 'Store closed'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {(settings.ownlyUrl || settings.swiggyUrl || settings.zomatoUrl) && (
            <div className="mt-5 pt-4 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-ink-muted font-medium">Order delivery on</span>
              <div className="flex flex-wrap items-center gap-3">
                {settings.ownlyUrl && (
                  <a
                    href={settings.ownlyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-crimson transition-colors whitespace-nowrap"
                  >
                    <DeliveryPlatformMark platform="ownly" />
                    <span>Ownly</span>
                    <ExternalLink className="w-3 h-3 text-ink-muted" />
                  </a>
                )}
                {settings.swiggyUrl && (
                  <a
                    href={settings.swiggyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-[#FC8019] transition-colors whitespace-nowrap"
                  >
                    <DeliveryPlatformMark platform="swiggy" />
                    <span>Swiggy</span>
                    <ExternalLink className="w-3 h-3 text-ink-muted" />
                  </a>
                )}
                {settings.zomatoUrl && (
                  <a
                    href={settings.zomatoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-[#E23744] transition-colors whitespace-nowrap"
                  >
                    <DeliveryPlatformMark platform="zomato" />
                    <span>Zomato</span>
                    <ExternalLink className="w-3 h-3 text-ink-muted" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
