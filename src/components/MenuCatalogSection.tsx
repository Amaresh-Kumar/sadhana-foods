import { useMemo, useState } from 'react';
import { Download, Image as ImageIcon, Maximize2, Minus, Plus, Search, X } from 'lucide-react';
import {
  DISH_CATEGORIES,
  OFFICIAL_MENU_IMAGE_URL,
  formatINR,
} from '../data/defaultSadhana.ts';
import type { DietaryType, MenuItem } from '../types/sadhana.ts';
import { DietaryMark } from './DietaryMark.tsx';
import { DishImage } from './DishImage.tsx';
import { MenuCardLightbox } from './MenuCardLightbox.tsx';

interface MenuCatalogSectionProps {
  menu: MenuItem[];
  cart: Record<number, number>;
  businessOpen: boolean;
  priceDisclaimer: string;
  onChangeQty: (id: number, delta: number) => void;
  onSelectDish: (dish: MenuItem) => void;
}

const ALL_CATEGORIES = ['All', ...DISH_CATEGORIES] as const;
const DIETARY_OPTIONS: ('All' | DietaryType)[] = ['All', 'Veg', 'Egg', 'Non-Veg'];

export function MenuCatalogSection({
  menu,
  cart,
  businessOpen,
  priceDisclaimer,
  onChangeQty,
  onSelectDish,
}: MenuCatalogSectionProps) {
  const [category, setCategory] = useState<string>('All');
  const [dietary, setDietary] = useState<'All' | DietaryType>('All');
  const [search, setSearch] = useState('');
  const [menuImageOpen, setMenuImageOpen] = useState(false);
  const [menuImgFailed, setMenuImgFailed] = useState(false);

  const availableItems = useMemo(() => menu.filter((item) => item.available), [menu]);
  const soldOutCount = menu.length - availableItems.length;

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return availableItems.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (dietary !== 'All' && item.dietary !== dietary) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [availableItems, category, dietary, search]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: availableItems.length };
    for (const cat of DISH_CATEGORIES) {
      counts[cat] = availableItems.filter((m) => m.category === cat).length;
    }
    return counts;
  }, [availableItems]);

  const groupedMenu = useMemo(() => {
    return DISH_CATEGORIES.map((cat) => ({
      category: cat,
      items: menu.filter((item) => item.category === cat),
    })).filter((group) => group.items.length > 0);
  }, [menu]);

  const clearFilters = () => {
    setCategory('All');
    setDietary('All');
    setSearch('');
  };

  return (
    <section id="menu" className="py-14 lg:py-20 bg-canvas">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-hairline">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink text-balance">
              Explore our menu
            </h2>
            <p className="mt-2 text-sm sm:text-base text-ink-secondary">
              Freshly prepared favourites
              <span aria-hidden="true" className="mx-2 text-hairline-strong">
                ·
              </span>
              <span className="tabular-nums">{availableItems.length} available</span>
              {soldOutCount > 0 && (
                <>
                  <span aria-hidden="true" className="mx-2 text-hairline-strong">
                    ·
                  </span>
                  <span className="tabular-nums text-ink-muted">
                    {soldOutCount} sold out
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Search Input & Printed Menu Trigger */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            <button
              type="button"
              onClick={() => setMenuImageOpen(true)}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-surface border border-hairline-strong text-sm font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-4 h-4" strokeWidth={2} />
              <span>View menu card</span>
            </button>

            <div className="relative w-full md:w-72">
              <Search
                className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={2}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes…"
                aria-label="Search menu dishes"
                className="w-full h-11 pl-10 pr-9 rounded-lg bg-surface border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Interactive Category Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Filter menu by category"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-surface-muted rounded-lg"
          >
            {ALL_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-2 min-h-[38px] rounded-md text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all tabular-nums ${
                    active
                      ? 'bg-crimson text-white shadow-xs'
                      : 'text-ink-secondary hover:text-ink hover:bg-surface/70'
                  }`}
                >
                  {cat}{' '}
                  <span className={active ? 'text-white/80' : 'text-ink-muted'}>
                    ({categoryCounts[cat] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Dietary Filter Segmented Toggle */}
          <div
            role="group"
            aria-label="Filter menu by dietary preference"
            className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg self-start lg:self-auto"
          >
            {DIETARY_OPTIONS.map((opt) => {
              const active = dietary === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDietary(opt)}
                  className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dish Grid */}
        {filteredDishes.length === 0 ? (
          <div className="mt-10 py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
            <p className="font-display text-xl font-semibold text-ink">
              No matching dishes found
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              Try a different search term or reset your active category filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 px-4 py-2 min-h-[40px] rounded-lg border border-hairline-strong text-sm font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {filteredDishes.map((dish) => {
              const qty = cart[dish.id] || 0;
              return (
                <article
                  key={dish.id}
                  className="group flex flex-col bg-surface rounded-xl border border-hairline overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                >
                  {/* Uniform 4:3 Image Top */}
                  <button
                    type="button"
                    onClick={() => onSelectDish(dish)}
                    className="block w-full text-left focus-visible:outline-none"
                    aria-label={`View details for ${dish.name}`}
                  >
                    <DishImage
                      imageKey={dish.imageKey}
                      alt={dish.name}
                      interactiveZoom
                      className="w-full aspect-[4/3]"
                    />
                  </button>

                  {/* Card Body with Consistent Field Order */}
                  <div className="flex flex-col flex-1 p-5">
                    {/* Clean Unboxed Metadata Line (Zero Pills) */}
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-ink-muted">
                      <DietaryMark type={dish.dietary} />
                      <span aria-hidden="true">·</span>
                      <span>{dish.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{dish.prepMinutes} min</span>
                      {dish.highlightNote && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-gold-deep">
                            {dish.highlightNote}
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectDish(dish)}
                      className="mt-2.5 text-left font-display text-lg font-semibold leading-snug text-ink group-hover:text-crimson transition-colors"
                    >
                      {dish.name}
                    </button>

                    <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed line-clamp-2">
                      {dish.description}
                    </p>

                    {/* Aligned Price & Quantity Stepper Baseline */}
                    <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                      <span className="text-base font-semibold text-ink tabular-nums">
                        {formatINR(dish.price)}
                      </span>

                      {qty > 0 ? (
                        <div className="inline-flex items-center rounded-lg border border-crimson bg-crimson-soft overflow-hidden">
                          <button
                            type="button"
                            onClick={() => onChangeQty(dish.id, -1)}
                            aria-label={`Decrease quantity of ${dish.name}`}
                            className="w-10 h-10 flex items-center justify-center text-crimson hover:bg-crimson/10 transition-colors"
                          >
                            <Minus className="w-4 h-4" strokeWidth={2.2} />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold text-crimson tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onChangeQty(dish.id, 1)}
                            disabled={!businessOpen}
                            aria-label={`Increase quantity of ${dish.name}`}
                            className="w-10 h-10 flex items-center justify-center bg-crimson text-white hover:bg-crimson-hover disabled:opacity-50 transition-colors"
                          >
                            <Plus className="w-4 h-4" strokeWidth={2.2} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onChangeQty(dish.id, 1)}
                          disabled={!businessOpen}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" strokeWidth={2.2} />
                          <span>{businessOpen ? 'Add' : 'Closed'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Official Printed Menu Card Showcase */}
        <div
          id="menu-card"
          className="mt-14 pt-12 border-t border-hairline grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
        >
          {/* Left: Embedded Printed Menu Photograph */}
          <div className="lg:col-span-5">
            <div className="rounded-xl bg-surface border border-hairline p-2.5">
              {menuImgFailed ? (
                <div className="aspect-[3/4] rounded-lg bg-surface-muted flex flex-col items-center justify-center p-6 text-center">
                  <ImageIcon className="w-8 h-8 text-ink-muted mb-2" strokeWidth={1.6} />
                  <p className="text-sm font-medium text-ink">
                    Printed menu image unavailable
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Use the complete rate list beside this panel to browse and order.
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setMenuImageOpen(true)}
                  aria-label="Open full-size Sadhana Foods printed menu card"
                  className="group relative block w-full overflow-hidden rounded-lg bg-surface-muted text-left focus-visible:outline-none"
                >
                  <img
                    src={OFFICIAL_MENU_IMAGE_URL}
                    alt="Sadhana Foods official printed menu card showing Biryani, Tandoori, Starters, Breads, Curries, and Rice & Noodles with INR prices"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setMenuImgFailed(true)}
                    className="w-full h-auto block rounded-lg transition-transform duration-300 group-hover:scale-[1.015]"
                  />
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink/80 text-white text-xs font-semibold backdrop-blur-[2px] group-hover:bg-crimson transition-colors">
                    <Maximize2 className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>Zoom</span>
                  </span>
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMenuImageOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-crimson text-white text-xs sm:text-sm font-semibold hover:bg-crimson-hover transition-colors whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Open full menu</span>
              </button>
              <a
                href={OFFICIAL_MENU_IMAGE_URL}
                download="Sadhana-Foods-Menu.png"
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg border border-hairline-strong bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Download image</span>
              </a>
            </div>
          </div>

          {/* Right: Synced Quick-Reference Rate Card */}
          <div className="lg:col-span-7">
            <div className="pb-5 border-b border-hairline">
              <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Official printed menu
              </h3>
              <p className="mt-1.5 text-sm text-ink-secondary">
                Crafted with care. Served with love.
                <span aria-hidden="true" className="mx-2 text-hairline-strong">
                  ·
                </span>
                <span className="tabular-nums">{menu.length} items</span>
                <span aria-hidden="true" className="mx-2 text-hairline-strong">
                  ·
                </span>
                Tap any dish to view or add to bag
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-7">
              {groupedMenu.map((group) => (
                <div key={group.category}>
                  <h4 className="font-display text-base font-semibold text-ink pb-2 border-b border-hairline-strong">
                    {group.category}
                  </h4>
                  <ul className="divide-y divide-hairline">
                    {group.items.map((dish) => {
                      const qty = cart[dish.id] || 0;
                      const canOrder = businessOpen && dish.available;
                      return (
                        <li
                          key={dish.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectDish(dish)}
                            className="min-w-0 flex items-center gap-2 text-left group/row"
                          >
                            <DietaryMark type={dish.dietary} />
                            <span
                              className={`text-sm truncate transition-colors ${
                                dish.available
                                  ? 'text-ink font-medium group-hover/row:text-crimson'
                                  : 'text-ink-muted line-through'
                              }`}
                            >
                              {dish.name}
                            </span>
                          </button>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <span
                              className={`text-sm font-semibold tabular-nums ${
                                dish.available ? 'text-ink' : 'text-ink-muted'
                              }`}
                            >
                              {formatINR(dish.price)}
                            </span>

                            {!dish.available ? (
                              <span className="text-[11px] font-medium text-ink-muted w-7 text-right">
                                Out
                              </span>
                            ) : qty > 0 ? (
                              <div className="inline-flex items-center rounded-md border border-crimson bg-crimson-soft overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => onChangeQty(dish.id, -1)}
                                  aria-label={`Decrease quantity of ${dish.name}`}
                                  className="w-7 h-7 flex items-center justify-center text-crimson hover:bg-crimson/10 transition-colors"
                                >
                                  <Minus className="w-3.5 h-3.5" strokeWidth={2.2} />
                                </button>
                                <span className="w-5 text-center text-xs font-semibold text-crimson tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onChangeQty(dish.id, 1)}
                                  disabled={!canOrder}
                                  aria-label={`Increase quantity of ${dish.name}`}
                                  className="w-7 h-7 flex items-center justify-center bg-crimson text-white hover:bg-crimson-hover disabled:opacity-50 transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onChangeQty(dish.id, 1)}
                                disabled={!canOrder}
                                aria-label={`Add ${dish.name} to bag`}
                                className="w-7 h-7 rounded-md border border-hairline-strong bg-surface flex items-center justify-center text-ink hover:border-crimson hover:bg-crimson hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-8 text-xs text-ink-muted">{priceDisclaimer}</p>
      </div>

      <MenuCardLightbox open={menuImageOpen} onClose={() => setMenuImageOpen(false)} />
    </section>
  );
}
