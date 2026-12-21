import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import {
  type PersistedAdminSession,
  getAuthorizedAdminEmail,
  hashCustomerPassword,
  hashSessionToken,
  isAuthorizedAdminEmail,
  isTrustedMutationOrigin,
  parseCookieHeader,
  signAdminToken,
  signOrderAccessToken,
  verifyAdminCredentials,
  verifyAdminToken,
  verifyCustomerPassword,
  verifyOrderAccessToken,
  verifyPersistedAdminSession,
} from './serverAuth.ts';
import {
  INITIAL_SITE_SETTINGS,
  SEED_ARTICLES,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_RECIPES,
  SEED_REVIEWS,
} from './src/data/seedData.ts';
import type {
  ActivityLog,
  AdminProfile,
  AdminProject,
  Article,
  Category,
  Coupon,
  CustomerUser,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  Product,
  ProjectStatus,
  Recipe,
  Review,
  SiteSettings,
} from './src/types.ts';
import {calculateOrderTotals, formatCurrency, isValidEmail, sanitizeId, validateCouponForSubtotal} from './src/utils/commerce.ts';

interface StoreState {
  products: Product[];
  categories: Category[];
  articles: Article[];
  recipes: Recipe[];
  reviews: Review[];
  coupons: Coupon[];
  orders: Order[];
  customers: CustomerUser[];
  customerCredentials: Record<string, {salt: string; hashHex: string}>;
  subscribers: NewsletterSubscriber[];
  activityLogs: ActivityLog[];
  projects: AdminProject[];
  adminProfile: AdminProfile;
  adminPasswordRecord?: {salt: string; hashHex: string} | null;
  adminSessions?: PersistedAdminSession[];
  siteSettings: SiteSettings;
  updatedAt: string;
}

const PORT = Number(process.env.PORT) || 3000;
const STORE_FILE = path.resolve(process.cwd(), '.kitchena-store.json');
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const ADMIN_COOKIE_NAME = 'kitchena_admin_session';

const INITIAL_PROJECTS: AdminProject[] = [
  {
    id: 'proj-heritage-cast-iron',
    title: 'Heritage Olive Cast Iron Expansion',
    category: 'Product Launch',
    status: 'active',
    progress: 78,
    owner: 'Umer Anwer',
    dueDate: '2026-12-30',
    budget: 450000,
    summary: 'Launching 4-quart and 7-quart enameled Dutch ovens with brass lid hardware.',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'proj-sustainable-packaging',
    title: 'Zero-Plastic Kraft Fulfillment System',
    category: 'Operations',
    status: 'active',
    progress: 62,
    owner: 'Kitchena Studio',
    dueDate: '2027-01-20',
    budget: 220000,
    summary: 'Transitioning nationwide courier parcels to molded pulp inserts and recycled kraft.',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'proj-winter-recipe-series',
    title: 'Winter Hearth Culinary Guide Series',
    category: 'Editorial Content',
    status: 'planning',
    progress: 35,
    owner: 'Editorial Desk',
    dueDate: '2027-02-10',
    budget: 140000,
    summary: 'Twelve slow-simmered recipes paired with cookware care tutorials.',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

function createDefaultAdminProfile(): AdminProfile {
  return {
    email: getAuthorizedAdminEmail(process.env),
    displayName: 'Kitchena Administrator',
    roleTitle: 'Super Administrator',
    phone: '+92 300 0000000',
    bio: 'Managing Kitchena cookware catalog, storefront content, customer analytics, and studio projects.',
  };
}

function createInitialStoreState(): StoreState {
  return {
    products: structuredClone(SEED_PRODUCTS),
    categories: structuredClone(SEED_CATEGORIES),
    articles: structuredClone(SEED_ARTICLES),
    recipes: structuredClone(SEED_RECIPES),
    reviews: structuredClone(SEED_REVIEWS),
    coupons: structuredClone(SEED_COUPONS),
    orders: [],
    customers: [],
    customerCredentials: {},
    subscribers: [],
    activityLogs: [],
    projects: structuredClone(INITIAL_PROJECTS),
    adminProfile: createDefaultAdminProfile(),
    adminPasswordRecord: null,
    adminSessions: [],
    siteSettings: structuredClone(INITIAL_SITE_SETTINGS),
    updatedAt: new Date().toISOString(),
  };
}

function loadStoreState(): StoreState {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreState>;
      const fallback = createInitialStoreState();
      const now = Date.now();
      return {
        products: Array.isArray(parsed.products) ? parsed.products : fallback.products,
        categories: Array.isArray(parsed.categories) ? parsed.categories : fallback.categories,
        articles: Array.isArray(parsed.articles) ? parsed.articles : fallback.articles,
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes : fallback.recipes,
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : fallback.reviews,
        coupons: Array.isArray(parsed.coupons) ? parsed.coupons : fallback.coupons,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        customerCredentials:
          parsed.customerCredentials && typeof parsed.customerCredentials === 'object'
            ? parsed.customerCredentials
            : {},
        subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : [],
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
        projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
        adminProfile: parsed.adminProfile
          ? {...fallback.adminProfile, ...parsed.adminProfile, email: getAuthorizedAdminEmail(process.env)}
          : fallback.adminProfile,
        adminPasswordRecord: parsed.adminPasswordRecord || null,
        adminSessions: Array.isArray(parsed.adminSessions)
          ? parsed.adminSessions.filter((s) => s && typeof s.tokenHash === 'string' && typeof s.exp === 'number' && s.exp > now)
          : [],
        siteSettings: parsed.siteSettings ? {...fallback.siteSettings, ...parsed.siteSettings} : fallback.siteSettings,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn('Failed to load store file, resetting to initial catalog:', err);
  }
  const initial = createInitialStoreState();
  persistStoreState(initial);
  return initial;
}

function persistStoreState(state: StoreState): void {
  try {
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist store state:', err);
  }
}

const store: StoreState = loadStoreState();
const publicStreams = new Set<Response>();
const adminStreams = new Set<Response>();

function writeSse(res: Response, event: string, data: unknown): void {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Ignore broken pipe; close handler cleans up
  }
}

function getPublicSnapshot() {
  return {
    products: store.products.filter((p) => p.published),
    categories: store.categories,
    articles: store.articles.filter((a) => a.published),
    recipes: store.recipes.filter((r) => r.published),
    reviews: store.reviews.filter((r) => r.status === 'approved'),
    siteSettings: store.siteSettings,
    liveShoppers: publicStreams.size,
    updatedAt: store.updatedAt,
  };
}

function getAdminSnapshot() {
  return {
    products: store.products,
    categories: store.categories,
    articles: store.articles,
    recipes: store.recipes,
    reviews: store.reviews,
    coupons: store.coupons,
    orders: store.orders,
    customers: store.customers,
    subscribers: store.subscribers,
    activityLogs: store.activityLogs,
    projects: store.projects,
    adminProfile: store.adminProfile,
    siteSettings: store.siteSettings,
    liveShoppers: publicStreams.size,
    updatedAt: store.updatedAt,
  };
}

function appendActivityLog(actorEmail: string, action: string, detail: string): void {
  const entry: ActivityLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorEmail,
    action,
    detail,
    createdAt: new Date().toISOString(),
  };
  store.activityLogs = [entry, ...store.activityLogs].slice(0, 60);
}

function commitAndBroadcast(options: {
  publicChange?: boolean;
  adminEvent?: {type: string; title: string; detail: string};
}) {
  store.updatedAt = new Date().toISOString();
  persistStoreState(store);

  const adminSnap = getAdminSnapshot();
  for (const res of adminStreams) {
    writeSse(res, 'admin_snapshot', adminSnap);
    if (options.adminEvent) {
      writeSse(res, 'admin_event', {
        ...options.adminEvent,
        updatedAt: store.updatedAt,
      });
    }
  }

  if (options.publicChange) {
    const pubSnap = getPublicSnapshot();
    for (const res of publicStreams) {
      writeSse(res, 'store_update', pubSnap);
    }
  }
}

function broadcastPresence() {
  const payload = {
    liveShoppers: publicStreams.size,
    updatedAt: store.updatedAt,
  };
  for (const res of adminStreams) {
    writeSse(res, 'presence', payload);
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string') {
    return xfProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return Boolean(req.secure || req.protocol === 'https');
}

function setAdminSessionCookie(req: Request, res: Response, token: string, rememberMe: boolean): void {
  const isHttps = isHttpsRequest(req);
  const parts = [`${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  if (rememberMe) {
    parts.push(`Max-Age=${60 * 60 * 24 * 7}`);
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  const parts = [`${ADMIN_COOKIE_NAME}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function registerAdminSession(token: string, email: string, exp: number): void {
  const now = Date.now();
  const nextEntry: PersistedAdminSession = {
    tokenHash: hashSessionToken(token),
    email: email.trim().toLowerCase(),
    exp,
  };
  const active = (store.adminSessions || []).filter((s) => s.exp > now && s.tokenHash !== nextEntry.tokenHash);
  store.adminSessions = [nextEntry, ...active].slice(0, 20);
}

function revokeAdminSession(token: string): void {
  if (!token) return;
  const targetHash = hashSessionToken(token);
  const now = Date.now();
  store.adminSessions = (store.adminSessions || []).filter((s) => s.exp > now && s.tokenHash !== targetHash);
}

function verifyActiveAdminToken(token: string): {valid: boolean; email?: string} {
  const expectedEmail = getAuthorizedAdminEmail(process.env);
  if (!token) return {valid: false};
  const hmacCheck = verifyAdminToken(token, SESSION_SECRET, expectedEmail);
  if (hmacCheck.valid && hmacCheck.payload) {
    return {valid: true, email: hmacCheck.payload.email};
  }
  const persistedCheck = verifyPersistedAdminSession(token, store.adminSessions, expectedEmail);
  if (persistedCheck.valid && persistedCheck.email) {
    return {valid: true, email: persistedCheck.email};
  }
  return {valid: false};
}

function requireAdminBearer(req: Request, res: Response, next: NextFunction): void {
  const bearer = extractBearerToken(req);
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[ADMIN_COOKIE_NAME] || '';
  const token = bearer || cookieToken;
  const usingCookieOnly = !bearer && Boolean(cookieToken);

  if (usingCookieOnly && !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    const trusted = isTrustedMutationOrigin({
      origin: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      host: typeof req.headers.host === 'string' ? req.headers.host : undefined,
      xForwardedHost:
        typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined,
      xRequestedWith:
        typeof req.headers['x-requested-with'] === 'string' ? req.headers['x-requested-with'] : undefined,
    });
    if (!trusted) {
      res.status(403).json({error: 'Cross-origin state mutation rejected.'});
      return;
    }
  }

  const check = verifyActiveAdminToken(token);
  if (!check.valid || !check.email) {
    res.status(401).json({error: 'Administrator authentication required.'});
    return;
  }
  res.locals.adminEmail = check.email;
  res.locals.adminToken = token;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '2mb'}));
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && (err as {status?: number}).status === 400) {
      res.status(400).json({error: 'Invalid JSON request body.'});
      return;
    }
    next(err);
  });

  // Keep SSE proxies alive
  setInterval(() => {
    for (const res of publicStreams) {
      try {
        res.write(': ping\n\n');
      } catch {
        publicStreams.delete(res);
      }
    }
    for (const res of adminStreams) {
      try {
        res.write(': ping\n\n');
      } catch {
        adminStreams.delete(res);
      }
    }
  }, 25_000);

  // --- Health & Public Storefront ---
  app.get('/api/health', (_req, res) => {
    res.json({ok: true, liveShoppers: publicStreams.size, updatedAt: store.updatedAt});
  });

  app.get('/api/store/bootstrap', (_req, res) => {
    res.json(getPublicSnapshot());
  });

  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    publicStreams.add(res);
    writeSse(res, 'snapshot', getPublicSnapshot());
    broadcastPresence();

    req.on('close', () => {
      publicStreams.delete(res);
      broadcastPresence();
    });
  });

  app.post('/api/coupons/validate', (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const subtotal = typeof req.body?.subtotal === 'number' ? req.body.subtotal : 0;
    const matched = store.coupons.find((c) => c.code.toUpperCase() === code);
    const result = validateCouponForSubtotal(matched, subtotal);
    res.json({valid: result.valid, reason: result.reason, discount: result.discount, coupon: result.valid ? matched : null});
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body || {};
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
    const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !isValidEmail(customerEmail) || rawItems.length === 0) {
      res.status(400).json({error: 'Valid customer name, email, and at least one cart item are required.'});
      return;
    }

    const deliveryMethod = body.deliveryMethod === 'express' ? 'express' : 'standard';
    const paymentMethod =
      body.paymentMethod === 'card_gateway' || body.paymentMethod === 'bank_transfer' ? body.paymentMethod : 'cod';

    // Recompute authoritative unit prices from catalog where available
    const verifiedItems = rawItems.map((it: Record<string, unknown>) => {
      const pid = typeof it.productId === 'string' ? it.productId : '';
      const prod = store.products.find((p) => p.id === pid);
      const qty = Math.max(1, Math.min(50, Math.floor(Number(it.quantity) || 1)));
      const unitPrice = prod
        ? prod.salePrice && prod.salePrice > 0 && prod.salePrice < prod.price
          ? prod.salePrice
          : prod.price
        : Math.max(0, Number(it.price) || 0);
      return {
        productId: pid,
        name: prod ? prod.name : String(it.name || 'Kitchena Item'),
        slug: prod ? prod.slug : String(it.slug || 'item'),
        imageUrl: prod ? prod.images[0] || '' : String(it.imageUrl || ''),
        color: String(it.color || 'Standard'),
        price: unitPrice,
        quantity: qty,
      };
    });

    const requestedCoupon = typeof body.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';
    const matchedCoupon = requestedCoupon ? store.coupons.find((c) => c.code.toUpperCase() === requestedCoupon) : null;
    const totals = calculateOrderTotals(verifiedItems, store.siteSettings, matchedCoupon || null, deliveryMethod);

    const id = typeof body.id === 'string' && body.id.trim() ? sanitizeId(body.id) : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const orderNumber =
      typeof body.orderNumber === 'string' && body.orderNumber.trim()
        ? body.orderNumber.trim().slice(0, 30)
        : `KIT-${Math.floor(100000 + Math.random() * 900000)}`;

    const now = new Date().toISOString();
    const newOrder: Order = {
      id,
      orderNumber,
      userId: typeof body.userId === 'string' && body.userId.trim() ? body.userId.trim() : 'guest-shopper',
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress: {
        fullName: String(body.shippingAddress?.fullName || customerName),
        street: String(body.shippingAddress?.street || ''),
        city: String(body.shippingAddress?.city || ''),
        state: String(body.shippingAddress?.state || ''),
        postalCode: String(body.shippingAddress?.postalCode || ''),
        country: String(body.shippingAddress?.country || 'United States'),
      },
      deliveryMethod,
      paymentMethod,
      items: verifiedItems,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingCost: totals.shippingCost,
      tax: totals.tax,
      total: totals.total,
      couponCode: totals.discount > 0 && matchedCoupon ? matchedCoupon.code : null,
      status: 'pending',
      trackingNumber: null,
      createdAt: now,
      updatedAt: now,
    };

    // Update stock & coupon usage
    let stockChanged = false;
    for (const item of verifiedItems) {
      const idx = store.products.findIndex((p) => p.id === item.productId);
      if (idx >= 0) {
        const nextStock = Math.max(0, store.products[idx].stock - item.quantity);
        if (nextStock !== store.products[idx].stock) {
          store.products[idx] = {...store.products[idx], stock: nextStock};
          stockChanged = true;
        }
      }
    }
    if (totals.discount > 0 && matchedCoupon) {
      store.coupons = store.coupons.map((c) =>
        c.code === matchedCoupon.code ? {...c, usedCount: c.usedCount + 1} : c
      );
    }

    store.orders = [newOrder, ...store.orders.filter((o) => o.id !== id)].slice(0, 200);
    const formattedTotal = formatCurrency(totals.total, store.siteSettings.currencySymbol);
    appendActivityLog(customerEmail, 'New Order Placed', `${orderNumber} · ${formattedTotal}`);

    commitAndBroadcast({
      publicChange: stockChanged,
      adminEvent: {
        type: 'new_order',
        title: `New Order ${orderNumber}`,
        detail: `${customerName} placed an order for ${formattedTotal}`,
      },
    });

    res.status(201).json({
      order: newOrder,
      orderAccessToken: signOrderAccessToken(newOrder.id, SESSION_SECRET),
    });
  });

  app.post('/api/orders/:id/cancel', (req, res) => {
    const id = sanitizeId(req.params.id);
    const target = store.orders.find((o) => o.id === id);
    if (!target) {
      res.status(404).json({error: 'Order not found.'});
      return;
    }

    const adminToken = extractBearerToken(req);
    const adminCheck = verifyAdminToken(adminToken, SESSION_SECRET, getAuthorizedAdminEmail(process.env));
    const userId = typeof req.body?.userId === 'string' ? req.body.userId : '';
    const orderAccessToken = typeof req.body?.orderAccessToken === 'string' ? req.body.orderAccessToken : '';

    const ownsAuthenticatedUser = Boolean(userId && userId !== 'guest-shopper' && target.userId === userId);
    const ownsGuestToken = verifyOrderAccessToken(target.id, orderAccessToken, SESSION_SECRET);

    if (!adminCheck.valid && !ownsAuthenticatedUser && !ownsGuestToken) {
      res.status(403).json({error: 'Not authorized to cancel this order.'});
      return;
    }
    if (target.status !== 'pending') {
      res.status(400).json({error: 'Only pending orders can be cancelled.'});
      return;
    }

    const updated: Order = {...target, status: 'cancelled', updatedAt: new Date().toISOString()};
    store.orders = store.orders.map((o) => (o.id === id ? updated : o));
    appendActivityLog(target.customerEmail, 'Order Cancelled', `${target.orderNumber} cancelled by customer`);
    commitAndBroadcast({
      adminEvent: {
        type: 'order_cancelled',
        title: `Order ${target.orderNumber} Cancelled`,
        detail: `${target.customerName} cancelled pending order`,
      },
    });

    res.json({order: updated});
  });

  app.post('/api/reviews', (req, res) => {
    const body = req.body || {};
    const productId = typeof body.productId === 'string' ? sanitizeId(body.productId) : '';
    const authorName = typeof body.authorName === 'string' ? body.authorName.trim().slice(0, 100) : '';
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 1200) : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    const rating = Number(body.rating);

    if (!productId || !authorName || comment.length < 2 || Number.isNaN(rating) || rating < 1 || rating > 5) {
      res.status(400).json({error: 'Please enter a valid rating, name, and review comment.'});
      return;
    }

    const newReview: Review = {
      id: typeof body.id === 'string' ? sanitizeId(body.id) : `rev-${Date.now()}`,
      productId,
      userId: typeof body.userId === 'string' ? body.userId : 'guest-reviewer',
      authorName,
      rating,
      title,
      comment,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    store.reviews = [newReview, ...store.reviews.filter((r) => r.id !== newReview.id)];
    appendActivityLog(authorName, 'New Product Review', `${rating}★ on ${productId} (awaiting moderation)`);
    commitAndBroadcast({
      adminEvent: {
        type: 'new_review',
        title: 'New Review Submitted',
        detail: `${authorName} left a ${rating}★ review awaiting moderation`,
      },
    });

    res.status(201).json({review: newReview});
  });

  app.post('/api/newsletter', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const source = typeof req.body?.source === 'string' ? req.body.source.trim().slice(0, 60) : 'community_banner';
    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Please enter a valid email address.'});
      return;
    }

    const existing = store.subscribers.find((s) => s.email.toLowerCase() === email);
    if (existing) {
      res.status(200).json({subscriber: existing, duplicate: true});
      return;
    }

    const subscriber: NewsletterSubscriber = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email,
      source,
      createdAt: new Date().toISOString(),
    };
    store.subscribers = [subscriber, ...store.subscribers];
    appendActivityLog(email, 'Newsletter Subscription', `Subscribed via ${source}`);
    commitAndBroadcast({
      adminEvent: {
        type: 'new_subscriber',
        title: 'New Newsletter Subscriber',
        detail: email,
      },
    });
    res.status(201).json({subscriber});
  });

  app.post('/api/customers/sync', (req, res) => {
    const body = req.body || {};
    const uid = typeof body.uid === 'string' ? sanitizeId(body.uid) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 120) : 'Kitchena Member';
    if (!uid || !isValidEmail(email)) {
      res.status(400).json({error: 'Valid customer uid and email required.'});
      return;
    }
    if (isAuthorizedAdminEmail(email, process.env)) {
      res.status(403).json({error: 'Administrator email cannot be used as a customer account.'});
      return;
    }

    const existing = store.customers.find((c) => c.uid === uid || c.email.toLowerCase() === email);
    const nextCustomer: CustomerUser = {
      uid: existing?.uid || uid,
      email,
      displayName: displayName || existing?.displayName || 'Kitchena Member',
      phone: typeof body.phone === 'string' ? body.phone.slice(0, 40) : existing?.phone || '',
      status: existing?.status || 'active',
      savedAddresses: Array.isArray(body.savedAddresses) ? body.savedAddresses.slice(0, 5) : existing?.savedAddresses || [],
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const isNew = !existing;
    store.customers = existing
      ? store.customers.map((c) => (c.uid === nextCustomer.uid ? nextCustomer : c))
      : [nextCustomer, ...store.customers];

    if (isNew) {
      appendActivityLog(email, 'Customer Joined', `${nextCustomer.displayName} signed in`);
    }
    commitAndBroadcast({
      adminEvent: isNew
        ? {
            type: 'new_customer',
            title: 'New Customer Account',
            detail: `${nextCustomer.displayName} (${email})`,
          }
        : undefined,
    });
    res.json({customer: nextCustomer});
  });

  app.post('/api/customers/password', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!isValidEmail(email) || newPassword.length < 6) {
      res.status(400).json({error: 'Valid email and password (6+ characters) required.'});
      return;
    }
    if (isAuthorizedAdminEmail(email, process.env)) {
      res.status(403).json({error: 'Administrator password cannot be modified from customer settings.'});
      return;
    }
    store.customerCredentials[email] = hashCustomerPassword(newPassword);
    persistStoreState(store);
    res.json({ok: true});
  });

  // --- Unified Role-Based Authentication (Admin Email -> Admin Portal, Any Other Gmail -> Customer Portal) ---
  app.post('/api/auth/login', (req, res) => {
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const email = emailRaw.toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const mode = req.body?.mode === 'register' ? 'register' : 'login';
    const displayNameRaw = typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 120) : '';

    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Please enter a valid Gmail or email address.'});
      return;
    }
    if (!password) {
      res.status(400).json({error: 'Please enter your password.'});
      return;
    }

    // 1. Authorized Administrator Gmail -> Strictly authenticates Admin Portal ONLY
    if (isAuthorizedAdminEmail(email, process.env)) {
      if (mode === 'register') {
        res.status(403).json({
          role: 'admin',
          error: 'Administrator email is reserved. Please use Sign In with your admin password.',
        });
        return;
      }
      const adminCheck = verifyAdminCredentials(email, password, process.env, store.adminPasswordRecord);
      if (!adminCheck.ok) {
        res.status(401).json({
          role: 'admin',
          error: 'Invalid administrator password. Please enter the correct admin password.',
        });
        return;
      }
      const rememberMe = Boolean(req.body?.rememberMe);
      const ttlMs = rememberMe ? 1000 * 60 * 60 * 24 * 7 : 1000 * 60 * 60 * 12;
      const token = signAdminToken(adminCheck.email, SESSION_SECRET, ttlMs);
      registerAdminSession(token, adminCheck.email, Date.now() + ttlMs);
      setAdminSessionCookie(req, res, token, rememberMe);
      store.adminProfile = {...store.adminProfile, email: adminCheck.email, lastLoginAt: new Date().toISOString()};
      appendActivityLog(adminCheck.email, 'Admin Signed In', 'Authenticated real-time admin session started');
      commitAndBroadcast({});
      res.json({
        role: 'admin',
        token,
        email: adminCheck.email,
        expiresInMs: ttlMs,
        profile: store.adminProfile,
      });
      return;
    }

    // 2. Any other Gmail / email -> Strictly Customer Portal ONLY (never Admin Portal)
    if (password.length < 6) {
      res.status(400).json({
        role: 'customer',
        error: 'Password must be at least 6 characters.',
      });
      return;
    }

    const existingCred = store.customerCredentials[email];
    let existingCustomer = store.customers.find((c) => c.email.toLowerCase() === email);

    if (existingCred) {
      if (mode === 'register') {
        res.status(409).json({
          role: 'customer',
          error: 'An account with this email already exists. Please sign in.',
        });
        return;
      }
      if (!verifyCustomerPassword(password, existingCred.salt, existingCred.hashHex)) {
        res.status(401).json({
          role: 'customer',
          error: 'Incorrect password for this customer account.',
        });
        return;
      }
    } else {
      store.customerCredentials[email] = hashCustomerPassword(password);
    }

    if (existingCustomer?.status === 'suspended') {
      res.status(403).json({
        role: 'customer',
        error: 'Your customer account is currently suspended. Contact Kitchena support.',
      });
      return;
    }

    const isNewCustomer = !existingCustomer;
    const derivedName =
      displayNameRaw ||
      existingCustomer?.displayName ||
      email
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch: string) => ch.toUpperCase());

    const customer: CustomerUser = existingCustomer
      ? {
          ...existingCustomer,
          displayName: displayNameRaw || existingCustomer.displayName,
          updatedAt: new Date().toISOString(),
        }
      : {
          uid: `cust-${sanitizeId(email)}`,
          email,
          displayName: derivedName || 'Kitchena Customer',
          phone: '',
          status: 'active',
          savedAddresses: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

    store.customers = existingCustomer
      ? store.customers.map((c) => (c.uid === customer.uid ? customer : c))
      : [customer, ...store.customers];

    if (isNewCustomer) {
      appendActivityLog(email, 'Customer Joined', `${customer.displayName} signed in to Customer Portal`);
    }
    commitAndBroadcast({
      adminEvent: isNewCustomer
        ? {
            type: 'new_customer',
            title: 'New Customer Account',
            detail: `${customer.displayName} (${email})`,
          }
        : undefined,
    });

    res.json({role: 'customer', customer});
  });

  // --- Strict Admin Authentication ---
  app.post('/api/admin/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rememberMe = Boolean(req.body?.rememberMe);
    const result = verifyAdminCredentials(email, password, process.env, store.adminPasswordRecord);

    if (!result.ok) {
      res.status(401).json({
        error: 'Access denied. Invalid administrator email or password.',
      });
      return;
    }

    const ttlMs = rememberMe ? 1000 * 60 * 60 * 24 * 7 : 1000 * 60 * 60 * 12;
    const token = signAdminToken(result.email, SESSION_SECRET, ttlMs);
    registerAdminSession(token, result.email, Date.now() + ttlMs);
    setAdminSessionCookie(req, res, token, rememberMe);
    store.adminProfile = {...store.adminProfile, email: result.email, lastLoginAt: new Date().toISOString()};
    appendActivityLog(result.email, 'Admin Signed In', 'Authenticated real-time admin session started');
    commitAndBroadcast({});
    res.json({
      token,
      email: result.email,
      expiresInMs: ttlMs,
      rememberMe,
      profile: store.adminProfile,
    });
  });

  app.post('/api/admin/forgot-password', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Please enter a valid email address.'});
      return;
    }
    if (isAuthorizedAdminEmail(email, process.env)) {
      appendActivityLog(email, 'Password Recovery Requested', 'Administrator password recovery requested from /admin');
      commitAndBroadcast({});
    }
    res.json({
      ok: true,
      message:
        'If this address is the authorized administrator account, recovery guidance has been logged. Update ADMIN_PASSWORD in your server environment secrets to reset access.',
    });
  });

  app.get('/api/admin/session', (req, res) => {
    const bearer = extractBearerToken(req);
    const cookies = parseCookieHeader(req.headers.cookie);
    const token = bearer || cookies[ADMIN_COOKIE_NAME] || '';
    const check = verifyActiveAdminToken(token);
    if (!check.valid || !check.email) {
      res.json({valid: false});
      return;
    }
    res.json({
      valid: true,
      email: check.email,
      token,
      profile: store.adminProfile,
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const bearer = extractBearerToken(req);
    const cookies = parseCookieHeader(req.headers.cookie);
    const token = bearer || cookies[ADMIN_COOKIE_NAME] || '';
    const check = verifyActiveAdminToken(token);
    revokeAdminSession(token);
    clearAdminSessionCookie(req, res);
    if (check.valid && check.email) {
      appendActivityLog(check.email, 'Admin Signed Out', 'Ended admin session');
      commitAndBroadcast({});
    }
    res.json({ok: true});
  });

  // --- Protected Real-Time Admin Endpoints ---
  app.get('/api/admin/bootstrap', requireAdminBearer, (_req, res) => {
    res.json(getAdminSnapshot());
  });

  app.get('/api/admin/stream', requireAdminBearer, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    adminStreams.add(res);
    writeSse(res, 'admin_snapshot', getAdminSnapshot());
    writeSse(res, 'presence', {liveShoppers: publicStreams.size, updatedAt: store.updatedAt});

    req.on('close', () => {
      adminStreams.delete(res);
    });
  });

  app.post('/api/admin/seed', requireAdminBearer, (_req, res) => {
    store.categories = structuredClone(SEED_CATEGORIES);
    store.products = structuredClone(SEED_PRODUCTS);
    store.articles = structuredClone(SEED_ARTICLES);
    store.recipes = structuredClone(SEED_RECIPES);
    store.coupons = structuredClone(SEED_COUPONS);
    store.siteSettings = structuredClone(INITIAL_SITE_SETTINGS);
    appendActivityLog(String(res.locals.adminEmail), 'Synced Starter Catalog', 'Published Kitchena catalog live');
    commitAndBroadcast({publicChange: true});
    res.json(getAdminSnapshot());
  });

  app.put('/api/admin/products/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    const body = req.body as Product;
    if (!body?.name || typeof body.price !== 'number') {
      res.status(400).json({error: 'Product name and numeric price are required.'});
      return;
    }
    const nextProd: Product = {...body, id: cleanId};
    const exists = store.products.some((p) => p.id === cleanId);
    store.products = exists ? store.products.map((p) => (p.id === cleanId ? nextProd : p)) : [nextProd, ...store.products];
    appendActivityLog(String(res.locals.adminEmail), 'Saved Product', nextProd.name);
    commitAndBroadcast({publicChange: true});
    res.json({product: nextProd});
  });

  app.delete('/api/admin/products/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    store.products = store.products.filter((p) => p.id !== cleanId);
    appendActivityLog(String(res.locals.adminEmail), 'Deleted Product', cleanId);
    commitAndBroadcast({publicChange: true});
    res.json({ok: true});
  });

  app.put('/api/admin/categories/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    const body = req.body as Category;
    if (!body?.name) {
      res.status(400).json({error: 'Category name is required.'});
      return;
    }
    const nextCat: Category = {...body, id: cleanId};
    const exists = store.categories.some((c) => c.id === cleanId);
    store.categories = exists ? store.categories.map((c) => (c.id === cleanId ? nextCat : c)) : [...store.categories, nextCat];
    appendActivityLog(String(res.locals.adminEmail), 'Saved Category', nextCat.name);
    commitAndBroadcast({publicChange: true});
    res.json({category: nextCat});
  });

  app.delete('/api/admin/categories/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    store.categories = store.categories.filter((c) => c.id !== cleanId);
    appendActivityLog(String(res.locals.adminEmail), 'Deleted Category', cleanId);
    commitAndBroadcast({publicChange: true});
    res.json({ok: true});
  });

  app.patch('/api/admin/orders/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    const status = req.body?.status as OrderStatus;
    const validStatuses: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({error: 'Invalid order status.'});
      return;
    }
    const trackingNumber = typeof req.body?.trackingNumber === 'string' ? req.body.trackingNumber.trim() : undefined;
    const target = store.orders.find((o) => o.id === cleanId);
    if (!target) {
      res.status(404).json({error: 'Order not found.'});
      return;
    }
    const updated: Order = {
      ...target,
      status,
      trackingNumber: trackingNumber !== undefined ? trackingNumber || null : target.trackingNumber ?? null,
      updatedAt: new Date().toISOString(),
    };
    store.orders = store.orders.map((o) => (o.id === cleanId ? updated : o));
    appendActivityLog(String(res.locals.adminEmail), 'Updated Order', `${updated.orderNumber} -> ${status}`);
    commitAndBroadcast({});
    res.json({order: updated});
  });

  app.patch('/api/admin/customers/:uid', requireAdminBearer, (req, res) => {
    const cleanUid = sanitizeId(req.params.uid);
    const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
    store.customers = store.customers.map((c) => (c.uid === cleanUid ? {...c, status, updatedAt: new Date().toISOString()} : c));
    appendActivityLog(String(res.locals.adminEmail), 'Customer Status', `${cleanUid} -> ${status}`);
    commitAndBroadcast({});
    res.json({ok: true});
  });

  app.patch('/api/admin/reviews/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    const status = req.body?.status === 'rejected' ? 'rejected' : 'approved';
    store.reviews = store.reviews.map((r) => (r.id === cleanId ? {...r, status} : r));
    appendActivityLog(String(res.locals.adminEmail), 'Moderated Review', `${cleanId} -> ${status}`);
    commitAndBroadcast({publicChange: true});
    res.json({ok: true});
  });

  app.put('/api/admin/coupons/:code', requireAdminBearer, (req, res) => {
    const cleanCode = sanitizeId(req.params.code.toUpperCase());
    const body = req.body as Coupon;
    const nextCoupon: Coupon = {...body, code: cleanCode};
    const exists = store.coupons.some((c) => c.code === cleanCode);
    store.coupons = exists ? store.coupons.map((c) => (c.code === cleanCode ? nextCoupon : c)) : [nextCoupon, ...store.coupons];
    appendActivityLog(String(res.locals.adminEmail), 'Saved Coupon', cleanCode);
    commitAndBroadcast({});
    res.json({coupon: nextCoupon});
  });

  app.delete('/api/admin/coupons/:code', requireAdminBearer, (req, res) => {
    const cleanCode = sanitizeId(req.params.code.toUpperCase());
    store.coupons = store.coupons.filter((c) => c.code !== cleanCode);
    appendActivityLog(String(res.locals.adminEmail), 'Deleted Coupon', cleanCode);
    commitAndBroadcast({});
    res.json({ok: true});
  });

  app.put('/api/admin/articles/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    const body = req.body as Article;
    if (!body?.title) {
      res.status(400).json({error: 'Article title is required.'});
      return;
    }
    const nextArt: Article = {...body, id: cleanId};
    const exists = store.articles.some((a) => a.id === cleanId);
    store.articles = exists ? store.articles.map((a) => (a.id === cleanId ? nextArt : a)) : [nextArt, ...store.articles];
    appendActivityLog(String(res.locals.adminEmail), 'Saved Article', nextArt.title);
    commitAndBroadcast({publicChange: true});
    res.json({article: nextArt});
  });

  app.delete('/api/admin/articles/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    store.articles = store.articles.filter((a) => a.id !== cleanId);
    appendActivityLog(String(res.locals.adminEmail), 'Deleted Article', cleanId);
    commitAndBroadcast({publicChange: true});
    res.json({ok: true});
  });

  app.put('/api/admin/recipes/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    const body = req.body as Recipe;
    if (!body?.title) {
      res.status(400).json({error: 'Recipe title is required.'});
      return;
    }
    const nextRec: Recipe = {...body, id: cleanId};
    const exists = store.recipes.some((r) => r.id === cleanId);
    store.recipes = exists ? store.recipes.map((r) => (r.id === cleanId ? nextRec : r)) : [nextRec, ...store.recipes];
    appendActivityLog(String(res.locals.adminEmail), 'Saved Recipe', nextRec.title);
    commitAndBroadcast({publicChange: true});
    res.json({recipe: nextRec});
  });

  app.delete('/api/admin/recipes/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    store.recipes = store.recipes.filter((r) => r.id !== cleanId);
    appendActivityLog(String(res.locals.adminEmail), 'Deleted Recipe', cleanId);
    commitAndBroadcast({publicChange: true});
    res.json({ok: true});
  });

  app.patch('/api/admin/products/:id/stock', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    const stock = Math.max(0, Math.floor(Number(req.body?.stock)));
    if (Number.isNaN(stock)) {
      res.status(400).json({error: 'Valid stock quantity required.'});
      return;
    }
    const target = store.products.find((p) => p.id === cleanId);
    if (!target) {
      res.status(404).json({error: 'Product not found.'});
      return;
    }
    const updated: Product = {...target, stock};
    store.products = store.products.map((p) => (p.id === cleanId ? updated : p));
    appendActivityLog(String(res.locals.adminEmail), 'Updated Stock', `${updated.name} -> ${stock} units`);
    commitAndBroadcast({publicChange: true});
    res.json({product: updated});
  });

  app.post('/api/admin/orders', requireAdminBearer, (req, res) => {
    const body = req.body || {};
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (!customerName || !isValidEmail(customerEmail) || rawItems.length === 0) {
      res.status(400).json({error: 'Customer name, valid email, and at least one item are required.'});
      return;
    }

    const deliveryMethod = body.deliveryMethod === 'express' ? 'express' : 'standard';
    const paymentMethod =
      body.paymentMethod === 'card_gateway' || body.paymentMethod === 'bank_transfer' ? body.paymentMethod : 'cod';
    const statusList: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    const initialStatus: OrderStatus = statusList.includes(body.status) ? body.status : 'confirmed';

    const verifiedItems = rawItems.map((it: Record<string, unknown>) => {
      const pid = typeof it.productId === 'string' ? it.productId : '';
      const prod = store.products.find((p) => p.id === pid);
      const qty = Math.max(1, Math.min(50, Math.floor(Number(it.quantity) || 1)));
      const unitPrice = prod
        ? prod.salePrice && prod.salePrice > 0 && prod.salePrice < prod.price
          ? prod.salePrice
          : prod.price
        : Math.max(0, Number(it.price) || 0);
      return {
        productId: pid,
        name: prod ? prod.name : String(it.name || 'Kitchena Item'),
        slug: prod ? prod.slug : String(it.slug || 'item'),
        imageUrl: prod ? prod.images[0] || '' : String(it.imageUrl || ''),
        color: String(it.color || prod?.colors[0] || 'Standard'),
        price: unitPrice,
        quantity: qty,
      };
    });

    const totals = calculateOrderTotals(verifiedItems, store.siteSettings, null, deliveryMethod);
    const id = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const orderNumber = `KIT-${Math.floor(100000 + Math.random() * 900000)}`;
    const now = new Date().toISOString();
    const newOrder: Order = {
      id,
      orderNumber,
      userId: typeof body.userId === 'string' && body.userId.trim() ? sanitizeId(body.userId) : `manual-${Date.now()}`,
      customerName,
      customerEmail,
      customerPhone: typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '',
      shippingAddress: {
        fullName: customerName,
        street: String(body.shippingAddress?.street || 'Admin Direct Entry'),
        city: String(body.shippingAddress?.city || 'Portland'),
        state: String(body.shippingAddress?.state || 'OR'),
        postalCode: String(body.shippingAddress?.postalCode || '97201'),
        country: String(body.shippingAddress?.country || 'United States'),
      },
      deliveryMethod,
      paymentMethod,
      items: verifiedItems,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingCost: totals.shippingCost,
      tax: totals.tax,
      total: totals.total,
      couponCode: null,
      status: initialStatus,
      trackingNumber: typeof body.trackingNumber === 'string' ? body.trackingNumber.trim() || null : null,
      createdAt: now,
      updatedAt: now,
    };

    for (const item of verifiedItems) {
      const idx = store.products.findIndex((p) => p.id === item.productId);
      if (idx >= 0) {
        store.products[idx] = {...store.products[idx], stock: Math.max(0, store.products[idx].stock - item.quantity)};
      }
    }

    store.orders = [newOrder, ...store.orders];
    appendActivityLog(
      String(res.locals.adminEmail),
      'Created Manual Order',
      `${orderNumber} · ${formatCurrency(totals.total, store.siteSettings.currencySymbol)}`
    );
    commitAndBroadcast({publicChange: true});
    res.status(201).json({order: newOrder});
  });

  app.delete('/api/admin/orders/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    store.orders = store.orders.filter((o) => o.id !== cleanId);
    appendActivityLog(String(res.locals.adminEmail), 'Deleted Order', cleanId);
    commitAndBroadcast({});
    res.json({ok: true});
  });

  app.put('/api/admin/customers/:uid', requireAdminBearer, (req, res) => {
    const cleanUid = sanitizeId(req.params.uid);
    const body = req.body || {};
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    if (!displayName || !isValidEmail(email)) {
      res.status(400).json({error: 'Valid customer name and email are required.'});
      return;
    }
    const existing = store.customers.find((c) => c.uid === cleanUid);
    const nextCustomer: CustomerUser = {
      uid: cleanUid,
      email,
      displayName,
      phone: typeof body.phone === 'string' ? body.phone.trim() : existing?.phone || '',
      status: body.status === 'suspended' ? 'suspended' : 'active',
      savedAddresses: Array.isArray(body.savedAddresses) ? body.savedAddresses : existing?.savedAddresses || [],
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.customers = existing
      ? store.customers.map((c) => (c.uid === cleanUid ? nextCustomer : c))
      : [nextCustomer, ...store.customers];
    appendActivityLog(String(res.locals.adminEmail), 'Saved Customer', `${nextCustomer.displayName} (${email})`);
    commitAndBroadcast({});
    res.json({customer: nextCustomer});
  });

  app.delete('/api/admin/customers/:uid', requireAdminBearer, (req, res) => {
    const cleanUid = sanitizeId(req.params.uid);
    store.customers = store.customers.filter((c) => c.uid !== cleanUid);
    appendActivityLog(String(res.locals.adminEmail), 'Removed Customer', cleanUid);
    commitAndBroadcast({});
    res.json({ok: true});
  });

  app.post('/api/admin/reviews/approve-all', requireAdminBearer, (_req, res) => {
    let count = 0;
    store.reviews = store.reviews.map((r) => {
      if (r.status === 'pending') {
        count += 1;
        return {...r, status: 'approved'};
      }
      return r;
    });
    appendActivityLog(String(res.locals.adminEmail), 'Approved All Pending Reviews', `${count} review(s) approved`);
    commitAndBroadcast({publicChange: true});
    res.json({approvedCount: count});
  });

  app.delete('/api/admin/reviews/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    store.reviews = store.reviews.filter((r) => r.id !== cleanId);
    appendActivityLog(String(res.locals.adminEmail), 'Deleted Review', cleanId);
    commitAndBroadcast({publicChange: true});
    res.json({ok: true});
  });

  app.post('/api/admin/subscribers', requireAdminBearer, (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const source = typeof req.body?.source === 'string' ? req.body.source.trim().slice(0, 60) : 'admin_manual';
    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Valid subscriber email is required.'});
      return;
    }
    if (store.subscribers.some((s) => s.email.toLowerCase() === email)) {
      res.status(409).json({error: 'Email is already subscribed.'});
      return;
    }
    const sub: NewsletterSubscriber = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email,
      source,
      createdAt: new Date().toISOString(),
    };
    store.subscribers = [sub, ...store.subscribers];
    appendActivityLog(String(res.locals.adminEmail), 'Added Subscriber', email);
    commitAndBroadcast({});
    res.status(201).json({subscriber: sub});
  });

  app.delete('/api/admin/subscribers/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    store.subscribers = store.subscribers.filter((s) => s.id !== cleanId);
    appendActivityLog(String(res.locals.adminEmail), 'Removed Subscriber', cleanId);
    commitAndBroadcast({});
    res.json({ok: true});
  });

  app.delete('/api/admin/logs', requireAdminBearer, (_req, res) => {
    store.activityLogs = [];
    appendActivityLog(String(res.locals.adminEmail), 'Cleared Activity Logs', 'Audit trail reset by administrator');
    commitAndBroadcast({});
    res.json({ok: true});
  });

  app.put('/api/admin/settings', requireAdminBearer, (req, res) => {
    const body = req.body as SiteSettings;
    if (!body?.brandName) {
      res.status(400).json({error: 'Brand name is required.'});
      return;
    }
    store.siteSettings = {...store.siteSettings, ...body, updatedAt: new Date().toISOString()};
    appendActivityLog(String(res.locals.adminEmail), 'Updated Site Settings', store.siteSettings.brandName);
    commitAndBroadcast({publicChange: true});
    res.json({siteSettings: store.siteSettings});
  });

  app.put('/api/admin/projects/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    if (!title) {
      res.status(400).json({error: 'Project title is required.'});
      return;
    }
    const allowedStatuses: ProjectStatus[] = ['planning', 'active', 'completed', 'paused'];
    const status: ProjectStatus = allowedStatuses.includes(body.status) ? body.status : 'planning';
    const progress = Math.max(0, Math.min(100, Math.round(Number(body.progress) || 0)));
    const existing = store.projects.find((p) => p.id === cleanId);
    const nextProject: AdminProject = {
      id: cleanId,
      title,
      category: typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 60) : 'General',
      status,
      progress,
      owner: typeof body.owner === 'string' && body.owner.trim() ? body.owner.trim().slice(0, 80) : 'Administrator',
      dueDate: typeof body.dueDate === 'string' ? body.dueDate.slice(0, 30) : '',
      summary: typeof body.summary === 'string' ? body.summary.trim().slice(0, 600) : '',
      budget: typeof body.budget === 'number' && !Number.isNaN(body.budget) ? Math.max(0, body.budget) : 0,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.projects = existing
      ? store.projects.map((p) => (p.id === cleanId ? nextProject : p))
      : [nextProject, ...store.projects];
    appendActivityLog(String(res.locals.adminEmail), 'Saved Project', nextProject.title);
    commitAndBroadcast({});
    res.json({project: nextProject});
  });

  app.delete('/api/admin/projects/:id', requireAdminBearer, (req, res) => {
    const cleanId = sanitizeId(req.params.id);
    store.projects = store.projects.filter((p) => p.id !== cleanId);
    appendActivityLog(String(res.locals.adminEmail), 'Deleted Project', cleanId);
    commitAndBroadcast({});
    res.json({ok: true});
  });

  app.put('/api/admin/profile', requireAdminBearer, (req, res) => {
    const body = req.body || {};
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 100) : '';
    if (!displayName) {
      res.status(400).json({error: 'Display name is required.'});
      return;
    }
    store.adminProfile = {
      ...store.adminProfile,
      email: String(res.locals.adminEmail),
      displayName,
      roleTitle: typeof body.roleTitle === 'string' && body.roleTitle.trim() ? body.roleTitle.trim().slice(0, 80) : store.adminProfile.roleTitle,
      phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : store.adminProfile.phone,
      bio: typeof body.bio === 'string' ? body.bio.trim().slice(0, 400) : store.adminProfile.bio,
    };
    appendActivityLog(String(res.locals.adminEmail), 'Updated Admin Profile', displayName);
    commitAndBroadcast({});
    res.json({profile: store.adminProfile});
  });

  app.post('/api/admin/password', requireAdminBearer, (req, res) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({error: 'New administrator password must be at least 8 characters.'});
      return;
    }
    if (process.env.ADMIN_PASSWORD?.trim()) {
      res.status(400).json({error: 'Password is managed via ADMIN_PASSWORD environment secret.'});
      return;
    }
    const check = verifyAdminCredentials(
      String(res.locals.adminEmail),
      currentPassword,
      process.env,
      store.adminPasswordRecord
    );
    if (!check.ok) {
      res.status(401).json({error: 'Current administrator password is incorrect.'});
      return;
    }
    store.adminPasswordRecord = hashCustomerPassword(newPassword);
    const currentToken = String(res.locals.adminToken || '');
    const currentHash = currentToken ? hashSessionToken(currentToken) : '';
    store.adminSessions = (store.adminSessions || []).filter((s) => s.tokenHash === currentHash);
    appendActivityLog(String(res.locals.adminEmail), 'Updated Admin Password', 'Administrator password rotated');
    commitAndBroadcast({});
    res.json({ok: true});
  });


  // Fallback for unknown /api routes
  app.use('/api', (_req, res) => {
    res.status(404).json({error: 'API route not found.'});
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const hasDistBuild = fs.existsSync(path.join(distDir, 'index.html'));
  const runningUnderTsx = process.execArgv.some((arg) => arg.includes('tsx'));
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (hasDistBuild && !runningUnderTsx && process.env.NODE_ENV !== 'development');

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-vite-hmr-websocket',
          enforce: 'post',
          transform(code, id) {
            if (id.replace(/\\/g, '/').endsWith('vite/dist/client/client.mjs')) {
              return code.replace(
                /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
              );
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kitchena server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Kitchena server:', err);
  process.exit(1);
});
