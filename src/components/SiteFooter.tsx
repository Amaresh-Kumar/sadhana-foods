import { useRef } from 'react';
import { BRAND_LOGO_URL, normalizePhoneForHref } from '../data/defaultSadhana.ts';
import type { AppView, StoreSettings } from '../types/sadhana.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface SiteFooterProps {
  settings: StoreSettings;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onSecretAdminTrigger?: () => void;
}

export function SiteFooter({
  settings,
  onNavigate,
  onSecretAdminTrigger,
}: SiteFooterProps) {
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleFooterLogoTap = () => {
    if (!onSecretAdminTrigger) return;
    tapCountRef.current += 1;
    if (tapTimerRef.current) {
      window.clearTimeout(tapTimerRef.current);
    }
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onSecretAdminTrigger();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2200);
  };

  return (
    <footer className="bg-surface border-t border-hairline no-print">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
          <div className="flex items-start gap-4 max-w-md">
            <img
              src={BRAND_LOGO_URL}
              alt="Sadhana Foods — Crafted with care, served with love"
              referrerPolicy="no-referrer"
              onClick={handleFooterLogoTap}
              className="w-20 h-20 rounded-xl bg-white border border-hairline object-contain p-1 shrink-0"
            />
            <div>
              <p className="font-display text-xl font-semibold text-crimson">
                {settings.name}
              </p>
              <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed">
                {settings.address}
              </p>
              <p className="mt-2 text-sm text-ink tabular-nums">
                <a
                  href={`tel:${normalizePhoneForHref(settings.phone)}`}
                  className="font-medium hover:text-crimson transition-colors"
                >
                  {settings.phone}
                </a>
                <span aria-hidden="true" className="mx-2 text-hairline-strong">
                  ·
                </span>
                <span className="text-ink-muted">{settings.hours}</span>
              </p>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-7 gap-y-3 text-sm font-medium text-ink-secondary"
          >
            <button
              type="button"
              onClick={() => onNavigate('storefront', 'menu')}
              className="hover:text-crimson transition-colors whitespace-nowrap"
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => onNavigate('storefront', 'reviews')}
              className="hover:text-crimson transition-colors whitespace-nowrap"
            >
              Reviews
            </button>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="hover:text-crimson transition-colors whitespace-nowrap"
            >
              My Orders
            </button>
            <PWAInstallButton variant="footer" />
            {settings.ownlyUrl && (
              <a
                href={settings.ownlyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-crimson transition-colors whitespace-nowrap"
              >
                Ownly
              </a>
            )}
            {settings.swiggyUrl && (
              <a
                href={settings.swiggyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FC8019] transition-colors whitespace-nowrap"
              >
                Swiggy
              </a>
            )}
            {settings.zomatoUrl && (
              <a
                href={settings.zomatoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#E23744] transition-colors whitespace-nowrap"
              >
                Zomato
              </a>
            )}
          </nav>
        </div>

        <div className="mt-8 pt-6 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-muted">
          <p>
            © {new Date().getFullYear()} {settings.name}. All rights reserved.
          </p>
          <p>{settings.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
