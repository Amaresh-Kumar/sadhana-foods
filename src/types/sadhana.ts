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

export type OrderType = 'Takeaway' | 'Dine-in';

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

export interface SadhanaState {
  menuVersion?: number;
  menu: MenuItem[];
  orders: Order[];
  reviews?: Review[];
  settings: StoreSettings;
}

export type AppView = 'storefront' | 'orders' | 'admin';

export type UserRole = 'customer' | 'admin';

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  phone?: string;
  email?: string;
}

export interface AuthStatus {
  authenticated: boolean;
  user: AuthUser | null;
  adminConfigured: boolean;
}
