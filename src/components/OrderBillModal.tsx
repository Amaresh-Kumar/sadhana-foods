import { useEffect } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { BRAND_LOGO_URL, formatINR } from '../data/defaultSadhana.ts';
import type { Order, StoreSettings } from '../types/sadhana.ts';

interface OrderBillModalProps {
  order: Order | null;
  settings: StoreSettings;
  justPlaced?: boolean;
  onClose: () => void;
}

function formatBillDateAndTime(order: Order): { dateStr: string; timeStr: string } {
  const parsed = new Date(order.createdAt);
  if (Number.isNaN(parsed.getTime())) {
    return { dateStr: order.timeLabel, timeStr: '' };
  }
  const dateStr = parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return { dateStr, timeStr };
}

export function OrderBillModal({
  order,
  settings,
  justPlaced = false,
  onClose,
}: OrderBillModalProps) {
  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const { dateStr, timeStr } = formatBillDateAndTime(order);
  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + item.price * item.qty,
    0,
  );
  const deliveryCharge =
    order.orderType === 'Delivery'
      ? Math.max(0, Math.round(order.deliveryCharge ?? 0))
      : 0;
  const totalItemsQty = order.items.reduce((sum, item) => sum + item.qty, 0);

  const handleDownloadTxt = () => {
    const lineWidth = 48;
    const divider = '-'.repeat(lineWidth);
    const lines: string[] = [
      settings.name.toUpperCase(),
      settings.address,
      `Phone: ${settings.phone}`,
      divider,
      `BILL NO     : BILL-${order.id}`,
      `ORDER ID    : ${order.id}`,
      `DATE        : ${dateStr}`,
      `TIME        : ${timeStr || order.timeLabel}`,
      `ORDER TYPE  : ${order.orderType}`,
      `STATUS      : ${order.status}`,
      divider,
      `CUSTOMER    : ${order.customer}`,
      `MOBILE      : ${order.phone}`,
    ];
    if (order.customerEmail) {
      lines.push(`EMAIL       : ${order.customerEmail}`);
    }
    if (order.deliveryAddress) {
      lines.push(`ADDRESS     : ${order.deliveryAddress}`);
    }
    if (order.notes) {
      lines.push(`NOTE        : ${order.notes}`);
    }
    lines.push(divider);
    lines.push('ITEM                        QTY   RATE    AMOUNT');
    lines.push(divider);
    for (const item of order.items) {
      const nameCol = item.name.slice(0, 26).padEnd(26, ' ');
      const qtyCol = String(item.qty).padStart(3, ' ');
      const rateCol = String(item.price).padStart(6, ' ');
      const amtCol = String(item.price * item.qty).padStart(9, ' ');
      lines.push(`${nameCol} ${qtyCol} ${rateCol} ${amtCol}`);
    }
    lines.push(divider);
    lines.push(`Item Subtotal (${totalItemsQty} items) : ${formatINR(itemsSubtotal)}`);
    if (order.orderType === 'Delivery') {
      lines.push(`Delivery Charge            : ${formatINR(deliveryCharge)}`);
    }
    lines.push(`GST / Tax                  : ₹0`);
    lines.push(`GRAND TOTAL                : ${formatINR(order.total)}`);
    lines.push(divider);
    lines.push(
      order.orderType === 'Delivery'
        ? 'Payment: Pay via UPI or Cash on Delivery'
        : 'Payment: Pay via UPI or Cash at Counter',
    );
    lines.push('Thank you for ordering from Sadhana Foods.');

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Sadhana-Foods-Bill-${order.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/55 backdrop-blur-[2px] print-bill-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-bill-title"
      onClick={onClose}
    >
      <div
        id="order-bill-sheet"
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-surface border border-hairline shadow-2xl print-bill-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Screen-Only Action Header */}
        <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur-xs px-6 py-3.5 border-b border-hairline flex items-center justify-between gap-3 no-print">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-forest">
              {justPlaced ? 'Order confirmed · Bill generated' : 'Order bill & receipt'}
            </p>
            <p className="font-mono text-xs text-ink-muted tabular-nums truncate">
              BILL-{order.id} · {dateStr}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-crimson text-white text-xs font-semibold hover:bg-crimson-hover transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print bill</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bill"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-surface-muted hover:text-ink transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Restaurant Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-hairline">
            <div className="flex items-start gap-3.5">
              <img
                src={BRAND_LOGO_URL}
                alt={`${settings.name} logo`}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-xl bg-white border border-hairline object-contain p-0.5 shrink-0"
              />
              <div>
                <h2
                  id="order-bill-title"
                  className="font-display text-2xl font-semibold text-ink leading-tight"
                >
                  {settings.name}
                </h2>
                <p className="mt-1 text-xs text-ink-secondary leading-relaxed max-w-xs">
                  {settings.address}
                </p>
                <p className="mt-1 text-xs text-ink-muted tabular-nums">
                  Phone: {settings.phone}
                </p>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <p className="text-xs font-semibold text-crimson uppercase tracking-wider">
                Customer Bill
              </p>
              <p className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                BILL-{order.id}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                Order #{order.id} · {order.status}
              </p>
            </div>
          </div>

          {/* Date, Time & Customer Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-5 border-b border-hairline text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-ink-muted uppercase tracking-wider text-[11px]">
                Customer details
              </p>
              <p className="text-sm font-semibold text-ink">{order.customer}</p>
              <p className="text-ink-secondary tabular-nums">Mobile: {order.phone}</p>
              {order.customerEmail && (
                <p className="text-ink-secondary break-all">Email: {order.customerEmail}</p>
              )}
              {order.deliveryAddress && (
                <p className="text-ink-secondary leading-relaxed pt-1">
                  Delivery address:{' '}
                  <span className="text-ink">{order.deliveryAddress}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:text-right">
              <p className="font-semibold text-ink-muted uppercase tracking-wider text-[11px]">
                Bill timestamp &amp; service
              </p>
              <p className="text-sm font-semibold text-ink tabular-nums">{dateStr}</p>
              {timeStr && (
                <p className="font-mono text-xs text-ink-secondary tabular-nums">
                  {timeStr}
                </p>
              )}
              <p className="text-ink-secondary pt-1">
                Order type: <span className="font-semibold text-ink">{order.orderType}</span>
              </p>
              {order.notes && (
                <p className="text-ink-muted leading-relaxed">
                  Note: <span className="text-ink-secondary">{order.notes}</span>
                </p>
              )}
            </div>
          </div>

          {/* Itemized Bill Table */}
          <div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-hairline text-xs font-semibold text-ink-muted">
                  <th className="py-2.5 pr-3">Dish</th>
                  <th className="py-2.5 px-2 text-center">Qty</th>
                  <th className="py-2.5 px-2 text-right">Rate</th>
                  <th className="py-2.5 pl-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-sm">
                {order.items.map((line) => (
                  <tr key={`${order.id}-${line.menuItemId}-${line.name}`}>
                    <td className="py-3 pr-3 font-medium text-ink">{line.name}</td>
                    <td className="py-3 px-2 text-center font-mono text-xs text-ink-secondary tabular-nums">
                      {line.qty}
                    </td>
                    <td className="py-3 px-2 text-right text-ink-secondary tabular-nums">
                      {formatINR(line.price)}
                    </td>
                    <td className="py-3 pl-2 text-right font-semibold text-ink tabular-nums">
                      {formatINR(line.price * line.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bill Totals Summary */}
          <div className="pt-4 border-t border-hairline space-y-2 text-sm">
            <div className="flex items-center justify-between text-ink-secondary">
              <span>Item subtotal ({totalItemsQty} {totalItemsQty === 1 ? 'item' : 'items'})</span>
              <span className="tabular-nums">{formatINR(itemsSubtotal)}</span>
            </div>

            {order.orderType === 'Delivery' && (
              <div className="flex items-center justify-between text-ink-secondary">
                <span>Delivery charge</span>
                <span className="tabular-nums">{formatINR(deliveryCharge)}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-ink-muted text-xs">
              <span>Taxes / GST</span>
              <span className="tabular-nums">₹0</span>
            </div>

            <div className="pt-3 border-t border-hairline-strong flex items-center justify-between text-base sm:text-lg font-semibold text-ink">
              <span>Grand total</span>
              <span className="font-display text-xl sm:text-2xl text-crimson tabular-nums">
                {formatINR(order.total)}
              </span>
            </div>
          </div>

          {/* Footer Payment Line */}
          <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-muted">
            <p>
              {order.orderType === 'Delivery'
                ? 'Pay via UPI or cash on delivery.'
                : 'Pay via UPI or cash at the counter.'}
            </p>
            <p className="font-medium text-ink-secondary">
              Thank you for dining with {settings.name}.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
