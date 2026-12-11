export type DishCategory =
  | 'Biryani'
  | 'Tandoori'
  | 'Starters'
  | 'Breads'
  | 'Curries'
  | 'Rice & Noodles';

export type DietaryType = 'Veg' | 'Egg' | 'Non-Veg';

export type SpiceLevel = 'Mild' | 'Medium' | 'Spicy';

export type DishImageKey =
  | 'biryani'
  | 'ambur_biryani'
  | 'tandoori_qtr'
  | 'tandoori'
  | 'tandoori_full'
  | 'kabab'
  | 'chilli_gobi'
  | 'roti'
  | 'roti_butter'
  | 'naan_plain'
  | 'butter_naan'
  | 'chicken_curry'
  | 'egg_curry'
  | 'fried_rice'
  | 'egg_fried_rice'
  | 'noodles'
  | 'egg_noodles';

export interface MenuItem {
  id: number;
  name: string;
  category: DishCategory;
  price: number;
  available: boolean;
  description: string;
  dietary: DietaryType;
  spiceLevel: SpiceLevel;
  prepMinutes: number;
  imageKey: DishImageKey;
  highlightNote?: string;
}

export type OrderStatus =
  | 'Received'
  | 'Preparing'
  | 'Ready'
  | 'Completed'
  | 'Cancelled';

export type OrderType = 'Dine-in' | 'Delivery';

export interface OrderLineItem {
  menuItemId: number;
  name: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  customerId?: string;
  items: OrderLineItem[];
  total: number;
  status: OrderStatus;
  orderType: OrderType;
  customer: string;
  phone: string;
  customerEmail?: string;
  deliveryAddress?: string;
  deliveryCharge?: number;
  notes?: string;
  createdAt: string;
  timeLabel: string;
}

export interface StoreSettings {
  name: string;
  tagline: string;
  subTagline: string;
  businessOpen: boolean;
  phone: string;
  neighborhood: string;
  address: string;
  hours: string;
  ownlyUrl: string;
  swiggyUrl: string;
  zomatoUrl: string;
  deliveryCharge: number;
  priceDisclaimer: string;
}

export interface Review {
  id: string;
  authorName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  dishId?: number;
  dishName?: string;
  orderMode?: 'Dine-in' | 'Takeaway' | 'Delivery';
  verifiedCustomer?: boolean;
  customerId?: string;
  comment: string;
  createdAt: string;
  dateLabel: string;
}

export type RecipeCategory =
  | DishCategory
  | 'Base & Masala';

export interface RecipeIngredient {
  name: string;
  qty: number;
  unit: string;
  costInr: number;
}

export interface Recipe {
  id: string;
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
  updatedAt: string;
}

export type InventoryCategory =
  | 'Proteins & Meat'
  | 'Grains & Flours'
  | 'Dairy & Fats'
  | 'Spices & Masalas'
  | 'Produce & Herbs'
  | 'Sauces & Oils'
  | 'Packaging';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  currentStock: number;
  unit: string;
  reorderLevel: number;
  unitCostInr: number;
  supplier?: string;
  updatedAt: string;
}

export type CulinaryStation =
  | 'Tandoor'
  | 'Biryani & Dum'
  | 'Curry & Masala'
  | 'Wok & Starters'
  | 'Prep & Chutney';

export type CulinaryShift = 'Morning Prep' | 'Lunch Service' | 'Dinner Service';

export type CulinaryPrepStatus = 'Pending' | 'In Progress' | 'Ready';

export interface CulinaryPrepTask {
  id: string;
  recipeId?: string;
  title: string;
  station: CulinaryStation;
  shift: CulinaryShift;
  batchQty: number;
  batchUnit: string;
  assignedChef?: string;
  status: CulinaryPrepStatus;
  notes?: string;
  updatedAt: string;
}

export interface SadhanaState {
  menuVersion?: number;
  menu: MenuItem[];
  orders: Order[];
  reviews?: Review[];
  recipes?: Recipe[];
  inventory?: InventoryItem[];
  culinaryPrep?: CulinaryPrepTask[];
  settings: StoreSettings;
}

export type AppView = 'storefront' | 'orders' | 'admin';

export type UserRole = 'customer' | 'admin';

export type AdminTier = 'super_admin' | 'kitchen_admin';

export interface AuthUser {
  id: string;
  role: UserRole;
  adminTier?: AdminTier;
  name: string;
  phone?: string;
  email?: string;
}

export interface KitchenAdminAccount {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AdminDirectory {
  superAdmin: {
    name: string;
    email: string;
    createdAt?: string;
    managedByEnv: boolean;
  };
  kitchenAdmins: KitchenAdminAccount[];
}

export interface AuthStatus {
  authenticated: boolean;
  user: AuthUser | null;
  adminConfigured: boolean;
}
