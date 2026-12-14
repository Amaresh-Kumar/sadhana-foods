import { DEFAULT_SETTINGS, INITIAL_MENU, INITIAL_REVIEWS } from '../data/defaultSadhana.ts';
import type {
  AdminDirectory,
  AuthStatus,
  AuthUser,
  CulinaryPrepStatus,
  CulinaryPrepTask,
  CulinaryShift,
  CulinaryStation,
  InventoryCategory,
  InventoryItem,
  KitchenAdminAccount,
  MenuItem,
  Order,
  OrderStatus,
  OrderType,
  Recipe,
  RecipeCategory,
  RecipeIngredient,
  Review,
  SadhanaState,
  StoreSettings,
} from '../types/sadhana.ts';

const LOCAL_STATE_KEY = 'sadhana_foods_public_menu_v4';
const LEGACY_STATE_KEYS = [
  'sadhana_foods_web_state_v1',
  'sadhana_foods_web_state_v2',
  'sadhana_foods_web_state_v3',
];
const LOCAL_CART_KEY = 'sadhana_foods_web_cart_v1';
const MOBILE_SERVER_URL_KEY = 'sadhana_foods_mobile_api_url_v1';

export function isNativeMobileShell(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
  }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return window.location.protocol === 'capacitor:';
}

function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Enter a valid backend URL starting with https://');
  }
  const host = parsed.hostname.toLowerCase();
  const isLocalDev =
    host === 'localhost' || host === '127.0.0.1' || host === '10.0.2.2';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalDev)) {
    throw new Error('Backend server URL must use https:// for security.');
  }
  return parsed.origin;
}

export function getApiBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_API_URL || '').trim();
  if (envUrl) {
    try {
      return normalizeServerUrl(envUrl);
    } catch {
      return '';
    }
  }
  if (isNativeMobileShell()) {
    try {
      const saved = window.localStorage.getItem(MOBILE_SERVER_URL_KEY) || '';
      return saved ? normalizeServerUrl(saved) : '';
    } catch {
      return '';
    }
  }
  return '';
}

export function setMobileServerUrl(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) {
    window.localStorage.removeItem(MOBILE_SERVER_URL_KEY);
    return '';
  }
  const normalized = normalizeServerUrl(cleaned);
  window.localStorage.setItem(MOBILE_SERVER_URL_KEY, normalized);
  return normalized;
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  if (!base) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

// Session Bearer token kept strictly in JS/React memory (never localStorage/sessionStorage)
let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token && token.trim() ? token.trim() : null;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

function withAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...extra,
  };
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }
  return headers;
}

function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const existingHeaders =
    init.headers instanceof Headers
      ? Object.fromEntries(init.headers.entries())
      : Array.isArray(init.headers)
        ? Object.fromEntries(init.headers)
        : (init.headers ?? {});

  return fetch(apiUrl(path), {
    ...init,
    credentials: 'include',
    headers: withAuthHeaders(existingHeaders as Record<string, string>),
  });
}

export function loadCachedState(): SadhanaState {
  try {
    for (const key of LEGACY_STATE_KEYS) {
      window.localStorage.removeItem(key);
    }
    const raw = window.localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) {
      return {
        menu: INITIAL_MENU.map((m) => ({ ...m })),
        orders: [],
        reviews: INITIAL_REVIEWS.map((r) => ({ ...r })),
        settings: { ...DEFAULT_SETTINGS },
      };
    }
    const parsed = JSON.parse(raw) as Partial<SadhanaState>;
    return {
      menuVersion: parsed.menuVersion,
      menu: Array.isArray(parsed.menu) && parsed.menu.length > 0 ? parsed.menu : INITIAL_MENU,
      orders: [],
      reviews:
        Array.isArray(parsed.reviews) && parsed.reviews.length > 0
          ? parsed.reviews
          : INITIAL_REVIEWS.map((r) => ({ ...r })),
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return {
      menu: INITIAL_MENU.map((m) => ({ ...m })),
      orders: [],
      reviews: INITIAL_REVIEWS.map((r) => ({ ...r })),
      settings: { ...DEFAULT_SETTINGS },
    };
  }
}

export function saveCachedState(state: SadhanaState): void {
  try {
    // Only cache non-sensitive public storefront menu, reviews & settings locally
    const publicSnapshot: SadhanaState = {
      menuVersion: state.menuVersion,
      menu: state.menu,
      orders: [],
      reviews: state.reviews,
      recipes: [],
      inventory: [],
      culinaryPrep: [],
      settings: state.settings,
    };
    window.localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(publicSnapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedCart(): Record<number, number> {
  try {
    const raw = window.localStorage.getItem(LOCAL_CART_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    const clean: Record<number, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const id = Number(k);
      if (Number.isInteger(id) && id > 0 && typeof v === 'number' && v > 0) {
        clean[id] = Math.floor(v);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveCachedCart(cart: Record<number, number>): void {
  try {
    window.localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(cart));
  } catch {
    // Ignore storage quota errors
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export interface AuthSessionResponse {
  token: string;
  user: AuthUser;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const res = await apiFetch('/api/auth/status', {
    headers: { Accept: 'application/json' },
  });
  return parseJson<AuthStatus>(res);
}

export async function registerCustomerAccount(payload: {
  name: string;
  phone: string;
  email?: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const res = await apiFetch('/api/auth/customer/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<AuthSessionResponse>(res);
  setAuthToken(data.token);
  return data;
}

export async function loginCustomerAccount(payload: {
  identifier: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const res = await apiFetch('/api/auth/customer/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<AuthSessionResponse>(res);
  setAuthToken(data.token);
  return data;
}

export async function setupAdminAccount(payload: {
  email: string;
  name?: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const res = await apiFetch('/api/auth/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<AuthSessionResponse>(res);
  setAuthToken(data.token);
  return data;
}

export async function loginAdminAccount(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const res = await apiFetch('/api/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<AuthSessionResponse>(res);
  setAuthToken(data.token);
  return data;
}

export async function logoutAccount(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // Still clear local in-memory state if offline
  } finally {
    setAuthToken(null);
  }
}

export async function fetchServerState(): Promise<SadhanaState> {
  const res = await apiFetch('/api/state', {
    headers: { Accept: 'application/json' },
  });
  const state = await parseJson<SadhanaState>(res);
  saveCachedState(state);
  return state;
}

export interface PlaceOrderPayload {
  customer: string;
  phone: string;
  orderType: OrderType;
  deliveryAddress?: string;
  notes?: string;
  items: { menuItemId: number; qty: number }[];
}

export async function submitOrder(
  payload: PlaceOrderPayload,
): Promise<{ order: Order; state: SadhanaState }> {
  const res = await apiFetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ order: Order; state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export async function patchOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<{ order: Order; state: SadhanaState }> {
  const res = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  const data = await parseJson<{ order: Order; state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export async function deleteOrder(orderId: string): Promise<{ state: SadhanaState }> {
  const res = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    method: 'DELETE',
  });
  const data = await parseJson<{ state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export async function createMenuDish(
  dish: Omit<MenuItem, 'id'>,
): Promise<{ item: MenuItem; state: SadhanaState }> {
  const res = await apiFetch('/api/menu', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dish),
  });
  const data = await parseJson<{ item: MenuItem; state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export async function updateMenuDish(
  id: number,
  patch: Partial<Omit<MenuItem, 'id'>>,
): Promise<{ item: MenuItem; state: SadhanaState }> {
  const res = await apiFetch(`/api/menu/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ item: MenuItem; state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export async function deleteMenuDish(id: number): Promise<{ state: SadhanaState }> {
  const res = await apiFetch(`/api/menu/${id}`, {
    method: 'DELETE',
  });
  const data = await parseJson<{ state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export async function resetDefaultMenu(): Promise<{ state: SadhanaState }> {
  const res = await apiFetch('/api/menu/reset', {
    method: 'POST',
  });
  const data = await parseJson<{ state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export interface SubmitReviewPayload {
  authorName: string;
  authorPhone?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  dishId?: number;
  orderMode?: 'Dine-in' | 'Takeaway' | 'Delivery';
  comment: string;
}

export async function submitReview(
  payload: SubmitReviewPayload,
): Promise<{ review: Review; state: SadhanaState }> {
  const res = await apiFetch('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ review: Review; state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export async function deleteReview(reviewId: string): Promise<{ state: SadhanaState }> {
  const res = await apiFetch(`/api/reviews/${encodeURIComponent(reviewId)}`, {
    method: 'DELETE',
  });
  const data = await parseJson<{ state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export async function updateStoreSettings(
  patch: Partial<StoreSettings>,
): Promise<{ settings: StoreSettings; state: SadhanaState }> {
  const res = await apiFetch('/api/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ settings: StoreSettings; state: SadhanaState }>(res);
  saveCachedState(data.state);
  return data;
}

export interface RecipePayload {
  menuItemId?: number;
  name: string;
  category: RecipeCategory;
  yieldQty: number;
  yieldUnit: string;
  prepMinutes: number;
  cookMinutes: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  chefNotes?: string;
}

export async function createRecipe(
  payload: RecipePayload,
): Promise<{ recipe: Recipe; state: SadhanaState }> {
  const res = await apiFetch('/api/recipes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<{ recipe: Recipe; state: SadhanaState }>(res);
}

export async function updateRecipe(
  id: string,
  patch: Partial<RecipePayload>,
): Promise<{ recipe: Recipe; state: SadhanaState }> {
  const res = await apiFetch(`/api/recipes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return parseJson<{ recipe: Recipe; state: SadhanaState }>(res);
}

export async function deleteRecipe(id: string): Promise<{ state: SadhanaState }> {
  const res = await apiFetch(`/api/recipes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return parseJson<{ state: SadhanaState }>(res);
}

export async function resetDefaultRecipes(): Promise<{ state: SadhanaState }> {
  const res = await apiFetch('/api/recipes/reset', {
    method: 'POST',
  });
  return parseJson<{ state: SadhanaState }>(res);
}

export interface InventoryItemPayload {
  name: string;
  category: InventoryCategory;
  currentStock: number;
  unit: string;
  reorderLevel: number;
  unitCostInr: number;
  supplier?: string;
}

export async function createInventoryItem(
  payload: InventoryItemPayload,
): Promise<{ item: InventoryItem; state: SadhanaState }> {
  const res = await apiFetch('/api/inventory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<{ item: InventoryItem; state: SadhanaState }>(res);
}

export async function updateInventoryItem(
  id: string,
  patch: Partial<InventoryItemPayload>,
): Promise<{ item: InventoryItem; state: SadhanaState }> {
  const res = await apiFetch(`/api/inventory/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return parseJson<{ item: InventoryItem; state: SadhanaState }>(res);
}

export async function adjustInventoryStock(
  id: string,
  delta: number,
): Promise<{ item: InventoryItem; state: SadhanaState }> {
  const res = await apiFetch(`/api/inventory/${encodeURIComponent(id)}/adjust`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ delta }),
  });
  return parseJson<{ item: InventoryItem; state: SadhanaState }>(res);
}

export async function deleteInventoryItem(id: string): Promise<{ state: SadhanaState }> {
  const res = await apiFetch(`/api/inventory/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return parseJson<{ state: SadhanaState }>(res);
}

export async function resetDefaultInventory(): Promise<{ state: SadhanaState }> {
  const res = await apiFetch('/api/inventory/reset', {
    method: 'POST',
  });
  return parseJson<{ state: SadhanaState }>(res);
}

export interface CulinaryPrepPayload {
  recipeId?: string;
  title: string;
  station: CulinaryStation;
  shift: CulinaryShift;
  batchQty: number;
  batchUnit: string;
  assignedChef?: string;
  status: CulinaryPrepStatus;
  notes?: string;
}

export async function createCulinaryTask(
  payload: CulinaryPrepPayload,
): Promise<{ task: CulinaryPrepTask; state: SadhanaState }> {
  const res = await apiFetch('/api/culinary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<{ task: CulinaryPrepTask; state: SadhanaState }>(res);
}

export async function updateCulinaryTask(
  id: string,
  patch: Partial<CulinaryPrepPayload>,
): Promise<{ task: CulinaryPrepTask; state: SadhanaState }> {
  const res = await apiFetch(`/api/culinary/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return parseJson<{ task: CulinaryPrepTask; state: SadhanaState }>(res);
}

export async function deleteCulinaryTask(id: string): Promise<{ state: SadhanaState }> {
  const res = await apiFetch(`/api/culinary/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return parseJson<{ state: SadhanaState }>(res);
}

export async function resetDefaultCulinary(): Promise<{ state: SadhanaState }> {
  const res = await apiFetch('/api/culinary/reset', {
    method: 'POST',
  });
  return parseJson<{ state: SadhanaState }>(res);
}

export interface ScanMenuResponse {
  mode: 'menu';
  summary?: string;
  items: Array<Omit<MenuItem, 'id'>>;
}

export interface ScanInventoryResponse {
  mode: 'inventory';
  summary?: string;
  items: InventoryItemPayload[];
}

export async function scanItemsFromImage(payload: {
  mode: 'menu';
  mimeType: string;
  imageBase64: string;
}): Promise<ScanMenuResponse>;
export async function scanItemsFromImage(payload: {
  mode: 'inventory';
  mimeType: string;
  imageBase64: string;
}): Promise<ScanInventoryResponse>;
export async function scanItemsFromImage(payload: {
  mode: 'menu' | 'inventory';
  mimeType: string;
  imageBase64: string;
}): Promise<ScanMenuResponse | ScanInventoryResponse> {
  const res = await apiFetch('/api/admin/scan-items', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<ScanMenuResponse | ScanInventoryResponse>(res);
}

export async function fetchAdminDirectory(): Promise<AdminDirectory> {
  const res = await apiFetch('/api/admin/admins', {
    headers: { Accept: 'application/json' },
  });
  return parseJson<AdminDirectory>(res);
}

export async function createKitchenAdmin(payload: {
  name?: string;
  email: string;
  password: string;
}): Promise<{ kitchenAdmin: KitchenAdminAccount; directory: AdminDirectory }> {
  const res = await apiFetch('/api/admin/admins', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<{ kitchenAdmin: KitchenAdminAccount; directory: AdminDirectory }>(res);
}

export async function deleteKitchenAdmin(
  id: string,
): Promise<{ directory: AdminDirectory }> {
  const res = await apiFetch(`/api/admin/admins/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return parseJson<{ directory: AdminDirectory }>(res);
}
