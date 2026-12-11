import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  LogOut,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  BRAND_LOGO_URL,
  DISH_CATEGORIES,
  INITIAL_MENU,
  ORDER_STATUSES,
  formatINR,
  normalizePhoneForHref,
} from '../data/defaultSadhana.ts';
import { IMAGE_KEY_OPTIONS } from '../lib/dishImages.ts';
import type {
  AuthUser,
  CulinaryPrepTask,
  DietaryType,
  DishCategory,
  DishImageKey,
  InventoryItem,
  MenuItem,
  Order,
  OrderStatus,
  Recipe,
  Review,
  SpiceLevel,
  StoreSettings,
} from '../types/sadhana.ts';
import type {
  CulinaryPrepPayload,
  InventoryItemPayload,
  RecipePayload,
} from '../lib/sadhanaApi.ts';
import { AdminTeamPanel } from './AdminTeamPanel.tsx';
import { CulinaryPanel } from './CulinaryPanel.tsx';
import { DietaryMark } from './DietaryMark.tsx';
import { DishImage } from './DishImage.tsx';
import { InventoryPanel } from './InventoryPanel.tsx';
import { RecipeMasterPanel } from './RecipeMasterPanel.tsx';
import { SalesPanel } from './SalesPanel.tsx';
import { ScanItemsModal } from './ScanItemsModal.tsx';

type AdminTab =
  | 'orders'
  | 'menu'
  | 'recipes'
  | 'inventory'
  | 'culinary'
  | 'sales'
  | 'reviews'
  | 'settings'
  | 'admins';

interface AdminDashboardProps {
  menu: MenuItem[];
  orders: Order[];
  recipes: Recipe[];
  inventory: InventoryItem[];
  culinaryPrep: CulinaryPrepTask[];
  reviews: Review[];
  settings: StoreSettings;
  adminUser: AuthUser;
  cartCount: number;
  refreshing: boolean;
  onRefresh: () => void;
  onBackToStorefront: () => void;
  onSignOut: () => void;
  onToggleStoreOpen: (nextOpen: boolean) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onCreateDish: (dish: Omit<MenuItem, 'id'>) => Promise<void>;
  onUpdateDish: (id: number, patch: Partial<Omit<MenuItem, 'id'>>) => Promise<void>;
  onDeleteDish: (id: number) => Promise<void>;
  onResetMenu: () => Promise<void>;
  onCreateRecipe: (payload: RecipePayload) => Promise<void>;
  onUpdateRecipe: (id: string, patch: Partial<RecipePayload>) => Promise<void>;
  onDeleteRecipe: (id: string) => Promise<void>;
  onResetRecipes: () => Promise<void>;
  onCreateInventoryItem: (payload: InventoryItemPayload) => Promise<void>;
  onUpdateInventoryItem: (
    id: string,
    patch: Partial<InventoryItemPayload>,
  ) => Promise<void>;
  onAdjustInventoryStock: (id: string, delta: number) => Promise<void>;
  onDeleteInventoryItem: (id: string) => Promise<void>;
  onResetInventory: () => Promise<void>;
  onCreateCulinaryTask: (payload: CulinaryPrepPayload) => Promise<void>;
  onUpdateCulinaryTask: (
    id: string,
    patch: Partial<CulinaryPrepPayload>,
  ) => Promise<void>;
  onDeleteCulinaryTask: (id: string) => Promise<void>;
  onResetCulinary: () => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onSaveSettings: (patch: Partial<StoreSettings>) => Promise<void>;
  onViewBill: (order: Order) => void;
}

interface DishFormState {
  name: string;
  category: DishCategory;
  price: string;
  description: string;
  dietary: DietaryType;
  spiceLevel: SpiceLevel;
  prepMinutes: string;
  imageKey: DishImageKey;
  highlightNote: string;
  available: boolean;
}

const EMPTY_DISH_FORM: DishFormState = {
  name: '',
  category: 'Starters',
  price: '150',
  description: '',
  dietary: 'Non-Veg',
  spiceLevel: 'Medium',
  prepMinutes: '15',
  imageKey: 'tandoori',
  highlightNote: '',
  available: true,
};

export function AdminDashboard({
  menu,
  orders,
  recipes,
  inventory,
  culinaryPrep,
  reviews,
  settings,
  adminUser,
  cartCount,
  refreshing,
  onRefresh,
  onBackToStorefront,
  onSignOut,
  onToggleStoreOpen,
  onUpdateOrderStatus,
  onDeleteOrder,
  onCreateDish,
  onUpdateDish,
  onDeleteDish,
  onResetMenu,
  onCreateRecipe,
  onUpdateRecipe,
  onDeleteRecipe,
  onResetRecipes,
  onCreateInventoryItem,
  onUpdateInventoryItem,
  onAdjustInventoryStock,
  onDeleteInventoryItem,
  onResetInventory,
  onCreateCulinaryTask,
  onUpdateCulinaryTask,
  onDeleteCulinaryTask,
  onResetCulinary,
  onDeleteReview,
  onSaveSettings,
  onViewBill,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('orders');
  const [orderFilter, setOrderFilter] = useState<'All' | 'Active' | OrderStatus>('All');
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<string | null>(null);

  // Menu state
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [priceDraft, setPriceDraft] = useState('');
  const [confirmDeleteDishId, setConfirmDeleteDishId] = useState<number | null>(null);
  const [confirmResetMenu, setConfirmResetMenu] = useState(false);
  const [dishModalOpen, setDishModalOpen] = useState(false);
  const [editingDishId, setEditingDishId] = useState<number | null>(null);
  const [dishForm, setDishForm] = useState<DishFormState>(EMPTY_DISH_FORM);
  const [dishFormError, setDishFormError] = useState<string | null>(null);
  const [savingDish, setSavingDish] = useState(false);
  const [scanMenuOpen, setScanMenuOpen] = useState(false);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);

  // Sync settings form when switching to settings tab
  const openSettingsTab = () => {
    setSettingsDraft(settings);
    setSettingsSavedMsg(null);
    setTab('settings');
  };

  // KPI calculations
  const activeOrdersCount = useMemo(
    () =>
      orders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled').length,
    [orders],
  );
  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + o.total, 0),
    [orders],
  );
  const availableDishCount = useMemo(
    () => menu.filter((m) => m.available).length,
    [menu],
  );

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'All') return orders;
    if (orderFilter === 'Active') {
      return orders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled');
    }
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  const startPriceEdit = (dish: MenuItem) => {
    setEditingPriceId(dish.id);
    setPriceDraft(String(dish.price));
  };

  const commitPriceEdit = async (id: number) => {
    const parsed = Number(priceDraft);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 10000) {
      setEditingPriceId(null);
      return;
    }
    await onUpdateDish(id, { price: Math.round(parsed) });
    setEditingPriceId(null);
  };

  const openAddDishModal = () => {
    setEditingDishId(null);
    setDishForm(EMPTY_DISH_FORM);
    setDishFormError(null);
    setDishModalOpen(true);
  };

  const openEditDishModal = (dish: MenuItem) => {
    setEditingDishId(dish.id);
    setDishForm({
      name: dish.name,
      category: dish.category,
      price: String(dish.price),
      description: dish.description,
      dietary: dish.dietary,
      spiceLevel: dish.spiceLevel,
      prepMinutes: String(dish.prepMinutes),
      imageKey: dish.imageKey,
      highlightNote: dish.highlightNote ?? '',
      available: dish.available,
    });
    setDishFormError(null);
    setDishModalOpen(true);
  };

  const handleDishFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDishFormError(null);

    const price = Number(dishForm.price);
    const prepMinutes = Number(dishForm.prepMinutes);
    if (dishForm.name.trim().length < 2) {
      setDishFormError('Enter a dish name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(price) || price < 1 || price > 10000) {
      setDishFormError('Enter a valid price in INR (₹1 – ₹10,000).');
      return;
    }
    if (dishForm.description.trim().length < 4) {
      setDishFormError('Enter a short description of the dish.');
      return;
    }

    setSavingDish(true);
    try {
      const payload: Omit<MenuItem, 'id'> = {
        name: dishForm.name.trim(),
        category: dishForm.category,
        price: Math.round(price),
        description: dishForm.description.trim(),
        dietary: dishForm.dietary,
        spiceLevel: dishForm.spiceLevel,
        prepMinutes:
          Number.isInteger(prepMinutes) && prepMinutes >= 1 ? prepMinutes : 15,
        imageKey: dishForm.imageKey,
        highlightNote: dishForm.highlightNote.trim() || undefined,
        available: dishForm.available,
      };
      if (editingDishId !== null) {
        await onUpdateDish(editingDishId, payload);
      } else {
        await onCreateDish(payload);
      }
      setDishModalOpen(false);
    } catch (err) {
      setDishFormError(err instanceof Error ? err.message : 'Unable to save dish.');
    } finally {
      setSavingDish(false);
    }
  };

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSavedMsg(null);
    try {
      await onSaveSettings({
        businessOpen: settingsDraft.businessOpen,
        phone: settingsDraft.phone.trim(),
        neighborhood: settingsDraft.neighborhood.trim(),
        address: settingsDraft.address.trim(),
        hours: settingsDraft.hours.trim(),
        tagline: settingsDraft.tagline.trim(),
        subTagline: settingsDraft.subTagline.trim(),
        ownlyUrl: settingsDraft.ownlyUrl.trim(),
        swiggyUrl: settingsDraft.swiggyUrl.trim(),
        zomatoUrl: settingsDraft.zomatoUrl.trim(),
        deliveryCharge: Math.max(
          0,
          Math.min(1000, Math.round(Number(settingsDraft.deliveryCharge) || 0)),
        ),
      });
      setSettingsSavedMsg('Store settings saved.');
    } catch (err) {
      setSettingsSavedMsg(
        err instanceof Error ? err.message : 'Could not save settings.',
      );
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <section className="py-10 lg:py-14 bg-canvas min-h-[75vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Admin Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-hairline">
          <div>
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-crimson transition-colors mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to customer website</span>
            </button>
            <div className="flex items-center gap-3.5">
              <img
                src={BRAND_LOGO_URL}
                alt="Sadhana Foods logo"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl bg-white border border-hairline object-contain p-0.5 shrink-0"
              />
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
                  Business dashboard
                </h1>
                <p className="mt-1 text-sm text-ink-secondary">
                  Sadhana Foods
                  <span aria-hidden="true" className="mx-2 text-hairline-strong">
                    ·
                  </span>
                  {adminUser.adminTier === 'kitchen_admin' ? 'Kitchen Admin' : 'Super Admin'}
                  <span aria-hidden="true" className="mx-2 text-hairline-strong">
                    ·
                  </span>
                  {adminUser.name} ({adminUser.email || 'Admin'})
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleStoreOpen(!settings.businessOpen)}
              className={`px-4 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                settings.businessOpen
                  ? 'bg-forest text-white hover:bg-forest/90'
                  : 'bg-crimson text-white hover:bg-crimson-hover'
              }`}
            >
              {settings.businessOpen ? 'Store: Open' : 'Store: Closed'}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink-secondary hover:text-crimson hover:border-crimson/50 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* 4-Column KPI Row */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-surface border border-hairline p-5">
            <p className="text-xs font-medium text-ink-muted">Total orders</p>
            <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
              {orders.length}
            </p>
            <p className="mt-1 text-xs text-ink-secondary tabular-nums">
              {activeOrdersCount} active in kitchen
            </p>
          </div>

          <div className="rounded-xl bg-surface border border-hairline p-5">
            <p className="text-xs font-medium text-ink-muted">Order revenue</p>
            <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
              {formatINR(totalRevenue)}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">Excludes cancelled</p>
          </div>

          <div className="rounded-xl bg-surface border border-hairline p-5">
            <p className="text-xs font-medium text-ink-muted">Menu availability</p>
            <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
              {availableDishCount}/{menu.length}
            </p>
            <p className="mt-1 text-xs text-ink-secondary tabular-nums">
              {menu.length - availableDishCount} marked sold out
            </p>
          </div>

          <div className="rounded-xl bg-surface border border-hairline p-5">
            <p className="text-xs font-medium text-ink-muted">Current bag items</p>
            <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
              {cartCount}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              {settings.businessOpen ? 'Accepting orders' : 'Orders paused'}
            </p>
          </div>
        </div>

        {/* Workspace Sub-Tabs */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
          <div
            role="tablist"
            aria-label="Admin sections"
            className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'orders'}
              onClick={() => setTab('orders')}
              className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                tab === 'orders'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Incoming orders ({orders.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'menu'}
              onClick={() => setTab('menu')}
              className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                tab === 'menu'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Menu control ({menu.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'recipes'}
              onClick={() => setTab('recipes')}
              className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                tab === 'recipes'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Recipe master ({recipes.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'inventory'}
              onClick={() => setTab('inventory')}
              className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                tab === 'inventory'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Inventory ({inventory.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'culinary'}
              onClick={() => setTab('culinary')}
              className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                tab === 'culinary'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Culinary ({culinaryPrep.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'sales'}
              onClick={() => setTab('sales')}
              className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === 'sales'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Sales
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'reviews'}
              onClick={() => setTab('reviews')}
              className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                tab === 'reviews'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Reviews ({reviews.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'settings'}
              onClick={openSettingsTab}
              className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === 'settings'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Store info
            </button>
            {adminUser.adminTier !== 'kitchen_admin' && (
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'admins'}
                onClick={() => setTab('admins')}
                className={`px-3.5 py-2 min-h-[38px] rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'admins'
                    ? 'bg-crimson text-white shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Admins
              </button>
            )}
          </div>

          {tab === 'menu' && (
            <div className="flex items-center gap-2.5">
              {confirmResetMenu ? (
                <div className="inline-flex items-center gap-2 text-xs">
                  <span className="text-ink-secondary font-medium">
                    Restore {INITIAL_MENU.length} defaults?
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await onResetMenu();
                      setConfirmResetMenu(false);
                    }}
                    className="px-3 py-1.5 rounded-md bg-crimson text-white font-semibold"
                  >
                    Yes, reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetMenu(false)}
                    className="px-2.5 py-1.5 rounded-md border border-hairline-strong text-ink font-medium"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetMenu(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset defaults</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setScanMenuOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-hairline-strong bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
              >
                <ScanLine className="w-4 h-4" />
                <span>Scan image</span>
              </button>

              <button
                type="button"
                onClick={openAddDishModal}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-crimson text-white text-xs sm:text-sm font-semibold hover:bg-crimson-hover transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Add dish</span>
              </button>
            </div>
          )}
        </div>

        {/* TAB 1: INCOMING ORDERS */}
        {tab === 'orders' && (
          <div className="mt-6">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-4">
              {(['All', 'Active', ...ORDER_STATUSES] as const).map((status) => {
                const active = orderFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setOrderFilter(status)}
                    className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'bg-ink text-white border-ink'
                        : 'bg-surface text-ink-secondary border-hairline hover:border-hairline-strong hover:text-ink'
                    }`}
                  >
                    {status}
                  </button>
                );
              })}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
                <p className="font-display text-xl font-semibold text-ink">
                  {orders.length === 0
                    ? 'No orders received yet'
                    : `No ${orderFilter.toLowerCase()} orders`}
                </p>
                <p className="mt-2 text-sm text-ink-muted">
                  New delivery and dine-in orders placed on the storefront appear here
                  automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-xl bg-surface border border-hairline p-5 sm:p-6"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="font-mono text-base font-semibold text-ink tabular-nums">
                            {order.id}
                          </span>
                          <span aria-hidden="true" className="text-hairline-strong">
                            ·
                          </span>
                          <span className="text-sm font-semibold text-ink">
                            {order.customer}
                          </span>
                          <span aria-hidden="true" className="text-hairline-strong">
                            ·
                          </span>
                          <span className="text-xs text-ink-secondary">
                            {order.orderType}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-ink-muted tabular-nums">
                          <a
                            href={`tel:${normalizePhoneForHref(order.phone)}`}
                            className="hover:text-crimson underline-offset-2 hover:underline"
                          >
                            {order.phone}
                          </a>
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          <span>
                            {(() => {
                              const parsed = new Date(order.createdAt);
                              if (Number.isNaN(parsed.getTime())) return order.timeLabel;
                              return `${parsed.toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}, ${parsed.toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true,
                              })}`;
                            })()}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-lg font-semibold text-crimson tabular-nums">
                          {formatINR(order.total)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onViewBill(order)}
                          className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-hairline-strong text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap"
                        >
                          <ReceiptText className="w-3.5 h-3.5" />
                          <span>Bill</span>
                        </button>
                        {confirmDeleteOrderId === order.id ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteOrder(order.id);
                                setConfirmDeleteOrderId(null);
                              }}
                              className="px-2.5 py-1 rounded bg-crimson text-white font-semibold"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="px-2 py-1 rounded border border-hairline-strong text-ink"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(order.id)}
                            aria-label={`Delete order ${order.id}`}
                            className="p-2 rounded-lg text-ink-muted hover:text-crimson hover:bg-crimson-soft transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 text-sm text-ink leading-relaxed">
                      {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </p>
                    {order.deliveryAddress && (
                      <p className="mt-1.5 text-xs text-ink-secondary">
                        Delivery address: {order.deliveryAddress}
                        {typeof order.deliveryCharge === 'number' && order.deliveryCharge > 0
                          ? ` · Delivery charge ${formatINR(order.deliveryCharge)}`
                          : ''}
                      </p>
                    )}
                    {order.notes && (
                      <p className="mt-1.5 text-xs text-ink-secondary">
                        Kitchen note: {order.notes}
                      </p>
                    )}

                    {/* Status Progression Bar */}
                    <div className="mt-4 pt-4 border-t border-hairline flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-ink-muted mr-1">
                        Status:
                      </span>
                      {ORDER_STATUSES.map((status) => {
                        const active = order.status === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            onClick={() => onUpdateOrderStatus(order.id, status)}
                            className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              active
                                ? status === 'Completed' || status === 'Ready'
                                  ? 'bg-forest text-white'
                                  : status === 'Cancelled'
                                    ? 'bg-ink text-white'
                                    : 'bg-crimson text-white'
                                : 'bg-surface-muted text-ink-secondary hover:text-ink hover:bg-hairline/70'
                            }`}
                          >
                            {status}
                          </button>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MENU CONTROL */}
        {tab === 'menu' && (
          <div className="mt-6 rounded-xl bg-surface border border-hairline overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-hairline bg-canvas text-xs font-semibold text-ink-muted">
                    <th className="py-3.5 px-5">Dish</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Price (INR)</th>
                    <th className="py-3.5 px-4">Availability</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline text-sm">
                  {menu.map((dish) => (
                    <tr key={dish.id} className="hover:bg-canvas/50 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3.5 min-w-[220px]">
                          <DishImage
                            imageKey={dish.imageKey}
                            alt={dish.name}
                            className="w-14 h-11 rounded-md shrink-0 border border-hairline"
                          />
                          <div className="min-w-0">
                            <p
                              className={`font-semibold truncate ${
                                dish.available ? 'text-ink' : 'text-ink-muted line-through'
                              }`}
                            >
                              {dish.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                              <DietaryMark type={dish.dietary} />
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{dish.prepMinutes} min</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-ink-secondary whitespace-nowrap">
                        {dish.category}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {editingPriceId === dish.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="text-ink-muted">₹</span>
                            <input
                              type="number"
                              min={1}
                              max={10000}
                              value={priceDraft}
                              onChange={(e) => setPriceDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void commitPriceEdit(dish.id);
                                if (e.key === 'Escape') setEditingPriceId(null);
                              }}
                              autoFocus
                              className="w-20 h-9 px-2 rounded-md border border-crimson bg-surface text-sm font-semibold tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => void commitPriceEdit(dish.id)}
                              aria-label="Save price"
                              className="w-8 h-8 rounded-md bg-forest text-white flex items-center justify-center"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPriceId(null)}
                              aria-label="Cancel price edit"
                              className="w-8 h-8 rounded-md border border-hairline-strong text-ink-secondary flex items-center justify-center"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startPriceEdit(dish)}
                            className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-crimson tabular-nums transition-colors"
                            title="Click to edit price"
                          >
                            <span>{formatINR(dish.price)}</span>
                            <Pencil className="w-3 h-3 text-ink-muted" />
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDish(dish.id, { available: !dish.available })
                          }
                          className={`px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            dish.available
                              ? 'bg-forest-soft text-forest border border-forest/20 hover:bg-forest hover:text-white'
                              : 'bg-surface-muted text-ink-muted border border-hairline-strong hover:text-ink'
                          }`}
                        >
                          {dish.available ? 'Available' : 'Sold out'}
                        </button>
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {confirmDeleteDishId === dish.id ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteDish(dish.id);
                                setConfirmDeleteDishId(null);
                              }}
                              className="px-2.5 py-1.5 rounded bg-crimson text-white font-semibold"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDishId(null)}
                              className="px-2 py-1.5 rounded border border-hairline-strong text-ink"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditDishModal(dish)}
                              aria-label={`Edit ${dish.name}`}
                              className="px-2.5 py-1.5 rounded-md text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDishId(dish.id)}
                              aria-label={`Remove ${dish.name}`}
                              className="p-2 rounded-md text-ink-muted hover:text-crimson hover:bg-crimson-soft transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: DINER REVIEWS MODERATION */}
        {tab === 'reviews' && (
          <div className="mt-6">
            {reviews.length === 0 ? (
              <div className="py-16 px-6 rounded-xl bg-surface border border-hairline text-center">
                <p className="font-display text-xl font-semibold text-ink">
                  No customer reviews yet
                </p>
                <p className="mt-2 text-sm text-ink-muted">
                  Testimonials submitted from the storefront guestbook will appear here
                  for review.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-xl bg-surface border border-hairline p-5 sm:p-6"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span
                            className="inline-flex items-center gap-0.5"
                            aria-label={`${review.rating} out of 5 stars`}
                          >
                            {([1, 2, 3, 4, 5] as const).map((star) => (
                              <Star
                                key={star}
                                className={`w-4 h-4 ${
                                  star <= review.rating
                                    ? 'text-gold-deep fill-gold'
                                    : 'text-hairline-strong fill-transparent'
                                }`}
                                strokeWidth={1.75}
                              />
                            ))}
                          </span>
                          <span aria-hidden="true" className="text-hairline-strong">
                            ·
                          </span>
                          <span className="text-sm font-semibold text-ink">
                            {review.authorName}
                          </span>
                          {review.verifiedCustomer && (
                            <>
                              <span aria-hidden="true" className="text-hairline-strong">
                                ·
                              </span>
                              <span className="text-xs font-medium text-forest">
                                Verified diner
                              </span>
                            </>
                          )}
                          <span aria-hidden="true" className="text-hairline-strong">
                            ·
                          </span>
                          <span className="text-xs text-ink-muted tabular-nums">
                            {review.dateLabel}
                          </span>
                        </div>
                        {(review.dishName || review.orderMode) && (
                          <p className="mt-1.5 text-xs text-ink-secondary">
                            {review.dishName && (
                              <span className="font-medium text-ink">
                                {review.dishName}
                              </span>
                            )}
                            {review.dishName && review.orderMode && (
                              <span aria-hidden="true" className="mx-1.5">
                                ·
                              </span>
                            )}
                            {review.orderMode && <span>{review.orderMode}</span>}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0">
                        {confirmDeleteReviewId === review.id ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteReview(review.id);
                                setConfirmDeleteReviewId(null);
                              }}
                              className="px-2.5 py-1.5 rounded bg-crimson text-white font-semibold"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReviewId(null)}
                              className="px-2 py-1.5 rounded border border-hairline-strong text-ink"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReviewId(review.id)}
                            aria-label={`Remove review by ${review.authorName}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink-muted hover:text-crimson hover:bg-crimson-soft transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 text-sm text-ink leading-relaxed">
                      “{review.comment}”
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: RECIPE MASTER */}
        {tab === 'recipes' && (
          <RecipeMasterPanel
            recipes={recipes}
            menu={menu}
            onCreateRecipe={onCreateRecipe}
            onUpdateRecipe={onUpdateRecipe}
            onDeleteRecipe={onDeleteRecipe}
            onResetRecipes={onResetRecipes}
          />
        )}

        {/* TAB 4: INVENTORY MANAGEMENT */}
        {tab === 'inventory' && (
          <InventoryPanel
            inventory={inventory}
            onCreateItem={onCreateInventoryItem}
            onUpdateItem={onUpdateInventoryItem}
            onAdjustStock={onAdjustInventoryStock}
            onDeleteItem={onDeleteInventoryItem}
            onResetInventory={onResetInventory}
          />
        )}

        {/* TAB 5: CULINARY PREP & STATIONS */}
        {tab === 'culinary' && (
          <CulinaryPanel
            tasks={culinaryPrep}
            recipes={recipes}
            onCreateTask={onCreateCulinaryTask}
            onUpdateTask={onUpdateCulinaryTask}
            onDeleteTask={onDeleteCulinaryTask}
            onResetCulinary={onResetCulinary}
          />
        )}

        {/* TAB 6: SALES ANALYTICS */}
        {tab === 'sales' && (
          <SalesPanel orders={orders} menu={menu} recipes={recipes} />
        )}

        {/* TAB 7: STORE INFO & SETTINGS */}
        {tab === 'settings' && (
          <form
            onSubmit={handleSettingsSubmit}
            className="mt-6 max-w-2xl rounded-xl bg-surface border border-hairline p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-hairline">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">
                  Storefront availability
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  Pause or resume delivery and dine-in checkout on the customer website.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettingsDraft((prev) => ({
                    ...prev,
                    businessOpen: !prev.businessOpen,
                  }))
                }
                className={`px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  settingsDraft.businessOpen
                    ? 'bg-forest text-white'
                    : 'bg-surface-muted text-ink-secondary border border-hairline-strong'
                }`}
              >
                {settingsDraft.businessOpen ? 'Open for orders' : 'Closed'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Phone number
                </label>
                <input
                  type="text"
                  value={settingsDraft.phone}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, phone: e.target.value }))
                  }
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Operating hours
                </label>
                <input
                  type="text"
                  value={settingsDraft.hours}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, hours: e.target.value }))
                  }
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">
                Neighborhood label
              </label>
              <input
                type="text"
                value={settingsDraft.neighborhood}
                onChange={(e) =>
                  setSettingsDraft((p) => ({ ...p, neighborhood: e.target.value }))
                }
                required
                className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">
                Full kitchen address
              </label>
              <textarea
                rows={2}
                value={settingsDraft.address}
                onChange={(e) =>
                  setSettingsDraft((p) => ({ ...p, address: e.target.value }))
                }
                required
                className="w-full p-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink resize-none"
              />
            </div>

            <div className="pt-4 border-t border-hairline space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-ink">Delivery charge</h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Set the delivery fee (in ₹) added to direct Delivery orders placed on the
                  storefront. Set 0 for free delivery.
                </p>
                <div className="mt-2.5 max-w-[200px]">
                  <label
                    htmlFor="admin-delivery-charge"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Delivery charge (₹)
                  </label>
                  <input
                    id="admin-delivery-charge"
                    type="number"
                    min={0}
                    max={1000}
                    step={1}
                    value={settingsDraft.deliveryCharge ?? 0}
                    onChange={(e) =>
                      setSettingsDraft((p) => ({
                        ...p,
                        deliveryCharge: Math.max(0, Math.min(1000, Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-hairline space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-ink">Delivery partner links</h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Paste your direct restaurant page URLs. Clear any field to hide that
                  platform on the customer website.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Ownly brand ordering URL
                </label>
                <input
                  type="url"
                  value={settingsDraft.ownlyUrl}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, ownlyUrl: e.target.value }))
                  }
                  placeholder="https://ownly.food/app/brand/..."
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-ink font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Swiggy restaurant URL
                </label>
                <input
                  type="url"
                  value={settingsDraft.swiggyUrl}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, swiggyUrl: e.target.value }))
                  }
                  placeholder="https://www.swiggy.com/city/bangalore/..."
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-ink font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Zomato restaurant URL
                </label>
                <input
                  type="url"
                  value={settingsDraft.zomatoUrl}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, zomatoUrl: e.target.value }))
                  }
                  placeholder="https://www.zomato.com/bangalore/..."
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-ink font-mono text-xs"
                />
                <p className="mt-1 text-[11px] text-ink-muted">
                  Defaults to Zomato Bengaluru search for Sadhana Foods — replace with your
                  direct Zomato listing link anytime.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Hero headline
                </label>
                <input
                  type="text"
                  value={settingsDraft.tagline}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, tagline: e.target.value }))
                  }
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Hero lead line
                </label>
                <input
                  type="text"
                  value={settingsDraft.subTagline}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, subTagline: e.target.value }))
                  }
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>
            </div>

            <div className="pt-3 flex items-center gap-4">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 min-h-[44px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:opacity-60 transition-colors"
              >
                {savingSettings ? 'Saving…' : 'Save changes'}
              </button>
              {settingsSavedMsg && (
                <span className="text-xs font-medium text-forest">{settingsSavedMsg}</span>
              )}
            </div>
          </form>
        )}

        {/* TAB 8: SUPER ADMIN TEAM MANAGEMENT */}
        {tab === 'admins' && adminUser.adminTier !== 'kitchen_admin' && (
          <AdminTeamPanel />
        )}
      </div>

      {/* Add / Edit Dish Modal */}
      {dishModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-dish-modal-title"
          onClick={() => setDishModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl bg-surface border border-hairline shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
              <h2
                id="admin-dish-modal-title"
                className="font-display text-xl font-semibold text-ink"
              >
                {editingDishId !== null ? 'Edit dish' : 'Add new dish'}
              </h2>
              <button
                type="button"
                onClick={() => setDishModalOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-surface-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleDishFormSubmit}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Dish name
                </label>
                <input
                  type="text"
                  value={dishForm.name}
                  onChange={(e) => setDishForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Paneer Butter Masala"
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Category
                  </label>
                  <select
                    value={dishForm.category}
                    onChange={(e) =>
                      setDishForm((p) => ({
                        ...p,
                        category: e.target.value as DishCategory,
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {DISH_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={dishForm.price}
                    onChange={(e) => setDishForm((p) => ({ ...p, price: e.target.value }))}
                    required
                    className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Dietary
                  </label>
                  <select
                    value={dishForm.dietary}
                    onChange={(e) =>
                      setDishForm((p) => ({
                        ...p,
                        dietary: e.target.value as DietaryType,
                      }))
                    }
                    className="w-full h-10 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink"
                  >
                    <option value="Veg">Veg</option>
                    <option value="Egg">Egg</option>
                    <option value="Non-Veg">Non-Veg</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Spice
                  </label>
                  <select
                    value={dishForm.spiceLevel}
                    onChange={(e) =>
                      setDishForm((p) => ({
                        ...p,
                        spiceLevel: e.target.value as SpiceLevel,
                      }))
                    }
                    className="w-full h-10 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-xs sm:text-sm text-ink"
                  >
                    <option value="Mild">Mild</option>
                    <option value="Medium">Medium</option>
                    <option value="Spicy">Spicy</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Prep (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={dishForm.prepMinutes}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, prepMinutes: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Photo style
                  </label>
                  <select
                    value={dishForm.imageKey}
                    onChange={(e) =>
                      setDishForm((p) => ({
                        ...p,
                        imageKey: e.target.value as DishImageKey,
                      }))
                    }
                    className="w-full h-10 px-2.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  >
                    {IMAGE_KEY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Highlight note <span className="font-normal text-ink-muted">(optional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={dishForm.highlightNote}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, highlightNote: e.target.value }))
                    }
                    placeholder="e.g. Chef Special"
                    className="w-full h-10 px-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={dishForm.description}
                  onChange={(e) =>
                    setDishForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Short, appetizing description of ingredients and preparation…"
                  required
                  className="w-full p-3 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink resize-none"
                />
              </div>

              {dishFormError && (
                <p className="text-xs font-medium text-crimson" role="alert">
                  {dishFormError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDishModalOpen(false)}
                  className="px-4 py-2.5 min-h-[42px] rounded-lg border border-hairline-strong text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDish}
                  className="px-5 py-2.5 min-h-[42px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:opacity-60"
                >
                  {savingDish
                    ? 'Saving…'
                    : editingDishId !== null
                      ? 'Save dish'
                      : 'Add to menu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ScanItemsModal
        open={scanMenuOpen}
        mode="menu"
        onClose={() => setScanMenuOpen(false)}
        onImportMenuDishes={async (dishes) => {
          for (const dish of dishes) {
            await onCreateDish(dish);
          }
        }}
      />
    </section>
  );
}
