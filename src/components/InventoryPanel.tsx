import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { INVENTORY_CATEGORIES, formatINR } from '../data/defaultSadhana.ts';
import type { InventoryItemPayload } from '../lib/sadhanaApi.ts';
import type { InventoryCategory, InventoryItem } from '../types/sadhana.ts';
import { ScanItemsModal } from './ScanItemsModal.tsx';

interface InventoryPanelProps {
  inventory: InventoryItem[];
  onCreateItem: (payload: InventoryItemPayload) => Promise<void>;
  onUpdateItem: (id: string, patch: Partial<InventoryItemPayload>) => Promise<void>;
  onAdjustStock: (id: string, delta: number) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onResetInventory: () => Promise<void>;
}

interface InventoryFormState {
  name: string;
  category: InventoryCategory;
  currentStock: string;
  unit: string;
  reorderLevel: string;
  unitCostInr: string;
  supplier: string;
}

const EMPTY_FORM: InventoryFormState = {
  name: '',
  category: 'Proteins & Meat',
  currentStock: '10',
  unit: 'kg',
  reorderLevel: '5',
  unitCostInr: '150',
  supplier: '',
};

const STOCK_UNIT_OPTIONS = ['kg', 'g', 'L', 'ml', 'pcs', 'trays', 'packs'];

function formatStockQty(qty: number): string {
  const rounded = Math.round(qty * 100) / 100;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/\.?0+$/, '');
}

export function InventoryPanel({
  inventory,
  onCreateItem,
  onUpdateItem,
  onAdjustStock,
  onDeleteItem,
  onResetInventory,
}: InventoryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | InventoryCategory>('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<InventoryFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);

  const summary = useMemo(() => {
    let totalValuation = 0;
    let lowCount = 0;
    let outCount = 0;
    for (const item of inventory) {
      totalValuation += item.currentStock * item.unitCostInr;
      if (item.currentStock <= 0) {
        outCount += 1;
      } else if (item.currentStock <= item.reorderLevel) {
        lowCount += 1;
      }
    }
    return {
      totalSkus: inventory.length,
      totalValuation,
      lowCount,
      outCount,
      alertCount: lowCount + outCount,
    };
  }, [inventory]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inventory.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (lowStockOnly && item.currentStock > item.reorderLevel) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.supplier ?? '').toLowerCase().includes(q)
      );
    });
  }, [inventory, searchQuery, categoryFilter, lowStockOnly]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      currentStock: String(item.currentStock),
      unit: item.unit,
      reorderLevel: String(item.reorderLevel),
      unitCostInr: String(item.unitCostInr),
      supplier: item.supplier ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleAdjust = async (id: string, delta: number) => {
    setAdjustingId(id);
    try {
      await onAdjustStock(id, delta);
    } finally {
      setAdjustingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.name.trim().length < 2) {
      setFormError('Enter an ingredient or stock item name (at least 2 characters).');
      return;
    }

    const currentStock = Number(form.currentStock);
    const reorderLevel = Number(form.reorderLevel);
    const unitCostInr = Number(form.unitCostInr);

    if (!Number.isFinite(currentStock) || currentStock < 0) {
      setFormError('Current stock must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(reorderLevel) || reorderLevel < 0) {
      setFormError('Reorder threshold must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(unitCostInr) || unitCostInr < 0) {
      setFormError('Unit cost must be ₹0 or greater.');
      return;
    }

    const payload: InventoryItemPayload = {
      name: form.name.trim(),
      category: form.category,
      currentStock: Math.round(currentStock * 100) / 100,
      unit: form.unit.trim() || 'kg',
      reorderLevel: Math.round(reorderLevel * 100) / 100,
      unitCostInr: Math.round(unitCostInr * 100) / 100,
      supplier: form.supplier.trim() || undefined,
    };

    setSaving(true);
    try {
      if (editingId) {
        await onUpdateItem(editingId, payload);
      } else {
        await onCreateItem(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save inventory item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 space-y-5">
      {/* Header & Primary Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Kitchen inventory & stock control
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Monitor raw ingredients, packaging levels, reorder thresholds, and stock valuation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {confirmReset ? (
            <div className="inline-flex items-center gap-2 text-xs">
              <span className="text-ink-secondary font-medium">Restore starter stock?</span>
              <button
                type="button"
                onClick={async () => {
                  await onResetInventory();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded-md bg-crimson text-white font-semibold"
              >
                Yes, reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 rounded-md border border-hairline-strong text-ink font-medium"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset starter stock</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setScanModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-hairline-strong bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
          >
            <ScanLine className="w-4 h-4" />
            <span>Scan bill / image</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-crimson text-white text-xs sm:text-sm font-semibold hover:bg-crimson-hover transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add stock item</span>
          </button>
        </div>
      </div>

      {/* Inventory Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Tracked SKUs</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular-nums">
            {summary.totalSkus}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Active kitchen items</p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Stock valuation</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular-nums">
            {formatINR(summary.totalValuation)}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Current holding value</p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Low stock alerts</p>
          <p
            className={`mt-1.5 font-display text-2xl font-semibold tabular-nums ${
              summary.lowCount > 0 ? 'text-gold-deep' : 'text-forest'
            }`}
          >
            {summary.lowCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">At or below reorder level</p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Out of stock</p>
          <p
            className={`mt-1.5 font-display text-2xl font-semibold tabular-nums ${
              summary.outCount > 0 ? 'text-crimson' : 'text-forest'
            }`}
          >
            {summary.outCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {summary.outCount > 0 ? 'Immediate restock needed' : 'No zero-stock SKUs'}
          </p>
        </div>
      </div>

      {/* Search & Category Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search item, category, or supplier..."
              aria-label="Search inventory"
              className="w-full h-10 pl-10 pr-3 rounded-lg bg-surface border border-hairline-strong text-sm text-ink placeholder:text-ink-muted"
            />
          </div>

          <button
            type="button"
            onClick={() => setLowStockOnly((prev) => !prev)}
            className={`px-3.5 h-10 rounded-lg text-xs font-semibold border whitespace-nowrap transition-colors shrink-0 inline-flex items-center gap-1.5 ${
              lowStockOnly
                ? 'bg-crimson text-white border-crimson'
                : 'bg-surface text-ink-secondary border-hairline-strong hover:text-ink'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Alerts ({summary.alertCount})</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(['All', ...INVENTORY_CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'bg-ink text-white border-ink'
                    : 'bg-surface text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inventory Table */}
      {filteredItems.length === 0 ? (
        <div className="py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
          <Package className="w-9 h-9 text-ink-muted mx-auto mb-3" />
          <p className="font-display text-xl font-semibold text-ink">
            {inventory.length === 0 ? 'No inventory items added yet' : 'No matching stock items'}
          </p>
          <p className="mt-1.5 text-sm text-ink-muted">
            {inventory.length === 0
              ? 'Add raw ingredients or restore the Sadhana Foods starter stock list.'
              : 'Adjust your search query or category filter.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-surface border border-hairline overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-hairline bg-canvas text-xs font-semibold text-ink-muted">
                  <th className="py-3.5 px-5">Item &amp; supplier</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Stock vs reorder</th>
                  <th className="py-3.5 px-4">Unit cost</th>
                  <th className="py-3.5 px-4">Value</th>
                  <th className="py-3.5 px-4">Quick adjust</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-sm">
                {filteredItems.map((item) => {
                  const isOut = item.currentStock <= 0;
                  const isLow = !isOut && item.currentStock <= item.reorderLevel;
                  const stockValue = item.currentStock * item.unitCostInr;
                  const busy = adjustingId === item.id;

                  return (
                    <tr key={item.id} className="hover:bg-canvas/50 transition-colors">
                      <td className="py-3.5 px-5 min-w-[210px]">
                        <p className="font-semibold text-ink">{item.name}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {item.supplier ? item.supplier : 'No supplier listed'}
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          <span
                            className={`font-semibold ${
                              isOut
                                ? 'text-crimson'
                                : isLow
                                  ? 'text-gold-deep'
                                  : 'text-forest'
                            }`}
                          >
                            {isOut ? 'Out of stock' : isLow ? 'Low stock' : 'In stock'}
                          </span>
                        </p>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-ink-secondary whitespace-nowrap">
                        {item.category}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                        <p
                          className={`font-semibold ${
                            isOut
                              ? 'text-crimson'
                              : isLow
                                ? 'text-gold-deep'
                                : 'text-ink'
                          }`}
                        >
                          {formatStockQty(item.currentStock)} {item.unit}
                        </p>
                        <p className="text-xs text-ink-muted">
                          Reorder ≤ {formatStockQty(item.reorderLevel)} {item.unit}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-ink-secondary tabular-nums">
                        {formatINR(item.unitCostInr)}/{item.unit}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-ink tabular-nums">
                        {formatINR(stockValue)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busy || item.currentStock <= 0}
                            onClick={() => void handleAdjust(item.id, -1)}
                            title="Deduct 1 unit"
                            className="px-2.5 h-8 rounded-md border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson hover:text-crimson disabled:opacity-40 transition-colors tabular-nums"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAdjust(item.id, 1)}
                            title="Add 1 unit"
                            className="px-2.5 h-8 rounded-md border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-forest hover:text-forest disabled:opacity-40 transition-colors tabular-nums"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAdjust(item.id, 5)}
                            title="Restock 5 units"
                            className="px-2.5 h-8 rounded-md border border-hairline-strong bg-surface text-xs font-semibold text-forest hover:bg-forest-soft disabled:opacity-40 transition-colors tabular-nums"
                          >
                            +5
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {confirmDeleteId === item.id ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteItem(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1.5 rounded bg-crimson text-white font-semibold"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded border border-hairline-strong text-ink"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              aria-label={`Edit ${item.name}`}
                              className="p-2 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="p-2 rounded-md text-ink-muted hover:text-crimson hover:bg-crimson-soft transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Stock Item Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inventory-modal-title"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-hairline shadow-2xl">
            <div className="sticky top-0 bg-surface z-10 flex items-center justify-between px-6 py-4 border-b border-hairline">
              <h3
                id="inventory-modal-title"
                className="font-display text-xl font-semibold text-ink"
              >
                {editingId ? 'Edit stock item' : 'Add inventory item'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Item name
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Aged Basmati Rice (Extra Long)"
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        category: e.target.value as InventoryCategory,
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {INVENTORY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Unit
                  </label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {STOCK_UNIT_OPTIONS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Current stock
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.currentStock}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, currentStock: e.target.value }))
                    }
                    required
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Reorder level
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.reorderLevel}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, reorderLevel: e.target.value }))
                    }
                    required
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Cost / {form.unit} (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={form.unitCostInr}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, unitCostInr: e.target.value }))
                    }
                    required
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Supplier (optional)
                </label>
                <input
                  type="text"
                  value={form.supplier}
                  onChange={(e) => setForm((p) => ({ ...p, supplier: e.target.value }))}
                  placeholder="e.g. KR Market Wholesale"
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>

              {formError && (
                <p className="text-xs font-medium text-crimson" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 h-10 rounded-lg border border-hairline-strong text-sm font-semibold text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 h-10 rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Save changes' : 'Add stock item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ScanItemsModal
        open={scanModalOpen}
        mode="inventory"
        onClose={() => setScanModalOpen(false)}
        onImportInventoryItems={async (items) => {
          for (const item of items) {
            await onCreateItem(item);
          }
        }}
      />
    </div>
  );
}
