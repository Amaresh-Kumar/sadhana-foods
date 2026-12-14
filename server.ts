import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import {
  CULINARY_SHIFTS,
  CULINARY_STATIONS,
  DEFAULT_SETTINGS,
  DISH_CATEGORIES,
  INITIAL_CULINARY_PREP,
  INITIAL_INVENTORY,
  INITIAL_MENU,
  INITIAL_RECIPES,
  INITIAL_REVIEWS,
  INVENTORY_CATEGORIES,
  MENU_VERSION,
  ORDER_STATUSES,
  RECIPE_CATEGORIES,
} from './src/data/defaultSadhana.ts';
import {
  normalizeMobileNumber,
  validateRealFullName,
  validateRealMobileNumber,
} from './src/lib/validation.ts';
import type {
  AdminDirectory,
  AdminTier,
  AuthUser,
  CulinaryPrepTask,
  InventoryItem,
  MenuItem,
  Order,
  Recipe,
  Review,
  SadhanaState,
  UserRole,
} from './src/types/sadhana.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'sadhana-foods-state.json');
const AUTH_FILE = path.join(DATA_DIR, 'sadhana-auth.json');

const TOKEN_SECRET =
  process.env.SESSION_SECRET?.trim() ||
  process.env.JWT_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

// Browsers cap persistent cookies at 400 days; auto-renewing on each visit keeps login active for life
const COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;
const SESSION_COOKIE_NAME = 'sadhana_session';

const IMAGE_KEYS = [
  'biryani',
  'ambur_biryani',
  'tandoori_qtr',
  'tandoori',
  'tandoori_full',
  'kabab',
  'chilli_gobi',
  'roti',
  'roti_butter',
  'naan_plain',
  'butter_naan',
  'chicken_curry',
  'egg_curry',
  'fried_rice',
  'egg_fried_rice',
  'noodles',
  'egg_noodles',
] as const;

interface StoredAdminRecord {
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredKitchenAdminRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredCustomerRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  passwordHash: string;
  createdAt: string;
}

interface AuthStore {
  admin: StoredAdminRecord | null;
  kitchenAdmins: StoredKitchenAdminRecord[];
  customers: StoredCustomerRecord[];
}

interface TokenClaims {
  sub: string;
  role: UserRole;
  adminTier?: AdminTier;
  name: string;
  phone?: string;
  email?: string;
}

type AuthedRequest = Request & { authUser?: AuthUser | null; authViaCookie?: boolean };

// Lightweight in-memory rate limiter for authentication routes
const AUTH_WINDOW_MS = 10 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 20;
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = `${req.ip || 'unknown'}:${req.path}`;
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    next();
    return;
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    res.status(429).json({
      error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    });
    return;
  }
  entry.count += 1;
  next();
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// Dummy scrypt hash to keep timing consistent when a customer lookup misses
const DUMMY_HASH = hashPassword('sadhana-timing-guard-placeholder');

function normalizePhoneDigits(raw: string): string {
  return normalizeMobileNumber(raw);
}

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

function getEnvAdminEmail(): string {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
}

function readAuthStore(): AuthStore {
  try {
    if (!fs.existsSync(AUTH_FILE)) {
      return { admin: null, kitchenAdmins: [], customers: [] };
    }
    const raw = fs.readFileSync(AUTH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<AuthStore>;
    return {
      admin: parsed.admin && typeof parsed.admin === 'object' ? parsed.admin : null,
      kitchenAdmins: Array.isArray(parsed.kitchenAdmins) ? parsed.kitchenAdmins : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    };
  } catch {
    return { admin: null, kitchenAdmins: [], customers: [] };
  }
}

function writeAuthStore(store: AuthStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${AUTH_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempFile, AUTH_FILE);
}

function isAdminConfigured(store: AuthStore): boolean {
  return Boolean(getEnvAdminPasscode() || store.admin);
}

function buildAdminDirectory(store: AuthStore): AdminDirectory {
  const envEmail = getEnvAdminEmail();
  const managedByEnv = Boolean(getEnvAdminPasscode());
  return {
    superAdmin: {
      name: store.admin?.name || 'Super Admin',
      email: envEmail || store.admin?.email || 'Configured via environment',
      createdAt: store.admin?.createdAt,
      managedByEnv,
    },
    kitchenAdmins: store.kitchenAdmins.map((ka) => ({
      id: ka.id,
      name: ka.name,
      email: ka.email,
      createdAt: ka.createdAt,
    })),
  };
}

function signAuthToken(user: AuthUser): string {
  const claims: TokenClaims = {
    sub: user.id,
    role: user.role,
    adminTier: user.adminTier,
    name: user.name,
    phone: user.phone,
    email: user.email,
  };
  return jwt.sign(claims, TOKEN_SECRET, {
    algorithm: 'HS256',
  });
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  return Boolean(req.secure || forwardedProto === 'https');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secureAttrs = isHttpsRequest(req)
    ? '; Secure; SameSite=None; Partitioned'
    : '; SameSite=Lax';
  const cookieValue =
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ` +
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}; Path=/; HttpOnly${secureAttrs}`;
  res.append('Set-Cookie', cookieValue);
}

function clearSessionCookie(req: Request, res: Response): void {
  const secureAttrs = isHttpsRequest(req)
    ? '; Secure; SameSite=None; Partitioned'
    : '; SameSite=Lax';
  const cookieValue =
    `${SESSION_COOKIE_NAME}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; ` +
    `Path=/; HttpOnly${secureAttrs}`;
  res.append('Set-Cookie', cookieValue);
}

function isSameRequestOrigin(req: Request, origin: string): boolean {
  const rawHost = (req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  if (!rawHost) return false;
  const proto =
    req.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase() ||
    (req.secure ? 'https' : 'http');
  const normalized = origin.replace(/\/+$/, '').toLowerCase();
  return normalized === `${proto}://${rawHost}` || normalized === `https://${rawHost}`;
}

function hasValidCookieCsrf(req: Request, allowedOrigins: Set<string>): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const originHeader = req.get('origin')?.trim();
  if (originHeader) {
    const normalizedOrigin = originHeader.replace(/\/+$/, '');
    if (
      !allowedOrigins.has(normalizedOrigin) &&
      !isSameRequestOrigin(req, normalizedOrigin)
    ) {
      return false;
    }
  }

  // Browser HTML form submissions and simple cross-site requests cannot attach custom headers
  const requestedWith = req.get('x-requested-with')?.trim();
  return Boolean(requestedWith);
}

function resolveUserFromToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, TOKEN_SECRET, {
      algorithms: ['HS256'],
    }) as jwt.JwtPayload & Partial<TokenClaims>;

    if (!decoded.sub || (decoded.role !== 'customer' && decoded.role !== 'admin')) {
      return null;
    }

    const store = readAuthStore();
    if (decoded.role === 'admin') {
      if (decoded.adminTier === 'kitchen_admin' || decoded.sub !== 'admin') {
        const kitchenAdmin = store.kitchenAdmins.find((ka) => ka.id === decoded.sub);
        if (!kitchenAdmin) return null;
        return {
          id: kitchenAdmin.id,
          role: 'admin',
          adminTier: 'kitchen_admin',
          name: kitchenAdmin.name,
          email: kitchenAdmin.email,
        };
      }

      if (!isAdminConfigured(store)) return null;
      const email = getEnvAdminEmail() || store.admin?.email || 'manager@sadhanafoods.local';
      return {
        id: 'admin',
        role: 'admin',
        adminTier: 'super_admin',
        name: store.admin?.name || 'Super Admin',
        email,
      };
    }

    const customer = store.customers.find((c) => c.id === decoded.sub);
    if (customer) {
      return {
        id: customer.id,
        role: 'customer',
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
      };
    }

    // Rehydrate verified customer from signed session token if ephemeral storage restarted
    if (typeof decoded.name === 'string' && typeof decoded.phone === 'string') {
      const nameCheck = validateRealFullName(decoded.name);
      const phoneCheck = validateRealMobileNumber(decoded.phone);
      if (nameCheck.valid && phoneCheck.valid) {
        return {
          id: decoded.sub,
          role: 'customer',
          name: nameCheck.cleaned,
          phone: phoneCheck.digits,
          email: typeof decoded.email === 'string' ? decoded.email : undefined,
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

function extractSessionAuth(req: Request): { user: AuthUser | null; viaCookie: boolean } {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    return {
      user: token ? resolveUserFromToken(token) : null,
      viaCookie: false,
    };
  }

  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME]?.trim();
  if (cookieToken) {
    return {
      user: resolveUserFromToken(cookieToken),
      viaCookie: true,
    };
  }

  return { user: null, viaCookie: false };
}

function resolveOptionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const { user, viaCookie } = extractSessionAuth(req);
  req.authUser = user;
  req.authViaCookie = viaCookie;
  next();
}

function createAuthGuards(allowedOrigins: Set<string>) {
  const verifyCsrfIfCookie = (req: AuthedRequest, res: Response, viaCookie: boolean): boolean => {
    if (viaCookie && !hasValidCookieCsrf(req, allowedOrigins)) {
      res.status(403).json({ error: 'Invalid session request header or origin.' });
      return false;
    }
    return true;
  };

  const requireCustomerOrAdmin = (
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    const { user, viaCookie } = extractSessionAuth(req);
    if (!user) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }
    if (!verifyCsrfIfCookie(req, res, viaCookie)) return;
    req.authUser = user;
    req.authViaCookie = viaCookie;
    next();
  };

  const requireAdmin = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const { user, viaCookie } = extractSessionAuth(req);
    if (!user) {
      res.status(401).json({ error: 'Admin sign-in is required.' });
      return;
    }
    if (!verifyCsrfIfCookie(req, res, viaCookie)) return;
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Admin access is required for this action.' });
      return;
    }
    req.authUser = user;
    req.authViaCookie = viaCookie;
    next();
  };

  const requireSuperAdmin = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const { user, viaCookie } = extractSessionAuth(req);
    if (!user) {
      res.status(401).json({ error: 'Super Admin sign-in is required.' });
      return;
    }
    if (!verifyCsrfIfCookie(req, res, viaCookie)) return;
    if (user.role !== 'admin' || user.adminTier !== 'super_admin') {
      res.status(403).json({ error: 'Only the Super Admin can manage admin accounts.' });
      return;
    }
    req.authUser = user;
    req.authViaCookie = viaCookie;
    next();
  };

  return { requireCustomerOrAdmin, requireAdmin, requireSuperAdmin };
}

function sanitizePublicReviews(reviews: Review[] | undefined): Review[] {
  return (reviews ?? INITIAL_REVIEWS).map(({ customerId: _cid, ...publicFields }) => publicFields);
}

function scopeStateForUser(state: SadhanaState, user: AuthUser | null | undefined): SadhanaState {
  const publicReviews = sanitizePublicReviews(state.reviews);
  const adminRecipes = Array.isArray(state.recipes) ? state.recipes : INITIAL_RECIPES;
  const adminInventory = Array.isArray(state.inventory) ? state.inventory : INITIAL_INVENTORY;
  const adminCulinary = Array.isArray(state.culinaryPrep)
    ? state.culinaryPrep
    : INITIAL_CULINARY_PREP;
  if (!user) {
    return {
      ...state,
      orders: [],
      reviews: publicReviews,
      recipes: [],
      inventory: [],
      culinaryPrep: [],
    };
  }
  if (user.role === 'admin') {
    return {
      ...state,
      reviews: publicReviews,
      recipes: adminRecipes,
      inventory: adminInventory,
      culinaryPrep: adminCulinary,
    };
  }
  return {
    ...state,
    orders: state.orders.filter((order) => order.customerId === user.id),
    reviews: publicReviews,
    recipes: [],
    inventory: [],
    culinaryPrep: [],
  };
}

// Validation schemas
const customerRegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .superRefine((v, ctx) => {
      const check = validateRealFullName(v);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error ?? 'Enter your real full name.',
        });
      }
    }),
  phone: z
    .string()
    .trim()
    .superRefine((v, ctx) => {
      const check = validateRealMobileNumber(v);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error ?? 'Enter a valid 10-digit mobile number.',
        });
      }
    }),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .max(120)
    .optional()
    .or(z.literal('')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

const customerLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your mobile number or email.').max(120),
  password: z.string().min(1, 'Enter your password.').max(128),
});

const adminSetupSchema = z.object({
  email: z.string().trim().email('Enter a valid admin email address.').max(120),
  name: z.string().trim().min(2).max(80).optional(),
  password: z
    .string()
    .min(8, 'Admin password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid admin email address.').max(120),
  password: z.string().min(1, 'Enter your admin password.').max(128),
});

const createKitchenAdminSchema = z.object({
  name: z.string().trim().min(2, 'Admin name must be at least 2 characters.').max(80).optional(),
  email: z.string().trim().email('Enter a valid email address.').max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

const createOrderSchema = z.object({
  customer: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(24).optional(),
  orderType: z.enum(['Dine-in', 'Delivery']).default('Delivery'),
  deliveryAddress: z.string().trim().max(240).optional(),
  notes: z.string().trim().max(240).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        qty: z.number().int().min(1).max(50),
      }),
    )
    .min(1, 'Your bag is empty.'),
});

const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES as [string, ...string[]]),
});

const createReviewSchema = z.object({
  authorName: z
    .string()
    .trim()
    .superRefine((v, ctx) => {
      const check = validateRealFullName(v);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error ?? 'Enter your real full name.',
        });
      }
    }),
  authorPhone: z.string().trim().max(24).optional(),
  rating: z.number().int().min(1).max(5),
  dishId: z.number().int().positive().optional(),
  orderMode: z.enum(['Dine-in', 'Takeaway', 'Delivery']).optional(),
  comment: z
    .string()
    .trim()
    .min(8, 'Please share a short review (at least 8 characters).')
    .max(420, 'Review cannot exceed 420 characters.'),
});

const createMenuItemSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(DISH_CATEGORIES as [string, ...string[]]),
  price: z.number().min(1).max(10000),
  description: z.string().trim().min(4).max(320),
  dietary: z.enum(['Veg', 'Egg', 'Non-Veg']).default('Non-Veg'),
  spiceLevel: z.enum(['Mild', 'Medium', 'Spicy']).default('Medium'),
  prepMinutes: z.number().int().min(1).max(120).default(15),
  available: z.boolean().default(true),
  imageKey: z.enum(IMAGE_KEYS).default('biryani'),
  highlightNote: z.string().trim().max(40).optional(),
});

const updateMenuItemSchema = createMenuItemSchema.partial();

const recipeIngredientSchema = z.object({
  name: z.string().trim().min(1, 'Ingredient name is required.').max(80),
  qty: z.number().positive('Quantity must be greater than 0.').max(50000),
  unit: z.string().trim().min(1, 'Unit is required.').max(24),
  costInr: z.number().min(0).max(50000).default(0),
});

const createRecipeSchema = z.object({
  menuItemId: z.number().int().positive().optional(),
  name: z.string().trim().min(2, 'Recipe name must be at least 2 characters.').max(80),
  category: z.enum(RECIPE_CATEGORIES as [string, ...string[]]),
  yieldQty: z.number().positive('Yield quantity must be positive.').max(500).default(1),
  yieldUnit: z.string().trim().min(1).max(32).default('portion'),
  prepMinutes: z.number().int().min(0).max(480).default(15),
  cookMinutes: z.number().int().min(0).max(480).default(15),
  ingredients: z
    .array(recipeIngredientSchema)
    .min(1, 'Add at least one ingredient.')
    .max(40),
  steps: z
    .array(z.string().trim().min(2, 'Each step must have instructions.').max(400))
    .min(1, 'Add at least one preparation step.')
    .max(30),
  chefNotes: z.string().trim().max(320).optional(),
});

const updateRecipeSchema = createRecipeSchema.partial();

const createInventorySchema = z.object({
  name: z.string().trim().min(2, 'Item name must be at least 2 characters.').max(80),
  category: z.enum(INVENTORY_CATEGORIES as [string, ...string[]]),
  currentStock: z.number().min(0, 'Stock cannot be negative.').max(100000),
  unit: z.string().trim().min(1, 'Unit is required.').max(24),
  reorderLevel: z.number().min(0, 'Reorder level cannot be negative.').max(100000),
  unitCostInr: z.number().min(0, 'Unit cost cannot be negative.').max(100000),
  supplier: z.string().trim().max(80).optional(),
});

const updateInventorySchema = createInventorySchema.partial();

const adjustInventorySchema = z.object({
  delta: z.number().min(-10000).max(10000),
});

const createCulinaryPrepSchema = z.object({
  recipeId: z.string().trim().min(1).max(40).optional(),
  title: z.string().trim().min(2, 'Prep title must be at least 2 characters.').max(100),
  station: z.enum(CULINARY_STATIONS as [string, ...string[]]),
  shift: z.enum(CULINARY_SHIFTS as [string, ...string[]]),
  batchQty: z.number().positive('Batch quantity must be positive.').max(10000),
  batchUnit: z.string().trim().min(1, 'Batch unit is required.').max(24),
  assignedChef: z.string().trim().max(60).optional(),
  status: z.enum(['Pending', 'In Progress', 'Ready']).default('Pending'),
  notes: z.string().trim().max(240).optional(),
});

const updateCulinaryPrepSchema = createCulinaryPrepSchema.partial();

const ALLOWED_SCAN_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;

const scanItemsRequestSchema = z.object({
  mode: z.enum(['menu', 'inventory']),
  mimeType: z.enum(ALLOWED_SCAN_MIMES),
  imageBase64: z.string().min(32, 'Please upload a valid image.').max(12_000_000),
});

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .refine(
    (u) => {
      if (u === '') return true;
      try {
        const parsed = new URL(u);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with http:// or https://' },
  )
  .optional();

const updateSettingsSchema = z.object({
  businessOpen: z.boolean().optional(),
  phone: z.string().trim().min(6).max(30).optional(),
  neighborhood: z.string().trim().min(2).max(80).optional(),
  address: z.string().trim().min(5).max(260).optional(),
  hours: z.string().trim().min(3).max(100).optional(),
  tagline: z.string().trim().min(3).max(100).optional(),
  subTagline: z.string().trim().max(100).optional(),
  ownlyUrl: optionalHttpUrlSchema,
  swiggyUrl: optionalHttpUrlSchema,
  zomatoUrl: optionalHttpUrlSchema,
  deliveryCharge: z.number().min(0, 'Delivery charge cannot be negative.').max(1000).optional(),
});

function defaultState(): SadhanaState {
  return {
    menuVersion: MENU_VERSION,
    menu: INITIAL_MENU.map((item) => ({ ...item })),
    orders: [],
    reviews: INITIAL_REVIEWS.map((r) => ({ ...r })),
    recipes: INITIAL_RECIPES.map((rec) => ({
      ...rec,
      ingredients: rec.ingredients.map((i) => ({ ...i })),
      steps: [...rec.steps],
    })),
    inventory: INITIAL_INVENTORY.map((item) => ({ ...item })),
    culinaryPrep: INITIAL_CULINARY_PREP.map((task) => ({ ...task })),
    settings: { ...DEFAULT_SETTINGS },
  };
}

function readState(): SadhanaState {
  try {
    if (!fs.existsSync(STATE_FILE)) {
      const fresh = defaultState();
      writeState(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<SadhanaState>;
    const existingOrders = Array.isArray(parsed.orders) ? parsed.orders : [];
    const existingReviews = Array.isArray(parsed.reviews)
      ? parsed.reviews
      : INITIAL_REVIEWS.map((r) => ({ ...r }));
    const existingRecipes = Array.isArray(parsed.recipes)
      ? parsed.recipes
      : INITIAL_RECIPES.map((rec) => ({
          ...rec,
          ingredients: rec.ingredients.map((i) => ({ ...i })),
          steps: [...rec.steps],
        }));
    const existingInventory = Array.isArray(parsed.inventory)
      ? parsed.inventory
      : INITIAL_INVENTORY.map((item) => ({ ...item }));
    const existingCulinary = Array.isArray(parsed.culinaryPrep)
      ? parsed.culinaryPrep
      : INITIAL_CULINARY_PREP.map((task) => ({ ...task }));

    // Automatically upgrade starter menu versions while preserving orders and v2 edits
    const currentVersion = parsed.menuVersion ?? 1;
    if (currentVersion < MENU_VERSION) {
      const defaultById = new Map(INITIAL_MENU.map((item) => [item.id, item]));
      const migratedMenu =
        currentVersion >= 2 && Array.isArray(parsed.menu) && parsed.menu.length > 0
          ? parsed.menu.map((item) => {
              const official = defaultById.get(item.id);
              return official ? { ...item, imageKey: official.imageKey } : item;
            })
          : INITIAL_MENU.map((item) => ({ ...item }));

      const migrated: SadhanaState = {
        menuVersion: MENU_VERSION,
        menu: migratedMenu,
        orders: existingOrders,
        reviews: existingReviews,
        recipes: existingRecipes,
        inventory: existingInventory,
        culinaryPrep: existingCulinary,
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings ?? {}),
          subTagline: DEFAULT_SETTINGS.subTagline,
          priceDisclaimer: DEFAULT_SETTINGS.priceDisclaimer,
        },
      };
      writeState(migrated);
      return migrated;
    }

    return {
      menuVersion: parsed.menuVersion ?? MENU_VERSION,
      menu: Array.isArray(parsed.menu) && parsed.menu.length > 0 ? parsed.menu : INITIAL_MENU,
      orders: existingOrders,
      reviews: existingReviews,
      recipes: existingRecipes,
      inventory: existingInventory,
      culinaryPrep: existingCulinary,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return defaultState();
  }
}

function writeState(state: SadhanaState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tempFile, STATE_FILE);
}

function resolvePort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const parsed = parseInt(process.argv[portFlagIdx + 1], 10);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (process.env.PORT) {
    const parsed = parseInt(process.env.PORT, 10);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 3000;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set<string>([
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  if (process.env.APP_URL?.trim()) {
    allowedOrigins.add(process.env.APP_URL.trim().replace(/\/+$/, ''));
  }
  if (process.env.CORS_ORIGIN?.trim()) {
    for (const origin of process.env.CORS_ORIGIN.split(',')) {
      const cleaned = origin.trim().replace(/\/+$/, '');
      if (cleaned && cleaned !== '*') {
        allowedOrigins.add(cleaned);
      }
    }
  }

  const { requireCustomerOrAdmin, requireAdmin, requireSuperAdmin } =
    createAuthGuards(allowedOrigins);

  app.use(
    cors((req, callback) => {
      const originHeader = req.get('origin');
      const isAllowedOrigin =
        !originHeader ||
        allowedOrigins.has(originHeader.replace(/\/+$/, '')) ||
        isSameRequestOrigin(req, originHeader);
      callback(null, {
        origin: isAllowedOrigin ? originHeader || true : false,
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
        maxAge: 86400,
      });
    }),
  );

  // Image scanning route accepts larger base64 image payloads before general 1MB JSON parser
  app.post(
    '/api/admin/scan-items',
    express.json({ limit: '10mb' }),
    requireAdmin,
    async (req: AuthedRequest, res: Response) => {
      const parsed = scanItemsRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message ?? 'Invalid image scan request.',
        });
        return;
      }

      const cleanBase64 = parsed.data.imageBase64
        .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
        .replace(/\s+/g, '');

      const decodedBytes = Buffer.from(cleanBase64, 'base64');
      if (decodedBytes.length < 32 || decodedBytes.length > 8 * 1024 * 1024) {
        res.status(400).json({
          error: 'Image size must be under 8 MB.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Image scanning requires GEMINI_API_KEY to be configured in Settings > Secrets.',
        });
        return;
      }

      const callGenerateWithRetry = async (
        params: Parameters<GoogleGenAI['models']['generateContent']>[0],
      ) => {
        try {
          return await ai.models.generateContent(params);
        } catch (firstErr) {
          const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
          if (/503|UNAVAILABLE|high demand/i.test(msg)) {
            await new Promise((resolve) => setTimeout(resolve, 900));
            return await ai.models.generateContent(params);
          }
          throw firstErr;
        }
      };

      try {
        if (parsed.data.mode === 'menu') {
          const response = await callGenerateWithRetry({
            model: 'gemini-4-hydrogen',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: parsed.data.mimeType,
                    data: cleanBase64,
                  },
                },
                {
                  text:
                    'Inspect this image (a printed restaurant menu, rate board, handwritten list, or dish photo) and extract all food dishes visible for Sadhana Foods. ' +
                    'For each dish, return: name, category (must be one of: Biryani, Tandoori, Starters, Breads, Curries, Rice & Noodles), ' +
                    'price (integer INR; if multiple sizes exist like Qtr/Half/Full, extract each as its own item; if no price is shown in a single dish photo, estimate a realistic Indian restaurant price like 180), ' +
                    'dietary (Veg, Egg, or Non-Veg), spiceLevel (Mild, Medium, or Spicy), prepMinutes (integer 5-60), ' +
                    'description (short appetizing 1-sentence description), highlightNote (short optional note like "Chef special" or ""), ' +
                    `and imageKey (pick closest match from: ${IMAGE_KEYS.join(', ')}). Extract up to 25 items.`,
                },
              ],
            },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        category: { type: Type.STRING },
                        price: { type: Type.NUMBER },
                        dietary: { type: Type.STRING },
                        spiceLevel: { type: Type.STRING },
                        prepMinutes: { type: Type.INTEGER },
                        description: { type: Type.STRING },
                        highlightNote: { type: Type.STRING },
                        imageKey: { type: Type.STRING },
                      },
                      required: ['name', 'category', 'price', 'dietary', 'spiceLevel', 'description'],
                    },
                  },
                },
                required: ['items'],
              },
            },
          });

          const rawText = (response.text ?? '{}').trim();
          const parsedJson = JSON.parse(rawText) as {
            summary?: string;
            items?: Array<Record<string, unknown>>;
          };
          const rawItems = Array.isArray(parsedJson.items) ? parsedJson.items : [];
          const normalized = rawItems
            .slice(0, 25)
            .map((entry) => {
              const name = String(entry.name ?? '').trim().slice(0, 80);
              if (name.length < 2) return null;
              const category = DISH_CATEGORIES.includes(
                String(entry.category) as MenuItem['category'],
              )
                ? (String(entry.category) as MenuItem['category'])
                : 'Starters';
              const rawPrice = Number(entry.price);
              const price =
                Number.isFinite(rawPrice) && rawPrice >= 1 && rawPrice <= 10000
                  ? Math.round(rawPrice)
                  : 150;
              const dietary = (['Veg', 'Egg', 'Non-Veg'] as const).includes(
                String(entry.dietary) as MenuItem['dietary'],
              )
                ? (String(entry.dietary) as MenuItem['dietary'])
                : 'Non-Veg';
              const spiceLevel = (['Mild', 'Medium', 'Spicy'] as const).includes(
                String(entry.spiceLevel) as MenuItem['spiceLevel'],
              )
                ? (String(entry.spiceLevel) as MenuItem['spiceLevel'])
                : 'Medium';
              const rawPrep = Number(entry.prepMinutes);
              const prepMinutes =
                Number.isFinite(rawPrep) && rawPrep >= 1 && rawPrep <= 120
                  ? Math.round(rawPrep)
                  : 15;
              const description =
                String(entry.description ?? '').trim().slice(0, 320) ||
                `Freshly prepared ${name} from the Sadhana Foods kitchen.`;
              const highlightNote =
                String(entry.highlightNote ?? '').trim().slice(0, 40) || undefined;
              const imageKey = (IMAGE_KEYS as readonly string[]).includes(
                String(entry.imageKey),
              )
                ? (String(entry.imageKey) as MenuItem['imageKey'])
                : category === 'Biryani'
                  ? 'biryani'
                  : category === 'Tandoori'
                    ? 'tandoori'
                    : category === 'Breads'
                      ? 'butter_naan'
                      : category === 'Curries'
                        ? 'chicken_curry'
                        : category === 'Rice & Noodles'
                          ? 'fried_rice'
                          : 'chilli_gobi';

              return {
                name,
                category,
                price,
                dietary,
                spiceLevel,
                prepMinutes,
                description,
                highlightNote,
                imageKey,
                available: true,
              };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

          res.json({
            mode: 'menu',
            summary: parsedJson.summary ? String(parsedJson.summary) : undefined,
            items: normalized,
          });
          return;
        }

        // Inventory bill / pantry scan mode
        const response = await callGenerateWithRetry({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: parsed.data.mimeType,
                  data: cleanBase64,
                },
              },
              {
                text:
                  'Inspect this image (a vendor grocery bill, wholesale receipt, stock sheet, or kitchen pantry/ingredient photo) and extract kitchen inventory stock items for an Indian restaurant. ' +
                  'For each item return: name, category (must be one of: Proteins & Meat, Grains & Flours, Dairy & Fats, Spices & Masalas, Produce & Herbs, Sauces & Oils, Packaging), ' +
                  'currentStock (numeric quantity visible or estimated), unit (kg, g, L, ml, pcs, trays, or packs), ' +
                  'reorderLevel (sensible numeric minimum threshold), unitCostInr (numeric cost per unit in INR; derive from total/qty if total is printed), ' +
                  'and supplier (vendor/store name from the bill if visible, else empty string). Extract up to 25 items.',
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      category: { type: Type.STRING },
                      currentStock: { type: Type.NUMBER },
                      unit: { type: Type.STRING },
                      reorderLevel: { type: Type.NUMBER },
                      unitCostInr: { type: Type.NUMBER },
                      supplier: { type: Type.STRING },
                    },
                    required: ['name', 'category', 'currentStock', 'unit', 'unitCostInr'],
                  },
                },
              },
              required: ['items'],
            },
          },
        });

        const rawText = (response.text ?? '{}').trim();
        const parsedJson = JSON.parse(rawText) as {
          summary?: string;
          items?: Array<Record<string, unknown>>;
        };
        const rawItems = Array.isArray(parsedJson.items) ? parsedJson.items : [];
        const normalized = rawItems
          .slice(0, 25)
          .map((entry) => {
            const name = String(entry.name ?? '').trim().slice(0, 80);
            if (name.length < 2) return null;
            const category = INVENTORY_CATEGORIES.includes(
              String(entry.category) as InventoryItem['category'],
            )
              ? (String(entry.category) as InventoryItem['category'])
              : 'Produce & Herbs';
            const rawStock = Number(entry.currentStock);
            const currentStock =
              Number.isFinite(rawStock) && rawStock >= 0 && rawStock <= 100000
                ? Math.round(rawStock * 100) / 100
                : 1;
            const unit = String(entry.unit ?? 'kg').trim().slice(0, 24) || 'kg';
            const rawReorder = Number(entry.reorderLevel);
            const reorderLevel =
              Number.isFinite(rawReorder) && rawReorder >= 0 && rawReorder <= 100000
                ? Math.round(rawReorder * 100) / 100
                : Math.max(1, Math.round(currentStock * 0.3 * 100) / 100);
            const rawCost = Number(entry.unitCostInr);
            const unitCostInr =
              Number.isFinite(rawCost) && rawCost >= 0 && rawCost <= 100000
                ? Math.round(rawCost * 100) / 100
                : 0;
            const supplier = String(entry.supplier ?? '').trim().slice(0, 80) || undefined;

            return {
              name,
              category,
              currentStock,
              unit,
              reorderLevel,
              unitCostInr,
              supplier,
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        res.json({
          mode: 'inventory',
          summary: parsedJson.summary ? String(parsedJson.summary) : undefined,
          items: normalized,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to scan image right now.';
        if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
          res.status(502).json({
            error: 'Gemini API key error. Please verify GEMINI_API_KEY in Settings > Secrets.',
          });
          return;
        }
        if (/RESOURCE_EXHAUSTED|429|quota/i.test(msg)) {
          res.status(429).json({
            error:
              'Image scan quota reached. Wait a moment or check billing in Settings > Secrets.',
          });
          return;
        }
        if (/503|UNAVAILABLE|high demand/i.test(msg)) {
          res.status(503).json({
            error:
              'The vision service is experiencing temporary high demand. Please try scanning again in a few seconds.',
          });
          return;
        }
        res.status(500).json({ error: 'Could not analyze this image. Please try another photo.' });
      }
    },
  );

  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.removeHeader('X-Frame-Options');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'Sadhana Foods Web Application',
      timestamp: new Date().toISOString(),
    });
  });

  // Authentication endpoints (never expose stored credentials or hashes)
  app.get('/api/auth/status', resolveOptionalAuth, (req: AuthedRequest, res) => {
    const store = readAuthStore();
    if (req.authUser && req.authViaCookie) {
      setSessionCookie(req, res, signAuthToken(req.authUser));
    }
    res.json({
      authenticated: Boolean(req.authUser),
      user: req.authUser ?? null,
      adminConfigured: isAdminConfigured(store),
    });
  });

  app.post('/api/auth/customer/register', checkAuthRateLimit, (req, res) => {
    const parsed = customerRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid registration details.',
      });
      return;
    }

    const phone = normalizePhoneDigits(parsed.data.phone);
    const email = parsed.data.email?.trim().toLowerCase() || undefined;
    const store = readAuthStore();

    const phoneExists = store.customers.some((c) => c.phone === phone);
    const emailExists = email ? store.customers.some((c) => c.email === email) : false;
    if (phoneExists || emailExists) {
      res.status(409).json({
        error: 'An account with this mobile number or email already exists. Please sign in.',
      });
      return;
    }

    const cleanName = validateRealFullName(parsed.data.name).cleaned;
    const record: StoredCustomerRecord = {
      id: `cust_${crypto.randomUUID()}`,
      name: cleanName,
      phone,
      email,
      passwordHash: hashPassword(parsed.data.password),
      createdAt: new Date().toISOString(),
    };
    store.customers = [...store.customers, record];
    writeAuthStore(store);

    const user: AuthUser = {
      id: record.id,
      role: 'customer',
      name: record.name,
      phone: record.phone,
      email: record.email,
    };
    const token = signAuthToken(user);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user });
  });

  function authenticateAdminCredentials(
    store: AuthStore,
    submittedEmailRaw: string,
    password: string,
  ): AuthUser | null {
    if (!isAdminConfigured(store)) return null;
    const submittedEmail = submittedEmailRaw.trim().toLowerCase();
    const envPasscode = getEnvAdminPasscode();
    const envEmail = getEnvAdminEmail();

    let superAuthorized = false;
    const superAdminName = store.admin?.name || 'Super Admin';
    let superAdminEmail = envEmail || store.admin?.email || submittedEmail;

    if (envPasscode) {
      const passMatch = safeEquals(password, envPasscode);
      const emailMatch = envEmail
        ? safeEquals(submittedEmail, envEmail)
        : store.admin
          ? safeEquals(submittedEmail, store.admin.email.toLowerCase())
          : true;
      superAuthorized = passMatch && emailMatch;
      superAdminEmail = envEmail || store.admin?.email || submittedEmail;
    } else if (store.admin) {
      const emailMatch = safeEquals(submittedEmail, store.admin.email.toLowerCase());
      const passMatch = verifyPassword(password, store.admin.passwordHash);
      superAuthorized = emailMatch && passMatch;
      superAdminEmail = store.admin.email;
    }

    if (superAuthorized) {
      return {
        id: 'admin',
        role: 'admin',
        adminTier: 'super_admin',
        name: superAdminName,
        email: superAdminEmail,
      };
    }

    const matchedKitchenAdmin = store.kitchenAdmins.find((ka) =>
      safeEquals(submittedEmail, ka.email.toLowerCase()),
    );
    const kitchenPassValid = matchedKitchenAdmin
      ? verifyPassword(password, matchedKitchenAdmin.passwordHash)
      : verifyPassword(password, DUMMY_HASH) && false;

    if (matchedKitchenAdmin && kitchenPassValid) {
      return {
        id: matchedKitchenAdmin.id,
        role: 'admin',
        adminTier: 'kitchen_admin',
        name: matchedKitchenAdmin.name,
        email: matchedKitchenAdmin.email,
      };
    }

    return null;
  }

  app.post('/api/auth/customer/login', checkAuthRateLimit, (req, res) => {
    const parsed = customerLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid login details.',
      });
      return;
    }

    const rawId = parsed.data.identifier.trim();
    const idLower = rawId.toLowerCase();
    const phoneDigits = normalizePhoneDigits(rawId);
    const store = readAuthStore();

    const customer = store.customers.find(
      (c) =>
        (c.email && c.email === idLower) ||
        (phoneDigits.length >= 10 && c.phone === phoneDigits),
    );

    const passwordValid = customer
      ? verifyPassword(parsed.data.password, customer.passwordHash)
      : verifyPassword(parsed.data.password, DUMMY_HASH) && false;

    if (customer && passwordValid) {
      const user: AuthUser = {
        id: customer.id,
        role: 'customer',
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
      };
      const token = signAuthToken(user);
      setSessionCookie(req, res, token);
      res.json({ token, user });
      return;
    }

    if (!customer && idLower.includes('@')) {
      const adminUser = authenticateAdminCredentials(
        store,
        idLower,
        parsed.data.password,
      );
      if (adminUser) {
        const token = signAuthToken(adminUser);
        setSessionCookie(req, res, token);
        res.json({ token, user: adminUser });
        return;
      }
    }

    res.status(401).json({ error: 'Invalid mobile number/email or password.' });
  });

  app.post('/api/auth/admin/setup', checkAuthRateLimit, (req, res) => {
    const store = readAuthStore();
    if (getEnvAdminPasscode() || store.admin) {
      res.status(409).json({
        error: 'Admin credentials are already configured.',
      });
      return;
    }

    const parsed = adminSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid admin setup details.',
      });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const name = parsed.data.name?.trim() || 'Super Admin';
    store.admin = {
      email,
      name,
      passwordHash: hashPassword(parsed.data.password),
      createdAt: new Date().toISOString(),
    };
    writeAuthStore(store);

    const user: AuthUser = {
      id: 'admin',
      role: 'admin',
      adminTier: 'super_admin',
      name,
      email,
    };
    const token = signAuthToken(user);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user });
  });

  app.post('/api/auth/admin/login', checkAuthRateLimit, (req, res) => {
    const store = readAuthStore();
    if (!isAdminConfigured(store)) {
      res.status(409).json({
        error: 'Admin account is not set up yet.',
      });
      return;
    }

    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid admin login details.',
      });
      return;
    }

    const adminUser = authenticateAdminCredentials(
      store,
      parsed.data.email,
      parsed.data.password,
    );
    if (!adminUser) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }

    const token = signAuthToken(adminUser);
    setSessionCookie(req, res, token);
    res.json({ token, user: adminUser });
  });

  app.post('/api/auth/logout', (req, res) => {
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE_NAME] && !hasValidCookieCsrf(req, allowedOrigins)) {
      res.status(403).json({ error: 'Invalid session request header or origin.' });
      return;
    }
    clearSessionCookie(req, res);
    res.json({ success: true });
  });

  // Super-Admin-only account management endpoints (Kitchen Admin creation & removal)
  app.get('/api/admin/admins', requireSuperAdmin, (_req: AuthedRequest, res) => {
    const store = readAuthStore();
    res.json(buildAdminDirectory(store));
  });

  app.post('/api/admin/admins', requireSuperAdmin, (req: AuthedRequest, res) => {
    const parsed = createKitchenAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid Kitchen Admin details.',
      });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const name = parsed.data.name?.trim() || 'Kitchen Admin';
    const store = readAuthStore();
    const superEmail = (getEnvAdminEmail() || store.admin?.email || '').toLowerCase();

    if (superEmail && safeEquals(email, superEmail)) {
      res.status(409).json({
        error: 'This email is already assigned to the Super Admin account.',
      });
      return;
    }

    if (store.kitchenAdmins.some((ka) => safeEquals(email, ka.email.toLowerCase()))) {
      res.status(409).json({
        error: 'A Kitchen Admin with this email already exists.',
      });
      return;
    }

    const created: StoredKitchenAdminRecord = {
      id: `ka_${crypto.randomUUID()}`,
      name,
      email,
      passwordHash: hashPassword(parsed.data.password),
      createdAt: new Date().toISOString(),
    };
    store.kitchenAdmins = [...store.kitchenAdmins, created];
    writeAuthStore(store);

    res.status(201).json({
      kitchenAdmin: {
        id: created.id,
        name: created.name,
        email: created.email,
        createdAt: created.createdAt,
      },
      directory: buildAdminDirectory(store),
    });
  });

  app.delete('/api/admin/admins/:id', requireSuperAdmin, (req: AuthedRequest, res) => {
    const targetId = req.params.id;
    if (targetId === 'admin') {
      res.status(403).json({ error: 'The Super Admin account cannot be removed.' });
      return;
    }

    const store = readAuthStore();
    const nextKitchenAdmins = store.kitchenAdmins.filter((ka) => ka.id !== targetId);
    if (nextKitchenAdmins.length === store.kitchenAdmins.length) {
      res.status(404).json({ error: 'Kitchen Admin account not found.' });
      return;
    }

    store.kitchenAdmins = nextKitchenAdmins;
    writeAuthStore(store);
    res.json({ directory: buildAdminDirectory(store) });
  });

  // State & Storefront routes
  app.get('/api/state', resolveOptionalAuth, (req: AuthedRequest, res) => {
    const state = readState();
    res.json(scopeStateForUser(state, req.authUser));
  });

  app.post('/api/orders', requireCustomerOrAdmin, (req: AuthedRequest, res) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid order request.',
      });
      return;
    }

    const state = readState();
    if (!state.settings.businessOpen) {
      res.status(409).json({
        error: 'Sadhana Foods is currently closed for new orders. Please check back soon.',
      });
      return;
    }

    const authUser = req.authUser!;
    const nameCheck = validateRealFullName(parsed.data.customer ?? authUser.name ?? '');
    if (!nameCheck.valid) {
      res.status(400).json({ error: nameCheck.error ?? 'Please enter your real full name.' });
      return;
    }
    const phoneCheck = validateRealMobileNumber(parsed.data.phone ?? authUser.phone ?? '');
    if (!phoneCheck.valid) {
      res.status(400).json({
        error: phoneCheck.error ?? 'Please enter a valid 10-digit mobile number.',
      });
      return;
    }
    const resolvedCustomerName = nameCheck.cleaned;
    const resolvedPhone = phoneCheck.digits;

    const lineItems: Order['items'] = [];
    for (const reqItem of parsed.data.items) {
      const dish = state.menu.find((m) => m.id === reqItem.menuItemId);
      if (!dish) {
        res.status(400).json({ error: 'One or more dishes in your bag no longer exist.' });
        return;
      }
      if (!dish.available) {
        res.status(409).json({ error: `${dish.name} is currently sold out.` });
        return;
      }
      lineItems.push({
        menuItemId: dish.id,
        name: dish.name,
        qty: reqItem.qty,
        price: dish.price,
      });
    }

    if (parsed.data.orderType === 'Delivery') {
      const address = parsed.data.deliveryAddress?.trim() || '';
      if (address.length < 5) {
        res.status(400).json({ error: 'Please enter a delivery address (at least 5 characters).' });
        return;
      }
    }

    const subtotal = lineItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const deliveryCharge =
      parsed.data.orderType === 'Delivery'
        ? Math.max(0, Math.round(state.settings.deliveryCharge ?? 0))
        : 0;
    const total = subtotal + deliveryCharge;
    const now = new Date();
    const isDelivery = parsed.data.orderType === 'Delivery';
    const order: Order = {
      id: `SF${now.getTime().toString().slice(-6)}`,
      customerId: authUser.role === 'customer' ? authUser.id : undefined,
      items: lineItems,
      total,
      status: 'Received',
      orderType: parsed.data.orderType,
      customer: resolvedCustomerName,
      phone: resolvedPhone,
      customerEmail: authUser.email || undefined,
      deliveryAddress: isDelivery ? parsed.data.deliveryAddress?.trim() : undefined,
      deliveryCharge: isDelivery ? deliveryCharge : undefined,
      notes: parsed.data.notes || undefined,
      createdAt: now.toISOString(),
      timeLabel: `${now.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      })}, ${now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      })}`,
    };

    state.orders = [order, ...state.orders].slice(0, 200);
    writeState(state);
    res.status(201).json({ order, state: scopeStateForUser(state, authUser) });
  });

  // Admin-only mutation routes
  app.patch('/api/orders/:id/status', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = updateOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const state = readState();
    const idx = state.orders.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    state.orders[idx] = {
      ...state.orders[idx],
      status: parsed.data.status as Order['status'],
    };
    writeState(state);
    res.json({ order: state.orders[idx], state: scopeStateForUser(state, req.authUser) });
  });

  app.delete('/api/orders/:id', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    const nextOrders = state.orders.filter((o) => o.id !== req.params.id);
    if (nextOrders.length === state.orders.length) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    state.orders = nextOrders;
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  app.post('/api/menu', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = createMenuItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid dish details.',
      });
      return;
    }
    const state = readState();
    const nextId = state.menu.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const newDish: MenuItem = {
      id: nextId,
      name: parsed.data.name,
      category: parsed.data.category as MenuItem['category'],
      price: Math.round(parsed.data.price),
      description: parsed.data.description,
      dietary: parsed.data.dietary,
      spiceLevel: parsed.data.spiceLevel,
      prepMinutes: parsed.data.prepMinutes,
      available: parsed.data.available,
      imageKey: parsed.data.imageKey,
      highlightNote: parsed.data.highlightNote || undefined,
    };
    state.menu = [...state.menu, newDish];
    writeState(state);
    res.status(201).json({ item: newDish, state: scopeStateForUser(state, req.authUser) });
  });

  app.patch('/api/menu/:id', requireAdmin, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid dish ID.' });
      return;
    }
    const parsed = updateMenuItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid dish update.',
      });
      return;
    }
    const state = readState();
    const idx = state.menu.findIndex((m) => m.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Dish not found.' });
      return;
    }
    const current = state.menu[idx];
    const updated: MenuItem = {
      ...current,
      ...parsed.data,
      category: (parsed.data.category ?? current.category) as MenuItem['category'],
      price:
        parsed.data.price !== undefined ? Math.round(parsed.data.price) : current.price,
    };
    state.menu[idx] = updated;
    writeState(state);
    res.json({ item: updated, state: scopeStateForUser(state, req.authUser) });
  });

  app.delete('/api/menu/:id', requireAdmin, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid dish ID.' });
      return;
    }
    const state = readState();
    const nextMenu = state.menu.filter((m) => m.id !== id);
    if (nextMenu.length === state.menu.length) {
      res.status(404).json({ error: 'Dish not found.' });
      return;
    }
    state.menu = nextMenu;
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  app.post('/api/menu/reset', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    state.menuVersion = MENU_VERSION;
    state.menu = INITIAL_MENU.map((item) => ({ ...item }));
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  // Public diner feedback submission (verifiedCustomer set when signed in as customer)
  app.post('/api/reviews', checkAuthRateLimit, resolveOptionalAuth, (req: AuthedRequest, res) => {
    const parsed = createReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid review details.',
      });
      return;
    }

    const state = readState();
    let dishName: string | undefined;
    if (parsed.data.dishId !== undefined) {
      const dish = state.menu.find((m) => m.id === parsed.data.dishId);
      if (!dish) {
        res.status(400).json({ error: 'Selected dish could not be found.' });
        return;
      }
      dishName = dish.name;
    }

    const authUser = req.authUser;
    const phoneSource = parsed.data.authorPhone?.trim() || authUser?.phone || '';
    const phoneCheck = validateRealMobileNumber(phoneSource);
    if (!phoneCheck.valid) {
      res.status(400).json({
        error:
          phoneCheck.error ??
          'Please enter a valid 10-digit mobile number to submit your review.',
      });
      return;
    }

    const now = new Date();
    const isCustomer = authUser?.role === 'customer';
    const cleanAuthorName = validateRealFullName(parsed.data.authorName).cleaned;
    const newReview: Review = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      authorName: cleanAuthorName,
      rating: parsed.data.rating as Review['rating'],
      dishId: parsed.data.dishId,
      dishName,
      orderMode: parsed.data.orderMode,
      verifiedCustomer: isCustomer || undefined,
      customerId: isCustomer ? authUser.id : undefined,
      comment: parsed.data.comment,
      createdAt: now.toISOString(),
      dateLabel: now.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      }),
    };

    const existing = Array.isArray(state.reviews) ? state.reviews : INITIAL_REVIEWS;
    state.reviews = [newReview, ...existing].slice(0, 100);
    writeState(state);

    const { customerId: _cid, ...publicReview } = newReview;
    res.status(201).json({
      review: publicReview,
      state: scopeStateForUser(state, authUser),
    });
  });

  app.delete('/api/reviews/:id', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    const existing = Array.isArray(state.reviews) ? state.reviews : INITIAL_REVIEWS;
    const nextReviews = existing.filter((r) => r.id !== req.params.id);
    if (nextReviews.length === existing.length) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    state.reviews = nextReviews;
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  app.patch('/api/settings', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid settings update.',
      });
      return;
    }
    const state = readState();
    state.settings = {
      ...state.settings,
      ...parsed.data,
      deliveryCharge:
        parsed.data.deliveryCharge !== undefined
          ? Math.max(0, Math.round(parsed.data.deliveryCharge))
          : state.settings.deliveryCharge ?? 0,
    };
    writeState(state);
    res.json({ settings: state.settings, state: scopeStateForUser(state, req.authUser) });
  });

  // Admin-only Recipe Master CRUD routes
  app.post('/api/recipes', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = createRecipeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid recipe payload.',
      });
      return;
    }
    const state = readState();
    if (parsed.data.menuItemId !== undefined) {
      const linkedDish = state.menu.find((m) => m.id === parsed.data.menuItemId);
      if (!linkedDish) {
        res.status(400).json({ error: 'Linked menu dish could not be found.' });
        return;
      }
    }

    const newRecipe: Recipe = {
      id: `rec-${crypto.randomUUID().slice(0, 8)}`,
      menuItemId: parsed.data.menuItemId,
      name: parsed.data.name,
      category: parsed.data.category as Recipe['category'],
      yieldQty: parsed.data.yieldQty,
      yieldUnit: parsed.data.yieldUnit,
      prepMinutes: parsed.data.prepMinutes,
      cookMinutes: parsed.data.cookMinutes,
      ingredients: parsed.data.ingredients,
      steps: parsed.data.steps,
      chefNotes: parsed.data.chefNotes || undefined,
      updatedAt: new Date().toISOString(),
    };

    const existing = Array.isArray(state.recipes) ? state.recipes : INITIAL_RECIPES;
    state.recipes = [newRecipe, ...existing];
    writeState(state);
    res.status(201).json({ recipe: newRecipe, state: scopeStateForUser(state, req.authUser) });
  });

  app.patch('/api/recipes/:id', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = updateRecipeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid recipe update.',
      });
      return;
    }
    const state = readState();
    const existing = Array.isArray(state.recipes) ? state.recipes : INITIAL_RECIPES;
    const idx = existing.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Recipe not found.' });
      return;
    }
    if (parsed.data.menuItemId !== undefined) {
      const linkedDish = state.menu.find((m) => m.id === parsed.data.menuItemId);
      if (!linkedDish) {
        res.status(400).json({ error: 'Linked menu dish could not be found.' });
        return;
      }
    }

    const current = existing[idx];
    const updated: Recipe = {
      ...current,
      ...parsed.data,
      category: (parsed.data.category ?? current.category) as Recipe['category'],
      chefNotes:
        parsed.data.chefNotes !== undefined
          ? parsed.data.chefNotes || undefined
          : current.chefNotes,
      updatedAt: new Date().toISOString(),
    };
    const nextRecipes = [...existing];
    nextRecipes[idx] = updated;
    state.recipes = nextRecipes;
    writeState(state);
    res.json({ recipe: updated, state: scopeStateForUser(state, req.authUser) });
  });

  app.delete('/api/recipes/:id', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    const existing = Array.isArray(state.recipes) ? state.recipes : INITIAL_RECIPES;
    const nextRecipes = existing.filter((r) => r.id !== req.params.id);
    if (nextRecipes.length === existing.length) {
      res.status(404).json({ error: 'Recipe not found.' });
      return;
    }
    state.recipes = nextRecipes;
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  app.post('/api/recipes/reset', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    state.recipes = INITIAL_RECIPES.map((rec) => ({
      ...rec,
      ingredients: rec.ingredients.map((i) => ({ ...i })),
      steps: [...rec.steps],
    }));
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  // Admin-only Inventory Management CRUD routes
  app.post('/api/inventory', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = createInventorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid inventory item payload.',
      });
      return;
    }
    const state = readState();
    const newItem: InventoryItem = {
      id: `inv-${crypto.randomUUID().slice(0, 8)}`,
      name: parsed.data.name,
      category: parsed.data.category as InventoryItem['category'],
      currentStock: Math.round(parsed.data.currentStock * 100) / 100,
      unit: parsed.data.unit,
      reorderLevel: Math.round(parsed.data.reorderLevel * 100) / 100,
      unitCostInr: Math.round(parsed.data.unitCostInr * 100) / 100,
      supplier: parsed.data.supplier || undefined,
      updatedAt: new Date().toISOString(),
    };
    const existing = Array.isArray(state.inventory) ? state.inventory : INITIAL_INVENTORY;
    state.inventory = [newItem, ...existing];
    writeState(state);
    res.status(201).json({ item: newItem, state: scopeStateForUser(state, req.authUser) });
  });

  app.patch('/api/inventory/:id', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = updateInventorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid inventory update.',
      });
      return;
    }
    const state = readState();
    const existing = Array.isArray(state.inventory) ? state.inventory : INITIAL_INVENTORY;
    const idx = existing.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    const current = existing[idx];
    const updated: InventoryItem = {
      ...current,
      ...parsed.data,
      category: (parsed.data.category ?? current.category) as InventoryItem['category'],
      supplier:
        parsed.data.supplier !== undefined
          ? parsed.data.supplier || undefined
          : current.supplier,
      updatedAt: new Date().toISOString(),
    };
    const next = [...existing];
    next[idx] = updated;
    state.inventory = next;
    writeState(state);
    res.json({ item: updated, state: scopeStateForUser(state, req.authUser) });
  });

  app.patch('/api/inventory/:id/adjust', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = adjustInventorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid stock adjustment value.' });
      return;
    }
    const state = readState();
    const existing = Array.isArray(state.inventory) ? state.inventory : INITIAL_INVENTORY;
    const idx = existing.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    const current = existing[idx];
    const nextStock = Math.max(
      0,
      Math.round((current.currentStock + parsed.data.delta) * 100) / 100,
    );
    const updated: InventoryItem = {
      ...current,
      currentStock: nextStock,
      updatedAt: new Date().toISOString(),
    };
    const next = [...existing];
    next[idx] = updated;
    state.inventory = next;
    writeState(state);
    res.json({ item: updated, state: scopeStateForUser(state, req.authUser) });
  });

  app.delete('/api/inventory/:id', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    const existing = Array.isArray(state.inventory) ? state.inventory : INITIAL_INVENTORY;
    const next = existing.filter((i) => i.id !== req.params.id);
    if (next.length === existing.length) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    state.inventory = next;
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  app.post('/api/inventory/reset', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    state.inventory = INITIAL_INVENTORY.map((item) => ({ ...item }));
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  // Admin-only Culinary Prep CRUD routes
  app.post('/api/culinary', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = createCulinaryPrepSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid prep task payload.',
      });
      return;
    }
    const state = readState();
    const recipes = Array.isArray(state.recipes) ? state.recipes : INITIAL_RECIPES;
    if (parsed.data.recipeId && !recipes.some((r) => r.id === parsed.data.recipeId)) {
      res.status(400).json({ error: 'Linked recipe could not be found.' });
      return;
    }
    const newTask: CulinaryPrepTask = {
      id: `prep-${crypto.randomUUID().slice(0, 8)}`,
      recipeId: parsed.data.recipeId || undefined,
      title: parsed.data.title,
      station: parsed.data.station as CulinaryPrepTask['station'],
      shift: parsed.data.shift as CulinaryPrepTask['shift'],
      batchQty: parsed.data.batchQty,
      batchUnit: parsed.data.batchUnit,
      assignedChef: parsed.data.assignedChef || undefined,
      status: parsed.data.status,
      notes: parsed.data.notes || undefined,
      updatedAt: new Date().toISOString(),
    };
    const existing = Array.isArray(state.culinaryPrep)
      ? state.culinaryPrep
      : INITIAL_CULINARY_PREP;
    state.culinaryPrep = [newTask, ...existing];
    writeState(state);
    res.status(201).json({ task: newTask, state: scopeStateForUser(state, req.authUser) });
  });

  app.patch('/api/culinary/:id', requireAdmin, (req: AuthedRequest, res) => {
    const parsed = updateCulinaryPrepSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid prep task update.',
      });
      return;
    }
    const state = readState();
    const existing = Array.isArray(state.culinaryPrep)
      ? state.culinaryPrep
      : INITIAL_CULINARY_PREP;
    const idx = existing.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Prep task not found.' });
      return;
    }
    const current = existing[idx];
    const updated: CulinaryPrepTask = {
      ...current,
      ...parsed.data,
      station: (parsed.data.station ?? current.station) as CulinaryPrepTask['station'],
      shift: (parsed.data.shift ?? current.shift) as CulinaryPrepTask['shift'],
      assignedChef:
        parsed.data.assignedChef !== undefined
          ? parsed.data.assignedChef || undefined
          : current.assignedChef,
      notes:
        parsed.data.notes !== undefined
          ? parsed.data.notes || undefined
          : current.notes,
      updatedAt: new Date().toISOString(),
    };
    const next = [...existing];
    next[idx] = updated;
    state.culinaryPrep = next;
    writeState(state);
    res.json({ task: updated, state: scopeStateForUser(state, req.authUser) });
  });

  app.delete('/api/culinary/:id', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    const existing = Array.isArray(state.culinaryPrep)
      ? state.culinaryPrep
      : INITIAL_CULINARY_PREP;
    const next = existing.filter((t) => t.id !== req.params.id);
    if (next.length === existing.length) {
      res.status(404).json({ error: 'Prep task not found.' });
      return;
    }
    state.culinaryPrep = next;
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  app.post('/api/culinary/reset', requireAdmin, (req: AuthedRequest, res) => {
    const state = readState();
    state.culinaryPrep = INITIAL_CULINARY_PREP.map((task) => ({ ...task }));
    writeState(state);
    res.json({ state: scopeStateForUser(state, req.authUser) });
  });

  app.get('/sadhana-foods.apk', (_req, res) => {
    const apkPath = path.resolve(
      process.cwd(),
      'android/app/build/outputs/apk/debug/app-debug.apk',
    );
    if (!fs.existsSync(apkPath)) {
      res.status(404).json({ error: 'Android APK has not been built yet.' });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="sadhana-foods.apk"',
    );
    res.sendFile(apkPath);
  });

  const isProd =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(path.resolve(process.cwd(), 'dist/index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(process.cwd(), 'vite.config.ts'),
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed?.code) {
          next();
          return;
        }
        const safeClientCode = transformed.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled: WebSocket connect skipped */',
          )
          .replace(
            'throw new SendBeforeConnectError("send was called before connect");',
            'return;',
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(safeClientCode);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath, { index: false, redirect: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = resolvePort();
  app.listen(port, '0.0.0.0', () => {
    console.log(`Sadhana Foods server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sadhana Foods server:', err);
  process.exit(1);
});
