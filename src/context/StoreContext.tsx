import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../firebase';
import {
  INITIAL_SITE_SETTINGS,
  SEED_ARTICLES,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_RECIPES,
  SEED_REVIEWS,
} from '../data/seedData';
import type {
  ActivityLog,
  AdminProfile,
  AdminProject,
  Article,
  CartItem,
  Category,
  Coupon,
  CustomerUser,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  Product,
  Recipe,
  Review,
  ShippingAddress,
  SiteSettings,
} from '../types';
import {formatCurrency, sanitizeId, validateCouponForSubtotal} from '../utils/commerce';

const STORAGE_CART_KEY = 'kitchena_cart_v1';
const STORAGE_WISHLIST_KEY = 'kitchena_wishlist_v1';
const STORAGE_HISTORY_KEY = 'kitchena_search_history_v1';
const STORAGE_LOCAL_ORDERS_KEY = 'kitchena_local_orders_v1';
const STORAGE_ORDER_TOKENS_KEY = 'kitchena_order_tokens_v1';
const STORAGE_CUSTOMER_KEY = 'kitchena_customer_session_v1';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface PublicStoreSnapshot {
  products?: Product[];
  categories?: Category[];
  articles?: Article[];
  recipes?: Recipe[];
  reviews?: Review[];
  siteSettings?: SiteSettings;
  liveShoppers?: number;
  updatedAt?: string;
}

interface AdminStoreSnapshot extends PublicStoreSnapshot {
  coupons?: Coupon[];
  orders?: Order[];
  customers?: CustomerUser[];
  subscribers?: NewsletterSubscriber[];
  activityLogs?: ActivityLog[];
  projects?: AdminProject[];
  adminProfile?: AdminProfile;
}

interface StoreContextValue {
  authReady: boolean;
  adminChecking: boolean;
  initialLoading: boolean;
  catalogLoading: boolean;
  user: User | null;
  customerProfile: CustomerUser | null;
  activeCustomer: CustomerUser | null;
  isCustomerSignedIn: boolean;
  isAdmin: boolean;
  adminEmail: string | null;
  adminProfile: AdminProfile | null;
  liveShoppers: number;
  realtimeConnected: boolean;
  lastSyncedAt: string | null;
  products: Product[];
  categories: Category[];
  articles: Article[];
  recipes: Recipe[];
  reviews: Review[];
  orders: Order[];
  allCustomers: CustomerUser[];
  coupons: Coupon[];
  subscribers: NewsletterSubscriber[];
  activityLogs: ActivityLog[];
  projects: AdminProject[];
  siteSettings: SiteSettings;
  cart: CartItem[];
  cartSyncing: boolean;
  appliedCoupon: Coupon | null;
  wishlist: string[];
  searchHistory: string[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  // Unified & Customer Auth
  signInWithCredentials: (
    email: string,
    password: string,
    options?: {mode?: 'login' | 'register'; displayName?: string; rememberMe?: boolean}
  ) => Promise<{role: 'admin' | 'customer'; customer?: CustomerUser}>;
  signInWithGoogle: () => Promise<User>;
  signInEmail: (email: string, pass: string) => Promise<User>;
  registerEmail: (name: string, email: string, pass: string) => Promise<User>;
  resetPassword: (email: string) => Promise<void>;
  changeUserPassword: (newPassword: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  updateCustomerProfile: (patch: {displayName?: string; phone?: string; savedAddresses?: ShippingAddress[]}) => Promise<void>;
  // Strict Admin Auth
  adminSignIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  adminLogout: () => Promise<void>;
  requestAdminPasswordReset: (email: string) => Promise<string>;
  // Cart & Wishlist
  addToCart: (product: Product, color?: string, quantity?: number, openDrawer?: boolean) => Promise<void>;
  updateCartQty: (productId: string, color: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string, color: string) => Promise<void>;
  clearCart: () => Promise<void>;
  applyCouponCode: (code: string) => Promise<{valid: boolean; message: string}>;
  removeCoupon: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  recordSearchQuery: (q: string) => void;
  // Storefront actions
  placeOrder: (payload: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: ShippingAddress;
    deliveryMethod: 'standard' | 'express';
    paymentMethod: 'cod' | 'card_gateway' | 'bank_transfer';
    subtotal: number;
    discount: number;
    shippingCost: number;
    tax: number;
    total: number;
  }) => Promise<Order>;
  cancelCustomerOrder: (orderId: string) => Promise<void>;
  submitReview: (payload: {productId: string; authorName: string; rating: number; title: string; comment: string}) => Promise<void>;
  subscribeNewsletter: (email: string, source?: string) => Promise<void>;
  // Admin actions
  loadAdminCollections: () => Promise<void>;
  seedFirestoreCatalog: () => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  updateProductStock: (id: string, stock: number) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  saveCategory: (category: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  createManualOrder: (payload: {
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    shippingAddress?: Partial<ShippingAddress>;
    deliveryMethod?: 'standard' | 'express';
    paymentMethod?: 'cod' | 'card_gateway' | 'bank_transfer';
    status?: OrderStatus;
    trackingNumber?: string;
    items: {productId: string; quantity: number; color?: string}[];
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus, trackingNumber?: string) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
  saveCustomer: (customer: Partial<CustomerUser> & {uid: string; email: string; displayName: string}) => Promise<void>;
  updateCustomerStatus: (uid: string, status: 'active' | 'suspended') => Promise<void>;
  deleteCustomer: (uid: string) => Promise<void>;
  saveCoupon: (coupon: Coupon) => Promise<void>;
  deleteCoupon: (code: string) => Promise<void>;
  moderateReview: (reviewId: string, status: 'approved' | 'rejected') => Promise<void>;
  approveAllPendingReviews: () => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  addSubscriberAdmin: (email: string, source?: string) => Promise<void>;
  deleteSubscriberAdmin: (id: string) => Promise<void>;
  clearActivityLogs: () => Promise<void>;
  saveArticle: (article: Article) => Promise<void>;
  deleteArticle: (id: string) => Promise<void>;
  saveRecipe: (recipe: Recipe) => Promise<void>;
  deleteRecipe: (id: string) => Promise<void>;
  saveSiteSettings: (settings: SiteSettings) => Promise<void>;
  saveProject: (project: AdminProject) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  saveAdminProfile: (patch: {displayName: string; roleTitle?: string; phone?: string; bio?: string}) => Promise<void>;
  changeAdminPassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const useStore = (): StoreContextValue => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const StoreProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [authReady, setAuthReady] = useState(false);
  const [adminChecking, setAdminChecking] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [user, setUser] = useState<User | null>(null);
  const [customerSession, setCustomerSession] = useState<CustomerUser | null>(() =>
    readLocalJson<CustomerUser | null>(STORAGE_CUSTOMER_KEY, null)
  );
  const [customerProfile, setCustomerProfile] = useState<CustomerUser | null>(() =>
    readLocalJson<CustomerUser | null>(STORAGE_CUSTOMER_KEY, null)
  );

  const activeCustomer = useMemo<CustomerUser | null>(
    () => customerProfile || customerSession,
    [customerProfile, customerSession]
  );
  const isCustomerSignedIn = Boolean(user || customerSession);

  // Admin bearer token lives strictly in React memory (never persisted to storage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const isAdmin = Boolean(adminToken && adminEmail);

  const [liveShoppers, setLiveShoppers] = useState<number>(1);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [articles, setArticles] = useState<Article[]>(SEED_ARTICLES);
  const [recipes, setRecipes] = useState<Recipe[]>(SEED_RECIPES);
  const [reviews, setReviews] = useState<Review[]>(SEED_REVIEWS);
  const [orders, setOrders] = useState<Order[]>(() => readLocalJson<Order[]>(STORAGE_LOCAL_ORDERS_KEY, []));
  const [allCustomers, setAllCustomers] = useState<CustomerUser[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>(SEED_COUPONS);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(INITIAL_SITE_SETTINGS);

  const [cart, setCart] = useState<CartItem[]>(() => readLocalJson<CartItem[]>(STORAGE_CART_KEY, []));
  const [cartSyncing, setCartSyncing] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [wishlist, setWishlist] = useState<string[]>(() => readLocalJson<string[]>(STORAGE_WISHLIST_KEY, []));
  const [searchHistory, setSearchHistory] = useState<string[]>(() =>
    readLocalJson<string[]>(STORAGE_HISTORY_KEY, ['Dutch Oven', 'Olive Wood Spoons', 'Chef Knife'])
  );

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isAdminRef = useRef(isAdmin);
  isAdminRef.current = isAdmin;

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), {id, type, text}]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyPublicSnapshot = useCallback((snap: PublicStoreSnapshot) => {
    // When admin stream is active, admin snapshot manages full draft+published arrays
    if (!isAdminRef.current) {
      if (Array.isArray(snap.products)) setProducts(snap.products);
      if (Array.isArray(snap.categories)) setCategories(snap.categories);
      if (Array.isArray(snap.articles)) setArticles(snap.articles);
      if (Array.isArray(snap.recipes)) setRecipes(snap.recipes);
      if (Array.isArray(snap.reviews)) setReviews(snap.reviews);
    }
    if (snap.siteSettings) setSiteSettings(snap.siteSettings);
    if (typeof snap.liveShoppers === 'number') setLiveShoppers(snap.liveShoppers);
    if (snap.updatedAt) setLastSyncedAt(snap.updatedAt);
  }, []);

  const applyAdminSnapshot = useCallback((snap: AdminStoreSnapshot) => {
    if (Array.isArray(snap.products)) setProducts(snap.products);
    if (Array.isArray(snap.categories)) setCategories(snap.categories);
    if (Array.isArray(snap.articles)) setArticles(snap.articles);
    if (Array.isArray(snap.recipes)) setRecipes(snap.recipes);
    if (Array.isArray(snap.reviews)) setReviews(snap.reviews);
    if (Array.isArray(snap.coupons)) setCoupons(snap.coupons);
    if (Array.isArray(snap.orders)) setOrders(snap.orders);
    if (Array.isArray(snap.customers)) setAllCustomers(snap.customers);
    if (Array.isArray(snap.subscribers)) setSubscribers(snap.subscribers);
    if (Array.isArray(snap.activityLogs)) setActivityLogs(snap.activityLogs);
    if (Array.isArray(snap.projects)) setProjects(snap.projects);
    if (snap.adminProfile) setAdminProfile(snap.adminProfile);
    if (snap.siteSettings) setSiteSettings(snap.siteSettings);
    if (typeof snap.liveShoppers === 'number') setLiveShoppers(snap.liveShoppers);
    if (snap.updatedAt) setLastSyncedAt(snap.updatedAt);
  }, []);

  // Persist local fallbacks
  useEffect(() => {
    localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(STORAGE_WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(searchHistory));
  }, [searchHistory]);

  // Restore server-verified HttpOnly admin session across page refreshes
  useEffect(() => {
    let active = true;
    async function restoreAdminSession() {
      try {
        const res = await fetch('/api/admin/session', {
          credentials: 'include',
          headers: {'X-Requested-With': 'KitchenaAdmin'},
        });
        if (res.ok && active) {
          const data = await parseJsonSafe<{
            valid?: boolean;
            email?: string;
            token?: string;
            profile?: AdminProfile;
          }>(res);
          if (data?.valid && data.email && data.token) {
            setAdminToken(data.token);
            setAdminEmail(data.email);
            if (data.profile) setAdminProfile(data.profile);
            const bootRes = await fetch('/api/admin/bootstrap', {
              credentials: 'include',
              headers: {
                Authorization: `Bearer ${data.token}`,
                'X-Requested-With': 'KitchenaAdmin',
              },
            });
            if (bootRes.ok && active) {
              const snap = await parseJsonSafe<AdminStoreSnapshot>(bootRes);
              if (snap) applyAdminSnapshot(snap);
            }
          }
        }
      } catch {
        // Not signed in as admin
      } finally {
        if (active) setAdminChecking(false);
      }
    }
    void restoreAdminSession();
    return () => {
      active = false;
    };
  }, [applyAdminSnapshot]);

  // Public real-time SSE + initial bootstrap
  useEffect(() => {
    let active = true;
    let es: EventSource | null = null;

    async function initPublicRealtime() {
      void testConnection();
      try {
        const res = await fetch('/api/store/bootstrap');
        if (res.ok && active) {
          const data = (await res.json()) as PublicStoreSnapshot;
          applyPublicSnapshot(data);
        }
      } catch {
        // Fallback smoothly to curated starter catalog if offline
      } finally {
        if (active) {
          setCatalogLoading(false);
          setTimeout(() => {
            if (active) setInitialLoading(false);
          }, 120);
        }
      }

      if (typeof EventSource !== 'undefined' && active) {
        es = new EventSource('/api/stream');
        es.onopen = () => {
          if (active) setRealtimeConnected(true);
        };
        es.onerror = () => {
          if (active) setRealtimeConnected(false);
        };
        const onSnapshot = (event: MessageEvent) => {
          if (!active) return;
          try {
            const payload = JSON.parse(event.data) as PublicStoreSnapshot;
            applyPublicSnapshot(payload);
            setRealtimeConnected(true);
            setCatalogLoading(false);
            setInitialLoading(false);
          } catch {
            // ignore malformed frame
          }
        };
        es.addEventListener('snapshot', onSnapshot as EventListener);
        es.addEventListener('store_update', onSnapshot as EventListener);
      }
    }

    void initPublicRealtime();
    return () => {
      active = false;
      es?.close();
    };
  }, [applyPublicSnapshot]);

  // Authenticated Admin real-time SSE stream via fetch ReadableStream (Bearer header, no token in URL)
  useEffect(() => {
    if (!adminToken) return;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;

    const connectAdminStream = async () => {
      activeController = new AbortController();
      try {
        const res = await fetch('/api/admin/stream', {
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'X-Requested-With': 'KitchenaAdmin',
          },
          signal: activeController.signal,
        });

        if (res.status === 401) {
          if (!cancelled && !activeController.signal.aborted) {
            setAdminToken(null);
            setAdminEmail(null);
            setRealtimeConnected(false);
            pushToast('error', 'Admin session expired. Please sign in again.');
          }
          return;
        }

        if (!res.ok || !res.body) {
          throw new Error('Failed to open real-time admin stream.');
        }

        if (!cancelled) setRealtimeConnected(true);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const {done, value} = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, {stream: true});

          let splitIdx = buffer.indexOf('\n\n');
          while (splitIdx !== -1) {
            const rawBlock = buffer.slice(0, splitIdx);
            buffer = buffer.slice(splitIdx + 2);
            splitIdx = buffer.indexOf('\n\n');

            const lines = rawBlock.split('\n');
            let eventName = 'message';
            const dataLines: string[] = [];
            for (const line of lines) {
              if (line.startsWith(':')) continue;
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }
            if (dataLines.length === 0) continue;
            const rawData = dataLines.join('\n');
            try {
              const parsed = JSON.parse(rawData);
              if (eventName === 'admin_snapshot') {
                applyAdminSnapshot(parsed as AdminStoreSnapshot);
              } else if (eventName === 'presence') {
                if (typeof parsed.liveShoppers === 'number') setLiveShoppers(parsed.liveShoppers);
                if (parsed.updatedAt) setLastSyncedAt(parsed.updatedAt);
              } else if (eventName === 'admin_event') {
                if (parsed.title && parsed.detail) {
                  pushToast('info', `${parsed.title}: ${parsed.detail}`);
                }
              }
            } catch {
              // ignore unparseable event payload
            }
          }
        }
      } catch {
        // Reconnect below unless unmounted/logged out
      }

      if (!cancelled) {
        retryTimer = setTimeout(() => {
          void connectAdminStream();
        }, 2000);
      }
    };

    void connectAdminStream();
    return () => {
      cancelled = true;
      activeController?.abort();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [adminToken, applyAdminSnapshot, pushToast]);

  // Customer Firebase auth listener (strictly for customer shopping experience, NEVER grants admin access)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        const storedCustomer = readLocalJson<CustomerUser | null>(STORAGE_CUSTOMER_KEY, null);
        setCustomerProfile(storedCustomer || null);
        if (!isAdminRef.current) {
          setOrders(readLocalJson<Order[]>(STORAGE_LOCAL_ORDERS_KEY, []));
        }
        setAuthReady(true);
        return;
      }

      try {
        if (firebaseUser.emailVerified) {
          let activeProfile: CustomerUser = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || 'customer@kitchena.com',
            displayName: firebaseUser.displayName || 'Kitchena Member',
            phone: '',
            status: 'active',
            savedAddresses: [],
          };

          // Verify on server that this Firebase email is not the reserved administrator account
          const syncRes = await fetch('/api/customers/sync', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(activeProfile),
          }).catch(() => null);

          if (syncRes && syncRes.status === 403) {
            await signOut(auth).catch(() => undefined);
            setUser(null);
            setAuthReady(true);
            return;
          }

          setUser(firebaseUser);

          try {
            const userRef = doc(db, 'users', firebaseUser.uid);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
              activeProfile = userSnap.data() as CustomerUser;
            } else {
              await setDoc(userRef, {
                ...activeProfile,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // Firestore customer doc optional
          }

          setCustomerProfile(activeProfile);

          try {
            const [cartSnap, wishSnap, orderSnap] = await Promise.all([
              getDoc(doc(db, 'carts', firebaseUser.uid)),
              getDoc(doc(db, 'wishlists', firebaseUser.uid)),
              getDocs(
                query(
                  collection(db, 'orders'),
                  where('userId', '==', firebaseUser.uid),
                  orderBy('createdAt', 'desc'),
                  limit(25)
                )
              ),
            ]);

            if (cartSnap.exists()) {
              const remoteCart = cartSnap.data().items as CartItem[];
              if (remoteCart.length > 0) setCart(remoteCart);
            }
            if (wishSnap.exists()) {
              const remoteWish = wishSnap.data().productIds as string[];
              if (remoteWish.length > 0) setWishlist(remoteWish);
            }
            if (!isAdminRef.current) {
              const remoteOrders = orderSnap.docs.map((d) => d.data() as Order);
              const localOrders = readLocalJson<Order[]>(STORAGE_LOCAL_ORDERS_KEY, []);
              const mergedMap = new Map<string, Order>();
              [...remoteOrders, ...localOrders].forEach((o) => mergedMap.set(o.id, o));
              setOrders(Array.from(mergedMap.values()));
            }
          } catch {
            // ignore optional Firestore read failures
          }
        }
      } catch (err) {
        console.error('Auth state sync error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const syncCartRemote = async (nextCart: CartItem[], couponCode?: string | null) => {
    if (!user || !user.emailVerified) return;
    setCartSyncing(true);
    try {
      await setDoc(doc(db, 'carts', user.uid), {
        userId: user.uid,
        items: nextCart,
        couponCode: couponCode ?? appliedCoupon?.code ?? null,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `carts/${user.uid}`);
    } finally {
      setCartSyncing(false);
    }
  };

  const syncWishlistRemote = async (nextWish: string[]) => {
    if (!user || !user.emailVerified) return;
    try {
      await setDoc(doc(db, 'wishlists', user.uid), {
        userId: user.uid,
        productIds: nextWish,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `wishlists/${user.uid}`);
    }
  };

  const signInWithCredentials: StoreContextValue['signInWithCredentials'] = async (email, password, options) => {
    const cleanEmail = email.trim().toLowerCase();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {'Content-Type': 'application/json', 'X-Requested-With': 'KitchenaAdmin'},
      body: JSON.stringify({
        email: cleanEmail,
        password,
        mode: options?.mode || 'login',
        displayName: options?.displayName?.trim() || undefined,
        rememberMe: Boolean(options?.rememberMe),
      }),
    });
    const data = await parseJsonSafe<{
      role?: 'admin' | 'customer';
      token?: string;
      email?: string;
      profile?: AdminProfile;
      customer?: CustomerUser;
      error?: string;
    }>(res);

    if (!data) {
      throw new Error('Unable to reach the authentication server. Please refresh and try again.');
    }

    if (!res.ok) {
      throw new Error(data.error || 'Invalid email or password.');
    }

    if (data.role === 'admin' && data.token && data.email) {
      setCustomerSession(null);
      setCustomerProfile(null);
      localStorage.removeItem(STORAGE_CUSTOMER_KEY);
      if (auth.currentUser) {
        void signOut(auth).catch(() => undefined);
      }

      setAdminToken(data.token);
      setAdminEmail(data.email);
      if (data.profile) setAdminProfile(data.profile);
      try {
        const bootRes = await fetch('/api/admin/bootstrap', {
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${data.token}`,
            'X-Requested-With': 'KitchenaAdmin',
          },
        });
        if (bootRes.ok) {
          const snap = await parseJsonSafe<AdminStoreSnapshot>(bootRes);
          if (snap) applyAdminSnapshot(snap);
        }
      } catch {
        // Real-time stream will hydrate immediately after redirect
      }
      pushToast('success', 'Signed in to Kitchena Admin Portal.');
      return {role: 'admin'};
    }

    if (data.role === 'customer' && data.customer) {
      if (adminToken) {
        const tok = adminToken;
        setAdminToken(null);
        setAdminEmail(null);
        setAdminProfile(null);
        void fetch('/api/admin/logout', {
          method: 'POST',
          credentials: 'include',
          headers: {Authorization: `Bearer ${tok}`, 'X-Requested-With': 'KitchenaAdmin'},
        }).catch(() => undefined);
      }
      setCustomerSession(data.customer);
      setCustomerProfile(data.customer);
      localStorage.setItem(STORAGE_CUSTOMER_KEY, JSON.stringify(data.customer));
      pushToast('success', `Welcome, ${data.customer.displayName}!`);
      return {role: 'customer', customer: data.customer};
    }

    throw new Error('Unexpected authentication response.');
  };

  const signInWithGoogle = async () => {
    const res = await signInWithPopup(auth, googleProvider);
    const checkRes = await fetch('/api/customers/sync', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        uid: res.user.uid,
        email: res.user.email || '',
        displayName: res.user.displayName || 'Kitchena Member',
      }),
    }).catch(() => null);

    if (checkRes && checkRes.status === 403) {
      await signOut(auth);
      throw new Error('Administrator email detected. Please sign in at /admin with your administrator password.');
    }
    if (adminToken) {
      const tok = adminToken;
      setAdminToken(null);
      setAdminEmail(null);
      setAdminProfile(null);
      void fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {Authorization: `Bearer ${tok}`, 'X-Requested-With': 'KitchenaAdmin'},
      }).catch(() => undefined);
    }
    pushToast('success', `Welcome back, ${res.user.displayName || 'Chef'}!`);
    return res.user;
  };

  const signInEmail = async (email: string, pass: string) => {
    const res = await signInWithEmailAndPassword(auth, email, pass);
    pushToast('success', 'Signed in successfully.');
    return res.user;
  };

  const registerEmail = async (name: string, email: string, pass: string) => {
    const res = await createUserWithEmailAndPassword(auth, email, pass);
    if (name.trim()) {
      await updateProfile(res.user, {displayName: name.trim()});
    }
    pushToast('success', 'Account created!');
    return res.user;
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
    pushToast('success', 'Password reset instructions sent to your email.');
  };

  const changeUserPassword = async (newPassword: string) => {
    if (!auth.currentUser && !activeCustomer) {
      throw new Error('Not signed in.');
    }
    if (auth.currentUser) {
      await updatePassword(auth.currentUser, newPassword);
    }
    if (activeCustomer?.email) {
      const res = await fetch('/api/customers/password', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: activeCustomer.email, newPassword}),
      });
      if (!res.ok) {
        const data = await parseJsonSafe<{error?: string}>(res);
        throw new Error(data?.error || 'Could not update password.');
      }
    }
    pushToast('success', 'Password updated.');
  };

  const logoutUser = async () => {
    setCustomerSession(null);
    setCustomerProfile(null);
    localStorage.removeItem(STORAGE_CUSTOMER_KEY);
    if (auth.currentUser) {
      await signOut(auth);
    }
    pushToast('info', 'Signed out.');
  };

  const updateCustomerProfile = async (patch: {displayName?: string; phone?: string; savedAddresses?: ShippingAddress[]}) => {
    if (!user && !activeCustomer) throw new Error('Please sign in first.');
    const next: CustomerUser = {
      uid: user?.uid || activeCustomer?.uid || `cust-${Date.now()}`,
      email: activeCustomer?.email || user?.email || '',
      displayName: patch.displayName ?? activeCustomer?.displayName ?? user?.displayName ?? 'Customer',
      phone: patch.phone ?? activeCustomer?.phone ?? '',
      status: activeCustomer?.status ?? 'active',
      savedAddresses: patch.savedAddresses ?? activeCustomer?.savedAddresses ?? [],
    };
    setCustomerProfile(next);
    if (customerSession) {
      setCustomerSession(next);
      localStorage.setItem(STORAGE_CUSTOMER_KEY, JSON.stringify(next));
    }
    void fetch('/api/customers/sync', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(next),
    }).catch(() => undefined);

    if (user?.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: next.displayName,
          phone: next.phone || '',
          savedAddresses: next.savedAddresses || [],
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
    pushToast('success', 'Profile saved.');
  };

  // --- Strict Admin Authentication ---
  const adminSignIn = async (email: string, password: string, rememberMe = false) => {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'include',
      headers: {'Content-Type': 'application/json', 'X-Requested-With': 'KitchenaAdmin'},
      body: JSON.stringify({email: email.trim(), password, rememberMe}),
    });
    const data = await parseJsonSafe<{
      token?: string;
      email?: string;
      profile?: AdminProfile;
      error?: string;
    }>(res);
    if (!data) {
      throw new Error('Unable to reach the authentication server. Please refresh and try again.');
    }
    if (!res.ok || !data.token || !data.email) {
      throw new Error(data.error || 'Invalid administrator email or password.');
    }
    setCustomerSession(null);
    setCustomerProfile(null);
    localStorage.removeItem(STORAGE_CUSTOMER_KEY);
    if (auth.currentUser) {
      void signOut(auth).catch(() => undefined);
    }

    setAdminToken(data.token);
    setAdminEmail(data.email);
    if (data.profile) setAdminProfile(data.profile);

    // Immediately hydrate full real-time admin snapshot without failing a verified login on transient blip
    try {
      const bootRes = await fetch('/api/admin/bootstrap', {
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${data.token}`,
          'X-Requested-With': 'KitchenaAdmin',
        },
      });
      if (bootRes.ok) {
        const snap = await parseJsonSafe<AdminStoreSnapshot>(bootRes);
        if (snap) applyAdminSnapshot(snap);
      }
    } catch {
      // Real-time stream will hydrate immediately after redirect
    }
    pushToast('success', 'Signed in to Kitchena Administrator Portal.');
  };

  const requestAdminPasswordReset = async (email: string): Promise<string> => {
    const res = await fetch('/api/admin/forgot-password', {
      method: 'POST',
      credentials: 'include',
      headers: {'Content-Type': 'application/json', 'X-Requested-With': 'KitchenaAdmin'},
      body: JSON.stringify({email: email.trim()}),
    });
    const data = await parseJsonSafe<{message?: string; error?: string}>(res);
    if (!res.ok) {
      throw new Error(data?.error || 'Unable to process recovery request.');
    }
    return data?.message || 'Recovery guidance recorded.';
  };

  const adminLogout = async () => {
    const token = adminToken;
    setAdminToken(null);
    setAdminEmail(null);
    setAdminProfile(null);
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...(token ? {Authorization: `Bearer ${token}`} : {}),
          'X-Requested-With': 'KitchenaAdmin',
        },
      });
    } catch {
      // ignore network failure on logout
    }
    try {
      const res = await fetch('/api/store/bootstrap');
      if (res.ok) {
        const pub = (await res.json()) as PublicStoreSnapshot;
        isAdminRef.current = false;
        applyPublicSnapshot(pub);
      }
    } catch {
      // ignore
    }
    setOrders(readLocalJson<Order[]>(STORAGE_LOCAL_ORDERS_KEY, []));
    pushToast('info', 'Signed out of Administrator Portal.');
  };

  const adminFetch = useCallback(
    async <T,>(url: string, init: RequestInit = {}): Promise<T> => {
      if (!adminToken) {
        throw new Error('Administrator authentication required.');
      }
      const res = await fetch(url, {
        ...init,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'KitchenaAdmin',
          ...(init.headers || {}),
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAdminEmail(null);
        setAdminProfile(null);
        throw new Error('Admin session expired. Please sign in again.');
      }
      const data = await parseJsonSafe<T & {error?: string}>(res);
      if (!res.ok) {
        throw new Error(data?.error || 'Admin request failed.');
      }
      if (data === null) {
        throw new Error('Unexpected response from server. Please refresh and try again.');
      }
      return data;
    },
    [adminToken]
  );

  // --- Cart & Wishlist ---
  const addToCart = async (product: Product, color?: string, quantity = 1, openDrawer = true) => {
    if (product.stock <= 0) {
      pushToast('error', 'This item is currently out of stock.');
      return;
    }
    const chosenColor = color || product.colors[0] || 'Standard';
    const unitPrice = product.salePrice && product.salePrice < product.price ? product.salePrice : product.price;
    const existingIdx = cart.findIndex((c) => c.productId === product.id && c.color === chosenColor);
    const nextCart = [...cart];
    if (existingIdx >= 0) {
      nextCart[existingIdx] = {
        ...nextCart[existingIdx],
        quantity: Math.min(product.stock, nextCart[existingIdx].quantity + quantity),
      };
    } else {
      nextCart.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        imageUrl: product.images[0] || '',
        color: chosenColor,
        price: unitPrice,
        quantity: Math.min(product.stock, quantity),
      });
    }
    setCart(nextCart);
    if (openDrawer) setIsCartOpen(true);
    pushToast('success', `Added ${product.name} to cart.`);
    if (user?.emailVerified) {
      void syncCartRemote(nextCart).catch(console.error);
    }
  };

  const updateCartQty = async (productId: string, color: string, quantity: number) => {
    const nextCart =
      quantity <= 0
        ? cart.filter((c) => !(c.productId === productId && c.color === color))
        : cart.map((c) => (c.productId === productId && c.color === color ? {...c, quantity} : c));
    setCart(nextCart);
    if (user?.emailVerified) {
      void syncCartRemote(nextCart).catch(console.error);
    }
  };

  const removeFromCart = async (productId: string, color: string) => {
    const nextCart = cart.filter((c) => !(c.productId === productId && c.color === color));
    setCart(nextCart);
    if (user?.emailVerified) {
      void syncCartRemote(nextCart).catch(console.error);
    }
  };

  const clearCart = async () => {
    setCart([]);
    setAppliedCoupon(null);
    if (user?.emailVerified) {
      void syncCartRemote([], null).catch(console.error);
    }
  };

  const applyCouponCode = async (rawCode: string): Promise<{valid: boolean; message: string}> => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return {valid: false, message: 'Enter a coupon code.'};
    const subtotal = cart.reduce((s, item) => s + item.price * item.quantity, 0);

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code, subtotal}),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          valid: boolean;
          reason?: string;
          discount: number;
          coupon: Coupon | null;
        };
        if (data.valid && data.coupon) {
          setAppliedCoupon(data.coupon);
          pushToast('success', `Coupon ${data.coupon.code} applied!`);
          return {valid: true, message: `Saved ${formatCurrency(data.discount, siteSettings.currencySymbol)} with ${data.coupon.code}`};
        }
        return {valid: false, message: data.reason || 'Invalid coupon code.'};
      }
    } catch {
      // Fallback to local/Firestore validation if offline
    }

    let matched: Coupon | undefined = coupons.find((c) => c.code.toUpperCase() === code);
    if (!matched) {
      try {
        const snap = await getDoc(doc(db, 'coupons', sanitizeId(code)));
        if (snap.exists()) matched = snap.data() as Coupon;
      } catch {
        // ignore
      }
    }
    const result = validateCouponForSubtotal(matched, subtotal);
    if (!result.valid || !matched) {
      return {valid: false, message: result.reason || 'Invalid coupon code.'};
    }
    setAppliedCoupon(matched);
    pushToast('success', `Coupon ${matched.code} applied!`);
    return {valid: true, message: `Saved ${formatCurrency(result.discount, siteSettings.currencySymbol)} with ${matched.code}`};
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  const toggleWishlist = async (productId: string) => {
    const exists = wishlist.includes(productId);
    const next = exists ? wishlist.filter((id) => id !== productId) : [...wishlist, productId];
    setWishlist(next);
    pushToast('info', exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
    if (user?.emailVerified) {
      void syncWishlistRemote(next).catch(console.error);
    }
  };

  const recordSearchQuery = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setSearchHistory((prev) => [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 6));
  };

  // --- Storefront Actions ---
  const placeOrder: StoreContextValue['placeOrder'] = async (payload) => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        userId: user?.uid || activeCustomer?.uid || 'guest-shopper',
        customerName: payload.customerName,
        customerEmail: payload.customerEmail,
        customerPhone: payload.customerPhone,
        shippingAddress: payload.shippingAddress,
        deliveryMethod: payload.deliveryMethod,
        paymentMethod: payload.paymentMethod,
        items: cart,
        couponCode: appliedCoupon?.code || null,
      }),
    });

    const data = (await res.json()) as {order?: Order; orderAccessToken?: string; error?: string};
    if (!res.ok || !data.order) {
      throw new Error(data.error || 'Unable to place order.');
    }
    const createdOrder = data.order;

    if (data.orderAccessToken) {
      const tokenMap = readLocalJson<Record<string, string>>(STORAGE_ORDER_TOKENS_KEY, {});
      tokenMap[createdOrder.id] = data.orderAccessToken;
      localStorage.setItem(STORAGE_ORDER_TOKENS_KEY, JSON.stringify(tokenMap));
    }

    if (user && user.emailVerified) {
      try {
        await setDoc(doc(db, 'orders', createdOrder.id), {
          ...createdOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Real-time server already recorded the order
      }
    }

    setOrders((prev) => {
      const next = [createdOrder, ...prev.filter((o) => o.id !== createdOrder.id)];
      localStorage.setItem(STORAGE_LOCAL_ORDERS_KEY, JSON.stringify(next.slice(0, 30)));
      return next;
    });
    await clearCart();
    pushToast('success', `Order ${createdOrder.orderNumber} placed!`);
    return createdOrder;
  };

  const cancelCustomerOrder = async (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.status !== 'pending') {
      pushToast('error', 'Only pending orders can be cancelled.');
      return;
    }

    const tokenMap = readLocalJson<Record<string, string>>(STORAGE_ORDER_TOKENS_KEY, {});
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(adminToken ? {Authorization: `Bearer ${adminToken}`} : {}),
      },
      body: JSON.stringify({
        userId: user?.uid || activeCustomer?.uid || 'guest-shopper',
        orderAccessToken: tokenMap[orderId] || '',
      }),
    });
    if (!res.ok) {
      const errData = (await res.json()) as {error?: string};
      pushToast('error', errData.error || 'Could not cancel order.');
      return;
    }

    if (user?.emailVerified && target.userId === user.uid) {
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // server updated authoritatively
      }
    }
    setOrders((prev) => {
      const next = prev.map((o) => (o.id === orderId ? {...o, status: 'cancelled' as OrderStatus} : o));
      localStorage.setItem(STORAGE_LOCAL_ORDERS_KEY, JSON.stringify(next));
      return next;
    });
    pushToast('info', `Order ${target.orderNumber} cancelled.`);
  };

  const submitReview: StoreContextValue['submitReview'] = async (payload) => {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        productId: payload.productId,
        userId: user?.uid || 'guest-reviewer',
        authorName: payload.authorName,
        rating: payload.rating,
        title: payload.title,
        comment: payload.comment,
      }),
    });
    const data = (await res.json()) as {review?: Review; error?: string};
    if (!res.ok || !data.review) {
      pushToast('error', data.error || 'Unable to submit review.');
      return;
    }
    if (user?.emailVerified) {
      try {
        await setDoc(doc(db, 'reviews', data.review.id), {
          ...data.review,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // non-blocking Firestore mirror
      }
    }
    pushToast('success', 'Thank you! Your review has been sent for live moderation.');
  };

  const subscribeNewsletter = async (email: string, source = 'community_banner') => {
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({email: email.trim().toLowerCase(), source}),
    });
    const data = (await res.json()) as {subscriber?: NewsletterSubscriber; error?: string};
    if (!res.ok) {
      pushToast('error', data.error || 'Could not subscribe.');
      return;
    }
    if (data.subscriber) {
      setSubscribers((prev) =>
        prev.some((s) => s.email === data.subscriber!.email) ? prev : [data.subscriber!, ...prev]
      );
    }
    pushToast('success', 'Welcome to the Kitchena community!');
  };

  // --- Admin Operations (Strictly via Authenticated Server API + Real-Time Broadcast) ---
  const loadAdminCollections = async () => {
    if (!adminToken) return;
    const snap = await adminFetch<AdminStoreSnapshot>('/api/admin/bootstrap');
    applyAdminSnapshot(snap);
  };

  const seedFirestoreCatalog = async () => {
    const snap = await adminFetch<AdminStoreSnapshot>('/api/admin/seed', {method: 'POST'});
    applyAdminSnapshot(snap);
    pushToast('success', 'Starter catalog reset & synchronized live.');
  };

  const saveProduct = async (product: Product) => {
    const cleanId = sanitizeId(product.id);
    const {product: saved} = await adminFetch<{product: Product}>(`/api/admin/products/${encodeURIComponent(cleanId)}`, {
      method: 'PUT',
      body: JSON.stringify({...product, id: cleanId}),
    });
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === cleanId);
      return exists ? prev.map((p) => (p.id === cleanId ? saved : p)) : [saved, ...prev];
    });
    pushToast('success', `Saved "${saved.name}".`);
  };

  const deleteProduct = async (id: string) => {
    await adminFetch(`/api/admin/products/${encodeURIComponent(id)}`, {method: 'DELETE'});
    setProducts((prev) => prev.filter((p) => p.id !== id));
    pushToast('info', 'Product deleted.');
  };

  const updateProductStock = async (id: string, stock: number) => {
    const {product: updated} = await adminFetch<{product: Product}>(
      `/api/admin/products/${encodeURIComponent(id)}/stock`,
      {
        method: 'PATCH',
        body: JSON.stringify({stock}),
      }
    );
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    pushToast('success', `${updated.name} stock updated to ${updated.stock}.`);
  };

  const saveCategory = async (category: Category) => {
    const cleanId = sanitizeId(category.id);
    const {category: saved} = await adminFetch<{category: Category}>(
      `/api/admin/categories/${encodeURIComponent(cleanId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({...category, id: cleanId}),
      }
    );
    setCategories((prev) => {
      const exists = prev.some((c) => c.id === cleanId);
      return exists ? prev.map((c) => (c.id === cleanId ? saved : c)) : [...prev, saved];
    });
    pushToast('success', `Category "${saved.name}" saved.`);
  };

  const deleteCategory = async (id: string) => {
    await adminFetch(`/api/admin/categories/${encodeURIComponent(id)}`, {method: 'DELETE'});
    setCategories((prev) => prev.filter((c) => c.id !== id));
    pushToast('info', 'Category removed.');
  };

  const createManualOrder: StoreContextValue['createManualOrder'] = async (payload) => {
    const {order: created} = await adminFetch<{order: Order}>('/api/admin/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setOrders((prev) =>
      prev.some((o) => o.id === created.id)
        ? prev.map((o) => (o.id === created.id ? created : o))
        : [created, ...prev]
    );
    pushToast('success', `Order ${created.orderNumber} created.`);
    return created;
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus, trackingNumber?: string) => {
    const {order: updated} = await adminFetch<{order: Order}>(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      body: JSON.stringify({status, trackingNumber}),
    });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    pushToast('success', `Order marked as ${status}.`);
  };

  const deleteOrder = async (orderId: string) => {
    await adminFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {method: 'DELETE'});
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    pushToast('info', 'Order deleted.');
  };

  const saveCustomer: StoreContextValue['saveCustomer'] = async (customer) => {
    const cleanUid = sanitizeId(customer.uid);
    const {customer: saved} = await adminFetch<{customer: CustomerUser}>(
      `/api/admin/customers/${encodeURIComponent(cleanUid)}`,
      {
        method: 'PUT',
        body: JSON.stringify({...customer, uid: cleanUid}),
      }
    );
    setAllCustomers((prev) => {
      const exists = prev.some((c) => c.uid === cleanUid);
      return exists ? prev.map((c) => (c.uid === cleanUid ? saved : c)) : [saved, ...prev];
    });
    pushToast('success', `Customer "${saved.displayName}" saved.`);
  };

  const updateCustomerStatus = async (uid: string, status: 'active' | 'suspended') => {
    await adminFetch(`/api/admin/customers/${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      body: JSON.stringify({status}),
    });
    setAllCustomers((prev) => prev.map((c) => (c.uid === uid ? {...c, status} : c)));
    pushToast('success', `Customer marked ${status}.`);
  };

  const deleteCustomer = async (uid: string) => {
    await adminFetch(`/api/admin/customers/${encodeURIComponent(uid)}`, {method: 'DELETE'});
    setAllCustomers((prev) => prev.filter((c) => c.uid !== uid));
    pushToast('info', 'Customer removed.');
  };

  const saveCoupon = async (coupon: Coupon) => {
    const cleanCode = sanitizeId(coupon.code.toUpperCase());
    const {coupon: saved} = await adminFetch<{coupon: Coupon}>(`/api/admin/coupons/${encodeURIComponent(cleanCode)}`, {
      method: 'PUT',
      body: JSON.stringify({...coupon, code: cleanCode}),
    });
    setCoupons((prev) => {
      const exists = prev.some((c) => c.code === cleanCode);
      return exists ? prev.map((c) => (c.code === cleanCode ? saved : c)) : [saved, ...prev];
    });
    pushToast('success', `Coupon ${cleanCode} saved.`);
  };

  const deleteCoupon = async (code: string) => {
    await adminFetch(`/api/admin/coupons/${encodeURIComponent(code)}`, {method: 'DELETE'});
    setCoupons((prev) => prev.filter((c) => c.code !== code));
    pushToast('info', `Coupon ${code} removed.`);
  };

  const moderateReview = async (reviewId: string, status: 'approved' | 'rejected') => {
    await adminFetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'PATCH',
      body: JSON.stringify({status}),
    });
    setReviews((prev) => prev.map((r) => (r.id === reviewId ? {...r, status} : r)));
    pushToast('success', `Review ${status}.`);
  };

  const approveAllPendingReviews = async () => {
    const {approvedCount} = await adminFetch<{approvedCount: number}>('/api/admin/reviews/approve-all', {
      method: 'POST',
    });
    setReviews((prev) => prev.map((r) => (r.status === 'pending' ? {...r, status: 'approved'} : r)));
    pushToast('success', `Approved ${approvedCount} pending review(s).`);
  };

  const deleteReview = async (reviewId: string) => {
    await adminFetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {method: 'DELETE'});
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    pushToast('info', 'Review deleted.');
  };

  const addSubscriberAdmin = async (email: string, source = 'admin_manual') => {
    const {subscriber} = await adminFetch<{subscriber: NewsletterSubscriber}>('/api/admin/subscribers', {
      method: 'POST',
      body: JSON.stringify({email, source}),
    });
    setSubscribers((prev) =>
      prev.some((s) => s.id === subscriber.id || s.email.toLowerCase() === subscriber.email.toLowerCase())
        ? prev.map((s) => (s.id === subscriber.id ? subscriber : s))
        : [subscriber, ...prev]
    );
    pushToast('success', `Added subscriber ${subscriber.email}.`);
  };

  const deleteSubscriberAdmin = async (id: string) => {
    await adminFetch(`/api/admin/subscribers/${encodeURIComponent(id)}`, {method: 'DELETE'});
    setSubscribers((prev) => prev.filter((s) => s.id !== id));
    pushToast('info', 'Subscriber removed.');
  };

  const clearActivityLogs = async () => {
    await adminFetch('/api/admin/logs', {method: 'DELETE'});
    pushToast('info', 'Activity log cleared.');
  };

  const saveArticle = async (article: Article) => {
    const cleanId = sanitizeId(article.id);
    const {article: saved} = await adminFetch<{article: Article}>(`/api/admin/articles/${encodeURIComponent(cleanId)}`, {
      method: 'PUT',
      body: JSON.stringify({...article, id: cleanId}),
    });
    setArticles((prev) => {
      const exists = prev.some((a) => a.id === cleanId);
      return exists ? prev.map((a) => (a.id === cleanId ? saved : a)) : [saved, ...prev];
    });
    pushToast('success', `Article "${saved.title}" saved.`);
  };

  const deleteArticle = async (id: string) => {
    await adminFetch(`/api/admin/articles/${encodeURIComponent(id)}`, {method: 'DELETE'});
    setArticles((prev) => prev.filter((a) => a.id !== id));
    pushToast('info', 'Article deleted.');
  };

  const saveRecipe = async (recipe: Recipe) => {
    const cleanId = sanitizeId(recipe.id);
    const {recipe: saved} = await adminFetch<{recipe: Recipe}>(`/api/admin/recipes/${encodeURIComponent(cleanId)}`, {
      method: 'PUT',
      body: JSON.stringify({...recipe, id: cleanId}),
    });
    setRecipes((prev) => {
      const exists = prev.some((r) => r.id === cleanId);
      return exists ? prev.map((r) => (r.id === cleanId ? saved : r)) : [saved, ...prev];
    });
    pushToast('success', `Recipe "${saved.title}" saved.`);
  };

  const deleteRecipe = async (id: string) => {
    await adminFetch(`/api/admin/recipes/${encodeURIComponent(id)}`, {method: 'DELETE'});
    setRecipes((prev) => prev.filter((r) => r.id !== id));
    pushToast('info', 'Recipe deleted.');
  };

  const saveSiteSettings = async (settings: SiteSettings) => {
    const {siteSettings: saved} = await adminFetch<{siteSettings: SiteSettings}>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    setSiteSettings(saved);
    pushToast('success', 'Storefront settings updated live.');
  };

  const saveProject = async (project: AdminProject) => {
    const cleanId = sanitizeId(project.id);
    const {project: saved} = await adminFetch<{project: AdminProject}>(`/api/admin/projects/${encodeURIComponent(cleanId)}`, {
      method: 'PUT',
      body: JSON.stringify({...project, id: cleanId}),
    });
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === cleanId);
      return exists ? prev.map((p) => (p.id === cleanId ? saved : p)) : [saved, ...prev];
    });
    pushToast('success', `Project "${saved.title}" saved.`);
  };

  const deleteProject = async (id: string) => {
    await adminFetch(`/api/admin/projects/${encodeURIComponent(id)}`, {method: 'DELETE'});
    setProjects((prev) => prev.filter((p) => p.id !== id));
    pushToast('info', 'Project deleted.');
  };

  const saveAdminProfile: StoreContextValue['saveAdminProfile'] = async (patch) => {
    const {profile} = await adminFetch<{profile: AdminProfile}>('/api/admin/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    setAdminProfile(profile);
    pushToast('success', 'Administrator profile updated.');
  };

  const changeAdminPassword = async (currentPassword: string, newPassword: string) => {
    await adminFetch('/api/admin/password', {
      method: 'POST',
      body: JSON.stringify({currentPassword, newPassword}),
    });
    pushToast('success', 'Administrator password updated.');
  };

  const value = useMemo<StoreContextValue>(
    () => ({
      authReady,
      adminChecking,
      initialLoading,
      catalogLoading,
      user,
      customerProfile,
      activeCustomer,
      isCustomerSignedIn,
      isAdmin,
      adminEmail,
      adminProfile,
      liveShoppers,
      realtimeConnected,
      lastSyncedAt,
      products,
      categories,
      articles,
      recipes,
      reviews,
      orders,
      allCustomers,
      coupons,
      subscribers,
      activityLogs,
      projects,
      siteSettings,
      cart,
      cartSyncing,
      appliedCoupon,
      wishlist,
      searchHistory,
      isCartOpen,
      setIsCartOpen,
      isSearchOpen,
      setIsSearchOpen,
      toasts,
      pushToast,
      dismissToast,
      signInWithCredentials,
      signInWithGoogle,
      signInEmail,
      registerEmail,
      resetPassword,
      changeUserPassword,
      logoutUser,
      updateCustomerProfile,
      adminSignIn,
      adminLogout,
      requestAdminPasswordReset,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      applyCouponCode,
      removeCoupon,
      toggleWishlist,
      recordSearchQuery,
      placeOrder,
      cancelCustomerOrder,
      submitReview,
      subscribeNewsletter,
      loadAdminCollections,
      seedFirestoreCatalog,
      saveProduct,
      updateProductStock,
      deleteProduct,
      saveCategory,
      deleteCategory,
      createManualOrder,
      updateOrderStatus,
      deleteOrder,
      saveCustomer,
      updateCustomerStatus,
      deleteCustomer,
      saveCoupon,
      deleteCoupon,
      moderateReview,
      approveAllPendingReviews,
      deleteReview,
      addSubscriberAdmin,
      deleteSubscriberAdmin,
      clearActivityLogs,
      saveArticle,
      deleteArticle,
      saveRecipe,
      deleteRecipe,
      saveSiteSettings,
      saveProject,
      deleteProject,
      saveAdminProfile,
      changeAdminPassword,
    }),
    [
      authReady,
      adminChecking,
      initialLoading,
      catalogLoading,
      user,
      customerProfile,
      activeCustomer,
      isCustomerSignedIn,
      isAdmin,
      adminEmail,
      adminProfile,
      liveShoppers,
      realtimeConnected,
      lastSyncedAt,
      products,
      categories,
      articles,
      recipes,
      reviews,
      orders,
      allCustomers,
      coupons,
      subscribers,
      activityLogs,
      projects,
      siteSettings,
      cart,
      cartSyncing,
      appliedCoupon,
      wishlist,
      searchHistory,
      isCartOpen,
      isSearchOpen,
      toasts,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};
