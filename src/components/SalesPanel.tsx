import { useMemo, useState } from 'react';
import { BarChart3, Download, TrendingUp } from 'lucide-react';
import { formatINR } from '../data/defaultSadhana.ts';
import type { DishCategory, MenuItem, Order, Recipe } from '../types/sadhana.ts';

interface SalesPanelProps {
  orders: Order[];
  menu: MenuItem[];
  recipes: Recipe[];
}

type SalesPeriod = 'all' | 'today' | '7d' | '30d';

const PERIOD_OPTIONS: { id: SalesPeriod; label: string }[] = [
  { id: 'all', label: 'All time' },
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
];

// Neutralize CSV formula injection (Excel/Sheets cells starting with =, +, -, @, tab, CR)
function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const trimmedLeading = str.replace(/^[\t\r ]+/, '');
  const formulaSafe =
    /^[=+\-@\t\r]/.test(str) || /^[=+\-@]/.test(trimmedLeading) ? `'${str}` : str;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

function isWithinPeriod(createdAt: string, period: SalesPeriod): boolean {
  if (period === 'all') return true;
  const ts = Date.parse(createdAt);
  if (Number.isNaN(ts)) return false;

  const now = new Date();
  if (period === 'today') {
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime();
    return ts >= startOfToday;
  }
  const days = period === '7d' ? 7 : 30;
  return ts >= now.getTime() - days * 24 * 60 * 60 * 1000;
}

export function SalesPanel({ orders, menu, recipes }: SalesPanelProps) {
  const [period, setPeriod] = useState<SalesPeriod>('all');

  const menuById = useMemo(() => {
    const map = new Map<number, MenuItem>();
    for (const item of menu) map.set(item.id, item);
    return map;
  }, [menu]);

  // Map linked menuItemId -> recipe cost per portion (INR)
  const portionCostByDishId = useMemo(() => {
    const map = new Map<number, number>();
    for (const rec of recipes) {
      if (!rec.menuItemId) continue;
      const batchCost = rec.ingredients.reduce(
        (sum, ing) => sum + (Number(ing.costInr) || 0),
        0,
      );
      const yieldQty = rec.yieldQty > 0 ? rec.yieldQty : 1;
      map.set(rec.menuItemId, batchCost / yieldQty);
    }
    return map;
  }, [recipes]);

  const periodOrders = useMemo(
    () => orders.filter((o) => isWithinPeriod(o.createdAt, period)),
    [orders, period],
  );

  const analytics = useMemo(() => {
    const validOrders = periodOrders.filter((o) => o.status !== 'Cancelled');
    const cancelledOrders = periodOrders.filter((o) => o.status === 'Cancelled');

    let grossRevenue = 0;
    let deliveryFeeTotal = 0;
    let foodSalesTotal = 0;
    let totalPortionsSold = 0;
    let estimatedIngredientCost = 0;
    let costedFoodSales = 0;

    let dineInRevenue = 0;
    let dineInCount = 0;
    let deliveryRevenue = 0;
    let deliveryCount = 0;

    const dishMap = new Map<
      number,
      {
        menuItemId: number;
        name: string;
        category: DishCategory | 'Other';
        qty: number;
        revenue: number;
        estimatedCost: number | null;
      }
    >();

    const categoryMap = new Map<string, { category: string; qty: number; revenue: number }>();

    for (const order of validOrders) {
      grossRevenue += order.total;
      const fee = order.deliveryCharge ?? 0;
      deliveryFeeTotal += fee;

      if (order.orderType === 'Delivery') {
        deliveryCount += 1;
        deliveryRevenue += order.total;
      } else {
        dineInCount += 1;
        dineInRevenue += order.total;
      }

      for (const line of order.items) {
        const lineRevenue = line.price * line.qty;
        foodSalesTotal += lineRevenue;
        totalPortionsSold += line.qty;

        const dish = menuById.get(line.menuItemId);
        const category = dish?.category ?? 'Other';
        const portionCost = portionCostByDishId.get(line.menuItemId);
        const lineCost =
          portionCost !== undefined ? portionCost * line.qty : undefined;

        if (lineCost !== undefined) {
          estimatedIngredientCost += lineCost;
          costedFoodSales += lineRevenue;
        }

        const prevDish = dishMap.get(line.menuItemId);
        if (prevDish) {
          prevDish.qty += line.qty;
          prevDish.revenue += lineRevenue;
          if (lineCost !== undefined) {
            prevDish.estimatedCost = (prevDish.estimatedCost ?? 0) + lineCost;
          }
        } else {
          dishMap.set(line.menuItemId, {
            menuItemId: line.menuItemId,
            name: line.name,
            category,
            qty: line.qty,
            revenue: lineRevenue,
            estimatedCost: lineCost ?? null,
          });
        }

        const prevCat = categoryMap.get(category);
        if (prevCat) {
          prevCat.qty += line.qty;
          prevCat.revenue += lineRevenue;
        } else {
          categoryMap.set(category, { category, qty: line.qty, revenue: lineRevenue });
        }
      }
    }

    const avgOrderValue =
      validOrders.length > 0 ? grossRevenue / validOrders.length : 0;
    const costCoveragePct =
      foodSalesTotal > 0 ? (costedFoodSales / foodSalesTotal) * 100 : 0;
    const estimatedMarginPct =
      costedFoodSales > 0
        ? ((costedFoodSales - estimatedIngredientCost) / costedFoodSales) * 100
        : null;

    const topDishes = Array.from(dishMap.values()).sort(
      (a, b) => b.revenue - a.revenue,
    );
    const categoryMix = Array.from(categoryMap.values()).sort(
      (a, b) => b.revenue - a.revenue,
    );

    return {
      validOrders,
      cancelledCount: cancelledOrders.length,
      grossRevenue,
      foodSalesTotal,
      deliveryFeeTotal,
      avgOrderValue,
      totalPortionsSold,
      dineInRevenue,
      dineInCount,
      deliveryRevenue,
      deliveryCount,
      estimatedIngredientCost,
      costedFoodSales,
      costCoveragePct,
      estimatedMarginPct,
      topDishes,
      categoryMix,
    };
  }, [periodOrders, menuById, portionCostByDishId]);

  const handleExportCsv = () => {
    const headers = [
      'Order ID',
      'Date',
      'Customer',
      'Phone',
      'Channel',
      'Status',
      'Items',
      'Delivery Charge (INR)',
      'Order Total (INR)',
    ];
    const rows = periodOrders.map((o) => [
      sanitizeCsvCell(o.id),
      sanitizeCsvCell(o.timeLabel || o.createdAt),
      sanitizeCsvCell(o.customer),
      sanitizeCsvCell(o.phone),
      sanitizeCsvCell(o.orderType),
      sanitizeCsvCell(o.status),
      sanitizeCsvCell(o.items.map((i) => `${i.qty}x ${i.name}`).join('; ')),
      sanitizeCsvCell(o.deliveryCharge ?? 0),
      sanitizeCsvCell(o.total),
    ]);
    const csv = [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join(
      '\n',
    );

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sadhana-foods-sales-${period}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const dineInShare =
    analytics.grossRevenue > 0
      ? Math.round((analytics.dineInRevenue / analytics.grossRevenue) * 100)
      : 0;
  const deliveryShare = analytics.grossRevenue > 0 ? 100 - dineInShare : 0;

  return (
    <div className="mt-6 space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Sales &amp; revenue performance
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Live dish-level sales, channel mix, and recipe-costed margin breakdown from direct
            kitchen orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-surface-muted border border-hairline">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  period === opt.id
                    ? 'bg-ink text-white'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={periodOrders.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson hover:text-crimson disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Gross sales</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular-nums">
            {formatINR(analytics.grossRevenue)}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
            {analytics.validOrders.length} completed/active orders
            {analytics.cancelledCount > 0 ? ` · ${analytics.cancelledCount} cancelled` : ''}
          </p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Average order value</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular-nums">
            {formatINR(analytics.avgOrderValue)}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
            {analytics.totalPortionsSold} total dishes sold
          </p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Delivery fees collected</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular-nums">
            {formatINR(analytics.deliveryFeeTotal)}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
            Food revenue {formatINR(analytics.foodSalesTotal)}
          </p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Est. gross dish margin</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-forest tabular-nums">
            {analytics.estimatedMarginPct !== null
              ? `${Math.round(analytics.estimatedMarginPct)}%`
              : '—'}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
            {analytics.costCoveragePct > 0
              ? `Based on ${Math.round(analytics.costCoveragePct)}% recipe-linked sales`
              : 'Link recipes to menu dishes for cost margin'}
          </p>
        </div>
      </div>

      {analytics.validOrders.length === 0 ? (
        <div className="py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
          <BarChart3 className="w-9 h-9 text-ink-muted mx-auto mb-3" />
          <p className="font-display text-xl font-semibold text-ink">
            No sales recorded for this period
          </p>
          <p className="mt-1.5 text-sm text-ink-muted max-w-md mx-auto">
            As dine-in and delivery orders arrive from the customer storefront, revenue totals,
            channel mix, and top-selling dishes calculate automatically here.
          </p>
        </div>
      ) : (
        <>
          {/* Channel Mix & Category Revenue Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Channel Split */}
            <section className="rounded-xl bg-surface border border-hairline p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-ink">
                  Channel breakdown
                </h3>
                <TrendingUp className="w-4 h-4 text-ink-muted" />
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">
                      Delivery ({analytics.deliveryCount} orders)
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {formatINR(analytics.deliveryRevenue)} · {deliveryShare}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full bg-crimson rounded-full transition-all"
                      style={{ width: `${deliveryShare}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">
                      Dine-in ({analytics.dineInCount} orders)
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {formatINR(analytics.dineInRevenue)} · {dineInShare}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full bg-forest rounded-full transition-all"
                      style={{ width: `${dineInShare}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Category Mix */}
            <section className="rounded-xl bg-surface border border-hairline p-5">
              <h3 className="font-display text-lg font-semibold text-ink">
                Revenue by menu category
              </h3>
              <div className="mt-4 space-y-3">
                {analytics.categoryMix.map((cat) => {
                  const pct =
                    analytics.foodSalesTotal > 0
                      ? Math.round((cat.revenue / analytics.foodSalesTotal) * 100)
                      : 0;
                  return (
                    <div key={cat.category}>
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-ink">
                          {cat.category}{' '}
                          <span className="text-ink-muted tabular-nums">
                            ({cat.qty} sold)
                          </span>
                        </span>
                        <span className="font-semibold text-ink tabular-nums">
                          {formatINR(cat.revenue)} · {pct}%
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full rounded-full bg-surface-muted overflow-hidden">
                        <div
                          className="h-full bg-gold-deep rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Top Selling Dishes Table */}
          <div className="rounded-xl bg-surface border border-hairline overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline">
              <h3 className="font-display text-lg font-semibold text-ink">
                Top-selling dishes
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-hairline bg-canvas text-xs font-semibold text-ink-muted">
                    <th className="py-3 px-5">Dish</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Qty sold</th>
                    <th className="py-3 px-4 text-right">Gross sales</th>
                    <th className="py-3 px-5 text-right">Est. ingredient cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline text-sm">
                  {analytics.topDishes.map((row) => (
                    <tr key={row.menuItemId} className="hover:bg-canvas/50">
                      <td className="py-3 px-5 font-semibold text-ink">{row.name}</td>
                      <td className="py-3 px-4 text-xs text-ink-secondary">
                        {row.category}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-ink">
                        {row.qty}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums text-ink">
                        {formatINR(row.revenue)}
                      </td>
                      <td className="py-3 px-5 text-right tabular-nums text-ink-secondary">
                        {row.estimatedCost !== null
                          ? formatINR(row.estimatedCost)
                          : 'Unlinked'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Sales Ledger */}
          <div className="rounded-xl bg-surface border border-hairline overflow-hidden">
            <div className="px-5 py-4 border-b border-hairline">
              <h3 className="font-display text-lg font-semibold text-ink">
                Order sales ledger ({periodOrders.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-hairline bg-canvas text-xs font-semibold text-ink-muted">
                    <th className="py-3 px-5">Order</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Channel</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Delivery fee</th>
                    <th className="py-3 px-5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline text-sm">
                  {periodOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-canvas/50">
                      <td className="py-3 px-5 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-ink tabular-nums">
                          {order.id}
                        </p>
                        <p className="text-xs text-ink-muted">{order.timeLabel}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-ink">{order.customer}</p>
                        <p className="text-xs text-ink-muted truncate max-w-[220px]">
                          {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-secondary whitespace-nowrap">
                        {order.orderType}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            order.status === 'Cancelled'
                              ? 'text-ink-muted line-through'
                              : order.status === 'Completed' || order.status === 'Ready'
                                ? 'text-forest'
                                : 'text-crimson'
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-ink-secondary whitespace-nowrap">
                        {order.deliveryCharge ? formatINR(order.deliveryCharge) : '—'}
                      </td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums text-ink whitespace-nowrap">
                        {formatINR(order.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
