export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  price: number;
  salePrice?: number | null;
  rating: number;
  reviewCount: number;
  description: string;
  images: string[];
  colors: string[];
  specs: ProductSpec[];
  stock: number;
  featured: boolean;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string;
  color: string;
  price: number;
  quantity: number;
}

export interface ShippingAddress {
  fullName: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: ShippingAddress;
  deliveryMethod: 'standard' | 'express';
  paymentMethod: 'cod' | 'card_gateway' | 'bank_transfer';
  items: CartItem[];
  subtotal: number;
  discount: number;
  shippingCost: number;
  tax: number;
  total: number;
  couponCode?: string | null;
  status: OrderStatus;
  trackingNumber?: string | null;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface Coupon {
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrderAmount: number;
  usageLimit: number;
  usedCount: number;
  expiresAt?: string | null;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title?: string;
  comment: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export type ArticlePlacement = 'featured_journal' | 'explore_main' | 'explore_secondary' | 'editors_pick';

export interface Article {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  author: string;
  publishedAt: string;
  readTime: string;
  imageUrl: string;
  placement: ArticlePlacement;
  relatedProductIds?: string[];
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Recipe {
  id: string;
  title: string;
  slug: string;
  category: string;
  cookTime: string;
  difficulty: 'Easy' | 'Medium' | 'Chef';
  servings: number;
  description: string;
  imageUrl: string;
  ingredients: string[];
  instructions: string[];
  relatedProductIds?: string[];
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteSettings {
  brandName: string;
  tagline: string;
  announcementText: string;
  announcementVisible: boolean;
  heroLabel: string;
  heroTitle: string;
  heroDescription: string;
  currencySymbol: string;
  shippingFee: number;
  freeShippingThreshold: number;
  taxRate: number;
  contactEmail: string;
  contactPhone: string;
  socialInstagram?: string;
  socialPinterest?: string;
  socialYoutube?: string;
  updatedAt?: unknown;
}

export interface CustomerUser {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  status: 'active' | 'suspended';
  savedAddresses?: ShippingAddress[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'editor';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProjectStatus = 'planning' | 'active' | 'completed' | 'paused';

export interface AdminProject {
  id: string;
  title: string;
  category: string;
  status: ProjectStatus;
  progress: number;
  owner: string;
  dueDate: string;
  summary: string;
  budget?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminProfile {
  email: string;
  displayName: string;
  roleTitle: string;
  phone: string;
  bio: string;
  lastLoginAt?: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  source: string;
  createdAt?: string | unknown;
}

export interface ActivityLog {
  id: string;
  actorEmail: string;
  action: string;
  detail: string;
  createdAt?: string | unknown;
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating-desc' | 'newest';
