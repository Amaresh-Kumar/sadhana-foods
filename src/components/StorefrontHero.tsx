import { ArrowDown, ExternalLink } from 'lucide-react';
import { normalizePhoneForHref } from '../data/defaultSadhana.ts';
import type { StoreSettings } from '../types/sadhana.ts';
import { DeliveryPlatformMark } from './DeliveryPlatformMark.tsx';
import { DishImage } from './DishImage.tsx';

interface StorefrontHeroProps {
  settings: StoreSettings;
  availableCount: number;
  onExploreMenu: () => void;
}

export function StorefrontHero({
  settings,
  availableCount,
  onExploreMenu,
}: StorefrontHeroProps) {
  return (
    <section id="top" className="border-b border-hairline bg-canvas">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 lg:pt-14 lg:pb-12">
        {/* Balanced 2-Column Editorial Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center py-2 lg:py-6">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink-secondary mb-5">
              <span
                className={`font-semibold ${
                  settings.businessOpen ? 'text-forest' : 'text-crimson'
                }`}
              >
                {settings.businessOpen ? 'Open now' : 'Currently closed'}
              </span>
              <span aria-hidden="true" className="text-hairline-strong">
                ·
              </span>
              <span>{settings.neighborhood}</span>
            </div>

            <h1 className="font-display text-[clamp(2.35rem,4.3vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-ink text-balance">
              {settings.tagline}
            </h1>

            <p className="mt-5 text-base sm:text-lg leading-relaxed text-ink-secondary max-w-xl">
              {settings.subTagline} Slow-cooked Hyderabadi dum biryani, smoky clay-oven
              tandoori starters, homestyle curries, and wok-tossed rice and noodles prepared
              fresh in Electronic City.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onExploreMenu}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover active:scale-[0.99] transition-all whitespace-nowrap"
              >
                <span>Explore menu</span>
                <ArrowDown className="w-4 h-4" strokeWidth={2} />
              </button>

              {settings.ownlyUrl && (
                <a
                  href={settings.ownlyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-lg border border-hairline-strong bg-surface text-ink text-sm font-semibold hover:border-crimson/50 hover:text-crimson transition-colors whitespace-nowrap"
                >
                  <DeliveryPlatformMark platform="ownly" />
                  <span>Order on Ownly</span>
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={2} />
                </a>
              )}
            </div>

            {(settings.swiggyUrl || settings.zomatoUrl) && (
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-secondary">
                <span className="text-xs font-medium text-ink-muted">Also order on</span>
                {settings.swiggyUrl && (
                  <a
                    href={settings.swiggyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-[#FC8019] transition-colors whitespace-nowrap"
                  >
                    <DeliveryPlatformMark platform="swiggy" />
                    <span>Swiggy</span>
                    <ExternalLink className="w-3 h-3 text-ink-muted" strokeWidth={2} />
                  </a>
                )}
                {settings.swiggyUrl && settings.zomatoUrl && (
                  <span aria-hidden="true" className="text-hairline-strong">
                    ·
                  </span>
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
                    <ExternalLink className="w-3 h-3 text-ink-muted" strokeWidth={2} />
                  </a>
                )}
              </div>
            )}

            {!settings.businessOpen && (
              <p className="mt-5 text-sm text-crimson font-medium">
                Online delivery &amp; dine-in requests are paused right now. You can still browse
                the full menu below.
              </p>
            )}
          </div>

          {/* Right Media Column */}
          <div className="lg:col-span-6">
            <DishImage
              hero
              alt="Sadhana Foods dining spread with Hyderabadi Dum Biryani in a copper handi, tandoori chicken, flaky tandoori roti, cucumber raita, and mirchi ka salan"
              className="w-full aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[420px] rounded-xl border border-hairline"
            />
          </div>
        </div>

        {/* Full-Width 4-Column Highlights Strip Below Hero Split */}
        <div className="mt-10 pt-8 border-t border-hairline grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          <div>
            <p className="text-sm font-semibold text-ink">Online delivery apps</p>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
              Zero extra fees on Ownly · Also live on Swiggy &amp; Zomato
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">Delivery &amp; dine-in</p>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
              Order ahead for doorstep delivery or fresh table service
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink tabular-nums">
              {availableCount} dishes fresh today
            </p>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
              Biryani, tandoor starters, curries, breads & wok bowls
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink tabular-nums">
              <a
                href={`tel:${normalizePhoneForHref(settings.phone)}`}
                className="hover:text-crimson transition-colors"
              >
                {settings.phone}
              </a>
            </p>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
              {settings.hours}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
