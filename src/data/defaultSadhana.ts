import type { DishCategory, MenuItem, OrderStatus, StoreSettings } from '../types/sadhana.ts';

export const MENU_VERSION = 3;

export const BRAND_LOGO_URL = '/assets/aistudio/image_6bcab34d.png';

export const OFFICIAL_MENU_IMAGE_URL = '/assets/aistudio/image_5463b1d1.png';

export const DISH_CATEGORIES: DishCategory[] = [
  'Biryani',
  'Tandoori',
  'Starters',
  'Breads',
  'Curries',
  'Rice & Noodles',
];

export const ORDER_STATUSES: OrderStatus[] = [
  'Received',
  'Preparing',
  'Ready',
  'Completed',
  'Cancelled',
];

export const DEFAULT_SETTINGS: StoreSettings = {
  name: 'Sadhana Foods',
  tagline: 'Delicious food. Great company.',
  subTagline: 'Crafted with care. Served with love.',
  businessOpen: true,
  phone: '8073 978 595',
  neighborhood: 'Doddathoguru · Electronic City',
  address:
    'Govindaraju Building, near Icon School of Excellence, Doddathoguru, Electronic City, Bengaluru.',
  hours: 'Open daily · 11:30 AM – 10:30 PM',
  ownlyUrl: 'https://ownly.food/app/brand/BR441510',
  swiggyUrl:
    'https://www.swiggy.com/city/bangalore/sadhana-foods-electronic-city-rest1414664',
  zomatoUrl:
    'https://www.zomato.com/bangalore/restaurants?q=Sadhana+Foods+Electronic+City',
  priceDisclaimer:
    'All prices match our official printed Sadhana Foods menu card. Third-party delivery app pricing on Swiggy and Zomato may vary.',
};

export const INITIAL_MENU: MenuItem[] = [
  // BIRYANI
  {
    id: 1,
    name: 'Hyderabad Dum Biryani',
    category: 'Biryani',
    price: 149,
    available: true,
    description:
      'Aromatic long-grain basmati rice, slow dum cooked with tender spiced chicken, saffron, mint, and caramelized onions. Served with raita and salan.',
    dietary: 'Non-Veg',
    spiceLevel: 'Medium',
    prepMinutes: 18,
    imageKey: 'biryani',
    highlightNote: 'House Signature',
  },
  {
    id: 12,
    name: 'Ambur Chicken Biryani',
    category: 'Biryani',
    price: 140,
    available: true,
    description:
      'Traditional Ambur-style spiced chicken biryani layered with fragrant short-grain rice, red chilli paste, fresh mint, and slow-cooked aromatics.',
    dietary: 'Non-Veg',
    spiceLevel: 'Medium',
    prepMinutes: 18,
    imageKey: 'ambur_biryani',
  },

  // TANDOORI
  {
    id: 5,
    name: 'Tandoori Chicken Qtr',
    category: 'Tandoori',
    price: 99,
    available: true,
    description:
      'Quarter portion of smoky clay-oven chargrilled chicken marinated overnight in spiced yogurt, Kashmiri chilli, ginger, and kasuri methi.',
    dietary: 'Non-Veg',
    spiceLevel: 'Medium',
    prepMinutes: 18,
    imageKey: 'tandoori_qtr',
  },
  {
    id: 13,
    name: 'Tandoori Chicken Half',
    category: 'Tandoori',
    price: 199,
    available: true,
    description:
      'Half tandoori chicken roasted over live charcoal embers with crisp charred edges, served with sliced red onions, lime, and green mint chutney.',
    dietary: 'Non-Veg',
    spiceLevel: 'Medium',
    prepMinutes: 20,
    imageKey: 'tandoori',
    highlightNote: 'Clay Oven Special',
  },
  {
    id: 14,
    name: 'Tandoori Chicken Full',
    category: 'Tandoori',
    price: 399,
    available: true,
    description:
      'Full whole chargrilled tandoori chicken marinated in house spices — ideal for sharing with family and friends. Served with mint chutney and onions.',
    dietary: 'Non-Veg',
    spiceLevel: 'Medium',
    prepMinutes: 25,
    imageKey: 'tandoori_full',
    highlightNote: 'Best for Sharing',
  },

  // STARTERS
  {
    id: 2,
    name: 'Chicken Kabab',
    category: 'Starters',
    price: 119,
    available: true,
    description:
      'Juicy, marinated chicken pieces grilled crisp with warm southern spices, served with fresh sliced onions, mint chutney, and lime.',
    dietary: 'Non-Veg',
    spiceLevel: 'Medium',
    prepMinutes: 15,
    imageKey: 'kabab',
  },
  {
    id: 9,
    name: 'Chilli Gobi',
    category: 'Starters',
    price: 79,
    available: true,
    description:
      'Crispy cauliflower florets wok-tossed in a glossy garlic-chilli glaze with diced bell peppers, onions, and fresh spring onion greens.',
    dietary: 'Veg',
    spiceLevel: 'Spicy',
    prepMinutes: 14,
    imageKey: 'chilli_gobi',
    highlightNote: 'Popular Starter',
  },

  // BREADS
  {
    id: 6,
    name: 'Tandoori Roti',
    category: 'Breads',
    price: 20,
    available: true,
    description:
      'Whole-wheat flatbread hand-stretched and freshly baked against hot clay tandoor walls until lightly blistered and soft.',
    dietary: 'Veg',
    spiceLevel: 'Mild',
    prepMinutes: 8,
    imageKey: 'roti',
  },
  {
    id: 15,
    name: 'Tandoori Roti Butter',
    category: 'Breads',
    price: 25,
    available: true,
    description:
      'Fresh clay-oven whole-wheat tandoori roti brushed generously with melted butter straight off the skewer.',
    dietary: 'Veg',
    spiceLevel: 'Mild',
    prepMinutes: 8,
    imageKey: 'roti_butter',
  },
  {
    id: 16,
    name: 'Naan Plain',
    category: 'Breads',
    price: 25,
    available: true,
    description:
      'Soft, fluffy leavened flatbread baked in the tandoor with delicate golden blister marks — great for scooping rich curries.',
    dietary: 'Veg',
    spiceLevel: 'Mild',
    prepMinutes: 8,
    imageKey: 'naan_plain',
  },
  {
    id: 17,
    name: 'Butter Naan',
    category: 'Breads',
    price: 30,
    available: true,
    description:
      'Pillow-soft tandoor-baked naan finished with warm melted butter and a hint of fresh chopped coriander.',
    dietary: 'Veg',
    spiceLevel: 'Mild',
    prepMinutes: 8,
    imageKey: 'butter_naan',
  },

  // CURRIES
  {
    id: 3,
    name: 'Chicken Curry',
    category: 'Curries',
    price: 99,
    available: true,
    description:
      'Homestyle rich chicken curry simmered gently in slow-browned onions, tomatoes, freshly ground masala, coriander, and ginger juliennes.',
    dietary: 'Non-Veg',
    spiceLevel: 'Medium',
    prepMinutes: 16,
    imageKey: 'chicken_curry',
  },
  {
    id: 4,
    name: 'Egg Curry',
    category: 'Curries',
    price: 99,
    available: true,
    description:
      'Farm-fresh boiled eggs simmered in a comforting, spiced onion-tomato homestyle gravy. Pairs wonderfully with hot tandoori roti or naan.',
    dietary: 'Egg',
    spiceLevel: 'Medium',
    prepMinutes: 12,
    imageKey: 'egg_curry',
  },

  // RICE & NOODLES
  {
    id: 7,
    name: 'Chicken Fried Rice',
    category: 'Rice & Noodles',
    price: 119,
    available: true,
    description:
      'High-flame wok tossed rice with tender seasoned chicken, golden scrambled egg, crisp vegetables, cracked pepper, and spring onions.',
    dietary: 'Non-Veg',
    spiceLevel: 'Medium',
    prepMinutes: 14,
    imageKey: 'fried_rice',
  },
  {
    id: 8,
    name: 'Egg Fried Rice',
    category: 'Rice & Noodles',
    price: 99,
    available: true,
    description:
      'Fragrant wok tossed egg and vegetable fried rice finished with light soy, roasted garlic, and crunchy scallions.',
    dietary: 'Egg',
    spiceLevel: 'Mild',
    prepMinutes: 12,
    imageKey: 'egg_fried_rice',
  },
  {
    id: 10,
    name: 'Chicken Noodles',
    category: 'Rice & Noodles',
    price: 119,
    available: true,
    description:
      'Street-style smoky chicken noodles tossed over fierce flame with shredded cabbage, peppers, carrots, and house chilli-garlic sauce.',
    dietary: 'Non-Veg',
    spiceLevel: 'Spicy',
    prepMinutes: 14,
    imageKey: 'noodles',
  },
  {
    id: 11,
    name: 'Egg Noodles',
    category: 'Rice & Noodles',
    price: 99,
    available: true,
    description:
      'Classic wok tossed hakka noodles folded with fluffy seasoned eggs, crisp julienned veggies, and aromatic white pepper.',
    dietary: 'Egg',
    spiceLevel: 'Mild',
    prepMinutes: 12,
    imageKey: 'egg_noodles',
  },
];

export function formatINR(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

export function normalizePhoneForHref(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  return digits.startsWith('91') && digits.length === 12 ? `+${digits}` : digits;
}
