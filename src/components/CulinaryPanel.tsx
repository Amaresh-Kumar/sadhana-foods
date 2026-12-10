import { useMemo, useState } from 'react';
import {
  ChefHat,
  Clock,
  Flame,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  CULINARY_SHIFTS,
  CULINARY_STATIONS,
  formatINR,
} from '../data/defaultSadhana.ts';
import type { CulinaryPrepPayload } from '../lib/sadhanaApi.ts';
import type {
  CulinaryPrepStatus,
  CulinaryPrepTask,
  CulinaryShift,
  CulinaryStation,
  Recipe,
} from '../types/sadhana.ts';

interface CulinaryPanelProps {
  tasks: CulinaryPrepTask[];
  recipes: Recipe[];
  onCreateTask: (payload: CulinaryPrepPayload) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<CulinaryPrepPayload>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onResetCulinary: () => Promise<void>;
}

interface PrepFormState {
  recipeId: string;
  title: string;
  station: CulinaryStation;
  shift: CulinaryShift;
  batchQty: string;
  batchUnit: string;
  assignedChef: string;
  status: CulinaryPrepStatus;
  notes: string;
}

const PREP_STATUSES: CulinaryPrepStatus[] = ['Pending', 'In Progress', 'Ready'];
const BATCH_UNITS = ['portions', 'kg', 'litres', 'balls', 'trays', 'skewers'];

const EMPTY_FORM: PrepFormState = {
  recipeId: '',
  title: '',
  station: 'Biryani & Dum',
  shift: 'Morning Prep',
  batchQty: '15',
  batchUnit: 'portions',
  assignedChef: '',
  status: 'Pending',
  notes: '',
};

function suggestStationFromRecipe(recipe: Recipe): CulinaryStation {
  switch (recipe.category) {
    case 'Biryani':
      return 'Biryani & Dum';
    case 'Tandoori':
    case 'Breads':
      return 'Tandoor';
    case 'Curries':
    case 'Base & Masala':
      return 'Curry & Masala';
    case 'Starters':
    case 'Rice & Noodles':
      return 'Wok & Starters';
    default:
      return 'Prep & Chutney';
  }
}

export function CulinaryPanel({
  tasks,
  recipes,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onResetCulinary,
}: CulinaryPanelProps) {
  const [stationFilter, setStationFilter] = useState<'All' | CulinaryStation>('All');
  const [shiftFilter, setShiftFilter] = useState<'All' | CulinaryShift>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | CulinaryPrepStatus>('All');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PrepFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const recipeById = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of recipes) map.set(r.id, r);
    return map;
  }, [recipes]);

  const counts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let ready = 0;
    for (const task of tasks) {
      if (task.status === 'Pending') pending += 1;
      else if (task.status === 'In Progress') inProgress += 1;
      else ready += 1;
    }
    return { total: tasks.length, pending, inProgress, ready };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (stationFilter !== 'All' && task.station !== stationFilter) return false;
      if (shiftFilter !== 'All' && task.shift !== shiftFilter) return false;
      if (statusFilter !== 'All' && task.status !== statusFilter) return false;
      return true;
    });
  }, [tasks, stationFilter, shiftFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (task: CulinaryPrepTask) => {
    setEditingId(task.id);
    setForm({
      recipeId: task.recipeId ?? '',
      title: task.title,
      station: task.station,
      shift: task.shift,
      batchQty: String(task.batchQty),
      batchUnit: task.batchUnit,
      assignedChef: task.assignedChef ?? '',
      status: task.status,
      notes: task.notes ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleRecipeSelect = (value: string) => {
    const recipe = value ? recipeById.get(value) : undefined;
    setForm((prev) => ({
      ...prev,
      recipeId: value,
      title: !prev.title.trim() && recipe ? `${recipe.name} Batch Prep` : prev.title,
      station: recipe ? suggestStationFromRecipe(recipe) : prev.station,
    }));
  };

  const handleStatusChange = async (id: string, nextStatus: CulinaryPrepStatus) => {
    setUpdatingId(id);
    try {
      await onUpdateTask(id, { status: nextStatus });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.title.trim().length < 2) {
      setFormError('Enter a prep batch title (at least 2 characters).');
      return;
    }

    const batchQty = Number(form.batchQty);
    if (!Number.isFinite(batchQty) || batchQty <= 0) {
      setFormError('Batch quantity must be greater than 0.');
      return;
    }

    const payload: CulinaryPrepPayload = {
      recipeId: form.recipeId.trim() || undefined,
      title: form.title.trim(),
      station: form.station,
      shift: form.shift,
      batchQty: Math.round(batchQty * 100) / 100,
      batchUnit: form.batchUnit.trim() || 'portions',
      assignedChef: form.assignedChef.trim() || undefined,
      status: form.status,
      notes: form.notes.trim() || undefined,
    };

    setSaving(true);
    try {
      if (editingId) {
        await onUpdateTask(editingId, payload);
      } else {
        await onCreateTask(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save prep task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Culinary prep &amp; kitchen stations
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Coordinate mise-en-place batches, tandoor doughs, marinades, and station handoffs
            across shifts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {confirmReset ? (
            <div className="inline-flex items-center gap-2 text-xs">
              <span className="text-ink-secondary font-medium">Restore prep board?</span>
              <button
                type="button"
                onClick={async () => {
                  await onResetCulinary();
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
              <span>Reset starter prep</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-crimson text-white text-xs sm:text-sm font-semibold hover:bg-crimson-hover transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add prep batch</span>
          </button>
        </div>
      </div>

      {/* Culinary Shift KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Scheduled batches</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular-nums">
            {counts.total}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Across {CULINARY_STATIONS.length} stations</p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Queued / pending</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular-nums">
            {counts.pending}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Awaiting station start</p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">In progress</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-crimson tabular-nums">
            {counts.inProgress}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Active on line</p>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-4">
          <p className="text-xs font-medium text-ink-muted">Service ready</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-forest tabular-nums">
            {counts.ready}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Cleared for pass</p>
        </div>
      </div>

      {/* Station, Shift & Status Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(['All', ...CULINARY_STATIONS] as const).map((station) => {
            const active = stationFilter === station;
            return (
              <button
                key={station}
                type="button"
                onClick={() => setStationFilter(station)}
                className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'bg-ink text-white border-ink'
                    : 'bg-surface text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink'
                }`}
              >
                {station === 'All' ? 'All stations' : station}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value as 'All' | CulinaryShift)}
            aria-label="Filter by shift"
            className="h-9 px-3 rounded-lg bg-surface border border-hairline-strong text-xs font-medium text-ink"
          >
            <option value="All">All shifts</option>
            {CULINARY_SHIFTS.map((shift) => (
              <option key={shift} value={shift}>
                {shift}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'All' | CulinaryPrepStatus)
            }
            aria-label="Filter by status"
            className="h-9 px-3 rounded-lg bg-surface border border-hairline-strong text-xs font-medium text-ink"
          >
            <option value="All">All statuses</option>
            {PREP_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Prep Task List */}
      {filteredTasks.length === 0 ? (
        <div className="py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
          <Flame className="w-9 h-9 text-ink-muted mx-auto mb-3" />
          <p className="font-display text-xl font-semibold text-ink">
            {tasks.length === 0 ? 'No culinary prep tasks yet' : 'No prep batches match'}
          </p>
          <p className="mt-1.5 text-sm text-ink-muted">
            {tasks.length === 0
              ? 'Add prep tasks for your stations or restore the starter prep schedule.'
              : 'Change the station, shift, or status filter to view other tasks.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredTasks.map((task) => {
            const linkedRecipe = task.recipeId ? recipeById.get(task.recipeId) : undefined;
            const recipeCost = linkedRecipe
              ? linkedRecipe.ingredients.reduce((s, ing) => s + ing.costInr, 0)
              : null;
            const busy = updatingId === task.id;

            return (
              <article
                key={task.id}
                className="rounded-xl bg-surface border border-hairline p-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary">
                      <span className="font-semibold text-crimson">{task.station}</span>
                      <span aria-hidden="true" className="text-hairline-strong">
                        ·
                      </span>
                      <span>{task.shift}</span>
                      {task.assignedChef && (
                        <>
                          <span aria-hidden="true" className="text-hairline-strong">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-ink">
                            <ChefHat className="w-3.5 h-3.5 text-ink-muted" />
                            <span>{task.assignedChef}</span>
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-1.5 font-display text-lg font-semibold text-ink">
                      {task.title}
                    </h3>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted tabular-nums">
                      <span className="font-semibold text-ink">
                        Batch: {task.batchQty} {task.batchUnit}
                      </span>
                      {linkedRecipe && (
                        <>
                          <span aria-hidden="true" className="text-hairline-strong">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-ink-secondary">
                            <Clock className="w-3.5 h-3.5 text-ink-muted" />
                            <span>
                              Recipe: {linkedRecipe.name} (
                              {linkedRecipe.prepMinutes + linkedRecipe.cookMinutes} min
                              {recipeCost !== null ? ` · ${formatINR(recipeCost)}/yield` : ''}
                              )
                            </span>
                          </span>
                        </>
                      )}
                    </div>

                    {task.notes && (
                      <p className="mt-2 text-xs text-ink-secondary leading-relaxed">
                        Chef note: {task.notes}
                      </p>
                    )}
                  </div>

                  {/* Right Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {confirmDeleteId === task.id ? (
                      <div className="inline-flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteTask(task.id);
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
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(task)}
                          aria-label={`Edit ${task.title}`}
                          className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(task.id)}
                          aria-label={`Remove ${task.title}`}
                          className="p-2 rounded-lg text-ink-muted hover:text-crimson hover:bg-crimson-soft transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Status Progression Row */}
                <div className="mt-4 pt-3.5 border-t border-hairline flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-ink-muted mr-1">
                    Batch status:
                  </span>
                  {PREP_STATUSES.map((status) => {
                    const active = task.status === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        disabled={busy}
                        onClick={() => void handleStatusChange(task.id, status)}
                        className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
                          active
                            ? status === 'Ready'
                              ? 'bg-forest text-white'
                              : status === 'In Progress'
                                ? 'bg-crimson text-white'
                                : 'bg-ink text-white'
                            : 'bg-surface-muted text-ink-secondary hover:text-ink hover:bg-hairline/70'
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Prep Batch Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="culinary-modal-title"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-hairline shadow-2xl">
            <div className="sticky top-0 bg-surface z-10 flex items-center justify-between px-6 py-4 border-b border-hairline">
              <h3
                id="culinary-modal-title"
                className="font-display text-xl font-semibold text-ink"
              >
                {editingId ? 'Edit prep batch' : 'New culinary prep batch'}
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
                  Linked Recipe Master (optional)
                </label>
                <select
                  value={form.recipeId}
                  onChange={(e) => handleRecipeSelect(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                >
                  <option value="">No linked recipe (custom kitchen prep)</option>
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Prep task title
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Hyderabadi Chicken Biryani Marinade"
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Kitchen station
                  </label>
                  <select
                    value={form.station}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        station: e.target.value as CulinaryStation,
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {CULINARY_STATIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Service shift
                  </label>
                  <select
                    value={form.shift}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        shift: e.target.value as CulinaryShift,
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {CULINARY_SHIFTS.map((shift) => (
                      <option key={shift} value={shift}>
                        {shift}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Batch qty
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    step="0.1"
                    value={form.batchQty}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, batchQty: e.target.value }))
                    }
                    required
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Batch unit
                  </label>
                  <select
                    value={form.batchUnit}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, batchUnit: e.target.value }))
                    }
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {BATCH_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        status: e.target.value as CulinaryPrepStatus,
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {PREP_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Assigned chef (optional)
                </label>
                <input
                  type="text"
                  value={form.assignedChef}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, assignedChef: e.target.value }))
                  }
                  placeholder="e.g. Chef Ramesh"
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Prep notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Temperature holds, marination duration, plating guidance..."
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
                  {saving ? 'Saving...' : editingId ? 'Save batch' : 'Add prep batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
