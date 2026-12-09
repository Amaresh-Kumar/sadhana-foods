import { useState } from 'react';
import { LogOut, Menu, ShoppingBag, User, X } from 'lucide-react';
import { BRAND_LOGO_URL, formatINR } from '../data/defaultSadhana.ts';
import type { AppView, AuthUser } from '../types/sadhana.ts';

interface TopBarProps {
  view: AppView;
  authUser: AuthUser | null;
  onNavigate: (view: AppView, sectionId?: string) => void;
  cartCount: number;
  cartTotal: number;
  activeOrderCount: number;
  onOpenCart: () => void;
  onOpenCustomerAuth: () => void;
  onSignOut: () => void;
}

export function TopBar({
  view,
  authUser,
  onNavigate,
  cartCount,
  cartTotal,
  activeOrderCount,
  onOpenCart,
  onOpenCustomerAuth,
  onSignOut,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLink = (nextView: AppView, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(nextView, sectionId);
  };

  const firstName = authUser?.name?.split(' ')[0] || 'Account';

  return (
    <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-sm border-b border-hairline no-print">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Official brand logo & wordmark */}
        <button
          type="button"
          onClick={() => handleLink('storefront', 'top')}
          className="inline-flex items-center gap-2.5 shrink-0 text-left hover:opacity-85 transition-opacity"
        >
          <img
            src={BRAND_LOGO_URL}
            alt="Sadhana Foods logo"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-lg bg-white border border-hairline object-contain p-0.5 shrink-0"
          />
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-crimson whitespace-nowrap">
            Sadhana Foods
          </span>
        </button>

        {/* Zone 2: Customer navigation links (Admin link only shown when signed in as Admin) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-secondary"
        >
          <button
            type="button"
            onClick={() => handleLink('storefront', 'menu')}
            className={`py-1 whitespace-nowrap shrink-0 border-b transition-colors ${
              view === 'storefront'
                ? 'text-ink border-crimson'
                : 'border-transparent hover:text-ink hover:border-hairline-strong'
            }`}
          >
            Menu
          </button>
          <button
            type="button"
            onClick={() => handleLink('storefront', 'reviews')}
            className="py-1 whitespace-nowrap shrink-0 border-b border-transparent hover:text-ink hover:border-hairline-strong transition-colors"
          >
            Reviews
          </button>
          <button
            type="button"
            onClick={() => handleLink('orders')}
            className={`py-1 whitespace-nowrap shrink-0 border-b transition-colors ${
              view === 'orders'
                ? 'text-ink border-crimson'
                : 'border-transparent hover:text-ink hover:border-hairline-strong'
            }`}
          >
            {authUser && activeOrderCount > 0 ? `Orders (${activeOrderCount})` : 'Orders'}
          </button>
          <button
            type="button"
            onClick={() => handleLink('storefront', 'visit')}
            className="py-1 whitespace-nowrap shrink-0 border-b border-transparent hover:text-ink hover:border-hairline-strong transition-colors"
          >
            Visit Us
          </button>
          {authUser?.role === 'admin' && (
            <button
              type="button"
              onClick={() => handleLink('admin')}
              className={`py-1 whitespace-nowrap shrink-0 border-b transition-colors ${
                view === 'admin'
                  ? 'text-ink border-crimson'
                  : 'border-transparent hover:text-ink hover:border-hairline-strong'
              }`}
            >
              Dashboard
            </button>
          )}
        </nav>

        {/* Zone 3: Customer account & Order Bag */}
        <div className="flex items-center gap-2.5 shrink-0">
          {authUser ? (
            <div className="hidden sm:inline-flex items-center gap-1.5">
              <span className="text-xs font-medium text-ink-secondary px-1 whitespace-nowrap">
                Hi, {firstName}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border border-hairline-strong bg-surface text-xs font-medium text-ink-secondary hover:text-crimson hover:border-crimson/50 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenCustomerAuth}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-hairline-strong bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Sign in</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover active:scale-[0.99] transition-all whitespace-nowrap shrink-0 tabular-nums"
            aria-label={`Open order bag, ${cartCount} items`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={2} />
            {cartCount > 0 ? (
              <span>
                Bag ({cartCount}) · {formatINR(cartTotal)}
              </span>
            ) : (
              <span>Order Bag</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-ink hover:bg-surface-muted transition-colors"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-hairline bg-surface px-4 py-3">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <button
              type="button"
              onClick={() => handleLink('storefront', 'menu')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                view === 'storefront' ? 'bg-crimson-soft text-crimson' : 'text-ink hover:bg-surface-muted'
              }`}
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => handleLink('storefront', 'reviews')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-ink hover:bg-surface-muted transition-colors"
            >
              Reviews
            </button>
            <button
              type="button"
              onClick={() => handleLink('orders')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                view === 'orders' ? 'bg-crimson-soft text-crimson' : 'text-ink hover:bg-surface-muted'
              }`}
            >
              {authUser && activeOrderCount > 0
                ? `My Orders (${activeOrderCount} active)`
                : 'My Orders'}
            </button>
            <button
              type="button"
              onClick={() => handleLink('storefront', 'visit')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-ink hover:bg-surface-muted transition-colors"
            >
              Visit Us
            </button>
            {authUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => handleLink('admin')}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  view === 'admin' ? 'bg-crimson-soft text-crimson' : 'text-ink hover:bg-surface-muted'
                }`}
              >
                Kitchen Dashboard
              </button>
            )}
            <div className="pt-2 mt-1 border-t border-hairline">
              {authUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-crimson hover:bg-crimson-soft transition-colors"
                >
                  Sign out ({authUser.name})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenCustomerAuth();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-crimson hover:bg-crimson-soft transition-colors"
                >
                  Customer sign in / register
                </button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
