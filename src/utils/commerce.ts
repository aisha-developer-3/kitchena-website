import type {Article, CartItem, Coupon, Product, Recipe, SiteSettings, SortOption} from '../types';

export interface PriceTotals {
  subtotal: number;
  discount: number;
  shippingCost: number;
  tax: number;
  total: number;
  freeShippingRemaining: number;
}

export function getEffectivePrice(product: Pick<Product, 'price' | 'salePrice'>): number {
  if (typeof product.salePrice === 'number' && product.salePrice > 0 && product.salePrice < product.price) {
    return product.salePrice;
  }
  return product.price;
}

export function validateCouponForSubtotal(
  coupon: Coupon | null | undefined,
  subtotal: number,
  nowDate: Date = new Date()
): {valid: boolean; reason?: string; discount: number} {
  if (!coupon) {
    return {valid: false, reason: 'Coupon code not found.', discount: 0};
  }
  if (!coupon.active) {
    return {valid: false, reason: 'This coupon is no longer active.', discount: 0};
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return {valid: false, reason: 'This coupon has reached its usage limit.', discount: 0};
  }
  if (coupon.expiresAt) {
    const expiry = new Date(coupon.expiresAt);
    if (!Number.isNaN(expiry.getTime()) && expiry.getTime() < nowDate.getTime()) {
      return {valid: false, reason: 'This coupon has expired.', discount: 0};
    }
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      reason: `Minimum order of ${formatCurrency(coupon.minOrderAmount)} required.`,
      discount: 0,
    };
  }

  let rawDiscount = 0;
  if (coupon.type === 'percentage') {
    rawDiscount = subtotal * (coupon.value / 100);
  } else {
    rawDiscount = coupon.value;
  }
  const discount = Math.min(subtotal, Math.round(rawDiscount * 100) / 100);
  return {valid: true, discount};
}

export function calculateOrderTotals(
  items: CartItem[],
  settings: Pick<SiteSettings, 'shippingFee' | 'freeShippingThreshold' | 'taxRate'>,
  coupon: Coupon | null = null,
  deliveryMethod: 'standard' | 'express' = 'standard',
  nowDate: Date = new Date()
): PriceTotals {
  const subtotal = Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
  if (subtotal <= 0) {
    return {
      subtotal: 0,
      discount: 0,
      shippingCost: 0,
      tax: 0,
      total: 0,
      freeShippingRemaining: settings.freeShippingThreshold,
    };
  }

  const couponCheck = coupon ? validateCouponForSubtotal(coupon, subtotal, nowDate) : {valid: false, discount: 0};
  const discount = couponCheck.valid ? couponCheck.discount : 0;
  const discountedSubtotal = Math.max(0, Math.round((subtotal - discount) * 100) / 100);

  const freeShippingRemaining = Math.max(0, Math.round((settings.freeShippingThreshold - discountedSubtotal) * 100) / 100);
  let shippingCost = discountedSubtotal >= settings.freeShippingThreshold ? 0 : settings.shippingFee;
  if (deliveryMethod === 'express') {
    shippingCost = Math.round((shippingCost + EXPRESS_SHIPPING_SURCHARGE) * 100) / 100;
  }

  const tax = Math.round(discountedSubtotal * settings.taxRate * 100) / 100;
  const total = Math.round((discountedSubtotal + shippingCost + tax) * 100) / 100;

  return {
    subtotal,
    discount,
    shippingCost,
    tax,
    total,
    freeShippingRemaining,
  };
}

export function filterAndSortProducts(
  products: Product[],
  options: {
    search?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    inStockOnly?: boolean;
    sortBy?: SortOption;
    includeUnpublished?: boolean;
  }
): Product[] {
  const queryText = (options.search || '').trim().toLowerCase();
  const filtered = products.filter((p) => {
    if (!options.includeUnpublished && !p.published) return false;
    if (options.category && options.category !== 'All' && p.category !== options.category) return false;
    const effective = getEffectivePrice(p);
    if (typeof options.minPrice === 'number' && effective < options.minPrice) return false;
    if (typeof options.maxPrice === 'number' && effective > options.maxPrice) return false;
    if (typeof options.minRating === 'number' && p.rating < options.minRating) return false;
    if (options.inStockOnly && p.stock <= 0) return false;
    if (queryText) {
      const hay = `${p.name} ${p.category} ${p.description}`.toLowerCase();
      if (!hay.includes(queryText)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (options.sortBy) {
    case 'price-asc':
      sorted.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
      break;
    case 'price-desc':
      sorted.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
      break;
    case 'rating-desc':
      sorted.sort((a, b) => b.rating - a.rating);
      break;
    case 'newest':
      sorted.sort((a, b) => b.id.localeCompare(a.id));
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating);
      break;
  }
  return sorted;
}

export function searchCatalogAndEditorial(
  queryText: string,
  products: Product[],
  articles: Article[],
  recipes: Recipe[]
): {products: Product[]; articles: Article[]; recipes: Recipe[]} {
  const q = queryText.trim().toLowerCase();
  if (!q) {
    return {
      products: products.filter((p) => p.published).slice(0, 4),
      articles: articles.filter((a) => a.published).slice(0, 3),
      recipes: recipes.filter((r) => r.published).slice(0, 2),
    };
  }
  return {
    products: products
      .filter((p) => p.published && `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(q))
      .slice(0, 5),
    articles: articles
      .filter((a) => a.published && `${a.title} ${a.category} ${a.excerpt}`.toLowerCase().includes(q))
      .slice(0, 4),
    recipes: recipes
      .filter((r) => r.published && `${r.title} ${r.category} ${r.description}`.toLowerCase().includes(q))
      .slice(0, 3),
  };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120) || 'doc';
}

export const EXPRESS_SHIPPING_SURCHARGE = 1500;

export function formatCurrency(amount: number, symbol = 'Rs. '): string {
  const prefix = /^[a-zA-Z.]+$/.test(symbol.trim()) && !symbol.endsWith(' ') ? `${symbol} ` : symbol;
  const rounded = Math.round(amount * 100) / 100;
  const formatted = Number.isInteger(rounded)
    ? rounded.toLocaleString('en-US')
    : rounded.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  return `${prefix}${formatted}`;
}
