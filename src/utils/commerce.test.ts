import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotals,
  EXPRESS_SHIPPING_SURCHARGE,
  filterAndSortProducts,
  formatCurrency,
  getEffectivePrice,
  isValidEmail,
  searchCatalogAndEditorial,
  validateCouponForSubtotal,
} from './commerce';
import type {Article, CartItem, Coupon, Product, Recipe, SiteSettings} from '../types';

const settings: Pick<SiteSettings, 'shippingFee' | 'freeShippingThreshold' | 'taxRate'> = {
  shippingFee: 500,
  freeShippingThreshold: 10000,
  taxRate: 0.08,
};

const sampleProducts: Product[] = [
  {
    id: 'p1',
    name: 'Heritage Olive Dutch Oven',
    slug: 'heritage-olive-dutch-oven',
    category: 'Cookware',
    price: 58800,
    salePrice: 49900,
    rating: 4.9,
    reviewCount: 42,
    description: 'Enameled cast iron pot for slow simmers.',
    images: ['/img1.jpg'],
    colors: ['Olive'],
    specs: [],
    stock: 14,
    featured: true,
    published: true,
  },
  {
    id: 'p2',
    name: 'Olive Wood Spoon Set',
    slug: 'olive-wood-spoon-set',
    category: 'Kitchen Utensils',
    price: 7500,
    salePrice: null,
    rating: 4.7,
    reviewCount: 19,
    description: 'Hand-carved olive wood spoons.',
    images: ['/img2.jpg'],
    colors: ['Natural Wood'],
    specs: [],
    stock: 0,
    featured: false,
    published: true,
  },
  {
    id: 'p3',
    name: 'Draft Unpublished Knife',
    slug: 'draft-knife',
    category: 'Knives & Cutting Tools',
    price: 35000,
    salePrice: null,
    rating: 5,
    reviewCount: 1,
    description: 'Not published yet.',
    images: ['/img3.jpg'],
    colors: ['Walnut'],
    specs: [],
    stock: 5,
    featured: true,
    published: false,
  },
];

test('getEffectivePrice uses valid salePrice when lower than price', () => {
  assert.equal(getEffectivePrice(sampleProducts[0]), 49900);
  assert.equal(getEffectivePrice(sampleProducts[1]), 7500);
});

test('calculateOrderTotals grants free shipping over threshold and applies percentage coupon', () => {
  const items: CartItem[] = [
    {
      productId: 'p1',
      name: 'Heritage Olive Dutch Oven',
      slug: 'heritage-olive-dutch-oven',
      imageUrl: '/img1.jpg',
      color: 'Olive',
      price: 49900,
      quantity: 1,
    },
  ];
  const coupon: Coupon = {
    code: 'WELCOME10',
    type: 'percentage',
    value: 10,
    minOrderAmount: 10000,
    usageLimit: 100,
    usedCount: 5,
    active: true,
  };
  const totals = calculateOrderTotals(items, settings, coupon, 'standard');
  assert.equal(totals.subtotal, 49900);
  assert.equal(totals.discount, 4990);
  assert.equal(totals.shippingCost, 0);
  assert.equal(totals.tax, 3592.8);
  assert.equal(totals.total, 48502.8);
});

test('calculateOrderTotals charges standard shipping below PKR threshold and express surcharge', () => {
  const items: CartItem[] = [
    {
      productId: 'p2',
      name: 'Olive Wood Spoon Set',
      slug: 'olive-wood-spoon-set',
      imageUrl: '/img2.jpg',
      color: 'Natural Wood',
      price: 7500,
      quantity: 1,
    },
  ];
  const standard = calculateOrderTotals(items, settings, null, 'standard');
  assert.equal(standard.shippingCost, 500);
  assert.equal(standard.freeShippingRemaining, 2500);

  const express = calculateOrderTotals(items, settings, null, 'express');
  assert.equal(express.shippingCost, 500 + EXPRESS_SHIPPING_SURCHARGE);
});

test('formatCurrency formats Pakistani Rupees cleanly', () => {
  assert.equal(formatCurrency(49900), 'Rs. 49,900');
  assert.equal(formatCurrency(12500.5, 'PKR'), 'PKR 12,500.50');
});

test('validateCouponForSubtotal rejects expired, inactive, or below-minimum coupons', () => {
  const expired: Coupon = {
    code: 'OLD',
    type: 'fixed',
    value: 1000,
    minOrderAmount: 5000,
    usageLimit: 10,
    usedCount: 1,
    expiresAt: '2020-01-01',
    active: true,
  };
  assert.equal(validateCouponForSubtotal(expired, 10000, new Date('2026-12-14')).valid, false);
  assert.equal(
    validateCouponForSubtotal({...expired, expiresAt: '2028-01-01', minOrderAmount: 20000}, 10000, new Date('2026-12-14')).valid,
    false
  );
});

test('filterAndSortProducts excludes unpublished items and respects stock/category/sort', () => {
  const allPublic = filterAndSortProducts(sampleProducts, {});
  assert.equal(allPublic.length, 2);

  const inStockOnly = filterAndSortProducts(sampleProducts, {inStockOnly: true});
  assert.equal(inStockOnly.length, 1);
  assert.equal(inStockOnly[0].id, 'p1');

  const sortedByPriceAsc = filterAndSortProducts(sampleProducts, {sortBy: 'price-asc'});
  assert.equal(sortedByPriceAsc[0].id, 'p2');
});

test('searchCatalogAndEditorial matches products, articles, and recipes', () => {
  const articles: Article[] = [
    {
      id: 'a1',
      title: 'The Essential Cookware Guide',
      slug: 'cookware-guide',
      category: 'Product Guides',
      excerpt: 'Dutch ovens and frying pans.',
      content: 'Content',
      author: 'Kitchena Editorial',
      publishedAt: 'March 6, 2024',
      readTime: '6 min read',
      imageUrl: '/a.jpg',
      placement: 'featured_journal',
      published: true,
    },
  ];
  const recipes: Recipe[] = [
    {
      id: 'r1',
      title: 'Slow-Simmered Dutch Oven Herb Ratatouille',
      slug: 'herb-ratatouille',
      category: 'Weeknight Dinners',
      cookTime: '45 mins',
      difficulty: 'Easy',
      servings: 4,
      description: 'Rustic vegetables in a Dutch oven.',
      imageUrl: '/r.jpg',
      ingredients: ['2 zucchini'],
      instructions: ['Simmer gently'],
      published: true,
    },
  ];
  const hits = searchCatalogAndEditorial('dutch', sampleProducts, articles, recipes);
  assert.equal(hits.products.length, 1);
  assert.equal(hits.articles.length, 1);
  assert.equal(hits.recipes.length, 1);
});

test('isValidEmail validates format strictly', () => {
  assert.equal(isValidEmail('chef@kitchena.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
});
