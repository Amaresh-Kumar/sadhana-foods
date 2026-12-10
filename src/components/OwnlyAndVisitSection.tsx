import { useState } from 'react';
import { Check, Copy, ExternalLink, MapPin, Phone } from 'lucide-react';
import { normalizePhoneForHref } from '../data/defaultSadhana.ts';
import type { StoreSettings } from '../types/sadhana.ts';
import { DeliveryPlatformMark } from './DeliveryPlatformMark.tsx';

interface OwnlyAndVisitSectionProps {
  settings: StoreSettings;
}

export function OwnlyAndVisitSection({ settings }: OwnlyAndVisitSectionProps) {
  const [copied, setCopied] = useState(false);

  const mapsQuery = encodeURIComponent(`Sadhana Foods, ${settings.address}`);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(settings.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const hasAnyDeliveryLink = Boolean(
    settings.ownlyUrl || settings.swiggyUrl || settings.zomatoUrl,
  );

  return (
    <section id="visit" className="py-14 lg:py-20 bg-surface-muted/65 border-t border-hairline">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Online Delivery Hub: Ownly, Swiggy & Zomato */}
          <div
            id="delivery"
            className="lg:col-span-6 rounded-xl bg-crimson text-white p-7 sm:p-10 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold tracking-wide text-gold">
                Doorstep delivery · Electronic City
              </p>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold leading-tight text-white text-balance">
                Order online on your favourite app
              </h2>
              <p className="mt-3 text-sm sm:text-base text-white/85 leading-relaxed max-w-md">
                Order direct on Ownly with zero extra fees, or get doorstep delivery through
                Swiggy and Zomato. Links open straight in the mobile app when installed.
              </p>
            </div>

            {hasAnyDeliveryLink ? (
              <div className="mt-7 space-y-3">
                {settings.ownlyUrl && (
                  <a
                    href={settings.ownlyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-4 p-4 rounded-xl bg-gold text-ink hover:brightness-[0.97] transition-all"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-9 h-9 rounded-lg bg-crimson text-gold font-display font-bold text-base inline-flex items-center justify-center shrink-0"
                      >
                        O
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-bold leading-tight text-ink">
                          Order on Ownly
                        </p>
                        <p className="mt-0.5 text-xs text-ink/80 truncate">
                          No delivery fee · No platform fee · Best direct price
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-ink whitespace-nowrap shrink-0">
                      <span>Order</span>
                      <ExternalLink
                        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                        strokeWidth={2.2}
                      />
                    </span>
                  </a>
                )}

                {settings.swiggyUrl && (
                  <a
                    href={settings.swiggyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-4 p-4 rounded-xl bg-surface text-ink hover:bg-canvas transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <DeliveryPlatformMark platform="swiggy" size="md" />
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-semibold leading-tight text-ink">
                          Order on Swiggy
                        </p>
                        <p className="mt-0.5 text-xs text-ink-secondary truncate">
                          Sadhana Foods · Electronic City Phase 1, Bengaluru
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D66308] whitespace-nowrap shrink-0">
                      <span>Order</span>
                      <ExternalLink
                        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                        strokeWidth={2}
                      />
                    </span>
                  </a>
                )}

                {settings.zomatoUrl && (
                  <a
                    href={settings.zomatoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-4 p-4 rounded-xl bg-surface text-ink hover:bg-canvas transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <DeliveryPlatformMark platform="zomato" size="md" />
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-semibold leading-tight text-ink">
                          Order on Zomato
                        </p>
                        <p className="mt-0.5 text-xs text-ink-secondary truncate">
                          Doorstep delivery via Zomato app &amp; web
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C82331] whitespace-nowrap shrink-0">
                      <span>Order</span>
                      <ExternalLink
                        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                        strokeWidth={2}
                      />
                    </span>
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-7 text-sm text-white/80">
                External delivery partner links are currently paused. Please order directly
                from our menu above or call the kitchen.
              </p>
            )}
          </div>

          {/* Visit & Contact Card */}
          <div className="lg:col-span-6 rounded-xl bg-surface border border-hairline p-7 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-crimson">
                Kitchen &amp; pickup counter
              </p>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold leading-tight text-ink text-balance">
                Visit Sadhana Foods
              </h2>

              <dl className="mt-6 space-y-5 text-sm">
                <div className="pt-5 border-t border-hairline">
                  <dt className="text-xs font-medium text-ink-muted">Address</dt>
                  <dd className="mt-1 text-base text-ink leading-relaxed">
                    {settings.address}
                  </dd>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-hairline">
                  <div>
                    <dt className="text-xs font-medium text-ink-muted">Phone</dt>
                    <dd className="mt-1">
                      <a
                        href={`tel:${normalizePhoneForHref(settings.phone)}`}
                        className="text-base font-semibold text-ink hover:text-crimson transition-colors tabular-nums"
                      >
                        {settings.phone}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-ink-muted">Hours &amp; status</dt>
                    <dd className="mt-1 text-sm text-ink leading-relaxed">
                      {settings.hours}
                      <span className="block mt-0.5 text-xs font-semibold">
                        <span
                          className={
                            settings.businessOpen ? 'text-forest' : 'text-crimson'
                          }
                        >
                          {settings.businessOpen
                            ? 'Currently accepting orders'
                            : 'Currently closed'}
                        </span>
                      </span>
                    </dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={`tel:${normalizePhoneForHref(settings.phone)}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover transition-colors whitespace-nowrap"
              >
                <Phone className="w-4 h-4" />
                <span>Call kitchen</span>
              </a>

              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-hairline-strong text-ink text-sm font-semibold hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4" />
                <span>Directions</span>
              </a>

              <button
                type="button"
                onClick={handleCopyAddress}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-hairline-strong text-ink-secondary text-sm font-medium hover:text-ink hover:border-ink/30 transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-forest" />
                    <span className="text-forest">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy address</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
