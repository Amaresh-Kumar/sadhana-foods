import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ShoppingBag } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AdminLoginView } from './components/AdminLoginView.tsx';
import { CartDrawer, type PendingOrderDraft } from './components/CartDrawer.tsx';
import { CustomerAuthModal } from './components/CustomerAuthModal.tsx';
import { DishDetailModal } from './components/DishDetailModal.tsx';
import { MenuCatalogSection } from './components/MenuCatalogSection.tsx';
import { OrderBillModal } from './components/OrderBillModal.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { OwnlyAndVisitSection } from './components/OwnlyAndVisitSection.tsx';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { ReviewsSection } from './components/ReviewsSection.tsx';
import { SiteFooter } from './components/SiteFooter.tsx';
import { StorefrontHero } from './components/StorefrontHero.tsx';
import { TopBar } from './components/TopBar.tsx';
import {
  INITIAL_CULINARY_PREP,
  INITIAL_INVENTORY,
  INITIAL_RECIPES,
  INITIAL_REVIEWS,
  formatINR,
} from './data/defaultSadhana.ts';
import {
  type CulinaryPrepPayload,
  type InventoryItemPayload,
  type RecipePayload,
  type SubmitReviewPayload,
  adjustInventoryStock,
  createCulinaryTask,
  createInventoryItem,
  createMenuDish,
  createRecipe,
  deleteCulinaryTask,
  deleteInventoryItem,
  deleteMenuDish,
  deleteOrder,
  deleteRecipe,
  deleteReview,
  fetchAuthStatus,
  fetchServerState,
  loadCachedCart,
  loadCachedState,
  logoutAccount,
  patchOrderStatus,
  resetDefaultCulinary,
  resetDefaultInventory,
  resetDefaultMenu,
  resetDefaultRecipes,
  saveCachedCart,
  saveCachedState,
  setAuthToken,
  submitOrder,
  submitReview,
  updateCulinaryTask,
  updateInventoryItem,
  updateMenuDish,
  updateRecipe,
  updateStoreSettings,
} from './lib/sadhanaApi.ts';
import type {
  AppView,
  AuthUser,
  MenuItem,
  Order,
  OrderStatus,
  SadhanaState,
  StoreSettings,
} from './types/sadhana.ts';

function isKitchenAdminLocation(): boolean {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const portal = new URLSearchParams(window.location.search).get('portal')?.toLowerCase();
  return (
    path === '/kitchen-admin' ||
    path.startsWith('/kitchen-admin/') ||
    hash.includes('kitchen-admin') ||
    portal === 'kitchen-admin'
  );
}

function getInitialViewFromLocation(): AppView {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const portal = new URLSearchParams(window.location.search).get('portal')?.toLowerCase();
  if (
    isKitchenAdminLocation() ||
    path === '/admin' ||
    path.startsWith('/admin/') ||
    hash.includes('admin') ||
    portal === 'admin'
  ) {
    return 'admin';
  }
  if (path === '/orders' || hash === '#orders') {
    return 'orders';
  }
  return 'storefront';
}

export default function App() {
  const [state, setState] = useState<SadhanaState>(() => loadCachedState());
  const [cart, setCart] = useState<Record<number, number>>(() => loadCachedCart());
  const [view, setView] = useState<AppView>(() => getInitialViewFromLocation());
  const [adminPortalMode, setAdminPortalMode] = useState<'super' | 'kitchen'>(() =>
    isKitchenAdminLocation() ? 'kitchen' : 'super',
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [customerAuthOpen, setCustomerAuthOpen] = useState(false);
  const [customerAuthContext, setCustomerAuthContext] = useState<string | null>(null);
  const [customerAuthInitialMode, setCustomerAuthInitialMode] = useState<'login' | 'register'>('login');
  const [customerAuthPrefill, setCustomerAuthPrefill] = useState<{ name: string; phone: string }>({
    name: '',
    phone: '',
  });
  const [pendingOrderDraft, setPendingOrderDraft] = useState<PendingOrderDraft | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [billOrder, setBillOrder] = useState<Order | null>(null);
  const [billJustPlaced, setBillJustPlaced] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist cart locally across refreshes
  useEffect(() => {
    saveCachedCart(cart);
  }, [cart]);

  // Fetch live auth status & role-scoped state from Express API (with transient wakeup retries)
  const syncState = useCallback(async (quiet = true) => {
    if (!quiet) setRefreshing(true);
    const maxAttempts = quiet ? 3 : 1;
    try {
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const [authStatus, serverState] = await Promise.all([
            fetchAuthStatus(),
            fetchServerState(),
          ]);
          setAdminConfigured(authStatus.adminConfigured);
          if (!authStatus.authenticated) {
            setAuthToken(null);
            setAuthUser(null);
          } else {
            setAuthUser(authStatus.user);
            if (
              authStatus.user?.role === 'admin' &&
              authStatus.user.adminTier === 'kitchen_admin'
            ) {
              setAdminPortalMode('kitchen');
            }
          }
          setState(serverState);
          return;
        } catch {
          if (attempt < maxAttempts) {
            await new Promise((resolve) => window.setTimeout(resolve, 1200));
          }
        }
      }
      // Retain cached public menu/settings if offline or server unreachable
    } finally {
      setAuthChecking(false);
      if (!quiet) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void syncState(true);
  }, [syncState]);

  // Sync SPA view with browser URL (/admin, /kitchen-admin, /orders, /)
  useEffect(() => {
    const syncFromUrl = () => {
      setView(getInitialViewFromLocation());
      setAdminPortalMode(isKitchenAdminLocation() ? 'kitchen' : 'super');
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
    };
  }, []);

  // Keep Orders and Admin views freshly synced while signed in
  useEffect(() => {
    if ((view !== 'orders' && view !== 'admin') || !authUser) return;
    const interval = window.setInterval(() => {
      void syncState(true);
    }, 15000);
    return () => window.clearInterval(interval);
  }, [view, authUser, syncState]);

  const handleNavigate = useCallback(
    (nextView: AppView, sectionId?: string) => {
      setView(nextView);
      const adminPath =
        authUser?.adminTier === 'kitchen_admin' || adminPortalMode === 'kitchen'
          ? '/kitchen-admin'
          : '/admin';
      const targetUrl =
        nextView === 'admin'
          ? adminPath
          : nextView === 'orders'
            ? '/orders'
            : sectionId && sectionId !== 'top'
              ? `/#${sectionId}`
              : '/';

      if (window.location.pathname + window.location.hash !== targetUrl) {
        window.history.pushState({}, '', targetUrl);
      }

    if (nextView === 'storefront' && sectionId) {
      window.setTimeout(() => {
        if (sectionId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 30);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [authUser?.adminTier, adminPortalMode]);

  const openCustomerAuth = useCallback(
    (
      options:
        | string
        | {
            contextMessage?: string | null;
            initialMode?: 'login' | 'register';
            prefillName?: string;
            prefillPhone?: string;
            pendingOrder?: PendingOrderDraft | null;
          }
        | null = null,
    ) => {
      if (typeof options === 'string' || options === null) {
        setCustomerAuthContext(options);
        setCustomerAuthInitialMode('login');
        setCustomerAuthPrefill({ name: '', phone: '' });
        setPendingOrderDraft(null);
      } else {
        setCustomerAuthContext(options.contextMessage ?? null);
        setCustomerAuthInitialMode(options.initialMode ?? 'login');
        setCustomerAuthPrefill({
          name: options.prefillName ?? '',
          phone: options.prefillPhone ?? '',
        });
        setPendingOrderDraft(options.pendingOrder ?? null);
      }
      setCustomerAuthOpen(true);
    },
    [],
  );

  const handleOpenStaffPortal = useCallback(() => {
    setAdminPortalMode((prev) => (authUser?.adminTier === 'kitchen_admin' ? 'kitchen' : prev));
    handleNavigate('admin');
  }, [authUser?.adminTier, handleNavigate]);

  const handlePlaceOrder = useCallback(
    async (
      details: PendingOrderDraft,
      overrideAuthUser?: AuthUser,
    ): Promise<string | null> => {
      const activeUser = overrideAuthUser ?? authUser;
      if (!activeUser) {
        openCustomerAuth({
          contextMessage: 'Finish creating your account or sign in once to place this order — we will remember you next time.',
          initialMode: 'register',
          prefillName: details.customer,
          prefillPhone: details.phone,
          pendingOrder: details,
        });
        return 'Please sign in or register once to place your order.';
      }

      const items = state.menu
        .filter((m) => (cart[m.id] || 0) > 0)
        .map((m) => ({ menuItemId: m.id, qty: cart[m.id] }));

      if (items.length === 0) return 'Your bag is empty.';

      setSubmittingOrder(true);
      try {
        const res = await submitOrder({
          customer: details.customer,
          phone: details.phone,
          orderType: details.orderType,
          deliveryAddress: details.deliveryAddress || undefined,
          notes: details.notes || undefined,
          items,
        });
        setState(res.state);
        setCart({});
        setCartOpen(false);
        setPendingOrderDraft(null);
        setHighlightedOrderId(res.order.id);
        setBillOrder(res.order);
        setBillJustPlaced(true);
        handleNavigate('orders');
        showToast(`Order ${res.order.id} placed. Bill generated.`);
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Unable to place order right now.';
      } finally {
        setSubmittingOrder(false);
      }
    },
    [authUser, openCustomerAuth, state.menu, cart, handleNavigate, showToast],
  );

  const handleCustomerAuthenticated = useCallback(
    async (user: AuthUser) => {
      const draftToSubmit = pendingOrderDraft;
      setAuthUser(user);
      setCustomerAuthOpen(false);
      setCustomerAuthContext(null);
      setCustomerAuthPrefill({ name: '', phone: '' });
      setPendingOrderDraft(null);
      if (user.role === 'admin') {
        const isKitchen = user.adminTier === 'kitchen_admin';
        const expectedPath = isKitchen ? '/kitchen-admin' : '/admin';
        setAdminPortalMode(isKitchen ? 'kitchen' : 'super');
        setView('admin');
        if (window.location.pathname !== expectedPath) {
          window.history.replaceState({}, '', expectedPath);
        }
        await syncState(true);
        showToast(
          isKitchen
            ? `Kitchen Admin signed in (${user.name}).`
            : `Super Admin signed in (${user.name}).`,
        );
        return;
      }
      if (draftToSubmit) {
        const orderErr = await handlePlaceOrder(
          {
            ...draftToSubmit,
            customer: user.name || draftToSubmit.customer,
            phone: user.phone || draftToSubmit.phone,
          },
          user,
        );
        if (orderErr) {
          showToast(orderErr);
        }
        return;
      }
      await syncState(true);
      showToast(`Signed in as ${user.name}.`);
    },
    [pendingOrderDraft, handlePlaceOrder, syncState, showToast],
  );

  const handleAdminAuthenticated = useCallback(
    async (user: AuthUser) => {
      setAuthUser(user);
      setAdminConfigured(true);
      const isKitchen = user.adminTier === 'kitchen_admin';
      const expectedPath = isKitchen ? '/kitchen-admin' : '/admin';
      setAdminPortalMode(isKitchen ? 'kitchen' : 'super');
      if (window.location.pathname !== expectedPath) {
        window.history.replaceState({}, '', expectedPath);
      }
      await syncState(true);
      showToast(
        isKitchen
          ? `Kitchen Admin signed in (${user.name}).`
          : `Super Admin signed in (${user.name}).`,
      );
    },
    [syncState, showToast],
  );

  const handleSignOut = useCallback(async () => {
    setAuthUser(null);
    setHighlightedOrderId(null);
    setState((prev) => ({ ...prev, orders: [] }));
    await logoutAccount();
    if (view === 'admin') {
      handleNavigate('storefront', 'top');
    }
    await syncState(true);
    showToast('Signed out.');
  }, [view, handleNavigate, syncState, showToast]);

  const handleChangeQty = useCallback((id: number, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, (prev[id] || 0) + delta);
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: Math.min(50, nextQty) };
    });
  }, []);

  const handleClearCart = useCallback(() => {
    setCart({});
  }, []);

  const cartCount = useMemo(
    () => state.menu.reduce((sum, item) => sum + (cart[item.id] || 0), 0),
    [state.menu, cart],
  );

  const cartTotal = useMemo(
    () => state.menu.reduce((sum, item) => sum + item.price * (cart[item.id] || 0), 0),
    [state.menu, cart],
  );

  const availableCount = useMemo(
    () => state.menu.filter((item) => item.available).length,
    [state.menu],
  );

  const activeOrderCount = useMemo(
    () =>
      state.orders.filter(
        (o) => o.status !== 'Completed' && o.status !== 'Cancelled',
      ).length,
    [state.orders],
  );

  // Admin handlers
  const handleToggleStoreOpen = useCallback(
    async (nextOpen: boolean) => {
      try {
        const res = await updateStoreSettings({ businessOpen: nextOpen });
        setState(res.state);
        showToast(nextOpen ? 'Store is now open for orders.' : 'Store marked closed.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update store status.');
      }
    },
    [showToast],
  );

  const handleUpdateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      try {
        const res = await patchOrderStatus(orderId, status);
        setState(res.state);
        showToast(`Order ${orderId} updated to ${status}.`);
      } catch {
        showToast('Could not update order status.');
      }
    },
    [showToast],
  );

  const handleDeleteOrder = useCallback(
    async (orderId: string) => {
      try {
        const res = await deleteOrder(orderId);
        setState(res.state);
        showToast(`Order ${orderId} removed.`);
      } catch {
        showToast('Could not remove order.');
      }
    },
    [showToast],
  );

  const handleCreateDish = useCallback(
    async (dish: Omit<MenuItem, 'id'>) => {
      const res = await createMenuDish(dish);
      setState(res.state);
      showToast(`${res.item.name} added to menu.`);
    },
    [showToast],
  );

  const handleUpdateDish = useCallback(
    async (id: number, patch: Partial<Omit<MenuItem, 'id'>>) => {
      try {
        const res = await updateMenuDish(id, patch);
        setState(res.state);
        showToast(`${res.item.name} updated.`);
      } catch {
        showToast('Could not update dish.');
      }
    },
    [showToast],
  );

  const handleDeleteDish = useCallback(
    async (id: number) => {
      try {
        const res = await deleteMenuDish(id);
        setState(res.state);
        setCart((prev) => {
          if (!prev[id]) return prev;
          const copy = { ...prev };
          delete copy[id];
          return copy;
        });
        showToast('Dish removed from menu.');
      } catch {
        showToast('Could not remove dish.');
      }
    },
    [showToast],
  );

  const handleResetMenu = useCallback(async () => {
    try {
      const res = await resetDefaultMenu();
      setState(res.state);
      saveCachedState(res.state);
      showToast('Default Sadhana Foods menu restored.');
    } catch {
      showToast('Could not reset menu.');
    }
  }, [showToast]);

  const handleSaveSettings = useCallback(
    async (patch: Partial<StoreSettings>) => {
      const res = await updateStoreSettings(patch);
      setState(res.state);
      showToast('Store settings saved.');
    },
    [showToast],
  );

  const handleSubmitReview = useCallback(
    async (payload: SubmitReviewPayload) => {
      const res = await submitReview(payload);
      setState(res.state);
      showToast('Thank you — your review has been posted.');
    },
    [showToast],
  );

  const handleDeleteReview = useCallback(
    async (reviewId: string) => {
      try {
        const res = await deleteReview(reviewId);
        setState(res.state);
        showToast('Review removed.');
      } catch {
        showToast('Could not remove review.');
      }
    },
    [showToast],
  );

  const handleCreateRecipe = useCallback(
    async (payload: RecipePayload) => {
      const res = await createRecipe(payload);
      setState(res.state);
      showToast(`Recipe "${res.recipe.name}" added.`);
    },
    [showToast],
  );

  const handleUpdateRecipe = useCallback(
    async (id: string, patch: Partial<RecipePayload>) => {
      const res = await updateRecipe(id, patch);
      setState(res.state);
      showToast(`Recipe "${res.recipe.name}" updated.`);
    },
    [showToast],
  );

  const handleDeleteRecipe = useCallback(
    async (id: string) => {
      try {
        const res = await deleteRecipe(id);
        setState(res.state);
        showToast('Recipe removed.');
      } catch {
        showToast('Could not remove recipe.');
      }
    },
    [showToast],
  );

  const handleResetRecipes = useCallback(async () => {
    try {
      const res = await resetDefaultRecipes();
      setState(res.state);
      showToast('Starter recipes restored.');
    } catch {
      showToast('Could not restore starter recipes.');
    }
  }, [showToast]);

  const handleCreateInventoryItem = useCallback(
    async (payload: InventoryItemPayload) => {
      const res = await createInventoryItem(payload);
      setState(res.state);
      showToast(`"${res.item.name}" added to inventory.`);
    },
    [showToast],
  );

  const handleUpdateInventoryItem = useCallback(
    async (id: string, patch: Partial<InventoryItemPayload>) => {
      const res = await updateInventoryItem(id, patch);
      setState(res.state);
      showToast(`"${res.item.name}" updated.`);
    },
    [showToast],
  );

  const handleAdjustInventoryStock = useCallback(
    async (id: string, delta: number) => {
      try {
        const res = await adjustInventoryStock(id, delta);
        setState(res.state);
        showToast(`${res.item.name}: ${res.item.currentStock} ${res.item.unit}.`);
      } catch {
        showToast('Could not adjust stock.');
      }
    },
    [showToast],
  );

  const handleDeleteInventoryItem = useCallback(
    async (id: string) => {
      try {
        const res = await deleteInventoryItem(id);
        setState(res.state);
        showToast('Inventory item removed.');
      } catch {
        showToast('Could not remove inventory item.');
      }
    },
    [showToast],
  );

  const handleResetInventory = useCallback(async () => {
    try {
      const res = await resetDefaultInventory();
      setState(res.state);
      showToast('Starter inventory restored.');
    } catch {
      showToast('Could not restore starter inventory.');
    }
  }, [showToast]);

  const handleCreateCulinaryTask = useCallback(
    async (payload: CulinaryPrepPayload) => {
      const res = await createCulinaryTask(payload);
      setState(res.state);
      showToast(`Prep task "${res.task.title}" added.`);
    },
    [showToast],
  );

  const handleUpdateCulinaryTask = useCallback(
    async (id: string, patch: Partial<CulinaryPrepPayload>) => {
      try {
        const res = await updateCulinaryTask(id, patch);
        setState(res.state);
        showToast(`"${res.task.title}" updated.`);
      } catch {
        showToast('Could not update prep task.');
      }
    },
    [showToast],
  );

  const handleDeleteCulinaryTask = useCallback(
    async (id: string) => {
      try {
        const res = await deleteCulinaryTask(id);
        setState(res.state);
        showToast('Prep task removed.');
      } catch {
        showToast('Could not remove prep task.');
      }
    },
    [showToast],
  );

  const handleResetCulinary = useCallback(async () => {
    try {
      const res = await resetDefaultCulinary();
      setState(res.state);
      showToast('Starter culinary prep restored.');
    } catch {
      showToast('Could not restore starter culinary prep.');
    }
  }, [showToast]);

  const reviews = state.reviews ?? INITIAL_REVIEWS;
  const recipes = state.recipes ?? INITIAL_RECIPES;
  const inventory = state.inventory ?? INITIAL_INVENTORY;
  const culinaryPrep = state.culinaryPrep ?? INITIAL_CULINARY_PREP;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <div className={billOrder ? 'no-print flex flex-col flex-1' : 'flex flex-col flex-1'}>
        <TopBar
          view={view}
          authUser={authUser}
          authChecking={authChecking}
          onNavigate={handleNavigate}
          cartCount={cartCount}
          cartTotal={cartTotal}
          activeOrderCount={activeOrderCount}
          onOpenCart={() => setCartOpen(true)}
          onOpenCustomerAuth={() => openCustomerAuth(null)}
          onSignOut={() => void handleSignOut()}
          onSecretAdminTrigger={handleOpenStaffPortal}
        />

        <main className="flex-1">
        {view === 'storefront' && (
          <>
            <StorefrontHero
              settings={state.settings}
              availableCount={availableCount}
              onExploreMenu={() =>
                document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })
              }
            />
            <MenuCatalogSection
              menu={state.menu}
              cart={cart}
              businessOpen={state.settings.businessOpen}
              priceDisclaimer={state.settings.priceDisclaimer}
              onChangeQty={handleChangeQty}
              onSelectDish={(dish) => setSelectedDish(dish)}
            />
            <ReviewsSection
              reviews={reviews}
              menu={state.menu}
              authUser={authUser}
              onSubmitReview={handleSubmitReview}
              onSelectDish={(dish) => setSelectedDish(dish)}
            />
            <OwnlyAndVisitSection settings={state.settings} />
          </>
        )}

        {view === 'orders' && (
          <OrdersView
            orders={state.orders}
            settings={state.settings}
            authUser={authUser}
            authChecking={authChecking}
            highlightedOrderId={highlightedOrderId}
            refreshing={refreshing}
            onRefresh={() => void syncState(false)}
            onBackToMenu={() => handleNavigate('storefront', 'menu')}
            onOpenCustomerAuth={() =>
              openCustomerAuth('Sign in with your customer account to view your orders.')
            }
            onViewBill={(order) => {
              setBillOrder(order);
              setBillJustPlaced(false);
            }}
          />
        )}

        {view === 'admin' &&
          (authUser?.role === 'admin' ? (
            <AdminDashboard
              menu={state.menu}
              orders={state.orders}
              recipes={recipes}
              inventory={inventory}
              culinaryPrep={culinaryPrep}
              reviews={reviews}
              settings={state.settings}
              adminUser={authUser}
              cartCount={cartCount}
              refreshing={refreshing}
              onRefresh={() => void syncState(false)}
              onBackToStorefront={() => handleNavigate('storefront', 'top')}
              onSignOut={() => void handleSignOut()}
              onToggleStoreOpen={handleToggleStoreOpen}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onDeleteOrder={handleDeleteOrder}
              onCreateDish={handleCreateDish}
              onUpdateDish={handleUpdateDish}
              onDeleteDish={handleDeleteDish}
              onResetMenu={handleResetMenu}
              onCreateRecipe={handleCreateRecipe}
              onUpdateRecipe={handleUpdateRecipe}
              onDeleteRecipe={handleDeleteRecipe}
              onResetRecipes={handleResetRecipes}
              onCreateInventoryItem={handleCreateInventoryItem}
              onUpdateInventoryItem={handleUpdateInventoryItem}
              onAdjustInventoryStock={handleAdjustInventoryStock}
              onDeleteInventoryItem={handleDeleteInventoryItem}
              onResetInventory={handleResetInventory}
              onCreateCulinaryTask={handleCreateCulinaryTask}
              onUpdateCulinaryTask={handleUpdateCulinaryTask}
              onDeleteCulinaryTask={handleDeleteCulinaryTask}
              onResetCulinary={handleResetCulinary}
              onDeleteReview={handleDeleteReview}
              onSaveSettings={handleSaveSettings}
              onViewBill={(order) => {
                setBillOrder(order);
                setBillJustPlaced(false);
              }}
            />
          ) : authChecking ? (
            <section className="py-20 bg-canvas min-h-[70vh] flex items-center justify-center">
              <p className="text-sm font-medium text-ink-secondary">
                Restoring your session…
              </p>
            </section>
          ) : (
            <AdminLoginView
              adminConfigured={adminConfigured}
              portalMode={adminPortalMode}
              currentUser={authUser}
              onSwitchPortal={(mode) => {
                setAdminPortalMode(mode);
                const nextPath = mode === 'kitchen' ? '/kitchen-admin' : '/admin';
                if (window.location.pathname !== nextPath) {
                  window.history.pushState({}, '', nextPath);
                }
              }}
              onAuthenticated={(user) => void handleAdminAuthenticated(user)}
              onBackToStorefront={() => handleNavigate('storefront', 'top')}
            />
          ))}
        </main>

        <SiteFooter
          settings={state.settings}
          onNavigate={handleNavigate}
          onSecretAdminTrigger={handleOpenStaffPortal}
        />
      </div>

      {/* Generated Order Bill Modal (Auto-opened after checkout or from View Bill) */}
      <OrderBillModal
        order={billOrder}
        settings={state.settings}
        justPlaced={billJustPlaced}
        onClose={() => {
          setBillOrder(null);
          setBillJustPlaced(false);
        }}
      />

      {/* Customer Sign In / Create Account Modal (Customer-only) */}
      <CustomerAuthModal
        open={customerAuthOpen}
        initialMode={customerAuthInitialMode}
        contextMessage={customerAuthContext}
        prefillName={customerAuthPrefill.name}
        prefillPhone={customerAuthPrefill.phone}
        onClose={() => {
          setCustomerAuthOpen(false);
          setCustomerAuthContext(null);
          setCustomerAuthPrefill({ name: '', phone: '' });
          setPendingOrderDraft(null);
        }}
        onAuthenticated={(user) => void handleCustomerAuthenticated(user)}
      />

      {/* Dish Detail Modal */}
      <DishDetailModal
        dish={selectedDish}
        qty={selectedDish ? cart[selectedDish.id] || 0 : 0}
        settings={state.settings}
        businessOpen={state.settings.businessOpen}
        onClose={() => setSelectedDish(null)}
        onChangeQty={handleChangeQty}
        onOpenCart={() => setCartOpen(true)}
      />

      {/* Slide-Over Cart & Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        menu={state.menu}
        cart={cart}
        settings={state.settings}
        authUser={authUser}
        authChecking={authChecking}
        businessOpen={state.settings.businessOpen}
        submitting={submittingOrder}
        onClose={() => setCartOpen(false)}
        onChangeQty={handleChangeQty}
        onClearCart={handleClearCart}
        onOpenCustomerAuth={(opts) =>
          openCustomerAuth({
            contextMessage:
              opts?.mode === 'login'
                ? 'Sign in once with your mobile number or email — your session stays active.'
                : 'Save your account once to place this order — you will stay signed in on this device.',
            initialMode: opts?.mode ?? 'register',
            prefillName: opts?.name ?? '',
            prefillPhone: opts?.phone ?? '',
            pendingOrder: opts?.pendingOrder ?? null,
          })
        }
        onPlaceOrder={handlePlaceOrder}
      />

      {/* Compact Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 no-print flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ink text-white text-sm font-medium shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 text-gold shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <OfflineIndicator />

      {/* Slim Floating Checkout Trigger on Storefront (Mobile Only, <= 48px) */}
      {view === 'storefront' && cartCount > 0 && !cartOpen && (
        <div className="sm:hidden fixed bottom-3 inset-x-4 z-30 no-print">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full h-11 px-4 rounded-lg bg-crimson text-white text-sm font-semibold shadow-lg flex items-center justify-between tabular-nums"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              <span>
                {cartCount} {cartCount === 1 ? 'item' : 'items'} in bag
              </span>
            </span>
            <span>Checkout · {formatINR(cartTotal)}</span>
          </button>
        </div>
      )}
    </div>
  );
}
