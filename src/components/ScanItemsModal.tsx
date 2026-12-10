import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  ScanLine,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DISH_CATEGORIES,
  INVENTORY_CATEGORIES,
  formatINR,
} from '../data/defaultSadhana.ts';
import { type InventoryItemPayload, scanItemsFromImage } from '../lib/sadhanaApi.ts';
import type {
  DietaryType,
  DishCategory,
  InventoryCategory,
  MenuItem,
} from '../types/sadhana.ts';

interface ScanItemsModalProps {
  open: boolean;
  mode: 'menu' | 'inventory';
  onClose: () => void;
  onImportMenuDishes?: (dishes: Array<Omit<MenuItem, 'id'>>) => Promise<void>;
  onImportInventoryItems?: (items: InventoryItemPayload[]) => Promise<void>;
}

interface EditableMenuCandidate extends Omit<MenuItem, 'id'> {
  selected: boolean;
}

interface EditableInventoryCandidate extends InventoryItemPayload {
  selected: boolean;
}

async function prepareImageForScan(file: File): Promise<{
  previewUrl: string;
  mimeType: string;
  base64: string;
}> {
  const fallbackRead = () =>
    new Promise<{ previewUrl: string; mimeType: string; base64: string }>(
      (resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result ?? '');
          const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
          if (!match) {
            reject(new Error('Unsupported image format. Please choose JPG, PNG, or WebP.'));
            return;
          }
          resolve({
            previewUrl: dataUrl,
            mimeType: match[1],
            base64: match[2],
          });
        };
        reader.onerror = () => reject(new Error('Could not read the selected image.'));
        reader.readAsDataURL(file);
      },
    );

  // Resize large photos via offscreen canvas so scans stay crisp & fast under payload limits
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          void fallbackRead().then(resolve, reject);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === 'image/png' && file.size < 1_500_000
          ? 'image/png'
          : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outMime, 0.86);
        URL.revokeObjectURL(objectUrl);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ previewUrl: dataUrl, mimeType: outMime, base64 });
      } catch {
        URL.revokeObjectURL(objectUrl);
        void fallbackRead().then(resolve, reject);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      void fallbackRead().then(resolve, reject);
    };
    img.src = objectUrl;
  });
}

export function ScanItemsModal({
  open,
  mode,
  onClose,
  onImportMenuDishes,
  onImportInventoryItems,
}: ScanItemsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<EditableMenuCandidate[]>([]);
  const [inventoryItems, setInventoryItems] = useState<EditableInventoryCandidate[]>([]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSummary(null);
    setPreviewUrl(null);
    setMenuItems([]);
    setInventoryItems([]);
    setScanning(false);
    setImporting(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !scanning && !importing) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, mode, onClose]);

  if (!open) return null;

  const isMenu = mode === 'menu';
  const candidatesCount = isMenu ? menuItems.length : inventoryItems.length;
  const selectedCount = isMenu
    ? menuItems.filter((i) => i.selected).length
    : inventoryItems.filter((i) => i.selected).length;

  const handleFileChosen = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSummary(null);
    setScanning(true);

    try {
      const prepared = await prepareImageForScan(file);
      setPreviewUrl(prepared.previewUrl);

      if (isMenu) {
        const res = await scanItemsFromImage({
          mode: 'menu',
          mimeType: prepared.mimeType,
          imageBase64: prepared.base64,
        });
        setSummary(res.summary ?? null);
        setMenuItems(res.items.map((item) => ({ ...item, selected: true })));
        if (res.items.length === 0) {
          setError('No dishes were detected in this image. Try a clearer photo.');
        }
      } else {
        const res = await scanItemsFromImage({
          mode: 'inventory',
          mimeType: prepared.mimeType,
          imageBase64: prepared.base64,
        });
        setSummary(res.summary ?? null);
        setInventoryItems(res.items.map((item) => ({ ...item, selected: true })));
        if (res.items.length === 0) {
          setError('No stock items were detected in this image. Try a clearer photo.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan image.');
    } finally {
      setScanning(false);
    }
  };

  const handleImport = async () => {
    setError(null);
    setImporting(true);
    try {
      if (isMenu && onImportMenuDishes) {
        const chosen = menuItems
          .filter((item) => item.selected && item.name.trim().length >= 2)
          .map(({ selected: _sel, ...dish }) => ({
            ...dish,
            name: dish.name.trim(),
            price: Math.max(1, Math.round(Number(dish.price) || 1)),
            prepMinutes: Math.max(1, Math.round(Number(dish.prepMinutes) || 15)),
            description:
              dish.description.trim() ||
              `Freshly prepared ${dish.name.trim()} from the Sadhana Foods kitchen.`,
          }));
        if (chosen.length === 0) {
          setError('Select at least one valid dish to add.');
          setImporting(false);
          return;
        }
        await onImportMenuDishes(chosen);
      } else if (!isMenu && onImportInventoryItems) {
        const chosen = inventoryItems
          .filter((item) => item.selected && item.name.trim().length >= 2)
          .map(({ selected: _sel, ...stock }) => ({
            ...stock,
            name: stock.name.trim(),
            currentStock: Math.max(0, Number(stock.currentStock) || 0),
            reorderLevel: Math.max(0, Number(stock.reorderLevel) || 0),
            unitCostInr: Math.max(0, Number(stock.unitCostInr) || 0),
            unit: stock.unit.trim() || 'kg',
            supplier: stock.supplier?.trim() || undefined,
          }));
        if (chosen.length === 0) {
          setError('Select at least one valid stock item to add.');
          setImporting(false);
          return;
        }
        await onImportInventoryItems(chosen);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import scanned items.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-items-modal-title"
      onClick={() => {
        if (!scanning && !importing) onClose();
      }}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-surface border border-hairline shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-surface px-6 py-4 border-b border-hairline flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-crimson-soft text-crimson flex items-center justify-center shrink-0">
              <ScanLine className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="scan-items-modal-title"
                className="font-display text-xl font-semibold text-ink leading-tight"
              >
                {isMenu ? 'Scan image to add menu dishes' : 'Scan bill or stock image'}
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                {isMenu
                  ? 'Upload a printed menu card, rate board, handwritten list, or dish photo'
                  : 'Upload a supplier bill, grocery receipt, or pantry shelf photo'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={scanning || importing}
            onClick={onClose}
            aria-label="Close scanner"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-muted disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Hidden file inputs (gallery & mobile camera capture) */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              void handleFileChosen(f);
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              void handleFileChosen(f);
            }}
          />

          {/* Upload / Capture Zone */}
          <div className="rounded-xl border border-dashed border-hairline-strong bg-canvas p-5 flex flex-col sm:flex-row items-center gap-5">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Scanned source preview"
                className="w-28 h-28 rounded-lg object-cover border border-hairline shrink-0 bg-surface"
              />
            ) : (
              <div className="w-24 h-24 rounded-xl bg-surface border border-hairline flex items-center justify-center text-ink-muted shrink-0">
                <ImagePlus className="w-8 h-8" strokeWidth={1.6} />
              </div>
            )}

            <div className="flex-1 text-center sm:text-left">
              <p className="text-sm font-semibold text-ink">
                {scanning
                  ? 'Reading items from image…'
                  : previewUrl
                    ? 'Scan another image or review extracted items below'
                    : isMenu
                      ? 'Select a menu card, chalkboard, or food photo'
                      : 'Select a grocery invoice, supplier bill, or stock photo'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Supports JPG, PNG, and WebP. You can edit every field before saving.
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <button
                  type="button"
                  disabled={scanning || importing}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg bg-crimson text-white text-xs font-semibold hover:bg-crimson-hover disabled:opacity-60 transition-colors"
                >
                  {scanning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{previewUrl ? 'Choose another image' : 'Upload image'}</span>
                </button>

                <button
                  type="button"
                  disabled={scanning || importing}
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson hover:text-crimson disabled:opacity-60 transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Use camera</span>
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-crimson-soft border border-crimson/25 text-xs font-medium text-crimson"
            >
              {error}
            </div>
          )}

          {/* Extracted Review List */}
          {!scanning && candidatesCount > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-semibold text-ink">
                    Detected {isMenu ? 'dishes' : 'stock items'} ({candidatesCount})
                  </h3>
                  {summary && <p className="text-xs text-ink-muted">{summary}</p>}
                </div>

                <span className="text-xs font-semibold text-ink-secondary tabular-nums">
                  {selectedCount} selected to add
                </span>
              </div>

              {isMenu ? (
                <div className="divide-y divide-hairline rounded-xl border border-hairline overflow-hidden bg-surface">
                  {menuItems.map((item, idx) => (
                    <div key={idx} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <label className="inline-flex items-center gap-2.5 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) =>
                              setMenuItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, selected: e.target.checked } : row,
                                ),
                              )
                            }
                            className="w-4 h-4 accent-crimson rounded"
                          />
                          <span className="text-xs font-medium text-ink-muted">
                            Include #{idx + 1}
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            setMenuItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove scanned dish ${item.name}`}
                          className="p-1.5 rounded text-ink-muted hover:text-crimson hover:bg-crimson-soft"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Dish name
                          </label>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              setMenuItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, name: e.target.value } : row,
                                ),
                              )
                            }
                            className="w-full h-9 px-3 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink font-medium"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Category
                          </label>
                          <select
                            value={item.category}
                            onChange={(e) =>
                              setMenuItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, category: e.target.value as DishCategory }
                                    : row,
                                ),
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs text-ink"
                          >
                            {DISH_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Price (₹)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            value={item.price}
                            onChange={(e) =>
                              setMenuItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, price: Number(e.target.value) || 0 }
                                    : row,
                                ),
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink font-semibold tabular-nums"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Dietary
                          </label>
                          <select
                            value={item.dietary}
                            onChange={(e) =>
                              setMenuItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, dietary: e.target.value as DietaryType }
                                    : row,
                                ),
                              )
                            }
                            className="w-full h-9 px-2 rounded-lg bg-canvas border border-hairline-strong text-xs text-ink"
                          >
                            <option value="Veg">Veg</option>
                            <option value="Egg">Egg</option>
                            <option value="Non-Veg">Non-Veg</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            setMenuItems((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, description: e.target.value } : row,
                              ),
                            )
                          }
                          placeholder="Short description..."
                          className="w-full h-9 px-3 rounded-lg bg-canvas border border-hairline text-xs text-ink-secondary"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-hairline rounded-xl border border-hairline overflow-hidden bg-surface">
                  {inventoryItems.map((item, idx) => (
                    <div key={idx} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <label className="inline-flex items-center gap-2.5 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) =>
                              setInventoryItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, selected: e.target.checked } : row,
                                ),
                              )
                            }
                            className="w-4 h-4 accent-crimson rounded"
                          />
                          <span className="text-xs font-medium text-ink-muted">
                            Item #{idx + 1} · Value{' '}
                            {formatINR((item.currentStock || 0) * (item.unitCostInr || 0))}
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            setInventoryItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove scanned stock item ${item.name}`}
                          className="p-1.5 rounded text-ink-muted hover:text-crimson hover:bg-crimson-soft"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                        <div className="col-span-2 sm:col-span-4">
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Item name
                          </label>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              setInventoryItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, name: e.target.value } : row,
                                ),
                              )
                            }
                            className="w-full h-9 px-3 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink font-medium"
                          />
                        </div>

                        <div className="col-span-2 sm:col-span-3">
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Category
                          </label>
                          <select
                            value={item.category}
                            onChange={(e) =>
                              setInventoryItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? {
                                        ...row,
                                        category: e.target.value as InventoryCategory,
                                      }
                                    : row,
                                ),
                              )
                            }
                            className="w-full h-9 px-2 rounded-lg bg-canvas border border-hairline-strong text-xs text-ink"
                          >
                            {INVENTORY_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="col-span-1 sm:col-span-2">
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Qty ({item.unit})
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={item.currentStock}
                            onChange={(e) =>
                              setInventoryItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, currentStock: Number(e.target.value) || 0 }
                                    : row,
                                ),
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs text-ink font-semibold tabular-nums"
                          />
                        </div>

                        <div className="col-span-1 sm:col-span-3">
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Cost / {item.unit} (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={item.unitCostInr}
                            onChange={(e) =>
                              setInventoryItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, unitCostInr: Number(e.target.value) || 0 }
                                    : row,
                                ),
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs text-ink font-semibold tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={importing}
                  onClick={onClose}
                  className="px-4 h-10 rounded-lg border border-hairline-strong text-sm font-semibold text-ink"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={importing || selectedCount === 0}
                  onClick={() => void handleImport()}
                  className="inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-forest text-white text-sm font-semibold hover:bg-forest/90 disabled:opacity-50"
                >
                  {importing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>
                    {importing
                      ? 'Saving items…'
                      : `Add ${selectedCount} ${
                          isMenu
                            ? selectedCount === 1
                              ? 'dish'
                              : 'dishes'
                            : selectedCount === 1
                              ? 'item'
                              : 'items'
                        }`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
