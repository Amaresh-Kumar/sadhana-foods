import { useMemo, useState } from 'react';
import {
  ChefHat,
  Clock,
  Eye,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { RECIPE_CATEGORIES, formatINR } from '../data/defaultSadhana.ts';
import type { RecipePayload } from '../lib/sadhanaApi.ts';
import type {
  MenuItem,
  Recipe,
  RecipeCategory,
  RecipeIngredient,
} from '../types/sadhana.ts';

interface RecipeMasterPanelProps {
  recipes: Recipe[];
  menu: MenuItem[];
  onCreateRecipe: (payload: RecipePayload) => Promise<void>;
  onUpdateRecipe: (id: string, patch: Partial<RecipePayload>) => Promise<void>;
  onDeleteRecipe: (id: string) => Promise<void>;
  onResetRecipes: () => Promise<void>;
}

interface RecipeFormState {
  menuItemId: string;
  name: string;
  category: RecipeCategory;
  yieldQty: string;
  yieldUnit: string;
  prepMinutes: string;
  cookMinutes: string;
  ingredients: Array<{
    name: string;
    qty: string;
    unit: string;
    costInr: string;
  }>;
  steps: string[];
  chefNotes: string;
}

const EMPTY_INGREDIENT_ROW = { name: '', qty: '100', unit: 'g', costInr: '0' };

const EMPTY_FORM: RecipeFormState = {
  menuItemId: '',
  name: '',
  category: 'Biryani',
  yieldQty: '1',
  yieldUnit: 'portion',
  prepMinutes: '15',
  cookMinutes: '20',
  ingredients: [{ ...EMPTY_INGREDIENT_ROW }],
  steps: [''],
  chefNotes: '',
};

const UNIT_OPTIONS = ['g', 'kg', 'ml', 'L', 'pcs', 'tbsp', 'tsp', 'cup'];

function computeBatchCost(ingredients: RecipeIngredient[]): number {
  return ingredients.reduce((sum, ing) => sum + (Number(ing.costInr) || 0), 0);
}

function formatScaledQty(qty: number): string {
  const rounded = Math.round(qty * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
}

export function RecipeMasterPanel({
  recipes,
  menu,
  onCreateRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
  onResetRecipes,
}: RecipeMasterPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | RecipeCategory>('All');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // View / Scaler modal state
  const [viewingRecipe, setViewingRecipe] = useState<Recipe | null>(null);
  const [batchMultiplier, setBatchMultiplier] = useState<number>(1);

  // Add / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RecipeFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const menuById = useMemo(() => {
    const map = new Map<number, MenuItem>();
    for (const item of menu) map.set(item.id, item);
    return map;
  }, [menu]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipes.filter((rec) => {
      if (categoryFilter !== 'All' && rec.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        rec.name.toLowerCase().includes(q) ||
        rec.category.toLowerCase().includes(q) ||
        rec.ingredients.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [recipes, searchQuery, categoryFilter]);

  const draftBatchCost = useMemo(
    () =>
      form.ingredients.reduce((sum, row) => {
        const val = Number(row.costInr);
        return sum + (Number.isFinite(val) && val >= 0 ? val : 0);
      }, 0),
    [form.ingredients],
  );

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      ingredients: [{ ...EMPTY_INGREDIENT_ROW }],
      steps: [''],
    });
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditModal = (recipe: Recipe) => {
    setEditingId(recipe.id);
    setForm({
      menuItemId: recipe.menuItemId ? String(recipe.menuItemId) : '',
      name: recipe.name,
      category: recipe.category,
      yieldQty: String(recipe.yieldQty),
      yieldUnit: recipe.yieldUnit,
      prepMinutes: String(recipe.prepMinutes),
      cookMinutes: String(recipe.cookMinutes),
      ingredients:
        recipe.ingredients.length > 0
          ? recipe.ingredients.map((i) => ({
              name: i.name,
              qty: String(i.qty),
              unit: i.unit,
              costInr: String(i.costInr),
            }))
          : [{ ...EMPTY_INGREDIENT_ROW }],
      steps: recipe.steps.length > 0 ? [...recipe.steps] : [''],
      chefNotes: recipe.chefNotes ?? '',
    });
    setFormError(null);
    setEditorOpen(true);
  };

  const openViewModal = (recipe: Recipe) => {
    setBatchMultiplier(1);
    setViewingRecipe(recipe);
  };

  const handleLinkedDishChange = (value: string) => {
    const dishId = value ? Number(value) : undefined;
    const dish = dishId ? menuById.get(dishId) : undefined;
    setForm((prev) => ({
      ...prev,
      menuItemId: value,
      name: !prev.name.trim() && dish ? dish.name : prev.name,
      category: dish ? (dish.category as RecipeCategory) : prev.category,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.name.trim().length < 2) {
      setFormError('Enter a recipe name (at least 2 characters).');
      return;
    }

    const yieldQty = Number(form.yieldQty);
    if (!Number.isFinite(yieldQty) || yieldQty <= 0) {
      setFormError('Yield quantity must be greater than 0.');
      return;
    }

    const cleanIngredients: RecipeIngredient[] = [];
    for (const row of form.ingredients) {
      const ingName = row.name.trim();
      const qty = Number(row.qty);
      const costInr = Number(row.costInr || 0);
      if (!ingName) continue;
      if (!Number.isFinite(qty) || qty <= 0) {
        setFormError(`Enter a valid quantity (> 0) for "${ingName}".`);
        return;
      }
      if (!Number.isFinite(costInr) || costInr < 0) {
        setFormError(`Cost cannot be negative for "${ingName}".`);
        return;
      }
      cleanIngredients.push({
        name: ingName,
        qty,
        unit: row.unit.trim() || 'g',
        costInr: Math.round(costInr * 100) / 100,
      });
    }

    if (cleanIngredients.length === 0) {
      setFormError('Add at least one ingredient with quantity.');
      return;
    }

    const cleanSteps = form.steps.map((s) => s.trim()).filter((s) => s.length >= 2);
    if (cleanSteps.length === 0) {
      setFormError('Add at least one preparation step.');
      return;
    }

    const prepMinutes = Math.max(0, Math.round(Number(form.prepMinutes) || 0));
    const cookMinutes = Math.max(0, Math.round(Number(form.cookMinutes) || 0));
    const parsedMenuId = form.menuItemId ? Number(form.menuItemId) : undefined;

    const payload: RecipePayload = {
      menuItemId: parsedMenuId && Number.isInteger(parsedMenuId) ? parsedMenuId : undefined,
      name: form.name.trim(),
      category: form.category,
      yieldQty,
      yieldUnit: form.yieldUnit.trim() || 'portion',
      prepMinutes,
      cookMinutes,
      ingredients: cleanIngredients,
      steps: cleanSteps,
      chefNotes: form.chefNotes.trim() || undefined,
    };

    setSaving(true);
    try {
      if (editingId) {
        await onUpdateRecipe(editingId, payload);
      } else {
        await onCreateRecipe(payload);
      }
      setEditorOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save recipe.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 space-y-5">
      {/* Toolbar: Search + Category Filter + Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <div className="relative sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search recipes or ingredients…"
              aria-label="Search recipes or ingredients"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-crimson"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {(['All', ...RECIPE_CATEGORIES] as const).map((cat) => {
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

        <div className="flex items-center gap-2.5 shrink-0">
          {confirmReset ? (
            <div className="inline-flex items-center gap-2 text-xs">
              <span className="text-ink-secondary font-medium">Restore 5 starters?</span>
              <button
                type="button"
                onClick={async () => {
                  await onResetRecipes();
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
              <span>Reset starters</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-crimson text-white text-xs sm:text-sm font-semibold hover:bg-crimson-hover transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add recipe</span>
          </button>
        </div>
      </div>

      {/* Recipe Master Table */}
      {filteredRecipes.length === 0 ? (
        <div className="py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
          <div className="w-11 h-11 rounded-xl bg-surface-muted flex items-center justify-center text-ink-muted mx-auto mb-3">
            <ChefHat className="w-5 h-5" />
          </div>
          <p className="font-display text-xl font-semibold text-ink">
            {recipes.length === 0
              ? 'No recipes in Recipe Master yet'
              : 'No recipes matched your filter'}
          </p>
          <p className="mt-2 text-sm text-ink-muted max-w-md mx-auto">
            {recipes.length === 0
              ? 'Standardize kitchen ingredient weights, portion costs, and prep instructions for your chefs.'
              : 'Clear your search query or switch category to view all recipes.'}
          </p>
          <div className="mt-5">
            {recipes.length === 0 ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="px-5 py-2.5 min-h-[42px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover"
              >
                Add first recipe
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('All');
                }}
                className="px-4 py-2 rounded-lg border border-hairline-strong text-xs font-semibold text-ink hover:border-crimson"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-surface border border-hairline overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-hairline bg-canvas text-xs font-semibold text-ink-muted">
                  <th className="py-3.5 px-5">Recipe</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Yield &amp; Time</th>
                  <th className="py-3.5 px-4 text-right">Portion Cost</th>
                  <th className="py-3.5 px-4 text-right">Menu Price / Cost %</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-sm">
                {filteredRecipes.map((rec) => {
                  const batchCost = computeBatchCost(rec.ingredients);
                  const costPerPortion = rec.yieldQty > 0 ? batchCost / rec.yieldQty : batchCost;
                  const linkedDish = rec.menuItemId ? menuById.get(rec.menuItemId) : undefined;
                  const foodCostPct =
                    linkedDish && linkedDish.price > 0
                      ? Math.round((costPerPortion / linkedDish.price) * 100)
                      : null;

                  return (
                    <tr key={rec.id} className="hover:bg-canvas/50 transition-colors">
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => openViewModal(rec)}
                          className="text-left group"
                        >
                          <p className="font-semibold text-ink group-hover:text-crimson transition-colors">
                            {rec.name}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                            {rec.ingredients.length}{' '}
                            {rec.ingredients.length === 1 ? 'ingredient' : 'ingredients'}
                            <span aria-hidden="true" className="mx-1.5">
                              ·
                            </span>
                            {rec.steps.length} {rec.steps.length === 1 ? 'step' : 'steps'}
                          </p>
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-ink-secondary whitespace-nowrap">
                        {rec.category}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-ink-secondary whitespace-nowrap tabular-nums">
                        <span className="font-medium text-ink">
                          {rec.yieldQty} {rec.yieldUnit}
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-hairline-strong">
                          ·
                        </span>
                        <span>{rec.prepMinutes + rec.cookMinutes} min</span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-semibold text-ink whitespace-nowrap tabular-nums">
                        {formatINR(costPerPortion)}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums">
                        {linkedDish ? (
                          <span className="text-xs text-ink-secondary">
                            <span className="font-semibold text-ink">
                              {formatINR(linkedDish.price)}
                            </span>
                            {foodCostPct !== null && (
                              <>
                                <span aria-hidden="true" className="mx-1.5 text-hairline-strong">
                                  ·
                                </span>
                                <span
                                  className={
                                    foodCostPct > 55
                                      ? 'font-semibold text-crimson'
                                      : 'font-medium text-forest'
                                  }
                                >
                                  {foodCostPct}% cost
                                </span>
                              </>
                            )}
                          </span>
                        ) : (
                          <span className="text-xs text-ink-muted">Base / prep only</span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {confirmDeleteId === rec.id ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteRecipe(rec.id);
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
                              onClick={() => openViewModal(rec)}
                              aria-label={`View recipe sheet for ${rec.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Sheet</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(rec)}
                              aria-label={`Edit ${rec.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              aria-label={`Delete ${rec.name}`}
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

      {/* Kitchen Recipe Sheet & Batch Scaler Modal */}
      {viewingRecipe && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-sheet-title"
          onClick={() => setViewingRecipe(null)}
        >
          <div
            className="w-full max-w-2xl rounded-xl bg-surface border border-hairline shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-hairline flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-ink-muted">
                  Recipe Master · {viewingRecipe.category}
                </p>
                <h2
                  id="recipe-sheet-title"
                  className="mt-0.5 font-display text-2xl font-semibold text-ink"
                >
                  {viewingRecipe.name}
                </h2>
                <p className="mt-1 text-xs text-ink-secondary flex flex-wrap items-center gap-x-2 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-ink-muted" />
                    Prep {viewingRecipe.prepMinutes}m · Cook {viewingRecipe.cookMinutes}m
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Yield: {formatScaledQty(viewingRecipe.yieldQty * batchMultiplier)}{' '}
                    {viewingRecipe.yieldUnit}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-ink">
                    Batch cost:{' '}
                    {formatINR(computeBatchCost(viewingRecipe.ingredients) * batchMultiplier)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRecipe(null)}
                aria-label="Close recipe sheet"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-surface-muted shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto">
              {/* Batch Multiplier */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-hairline no-print">
                <span className="text-xs font-semibold text-ink">
                  Scale ingredients for batch prep
                </span>
                <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
                  {[1, 2, 5, 10].map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setBatchMultiplier(mult)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                        batchMultiplier === mult
                          ? 'bg-crimson text-white'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {mult}×
                    </button>
                  ))}
                </div>
              </div>

              {/* Ingredients Breakdown */}
              <div>
                <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-3">
                  Ingredients
                </h3>
                <div className="rounded-lg border border-hairline divide-y divide-hairline">
                  {viewingRecipe.ingredients.map((ing, idx) => (
                    <div
                      key={`${ing.name}-${idx}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <span className="text-ink font-medium">{ing.name}</span>
                      <span className="text-ink-secondary tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-ink">
                          {formatScaledQty(ing.qty * batchMultiplier)} {ing.unit}
                        </span>
                        {ing.costInr > 0 && (
                          <span className="text-xs text-ink-muted ml-2">
                            ({formatINR(ing.costInr * batchMultiplier)})
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preparation Steps */}
              <div>
                <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-3">
                  Preparation method
                </h3>
                <ol className="space-y-3">
                  {viewingRecipe.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-ink leading-relaxed">
                      <span className="w-6 h-6 rounded-md bg-surface-muted border border-hairline text-xs font-mono font-semibold text-ink flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {viewingRecipe.chefNotes && (
                <div className="p-4 rounded-lg bg-canvas border border-hairline text-xs text-ink-secondary leading-relaxed">
                  <span className="font-semibold text-ink">Chef note: </span>
                  {viewingRecipe.chefNotes}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-hairline bg-canvas flex flex-wrap items-center justify-between gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print recipe card</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingRecipe;
                    setViewingRecipe(null);
                    openEditModal(target);
                  }}
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-crimson text-white text-xs font-semibold hover:bg-crimson-hover transition-colors"
                >
                  Edit recipe
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Recipe Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-editor-title"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-xl bg-surface border border-hairline shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
              <h2
                id="recipe-editor-title"
                className="font-display text-xl font-semibold text-ink"
              >
                {editingId ? 'Edit recipe' : 'Add recipe to Recipe Master'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close recipe editor"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-surface-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="recipe-linked-dish"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Linked menu dish{' '}
                    <span className="font-normal text-ink-muted">(optional)</span>
                  </label>
                  <select
                    id="recipe-linked-dish"
                    value={form.menuItemId}
                    onChange={(e) => handleLinkedDishChange(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    <option value="">None (Base / sub-recipe)</option>
                    {menu.map((dish) => (
                      <option key={dish.id} value={String(dish.id)}>
                        {dish.name} ({formatINR(dish.price)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="recipe-category"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="recipe-category"
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        category: e.target.value as RecipeCategory,
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {RECIPE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="recipe-name"
                  className="block text-xs font-semibold text-ink mb-1.5"
                >
                  Recipe title
                </label>
                <input
                  id="recipe-name"
                  type="text"
                  maxLength={80}
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Hyderabad Dum Biryani"
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="recipe-yield-qty"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Yield qty
                  </label>
                  <input
                    id="recipe-yield-qty"
                    type="number"
                    min={0.1}
                    max={500}
                    step="any"
                    value={form.yieldQty}
                    onChange={(e) => setForm((p) => ({ ...p, yieldQty: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="recipe-yield-unit"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Yield unit
                  </label>
                  <input
                    id="recipe-yield-unit"
                    type="text"
                    maxLength={32}
                    value={form.yieldUnit}
                    onChange={(e) => setForm((p) => ({ ...p, yieldUnit: e.target.value }))}
                    placeholder="portion"
                    className="w-full h-10 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  />
                </div>
                <div>
                  <label
                    htmlFor="recipe-prep-mins"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Prep (min)
                  </label>
                  <input
                    id="recipe-prep-mins"
                    type="number"
                    min={0}
                    max={480}
                    value={form.prepMinutes}
                    onChange={(e) => setForm((p) => ({ ...p, prepMinutes: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="recipe-cook-mins"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Cook (min)
                  </label>
                  <input
                    id="recipe-cook-mins"
                    type="number"
                    min={0}
                    max={480}
                    value={form.cookMinutes}
                    onChange={(e) => setForm((p) => ({ ...p, cookMinutes: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>
              </div>

              {/* Ingredients Builder */}
              <div className="pt-2 border-t border-hairline">
                <div className="flex items-center justify-between mb-2.5">
                  <div>
                    <span className="text-xs font-semibold text-ink">Ingredients</span>
                    <span className="ml-2 text-xs text-ink-muted tabular-nums">
                      Total batch cost: {formatINR(draftBatchCost)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        ingredients: [...p.ingredients, { ...EMPTY_INGREDIENT_ROW }],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-crimson hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add ingredient</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {form.ingredients.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) =>
                          setForm((p) => {
                            const next = [...p.ingredients];
                            next[idx] = { ...next[idx], name: e.target.value };
                            return { ...p, ingredients: next };
                          })
                        }
                        placeholder="Ingredient name"
                        aria-label={`Ingredient ${idx + 1} name`}
                        className="col-span-5 h-10 px-3 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink"
                      />
                      <input
                        type="number"
                        min={0.01}
                        max={50000}
                        step="any"
                        value={row.qty}
                        onChange={(e) =>
                          setForm((p) => {
                            const next = [...p.ingredients];
                            next[idx] = { ...next[idx], qty: e.target.value };
                            return { ...p, ingredients: next };
                          })
                        }
                        placeholder="Qty"
                        aria-label={`Ingredient ${idx + 1} quantity`}
                        className="col-span-2 h-10 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink tabular-nums"
                      />
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          setForm((p) => {
                            const next = [...p.ingredients];
                            next[idx] = { ...next[idx], unit: e.target.value };
                            return { ...p, ingredients: next };
                          })
                        }
                        aria-label={`Ingredient ${idx + 1} unit`}
                        className="col-span-2 h-10 px-2 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink"
                      >
                        {UNIT_OPTIONS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        max={50000}
                        step="any"
                        value={row.costInr}
                        onChange={(e) =>
                          setForm((p) => {
                            const next = [...p.ingredients];
                            next[idx] = { ...next[idx], costInr: e.target.value };
                            return { ...p, ingredients: next };
                          })
                        }
                        placeholder="₹ Cost"
                        aria-label={`Ingredient ${idx + 1} cost in INR`}
                        className="col-span-2 h-10 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={form.ingredients.length === 1}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            ingredients: p.ingredients.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label={`Remove ingredient ${idx + 1}`}
                        className="col-span-1 h-10 rounded-lg flex items-center justify-center text-ink-muted hover:text-crimson disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preparation Steps Builder */}
              <div className="pt-2 border-t border-hairline">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-ink">Preparation steps</span>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, steps: [...p.steps, ''] }))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-crimson hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add step</span>
                  </button>
                </div>
                <div className="space-y-2.5">
                  {form.steps.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="w-6 h-10 flex items-center justify-center text-xs font-mono font-semibold text-ink-muted shrink-0 tabular-nums">
                        {idx + 1}.
                      </span>
                      <textarea
                        rows={2}
                        maxLength={400}
                        value={step}
                        onChange={(e) =>
                          setForm((p) => {
                            const next = [...p.steps];
                            next[idx] = e.target.value;
                            return { ...p, steps: next };
                          })
                        }
                        placeholder={`Describe step ${idx + 1}…`}
                        className="flex-1 p-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink resize-none"
                      />
                      <button
                        type="button"
                        disabled={form.steps.length === 1}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            steps: p.steps.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label={`Remove step ${idx + 1}`}
                        className="w-9 h-10 rounded-lg flex items-center justify-center text-ink-muted hover:text-crimson disabled:opacity-30 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="recipe-chef-notes"
                  className="block text-xs font-semibold text-ink mb-1.5"
                >
                  Chef notes <span className="font-normal text-ink-muted">(optional)</span>
                </label>
                <textarea
                  id="recipe-chef-notes"
                  rows={2}
                  maxLength={320}
                  value={form.chefNotes}
                  onChange={(e) => setForm((p) => ({ ...p, chefNotes: e.target.value }))}
                  placeholder="Holding temperature, spice balance, plating guidance…"
                  className="w-full p-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink resize-none"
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
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2.5 min-h-[42px] rounded-lg border border-hairline-strong text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 min-h-[42px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:opacity-60"
                >
                  {saving ? 'Saving…' : editingId ? 'Save recipe' : 'Add recipe'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
