import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ShoppingBag } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AdminLoginView } from './components/AdminLoginView.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CustomerAuthModal } from './components/CustomerAuthModal.tsx';
import { DishDetailModal } from './components/DishDetailModal.tsx';
import { MenuCatalogSection } from './components/MenuCatalogSection.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { OwnlyAndVisitSection } from './components/OwnlyAndVisitSection.tsx';
import { ReviewsSection } from './components/ReviewsSection.tsx';
import { SiteFooter } from './components/SiteFooter.tsx';
import { StorefrontHero } from './components/StorefrontHero.tsx';
import { TopBar } from './components/TopBar.tsx';
import { INITIAL_REVIEWS, formatINR } from './data/defaultSadhana.ts';
import {
  type SubmitReviewPayload,
  createMenuDish,
  deleteMenuDish,
  deleteOrder,
  deleteReview,
  fetchAuthStatus,
  fetchServerState,
  loadCachedCart,
  loadCachedState,
  patchOrderStatus,
  resetDefaultMenu,
  saveCachedCart,
  saveCachedState,
  setAuthToken,
  submitOrder,
  submitReview,
  updateMenuDish,
  updateStoreSettings,
} from './lib/sadhanaApi.ts';
import type {
  AppView,
  AuthUser,
  MenuItem,
  OrderStatus,
  OrderType,
  SadhanaState,
  StoreSettings,
} from './types/sadhana.ts';

function getInitialViewFromLocation(): AppView {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path === '/admin' || path.startsWith('/admin/') || hash.includes('admin')) {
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
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [customerAuthOpen, setCustomerAuthOpen] = useState(false);
  const [customerAuthContext, setCustomerAuthContext] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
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

  // Fetch live auth status & role-scoped state from Express API
  const syncState = useCallback(async (quiet = true) => {
    if (!quiet) setRefreshing(true);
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
      }
      setState(serverState);
    } catch {
      // Retain cached public menu/settings if temporarily offline
    } finally {
      if (!quiet) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void syncState(true);
  }, [syncState]);

  // Sync SPA view with browser URL (/admin, /orders, /)
  useEffect(() => {
    const syncFromUrl = () => {
      setView(getInitialViewFromLocation());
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

  const handleNavigate = useCallback((nextView: AppView, sectionId?: string) => {
    setView(nextView);
    const targetUrl =
      nextView === 'admin'
        ? '/admin'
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
  }, []);

  const openCustomerAuth = useCallback((context: string | null = null) => {
    setCustomerAuthContext(context);
    setCustomerAuthOpen(true);
  }, []);

  const handleCustomerAuthenticated = useCallback(
    async (user: AuthUser) => {
      setAuthUser(user);
      setCustomerAuthOpen(false);
      setCustomerAuthContext(null);
      await syncState(true);
      showToast(`Signed in as ${user.name}.`);
    },
    [syncState, showToast],
  );

  const handleAdminAuthenticated = useCallback(
    async (user: AuthUser) => {
      setAuthUser(user);
      setAdminConfigured(true);
      await syncState(true);
      showToast(`Kitchen Admin signed in (${user.name}).`);
    },
    [syncState, showToast],
  );

  const handleSignOut = useCallback(async () => {
    setAuthToken(null);
    setAuthUser(null);
    setHighlightedOrderId(null);
    setState((prev) => ({ ...prev, orders: [] }));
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

  const handlePlaceOrder = useCallback(
    async (details: {
      customer: string;
      phone: string;
      orderType: OrderType;
      notes: string;
    }): Promise<string | null> => {
      if (!authUser) {
        openCustomerAuth('Sign in or create a customer account to place your order.');
        return 'Please sign in first.';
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
          notes: details.notes || undefined,
          items,
        });
        setState(res.state);
        setCart({});
        setCartOpen(false);
        setHighlightedOrderId(res.order.id);
        handleNavigate('orders');
        showToast(`Order ${res.order.id} placed. Sent to the kitchen.`);
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Unable to place order right now.';
      } finally {
        setSubmittingOrder(false);
      }
    },
    [authUser, openCustomerAuth, state.menu, cart, handleNavigate, showToast],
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

  const reviews = state.reviews ?? INITIAL_REVIEWS;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <TopBar
        view={view}
        authUser={authUser}
        onNavigate={handleNavigate}
        cartCount={cartCount}
        cartTotal={cartTotal}
        activeOrderCount={activeOrderCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenCustomerAuth={() => openCustomerAuth(null)}
        onSignOut={() => void handleSignOut()}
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
            highlightedOrderId={highlightedOrderId}
            refreshing={refreshing}
            onRefresh={() => void syncState(false)}
            onBackToMenu={() => handleNavigate('storefront', 'menu')}
            onOpenCustomerAuth={() =>
              openCustomerAuth('Sign in with your customer account to view your orders.')
            }
          />
        )}

        {view === 'admin' &&
          (authUser?.role === 'admin' ? (
            <AdminDashboard
              menu={state.menu}
              orders={state.orders}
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
              onDeleteReview={handleDeleteReview}
              onSaveSettings={handleSaveSettings}
            />
          ) : (
            <AdminLoginView
              adminConfigured={adminConfigured}
              currentUser={authUser}
              onAuthenticated={(user) => void handleAdminAuthenticated(user)}
              onBackToStorefront={() => handleNavigate('storefront', 'top')}
            />
          ))}
      </main>

      <SiteFooter settings={state.settings} onNavigate={handleNavigate} />

      {/* Customer Sign In / Create Account Modal (Customer-only) */}
      <CustomerAuthModal
        open={customerAuthOpen}
        contextMessage={customerAuthContext}
        onClose={() => {
          setCustomerAuthOpen(false);
          setCustomerAuthContext(null);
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
        businessOpen={state.settings.businessOpen}
        submitting={submittingOrder}
        onClose={() => setCartOpen(false)}
        onChangeQty={handleChangeQty}
        onClearCart={handleClearCart}
        onOpenCustomerAuth={() =>
          openCustomerAuth('Sign in or create a customer account to complete your order.')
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
