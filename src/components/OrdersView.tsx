import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Lock, ReceiptText, RefreshCw, Search, Utensils } from 'lucide-react';
import { BRAND_LOGO_URL, formatINR } from '../data/defaultSadhana.ts';
import type { AuthUser, Order, OrderStatus, StoreSettings } from '../types/sadhana.ts';

interface OrdersViewProps {
  orders: Order[];
  settings: StoreSettings;
  authUser: AuthUser | null;
  authChecking?: boolean;
  highlightedOrderId: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onBackToMenu: () => void;
  onOpenCustomerAuth: () => void;
  onViewBill: (order: Order) => void;
}

function formatOrderStamp(order: Order): string {
  const parsed = new Date(order.createdAt);
  if (Number.isNaN(parsed.getTime())) return order.timeLabel;
  const datePart = parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

const PROGRESS_STEPS: OrderStatus[] = ['Received', 'Preparing', 'Ready', 'Completed'];

function statusColorClass(status: OrderStatus): string {
  switch (status) {
    case 'Received':
      return 'text-amber-status';
    case 'Preparing':
      return 'text-crimson';
    case 'Ready':
    case 'Completed':
      return 'text-forest';
    case 'Cancelled':
      return 'text-ink-muted';
  }
}

export function OrdersView({
  orders,
  settings,
  authUser,
  authChecking = false,
  highlightedOrderId,
  refreshing,
  onRefresh,
  onBackToMenu,
  onOpenCustomerAuth,
  onViewBill,
}: OrdersViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q),
    );
  }, [orders, query]);

  return (
    <section className="py-10 lg:py-14 bg-canvas min-h-[70vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Print-only Branded Receipt Header */}
        <div className="hidden print:flex items-center gap-4 pb-5 mb-6 border-b border-hairline">
          <img
            src={BRAND_LOGO_URL}
            alt="Sadhana Foods logo"
            className="w-16 h-16 rounded-lg bg-white border border-hairline object-contain p-0.5"
          />
          <div>
            <p className="font-display text-2xl font-semibold text-ink">{settings.name}</p>
            <p className="text-xs text-ink-secondary">{settings.address}</p>
            <p className="text-xs text-ink-muted tabular-nums">Phone: {settings.phone}</p>
          </div>
        </div>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-hairline no-print">
          <div>
            <button
              type="button"
              onClick={onBackToMenu}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-crimson transition-colors mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to menu</span>
            </button>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
              My orders
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Live kitchen status updates
              <span aria-hidden="true" className="mx-2 text-hairline-strong">
                ·
              </span>
              <span className="tabular-nums">
                {orders.length} {orders.length === 1 ? 'order' : 'orders'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {orders.length > 0 && (
              <div className="relative">
                <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Order ID or phone…"
                  aria-label="Find an order by ID or mobile number"
                  className="h-10 pl-9 pr-3 w-48 sm:w-56 rounded-lg bg-surface border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
                />
              </div>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Orders List / Sign-in Gate */}
        {!authUser && authChecking ? (
          <div className="mt-10 py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
            <p className="text-sm font-medium text-ink-secondary">
              Restoring your session…
            </p>
          </div>
        ) : !authUser ? (
          <div className="mt-10 py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
            <div className="w-12 h-12 rounded-xl bg-surface-muted flex items-center justify-center text-crimson mx-auto mb-4">
              <Lock className="w-6 h-6" strokeWidth={1.6} />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink">
              Sign in to view your orders
            </h2>
            <p className="mt-2 text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
              Your order receipts and live kitchen status are private to your account.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenCustomerAuth}
                className="px-5 py-2.5 min-h-[44px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover transition-colors"
              >
                Customer sign in
              </button>
              <button
                type="button"
                onClick={onBackToMenu}
                className="px-5 py-2.5 min-h-[44px] rounded-lg border border-hairline-strong text-sm font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors"
              >
                Explore menu
              </button>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-10 py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
            <div className="w-12 h-12 rounded-xl bg-surface-muted flex items-center justify-center text-ink-muted mx-auto mb-4">
              <Utensils className="w-6 h-6" strokeWidth={1.6} />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink">No orders yet</h2>
            <p className="mt-2 text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
              Once you place a delivery or dine-in order, your receipt and live kitchen
              status updates will appear here.
            </p>
            <button
              type="button"
              onClick={onBackToMenu}
              className="mt-6 px-5 py-2.5 min-h-[44px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover transition-colors"
            >
              Explore menu
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 py-12 px-6 rounded-xl bg-surface border border-hairline text-center">
            <p className="text-sm font-medium text-ink">
              No orders matched “{query}”.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-3 text-xs font-semibold text-crimson hover:underline"
            >
              Clear filter
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-5">
            {filtered.map((order) => {
              const stepIdx = PROGRESS_STEPS.indexOf(order.status);
              const isHighlighted = order.id === highlightedOrderId;
              return (
                <article
                  key={order.id}
                  className={`rounded-xl bg-surface border p-6 transition-colors ${
                    isHighlighted ? 'border-crimson' : 'border-hairline'
                  }`}
                >
                  {/* Top Summary */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-hairline">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-mono text-base font-semibold text-ink tabular-nums">
                          {order.id}
                        </span>
                        <span aria-hidden="true" className="text-hairline-strong">
                          ·
                        </span>
                        <span
                          className={`text-sm font-semibold ${statusColorClass(
                            order.status,
                          )}`}
                        >
                          {order.status}
                        </span>
                        {isHighlighted && (
                          <>
                            <span aria-hidden="true" className="text-hairline-strong">
                              ·
                            </span>
                            <span className="text-xs font-semibold text-crimson">
                              Just placed
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-ink-muted tabular-nums">
                        {order.orderType}
                        <span aria-hidden="true" className="mx-1.5">
                          ·
                        </span>
                        {formatOrderStamp(order)}
                        <span aria-hidden="true" className="mx-1.5">
                          ·
                        </span>
                        {order.customer} ({order.phone})
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-lg font-semibold text-ink tabular-nums">
                        {formatINR(order.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewBill(order)}
                        className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-hairline-strong text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
                      >
                        <ReceiptText className="w-3.5 h-3.5" />
                        <span>View bill</span>
                      </button>
                    </div>
                  </div>

                  {/* Visual Stepper (for non-cancelled orders) */}
                  {order.status === 'Cancelled' ? (
                    <p className="mt-4 text-xs text-ink-muted">
                      This order was marked cancelled by the kitchen. Questions? Call{' '}
                      <span className="font-semibold text-ink tabular-nums">
                        {settings.phone}
                      </span>
                      .
                    </p>
                  ) : (
                    <div
                      className="mt-5 grid grid-cols-4 gap-2"
                      aria-label={`Order progress: ${order.status}`}
                    >
                      {PROGRESS_STEPS.map((step, idx) => {
                        const completed = stepIdx >= idx;
                        const current = stepIdx === idx;
                        return (
                          <div key={step} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                completed ? 'bg-forest' : 'bg-surface-muted'
                              }`}
                            />
                            <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                              {completed && (
                                <Check
                                  className="w-3 h-3 text-forest shrink-0"
                                  strokeWidth={2.5}
                                />
                              )}
                              <span
                                className={
                                  current
                                    ? 'font-semibold text-ink'
                                    : completed
                                      ? 'text-forest font-medium'
                                      : 'text-ink-muted'
                                }
                              >
                                {step}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Itemized Receipt Lines */}
                  <div className="mt-5 pt-4 border-t border-hairline space-y-2">
                    {order.items.map((line) => (
                      <div
                        key={`${order.id}-${line.menuItemId}-${line.name}`}
                        className="flex items-center justify-between text-sm text-ink"
                      >
                        <span>
                          <span className="font-mono text-xs text-ink-muted mr-2 tabular-nums">
                            {line.qty}×
                          </span>
                          {line.name}
                        </span>
                        <span className="text-ink-secondary tabular-nums">
                          {formatINR(line.price * line.qty)}
                        </span>
                      </div>
                    ))}
                    {typeof order.deliveryCharge === 'number' && order.deliveryCharge > 0 && (
                      <div className="flex items-center justify-between text-sm text-ink-secondary">
                        <span>Delivery charge</span>
                        <span className="tabular-nums">{formatINR(order.deliveryCharge)}</span>
                      </div>
                    )}
                    {order.deliveryAddress && (
                      <p className="pt-2 text-xs text-ink-muted">
                        Delivery to:{' '}
                        <span className="text-ink-secondary">{order.deliveryAddress}</span>
                      </p>
                    )}
                    {order.notes && (
                      <p className="pt-1 text-xs text-ink-muted">
                        Note: <span className="text-ink-secondary">{order.notes}</span>
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
