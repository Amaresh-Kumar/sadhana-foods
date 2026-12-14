import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatINR } from '../data/defaultSadhana.ts';
import {
  validateRealFullName,
  validateRealMobileNumber,
} from '../lib/validation.ts';
import type { AuthUser, MenuItem, OrderType, StoreSettings } from '../types/sadhana.ts';
import { DeliveryPlatformMark } from './DeliveryPlatformMark.tsx';
import { DietaryMark } from './DietaryMark.tsx';

export interface PendingOrderDraft {
  customer: string;
  phone: string;
  orderType: OrderType;
  deliveryAddress?: string;
  notes: string;
}

interface CartDrawerProps {
  open: boolean;
  menu: MenuItem[];
  cart: Record<number, number>;
  settings: StoreSettings;
  authUser: AuthUser | null;
  authChecking?: boolean;
  businessOpen: boolean;
  submitting: boolean;
  onClose: () => void;
  onChangeQty: (id: number, delta: number) => void;
  onClearCart: () => void;
  onOpenCustomerAuth: (options?: {
    name?: string;
    phone?: string;
    mode?: 'login' | 'register';
    pendingOrder?: PendingOrderDraft;
  }) => void;
  onPlaceOrder: (details: PendingOrderDraft) => Promise<string | null>;
}

export function CartDrawer({
  open,
  menu,
  cart,
  settings,
  authUser,
  authChecking = false,
  businessOpen,
  submitting,
  onClose,
  onChangeQty,
  onClearCart,
  onOpenCustomerAuth,
  onPlaceOrder,
}: CartDrawerProps) {
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('Delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);

  useEffect(() => {
    if (!authUser) return;
    setCustomer((prev) => (prev.trim() ? prev : authUser.name));
    if (authUser.phone) {
      setPhone((prev) => (prev.trim() ? prev : authUser.phone!));
    }
  }, [authUser]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const cartItems = menu.filter((m) => (cart[m.id] || 0) > 0);
  const unavailableInBag = cartItems.filter((m) => !m.available);
  const itemCount = cartItems.reduce((sum, m) => sum + (cart[m.id] || 0), 0);
  const subtotal = cartItems.reduce((sum, m) => sum + m.price * (cart[m.id] || 0), 0);
  const activeDeliveryCharge =
    orderType === 'Delivery' ? Math.max(0, Math.round(settings.deliveryCharge ?? 0)) : 0;
  const orderTotal = subtotal + activeDeliveryCharge;

  const hasDeliveryLinks = Boolean(
    settings.ownlyUrl || settings.swiggyUrl || settings.zomatoUrl,
  );

  const copyOrderSummary = (platformName: string) => {
    if (cartItems.length === 0) return;
    const summary = cartItems
      .map((item) => `${cart[item.id]}× ${item.name}`)
      .join(', ');
    void navigator.clipboard
      ?.writeText(`Sadhana Foods order: ${summary}`)
      .then(() => {
        setCopiedPlatform(platformName);
        window.setTimeout(() => setCopiedPlatform(null), 3000);
      })
      .catch(() => {});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (itemCount === 0) {
      setError('Add at least one dish to place an order.');
      return;
    }
    if (!businessOpen) {
      setError('The kitchen is currently closed for new orders.');
      return;
    }
    if (unavailableInBag.length > 0) {
      setError(
        `Please remove sold-out item(s): ${unavailableInBag.map((d) => d.name).join(', ')}.`,
      );
      return;
    }
    const nameCheck = validateRealFullName(customer);
    if (!nameCheck.valid) {
      setError(nameCheck.error ?? 'Please enter your real full name.');
      return;
    }
    const phoneCheck = validateRealMobileNumber(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error ?? 'Please enter a valid 10-digit mobile number for order updates.');
      return;
    }
    if (orderType === 'Delivery' && deliveryAddress.trim().length < 5) {
      setError('Please enter your delivery address (at least 5 characters).');
      return;
    }

    const draft: PendingOrderDraft = {
      customer: nameCheck.cleaned,
      phone: phoneCheck.digits,
      orderType,
      deliveryAddress: orderType === 'Delivery' ? deliveryAddress.trim() : undefined,
      notes: notes.trim(),
    };

    if (!authUser) {
      onOpenCustomerAuth({
        name: nameCheck.cleaned,
        phone: phoneCheck.digits,
        mode: 'register',
        pendingOrder: draft,
      });
      return;
    }

    const errMsg = await onPlaceOrder(draft);

    if (errMsg) {
      setError(errMsg);
    } else {
      setNotes('');
      setDeliveryAddress('');
      setError(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/45 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface h-full flex flex-col border-l border-hairline shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-hairline flex items-center justify-between gap-4">
          <div>
            <h2
              id="cart-drawer-title"
              className="font-display text-xl font-semibold text-ink"
            >
              Your order bag
            </h2>
            <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
              {itemCount === 0
                ? 'Empty'
                : `${itemCount} ${itemCount === 1 ? 'item' : 'items'} · ${formatINR(subtotal)}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {itemCount > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="text-xs font-medium text-ink-muted hover:text-crimson px-2.5 py-1.5 rounded-md transition-colors"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close order bag"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-surface-muted hover:text-ink transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        {cartItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-surface-muted flex items-center justify-center text-ink-muted mb-4">
              <ShoppingBag className="w-6 h-6" strokeWidth={1.6} />
            </div>
            <p className="font-display text-lg font-semibold text-ink">
              Your bag is empty
            </p>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              Explore our menu and add Hyderabadi Dum Biryani, tandoori starters, or wok
              favourites.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-5 py-2.5 min-h-[44px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover transition-colors"
            >
              Browse menu
            </button>

            {hasDeliveryLinks && (
              <div className="mt-8 pt-6 border-t border-hairline w-full">
                <p className="text-xs font-medium text-ink-muted mb-3">
                  Or order delivery via
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {settings.ownlyUrl && (
                    <a
                      href={settings.ownlyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline-strong bg-canvas text-xs font-semibold text-ink hover:border-crimson transition-colors whitespace-nowrap"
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline-strong bg-canvas text-xs font-semibold text-ink hover:border-[#FC8019] transition-colors whitespace-nowrap"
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline-strong bg-canvas text-xs font-semibold text-ink hover:border-[#E23744] transition-colors whitespace-nowrap"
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
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {!businessOpen && (
                <div className="p-3.5 rounded-lg bg-crimson-soft border border-crimson/20 text-xs text-crimson leading-relaxed">
                  Sadhana Foods is currently marked closed. Orders cannot be placed until
                  the kitchen reopens.
                </div>
              )}

              {/* Itemized List */}
              <div className="divide-y divide-hairline">
                {cartItems.map((item) => {
                  const qty = cart[item.id] || 0;
                  return (
                    <div
                      key={item.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <DietaryMark type={item.dietary} showLabel={false} />
                          <p
                            className={`text-sm font-semibold truncate ${
                              item.available ? 'text-ink' : 'text-ink-muted line-through'
                            }`}
                          >
                            {item.name}
                          </p>
                        </div>
                        <p className="mt-1 text-xs text-ink-muted tabular-nums">
                          {formatINR(item.price)} × {qty} ={' '}
                          <span className="font-semibold text-ink">
                            {formatINR(item.price * qty)}
                          </span>
                          {!item.available && (
                            <span className="ml-2 text-crimson font-semibold">Sold out</span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex items-center rounded-lg border border-hairline-strong bg-canvas overflow-hidden">
                          <button
                            type="button"
                            onClick={() => onChangeQty(item.id, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-ink hover:bg-surface-muted transition-colors"
                          >
                            {qty === 1 ? (
                              <Trash2 className="w-3.5 h-3.5 text-ink-muted" />
                            ) : (
                              <Minus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <span className="w-7 text-center text-xs font-semibold text-ink tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onChangeQty(item.id, 1)}
                            disabled={!item.available}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-ink hover:bg-surface-muted disabled:opacity-40 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Order Type Selector */}
              <div className="pt-5 border-t border-hairline">
                <label className="block text-xs font-semibold text-ink mb-2">
                  Order preference
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface-muted rounded-lg">
                  {(['Dine-in', 'Delivery'] as OrderType[]).map((type) => {
                    const active = orderType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setOrderType(type);
                          if (error) setError(null);
                        }}
                        className={`py-2 min-h-[38px] rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                          active
                            ? 'bg-crimson text-white shadow-xs'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Customer Details */}
              <div className="space-y-3.5">
                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Your full name <span className="text-crimson">*</span>
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    autoComplete="name"
                    value={customer}
                    onChange={(e) => {
                      setCustomer(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Rahul Sharma"
                    maxLength={80}
                    required
                    className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Mobile number <span className="text-crimson">*</span>
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. 98450 12345"
                    required
                    className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors tabular-nums"
                  />
                </div>

                {orderType === 'Delivery' && (
                  <div>
                    <label
                      htmlFor="checkout-address"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      Delivery address <span className="text-crimson">*</span>
                    </label>
                    <textarea
                      id="checkout-address"
                      rows={2}
                      value={deliveryAddress}
                      onChange={(e) => {
                        setDeliveryAddress(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Flat / house no., building, street, Electronic City landmark…"
                      maxLength={240}
                      required
                      className="w-full p-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors resize-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="checkout-notes"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    {orderType === 'Delivery'
                      ? 'Delivery & cooking instructions'
                      : 'Cooking instructions'}{' '}
                    <span className="font-normal text-ink-muted">(optional)</span>
                  </label>
                  <textarea
                    id="checkout-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      orderType === 'Delivery'
                        ? 'Call on arrival, less spicy, extra raita…'
                        : 'Less spicy, extra raita, table preference…'
                    }
                    maxLength={240}
                    className="w-full p-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors resize-none"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-crimson-soft border border-crimson/25 text-xs font-medium text-crimson"
                >
                  {error}
                </div>
              )}
            </div>

            {/* Sticky Footer Summary */}
            <div className="px-6 py-5 border-t border-hairline bg-canvas space-y-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-ink-secondary">
                  <span>Item total</span>
                  <span className="tabular-nums">{formatINR(subtotal)}</span>
                </div>
                {orderType === 'Delivery' ? (
                  <div className="flex justify-between text-ink-secondary">
                    <span>Delivery charge</span>
                    <span className="font-medium text-ink tabular-nums">
                      {activeDeliveryCharge > 0 ? formatINR(activeDeliveryCharge) : '₹0'}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-between text-ink-secondary">
                    <span>Platform & packaging fee</span>
                    <span className="text-forest font-medium tabular-nums">₹0</span>
                  </div>
                )}
                <div className="pt-2 border-t border-hairline flex justify-between text-base font-semibold text-ink">
                  <span>
                    {orderType === 'Delivery'
                      ? 'Total payable'
                      : 'Total payable at counter'}
                  </span>
                  <span className="tabular-nums">{formatINR(orderTotal)}</span>
                </div>
              </div>

              {authUser ? (
                <button
                  type="submit"
                  disabled={submitting || !businessOpen || unavailableInBag.length > 0}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed transition-colors tabular-nums"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Sending to kitchen…'
                      : `Place ${orderType.toLowerCase()} order · ${formatINR(orderTotal)}`}
                  </span>
                </button>
              ) : authChecking ? (
                <button
                  type="button"
                  disabled
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-lg bg-surface-muted text-ink-muted text-sm font-semibold cursor-wait tabular-nums"
                >
                  <span>Restoring your session…</span>
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    type="submit"
                    disabled={submitting || !businessOpen || unavailableInBag.length > 0}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:bg-surface-muted disabled:text-ink-muted disabled:cursor-not-allowed transition-colors tabular-nums"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Continue &amp; place order · {formatINR(orderTotal)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCustomerAuth({
                        name: customer.trim(),
                        phone: phone.trim(),
                        mode: 'login',
                      })
                    }
                    className="w-full text-center text-xs font-medium text-ink-secondary hover:text-crimson transition-colors"
                  >
                    Already registered? Sign in once
                  </button>
                </div>
              )}

              <p className="text-[11px] text-ink-muted text-center">
                {orderType === 'Delivery'
                  ? 'Pay via UPI or cash on delivery.'
                  : 'Pay via UPI or cash when you dine at the counter.'}
              </p>

              {hasDeliveryLinks && (
                <div className="pt-3 border-t border-hairline">
                  <p className="text-[11px] font-medium text-ink-muted text-center mb-2">
                    {copiedPlatform ? (
                      <span className="inline-flex items-center gap-1 text-forest font-semibold">
                        <Check className="w-3 h-3" />
                        <span>Bag copied — opening {copiedPlatform}</span>
                      </span>
                    ) : (
                      'Want doorstep delivery? Copies your bag list & opens app:'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {settings.ownlyUrl && (
                      <a
                        href={settings.ownlyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => copyOrderSummary('Ownly')}
                        className="flex-1 min-w-[90px] inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson transition-colors whitespace-nowrap"
                      >
                        <DeliveryPlatformMark platform="ownly" />
                        <span>Ownly</span>
                      </a>
                    )}
                    {settings.swiggyUrl && (
                      <a
                        href={settings.swiggyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => copyOrderSummary('Swiggy')}
                        className="flex-1 min-w-[90px] inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-[#FC8019] transition-colors whitespace-nowrap"
                      >
                        <DeliveryPlatformMark platform="swiggy" />
                        <span>Swiggy</span>
                      </a>
                    )}
                    {settings.zomatoUrl && (
                      <a
                        href={settings.zomatoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => copyOrderSummary('Zomato')}
                        className="flex-1 min-w-[90px] inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-[#E23744] transition-colors whitespace-nowrap"
                      >
                        <DeliveryPlatformMark platform="zomato" />
                        <span>Zomato</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
