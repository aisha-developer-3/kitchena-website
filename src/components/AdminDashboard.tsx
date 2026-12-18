import React, {useEffect, useMemo, useState} from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Check,
  CheckCheck,
  ChefHat,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  FolderTree,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquareQuote,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {IMAGES} from '../data/seedData';
import type {
  AdminProject,
  Article,
  ArticlePlacement,
  Category,
  Coupon,
  CustomerUser,
  Order,
  OrderStatus,
  Product,
  ProjectStatus,
  Recipe,
  SiteSettings,
} from '../types';
import {formatCurrency, getEffectivePrice, slugify} from '../utils/commerce';
import {AdminAuthGate} from './AdminAuthGate';
import {KitchenImage, Spinner} from './Loaders';
import {MobileResponsivePopup} from './MobileResponsivePopup';

type AdminTab =
  | 'dashboard'
  | 'projects'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'categories'
  | 'customers'
  | 'reviews'
  | 'coupons'
  | 'recipes'
  | 'articles'
  | 'newsletter'
  | 'logs'
  | 'analytics'
  | 'settings'
  | 'profile';

const VALID_ADMIN_TABS: AdminTab[] = [
  'dashboard',
  'projects',
  'orders',
  'products',
  'inventory',
  'categories',
  'customers',
  'reviews',
  'coupons',
  'recipes',
  'articles',
  'newsletter',
  'logs',
  'analytics',
  'settings',
  'profile',
];

function tabFromPath(path?: string): AdminTab {
  if (!path) return 'dashboard';
  const cleaned = path.replace(/^\/admin\/?/, '').split('/')[0].toLowerCase();
  if ((VALID_ADMIN_TABS as string[]).includes(cleaned)) {
    return cleaned as AdminTab;
  }
  return 'dashboard';
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminDashboard: React.FC<{currentPath?: string; onNavigate: (path: string) => void}> = ({
  currentPath,
  onNavigate,
}) => {
  const {
    isAdmin,
    adminEmail,
    adminProfile,
    liveShoppers,
    realtimeConnected,
    lastSyncedAt,
    products,
    categories,
    orders,
    allCustomers,
    reviews,
    coupons,
    recipes,
    articles,
    subscribers,
    activityLogs,
    projects,
    siteSettings,
    adminLogout,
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
    pushToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>(() => tabFromPath(currentPath));
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');
  const [productStockFilter, setProductStockFilter] = useState<'all' | 'in' | 'low' | 'out'>('all');
  const [productStatusFilter, setProductStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [inventoryFilter, setInventoryFilter] = useState<'all' | 'low' | 'out'>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [reviewStatusFilter, setReviewStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [couponStatusFilter, setCouponStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [articlePlacementFilter, setArticlePlacementFilter] = useState<'all' | ArticlePlacement>('all');
  const [projectStatusFilter, setProjectStatusFilter] = useState<'all' | ProjectStatus>('all');

  // Inline drafts
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});
  const [newSubscriberEmail, setNewSubscriberEmail] = useState('');

  // Modals
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<CustomerUser | null>(null);
  const [editingProject, setEditingProject] = useState<AdminProject | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [trackingDraft, setTrackingDraft] = useState('');

  // Admin Profile & Password State
  const [profileDisplayName, setProfileDisplayName] = useState(adminProfile?.displayName || 'Kitchena Administrator');
  const [profileRoleTitle, setProfileRoleTitle] = useState(adminProfile?.roleTitle || 'Store Administrator');
  const [profilePhone, setProfilePhone] = useState(adminProfile?.phone || '');
  const [profileBio, setProfileBio] = useState(adminProfile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPass, setCurrentPass] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [confirmAdminPass, setConfirmAdminPass] = useState('');
  const [showPassFields, setShowPassFields] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [passError, setPassError] = useState('');

  // Manual Order Modal State
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [manualOrderDraft, setManualOrderDraft] = useState<{
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    street: string;
    city: string;
    state: string;
    postalCode: string;
    deliveryMethod: 'standard' | 'express';
    paymentMethod: 'cod' | 'card_gateway' | 'bank_transfer';
    status: OrderStatus;
    productId: string;
    quantity: number;
  }>({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    deliveryMethod: 'standard',
    paymentMethod: 'card_gateway',
    status: 'confirmed',
    productId: products[0]?.id || '',
    quantity: 1,
  });

  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(siteSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsDraft(siteSettings);
  }, [siteSettings]);

  useEffect(() => {
    if (adminProfile) {
      setProfileDisplayName(adminProfile.displayName || 'Kitchena Administrator');
      setProfileRoleTitle(adminProfile.roleTitle || 'Store Administrator');
      setProfilePhone(adminProfile.phone || '');
      setProfileBio(adminProfile.bio || '');
    }
  }, [adminProfile]);

  useEffect(() => {
    if (currentPath) {
      setTab(tabFromPath(currentPath));
    }
  }, [currentPath]);

  const switchTab = (next: AdminTab) => {
    setTab(next);
    setSidebarOpen(false);
    onNavigate(`/admin/${next}`);
  };

  const handleLogout = async () => {
    await adminLogout();
    onNavigate('/admin');
  };

  useEffect(() => {
    if (isAdmin) {
      void loadAdminCollections().catch(console.error);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (selectedOrder) {
      const fresh = orders.find((o) => o.id === selectedOrder.id);
      if (fresh) setSelectedOrder(fresh);
    }
  }, [orders, selectedOrder?.id]);

  // Derived Real-Time KPIs
  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = activeOrders.reduce((sum, o) => sum + o.total, 0);
  const avgOrderValue = activeOrders.length > 0 ? totalRevenue / activeOrders.length : 0;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const deliveredOrdersCount = orders.filter((o) => o.status === 'delivered').length;
  const cancelledOrdersCount = orders.filter((o) => o.status === 'cancelled').length;
  const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= 5);
  const outOfStockProducts = products.filter((p) => p.stock === 0);
  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending').length;
  const totalInventoryUnits = products.reduce((sum, p) => sum + p.stock, 0);
  const totalInventoryValue = products.reduce((sum, p) => sum + getEffectivePrice(p) * p.stock, 0);

  const q = globalSearch.trim().toLowerCase();

  const filteredProducts = useMemo(
    () =>
      products.filter((p) => {
        if (productCategoryFilter !== 'All' && p.category !== productCategoryFilter) return false;
        if (productStockFilter === 'in' && p.stock <= 5) return false;
        if (productStockFilter === 'low' && (p.stock === 0 || p.stock > 5)) return false;
        if (productStockFilter === 'out' && p.stock !== 0) return false;
        if (productStatusFilter === 'published' && !p.published) return false;
        if (productStatusFilter === 'draft' && p.published) return false;
        if (q && !`${p.name} ${p.category} ${p.slug}`.toLowerCase().includes(q)) return false;
        return true;
      }),
    [products, productCategoryFilter, productStockFilter, productStatusFilter, q]
  );

  const filteredInventory = useMemo(
    () =>
      products.filter((p) => {
        if (inventoryFilter === 'low' && (p.stock === 0 || p.stock > 5)) return false;
        if (inventoryFilter === 'out' && p.stock !== 0) return false;
        if (q && !`${p.name} ${p.category}`.toLowerCase().includes(q)) return false;
        return true;
      }),
    [products, inventoryFilter, q]
  );

  const filteredCategories = useMemo(
    () => categories.filter((c) => !q || `${c.name} ${c.description}`.toLowerCase().includes(q)),
    [categories, q]
  );

  const filteredOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
        if (!q) return true;
        return `${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.trackingNumber || ''}`
          .toLowerCase()
          .includes(q);
      }),
    [orders, orderStatusFilter, q]
  );

  const filteredCustomers = useMemo(
    () =>
      allCustomers.filter((c) => {
        if (customerStatusFilter !== 'all' && c.status !== customerStatusFilter) return false;
        if (!q) return true;
        return `${c.displayName} ${c.email} ${c.phone || ''}`.toLowerCase().includes(q);
      }),
    [allCustomers, customerStatusFilter, q]
  );

  const filteredReviews = useMemo(
    () =>
      reviews.filter((r) => {
        if (reviewStatusFilter !== 'all' && r.status !== reviewStatusFilter) return false;
        if (!q) return true;
        return `${r.authorName} ${r.title || ''} ${r.comment}`.toLowerCase().includes(q);
      }),
    [reviews, reviewStatusFilter, q]
  );

  const filteredCoupons = useMemo(
    () =>
      coupons.filter((c) => {
        if (couponStatusFilter === 'active' && !c.active) return false;
        if (couponStatusFilter === 'disabled' && c.active) return false;
        if (!q) return true;
        return c.code.toLowerCase().includes(q);
      }),
    [coupons, couponStatusFilter, q]
  );

  const filteredRecipes = useMemo(
    () => recipes.filter((r) => !q || `${r.title} ${r.category}`.toLowerCase().includes(q)),
    [recipes, q]
  );

  const filteredArticles = useMemo(
    () =>
      articles.filter((a) => {
        if (articlePlacementFilter !== 'all' && a.placement !== articlePlacementFilter) return false;
        if (!q) return true;
        return `${a.title} ${a.category} ${a.author}`.toLowerCase().includes(q);
      }),
    [articles, articlePlacementFilter, q]
  );

  const filteredSubscribers = useMemo(
    () => subscribers.filter((s) => !q || `${s.email} ${s.source}`.toLowerCase().includes(q)),
    [subscribers, q]
  );

  const filteredLogs = useMemo(
    () => activityLogs.filter((l) => !q || `${l.action} ${l.detail} ${l.actorEmail}`.toLowerCase().includes(q)),
    [activityLogs, q]
  );

  const filteredProjects = useMemo(
    () =>
      projects.filter((pr) => {
        if (projectStatusFilter !== 'all' && pr.status !== projectStatusFilter) return false;
        if (!q) return true;
        return `${pr.title} ${pr.category} ${pr.owner} ${pr.summary}`.toLowerCase().includes(q);
      }),
    [projects, projectStatusFilter, q]
  );

  const activeProjectsCount = projects.filter((p) => p.status === 'active').length;

  const categoryStats = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => map.set(p.category, (map.get(p.category) || 0) + 1));
    return Array.from(map.entries()).map(([name, count]) => ({name, count}));
  }, [products]);

  const navItems: {
    id: AdminTab;
    label: string;
    badge?: number;
    icon: React.ComponentType<{className?: string}>;
  }[] = [
    {id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard},
    {id: 'projects', label: 'Projects', badge: activeProjectsCount || undefined, icon: FolderKanban},
    {id: 'orders', label: 'Orders', badge: pendingOrdersCount || undefined, icon: ShoppingCart},
    {id: 'products', label: 'Products', icon: Package},
    {id: 'inventory', label: 'Inventory', badge: lowStockProducts.length + outOfStockProducts.length || undefined, icon: Boxes},
    {id: 'categories', label: 'Categories', icon: FolderTree},
    {id: 'customers', label: 'Customers', icon: Users},
    {id: 'reviews', label: 'Reviews', badge: pendingReviewsCount || undefined, icon: MessageSquareQuote},
    {id: 'coupons', label: 'Coupons', icon: Tag},
    {id: 'recipes', label: 'Recipes', icon: ChefHat},
    {id: 'articles', label: 'Articles', icon: BookOpen},
    {id: 'newsletter', label: 'Newsletter', icon: Mail},
    {id: 'analytics', label: 'Analytics', icon: BarChart3},
    {id: 'logs', label: 'Activity Logs', icon: Activity},
    {id: 'settings', label: 'Settings', icon: Settings},
    {id: 'profile', label: 'Admin Profile', icon: UserCircle2},
  ];

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedFirestoreCatalog();
    } finally {
      setSeeding(false);
    }
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await loadAdminCollections();
      pushToast('success', 'Real-time store state synchronized.');
    } finally {
      setRefreshing(false);
    }
  };

  const openNewProductModal = () => {
    setEditingProduct({
      id: `prod-${Date.now()}`,
      name: '',
      slug: '',
      category: categories[0]?.name || 'Cookware',
      price: 95,
      salePrice: null,
      rating: 5,
      reviewCount: 0,
      description: '',
      images: [IMAGES.dutchOven],
      colors: ['Olive Green'],
      specs: [{label: 'Material', value: 'Enameled Cast Iron'}],
      stock: 15,
      featured: false,
      published: true,
    });
  };

  const openNewManualOrderModal = () => {
    setManualOrderDraft({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      street: '',
      city: '',
      state: '',
      postalCode: '',
      deliveryMethod: 'standard',
      paymentMethod: 'card_gateway',
      status: 'confirmed',
      productId: products[0]?.id || '',
      quantity: 1,
    });
    setCreatingOrder(true);
  };

  const handlePrintOrderInvoice = (order: Order) => {
    const lines = [
      `KITCHENA ORDER INVOICE`,
      `Order Number: ${order.orderNumber}`,
      `Status: ${order.status.toUpperCase()}`,
      `Date: ${order.createdAt ? new Date(String(order.createdAt)).toLocaleString() : 'N/A'}`,
      `Tracking: ${order.trackingNumber || 'Not assigned'}`,
      ``,
      `CUSTOMER:`,
      `${order.customerName} (${order.customerEmail})`,
      `${order.customerPhone || ''}`,
      `${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.postalCode}`,
      ``,
      `ITEMS:`,
      ...order.items.map(
        (it) => `- ${it.name} [${it.color}] x${it.quantity} = ${formatCurrency(it.price * it.quantity, siteSettings.currencySymbol)}`
      ),
      ``,
      `Subtotal: ${formatCurrency(order.subtotal, siteSettings.currencySymbol)}`,
      `Discount: -${formatCurrency(order.discount, siteSettings.currencySymbol)}`,
      `Shipping: ${formatCurrency(order.shippingCost, siteSettings.currencySymbol)}`,
      `Tax: ${formatCurrency(order.tax, siteSettings.currencySymbol)}`,
      `TOTAL: ${formatCurrency(order.total, siteSettings.currencySymbol)}`,
    ].join('\n');

    const blob = new Blob([lines], {type: 'text/plain;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${order.orderNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', `Downloaded invoice for ${order.orderNumber}.`);
  };

  return (
    <AdminAuthGate onNavigate={onNavigate}>
      <div className="flex min-h-screen bg-[#F6F4EE] text-[#24251C]">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Left Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#E3E0D7] bg-white transition-transform lg:static lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E3E0D7] px-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#343A25] text-[#F6F4EE]">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 10h14v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-7Z" />
                  <path d="M4 10h16" />
                </svg>
              </span>
              <div>
                <p className="font-display text-sm font-bold leading-none">Kitchena</p>
                <p className="mt-0.5 text-[10px] font-semibold tracking-wider text-[#737A52] uppercase">Admin Portal</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close sidebar"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav aria-label="Admin Portal Pages" className="flex-1 space-y-1 overflow-y-auto p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active ? 'bg-[#343A25] text-white' : 'text-[#5A5B4E] hover:bg-[#F6F4EE] hover:text-[#24251C]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-[#EAE7DC] text-[#24251C]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0 space-y-2 border-t border-[#E3E0D7] p-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E3E0D7] py-2 text-xs font-semibold text-[#24251C] hover:bg-[#F6F4EE]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Preview Website</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E3E0D7] bg-white/95 px-4 backdrop-blur-xs sm:px-6">
            <div className="flex max-w-md flex-1 items-center gap-3">
              <button
                type="button"
                aria-label="Open admin menu"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 hover:bg-[#F6F4EE] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737A52]" />
                <input
                  type="text"
                  aria-label="Search across admin portal"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search orders, products, customers, logs..."
                  className="w-full rounded-full border border-[#E3E0D7] bg-[#F6F4EE] py-1.5 pl-9 pr-4 text-xs focus:border-[#343A25] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <div
                className="hidden items-center gap-2 rounded-full border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-1 text-xs font-medium text-[#24251C] md:inline-flex"
                title={lastSyncedAt ? `Last synced: ${new Date(lastSyncedAt).toLocaleTimeString()}` : 'Real-time stream'}
              >
                <span
                  className={`h-2 w-2 rounded-full ${realtimeConnected ? 'animate-pulse bg-emerald-600' : 'bg-amber-500'}`}
                />
                <span>{realtimeConnected ? 'Live' : 'Reconnecting'}</span>
                <span className="text-[#737A52]">· {liveShoppers} active</span>
              </div>

              <button
                type="button"
                aria-label="Sync now"
                onClick={handleManualRefresh}
                disabled={refreshing}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E3E0D7] hover:bg-[#F6F4EE]"
                title="Refresh real-time snapshot"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>

              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E3E0D7] hover:bg-[#F6F4EE]"
                >
                  <Bell className="h-4 w-4" />
                  {(pendingOrdersCount > 0 || lowStockProducts.length + outOfStockProducts.length > 0 || pendingReviewsCount > 0) && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#343A25]" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 z-50 mt-2 w-72 space-y-2 rounded-2xl border border-[#E3E0D7] bg-white p-4 text-xs shadow-xl">
                    <div className="flex items-center justify-between">
                      <p className="font-display text-sm font-bold">Live Store Alerts</p>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-[#7B7C70]">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderStatusFilter('pending');
                        switchTab('orders');
                        setNotifOpen(false);
                      }}
                      className="block w-full rounded-xl bg-[#F6F4EE] px-3 py-2 text-left text-[#24251C] hover:bg-[#EAE7DC]"
                    >
                      Pending orders: <strong>{pendingOrdersCount}</strong>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInventoryFilter('low');
                        switchTab('inventory');
                        setNotifOpen(false);
                      }}
                      className="block w-full rounded-xl bg-[#F6F4EE] px-3 py-2 text-left text-[#24251C] hover:bg-[#EAE7DC]"
                    >
                      Low / out of stock: <strong>{lowStockProducts.length + outOfStockProducts.length}</strong>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewStatusFilter('pending');
                        switchTab('reviews');
                        setNotifOpen(false);
                      }}
                      className="block w-full rounded-xl bg-[#F6F4EE] px-3 py-2 text-left text-[#24251C] hover:bg-[#EAE7DC]"
                    >
                      Pending reviews: <strong>{pendingReviewsCount}</strong>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => switchTab('profile')}
                className="hidden max-w-[180px] items-center gap-1.5 truncate rounded-full border border-transparent px-2.5 py-1 text-xs font-medium text-[#5A5B4E] hover:border-[#E3E0D7] hover:bg-[#F6F4EE] hover:text-[#24251C] sm:inline-flex"
              >
                <UserCircle2 className="h-3.5 w-3.5 shrink-0 text-[#343A25]" />
                <span className="truncate">{adminProfile?.displayName || adminEmail}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] px-3.5 py-1.5 text-xs font-semibold hover:bg-[#F6F4EE]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </header>

          <MobileResponsivePopup isAdminArea={true} onNavigate={onNavigate} />

          <main className="flex-1 space-y-6 p-4 sm:p-6">
            {/* 1. OVERVIEW PAGE */}
            {tab === 'dashboard' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold">Real-Time Admin Overview</h1>
                    <p className="text-xs text-[#5A5B4E]">
                      Complete store command center · Live synchronized
                      {lastSyncedAt ? ` at ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={openNewProductModal}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-4 py-2 text-xs font-semibold text-white hover:bg-[#24251C]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Product</span>
                    </button>
                    <button
                      type="button"
                      onClick={openNewManualOrderModal}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#343A25] bg-white px-4 py-2 text-xs font-semibold text-[#343A25] hover:bg-[#EAE7DC]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Create Order</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadJson(`kitchena-backup-${Date.now()}.json`, {
                          products,
                          categories,
                          orders,
                          customers: allCustomers,
                          reviews,
                          coupons,
                          recipes,
                          articles,
                          subscribers,
                          siteSettings,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] bg-white px-4 py-2 text-xs font-semibold text-[#24251C] hover:bg-[#F6F4EE]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export JSON</span>
                    </button>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeed}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] bg-white px-4 py-2 text-xs font-semibold text-[#24251C] hover:bg-[#F6F4EE]"
                    >
                      {seeding ? <Spinner size="sm" /> : <Database className="h-3.5 w-3.5" />}
                      <span>Reset Catalog</span>
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {label: 'Total Revenue', val: formatCurrency(totalRevenue, siteSettings.currencySymbol), target: 'analytics' as AdminTab},
                    {label: 'Live Website Visitors', val: String(liveShoppers), target: 'analytics' as AdminTab},
                    {label: 'Active Projects', val: `${activeProjectsCount} / ${projects.length}`, target: 'projects' as AdminTab},
                    {label: 'Total Orders', val: String(orders.length), target: 'orders' as AdminTab},
                    {label: 'Total Products', val: String(products.length), target: 'products' as AdminTab},
                    {label: 'Registered Customers', val: String(allCustomers.length), target: 'customers' as AdminTab},
                    {label: 'Published Articles & Recipes', val: String(articles.filter((a) => a.published).length + recipes.filter((r) => r.published).length), target: 'articles' as AdminTab},
                    {label: 'Newsletter Subscribers', val: String(subscribers.length), target: 'newsletter' as AdminTab},
                  ].map((kpi) => (
                    <button
                      key={kpi.label}
                      type="button"
                      onClick={() => switchTab(kpi.target)}
                      className="rounded-2xl border border-[#E3E0D7] bg-white p-5 text-left transition-colors hover:border-[#343A25]"
                    >
                      <p className="text-xs text-[#5A5B4E]">{kpi.label}</p>
                      <p className="mt-2 font-display text-2xl font-bold tabular-nums">{kpi.val}</p>
                    </button>
                  ))}
                </div>

                {/* Dashboard Management Modules */}
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-5 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#737A52]">Project Management</p>
                      <h2 className="mt-1 font-display text-base font-bold text-[#24251C]">Active Initiatives ({projects.length})</h2>
                      <p className="mt-1 text-xs text-[#5A5B4E]">
                        {activeProjectsCount} active · {projects.filter((p) => p.status === 'completed').length} completed
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab('projects')}
                      className="mt-4 w-fit rounded-full bg-[#343A25] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#24251C]"
                    >
                      Manage Projects →
                    </button>
                  </div>

                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-5 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#737A52]">Content Management</p>
                      <h2 className="mt-1 font-display text-base font-bold text-[#24251C]">Journal, Recipes &amp; Catalog</h2>
                      <p className="mt-1 text-xs text-[#5A5B4E]">
                        {articles.length} articles · {recipes.length} recipes · {products.length} products
                      </p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => switchTab('articles')}
                        className="rounded-full bg-[#F6F4EE] px-3.5 py-1.5 text-xs font-semibold hover:bg-[#EAE7DC]"
                      >
                        Articles
                      </button>
                      <button
                        type="button"
                        onClick={() => switchTab('recipes')}
                        className="rounded-full bg-[#F6F4EE] px-3.5 py-1.5 text-xs font-semibold hover:bg-[#EAE7DC]"
                      >
                        Recipes
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-5 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#737A52]">User &amp; Visitor Analytics</p>
                      <h2 className="mt-1 font-display text-base font-bold text-[#24251C]">{liveShoppers} Live Visitor(s)</h2>
                      <p className="mt-1 text-xs text-[#5A5B4E]">
                        {allCustomers.length} customers · {subscribers.length} subscribers · AOV{' '}
                        {formatCurrency(avgOrderValue, siteSettings.currencySymbol)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab('analytics')}
                      className="mt-4 w-fit rounded-full bg-[#F6F4EE] px-4 py-1.5 text-xs font-semibold hover:bg-[#EAE7DC]"
                    >
                      View Analytics →
                    </button>
                  </div>

                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-5 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#737A52]">Settings &amp; Profile</p>
                      <h2 className="mt-1 font-display text-base font-bold text-[#24251C] truncate">
                        {adminProfile?.displayName || 'Administrator'}
                      </h2>
                      <p className="mt-1 text-xs text-[#5A5B4E] truncate">{adminEmail}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => switchTab('settings')}
                        className="rounded-full bg-[#F6F4EE] px-3.5 py-1.5 text-xs font-semibold hover:bg-[#EAE7DC]"
                      >
                        Website Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => switchTab('profile')}
                        className="rounded-full bg-[#F6F4EE] px-3.5 py-1.5 text-xs font-semibold hover:bg-[#EAE7DC]"
                      >
                        Profile
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick Portal Shortcuts */}
                <div className="rounded-2xl border border-[#E3E0D7] bg-white p-5">
                  <h2 className="font-display text-sm font-bold text-[#24251C]">Quick Portal Shortcuts</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => switchTab('inventory')}
                      className="rounded-full bg-[#F6F4EE] px-4 py-2 text-xs font-semibold hover:bg-[#EAE7DC]"
                    >
                      Manage Inventory ({totalInventoryUnits} units)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCoupon({
                          code: 'FLASH15',
                          type: 'percentage',
                          value: 15,
                          minOrderAmount: 50,
                          usageLimit: 100,
                          usedCount: 0,
                          expiresAt: '2027-12-31',
                          active: true,
                        });
                      }}
                      className="rounded-full bg-[#F6F4EE] px-4 py-2 text-xs font-semibold hover:bg-[#EAE7DC]"
                    >
                      + Create Discount Coupon
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('reviews')}
                      className="rounded-full bg-[#F6F4EE] px-4 py-2 text-xs font-semibold hover:bg-[#EAE7DC]"
                    >
                      Moderate Reviews ({pendingReviewsCount} pending)
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('logs')}
                      className="rounded-full bg-[#F6F4EE] px-4 py-2 text-xs font-semibold hover:bg-[#EAE7DC]"
                    >
                      View Audit Trail ({activityLogs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('settings')}
                      className="rounded-full bg-[#F6F4EE] px-4 py-2 text-xs font-semibold hover:bg-[#EAE7DC]"
                    >
                      Website Settings
                    </button>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-6 lg:col-span-7">
                    <h2 className="font-display text-base font-bold">Catalog Distribution by Category</h2>
                    <div className="mt-5 space-y-3">
                      {categoryStats.map((cat) => {
                        const pct = Math.min(100, Math.round((cat.count / Math.max(1, products.length)) * 100));
                        return (
                          <div key={cat.name} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium">{cat.name}</span>
                              <span className="tabular-nums text-[#5A5B4E]">{cat.count} products</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[#F6F4EE]">
                              <div className="h-full rounded-full bg-[#343A25]" style={{width: `${pct}%`}} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-6 lg:col-span-5">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-bold">Live Activity Feed</h2>
                      <button type="button" onClick={() => setTab('logs')} className="text-xs font-semibold text-[#343A25] hover:underline">
                        Full Log
                      </button>
                    </div>
                    {activityLogs.length === 0 ? (
                      <p className="mt-4 text-xs text-[#5A5B4E]">Live admin &amp; customer actions appear here automatically.</p>
                    ) : (
                      <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto">
                        {activityLogs.slice(0, 8).map((log) => (
                          <div key={log.id} className="rounded-xl bg-[#F6F4EE] p-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-[#24251C]">{log.action}</p>
                              <span className="text-[10px] text-[#7B7C70]">
                                {log.createdAt ? new Date(String(log.createdAt)).toLocaleTimeString() : ''}
                              </span>
                            </div>
                            <p className="text-[#5A5B4E]">{log.detail}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-6">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-bold">Recent Orders</h2>
                      <button type="button" onClick={() => setTab('orders')} className="text-xs font-semibold text-[#343A25] hover:underline">
                        Manage All Orders
                      </button>
                    </div>
                    {orders.length === 0 ? (
                      <div className="mt-4 flex items-center justify-between rounded-xl bg-[#F6F4EE] p-4 text-xs">
                        <span className="text-[#5A5B4E]">No orders placed yet.</span>
                        <button
                          type="button"
                          onClick={openNewManualOrderModal}
                          className="rounded-full bg-[#343A25] px-3 py-1 font-semibold text-white"
                        >
                          + Create Order
                        </button>
                      </div>
                    ) : (
                      <div className="mt-4 space-y-2.5">
                        {orders.slice(0, 5).map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              setSelectedOrder(o);
                              setTrackingDraft(o.trackingNumber || '');
                            }}
                            className="flex w-full items-center justify-between rounded-xl bg-[#F6F4EE] px-4 py-2.5 text-left text-xs hover:bg-[#EAE7DC]"
                          >
                            <div>
                              <span className="font-mono font-bold">{o.orderNumber}</span>
                              <span className="ml-2 text-[#5A5B4E]">{o.customerName}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="capitalize text-[#737A52]">{o.status}</span>
                              <span className="font-semibold tabular-nums">
                                {formatCurrency(o.total, siteSettings.currencySymbol)}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-6">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-bold">Stock Watch</h2>
                      <button type="button" onClick={() => setTab('inventory')} className="text-xs font-semibold text-[#343A25] hover:underline">
                        Open Inventory
                      </button>
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {[...products].sort((a, b) => a.stock - b.stock).slice(0, 5).map((p) => (
                        <div key={p.id} className="flex items-center justify-between rounded-xl bg-[#F6F4EE] px-4 py-2.5 text-xs">
                          <span className="max-w-[220px] truncate font-medium">{p.name}</span>
                          <span className={`font-semibold tabular-nums ${p.stock <= 5 ? 'text-amber-700' : 'text-[#343A25]'}`}>
                            {p.stock} in stock
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PROJECTS MANAGEMENT PAGE (/admin/projects) */}
            {tab === 'projects' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold">Manage Projects ({filteredProjects.length})</h1>
                    <p className="text-xs text-[#5A5B4E]">
                      Coordinate product launches, seasonal campaigns, and kitchenware initiatives.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProject({
                        id: `proj-${Date.now()}`,
                        title: '',
                        category: 'Product Launch',
                        status: 'planning',
                        progress: 10,
                        owner: adminProfile?.displayName || 'Kitchena Team',
                        dueDate: '2026-12-31',
                        budget: 150000,
                        summary: '',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#24251C]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Project</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(['all', 'planning', 'active', 'completed', 'paused'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setProjectStatusFilter(st)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
                        projectStatusFilter === st
                          ? 'bg-[#343A25] text-white'
                          : 'border border-[#E3E0D7] bg-white text-[#5A5B4E] hover:bg-[#EAE7DC]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredProjects.map((pr) => (
                    <div key={pr.id} className="flex flex-col justify-between rounded-2xl border border-[#E3E0D7] bg-white p-5 space-y-4">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full bg-[#F6F4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#737A52]">
                            {pr.category}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                              pr.status === 'active'
                                ? 'bg-emerald-50 text-emerald-800'
                                : pr.status === 'completed'
                                ? 'bg-[#343A25] text-white'
                                : pr.status === 'paused'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-[#EAE7DC] text-[#24251C]'
                            }`}
                          >
                            {pr.status}
                          </span>
                        </div>
                        <h2 className="mt-3 font-display text-lg font-bold text-[#24251C]">{pr.title}</h2>
                        <p className="mt-1 text-xs leading-relaxed text-[#5A5B4E]">{pr.summary}</p>
                      </div>

                      <div className="space-y-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-[#5A5B4E]">Completion</span>
                            <span className="font-semibold tabular-nums">{pr.progress}%</span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[#F6F4EE]">
                            <div
                              className="h-full rounded-full bg-[#343A25] transition-all"
                              style={{width: `${Math.min(100, Math.max(0, pr.progress))}%`}}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E0D7] pt-3 text-xs text-[#5A5B4E]">
                          <span>Lead: <strong className="text-[#24251C]">{pr.owner}</strong></span>
                          <span className="font-semibold tabular-nums text-[#24251C]">
                            {formatCurrency(pr.budget ?? 0, siteSettings.currencySymbol)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#7B7C70]">Due {pr.dueDate || 'TBD'}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingProject(pr)}
                              className="rounded-full border border-[#E3E0D7] px-3 py-1 font-semibold hover:bg-[#F6F4EE]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete project ${pr.title}`}
                              onClick={() => void deleteProject(pr.id)}
                              className="rounded-full border border-red-200 px-3 py-1 font-semibold text-red-700 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 2. ORDERS MANAGEMENT PAGE */}
            {tab === 'orders' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Orders &amp; Fulfillment ({filteredOrders.length})</h1>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv('kitchena-orders.csv', [
                          ['Order #', 'Customer', 'Email', 'Status', 'Payment', 'Total', 'Tracking'],
                          ...filteredOrders.map((o) => [
                            o.orderNumber,
                            o.customerName,
                            o.customerEmail,
                            o.status,
                            o.paymentMethod,
                            o.total.toFixed(2),
                            o.trackingNumber || '',
                          ]),
                        ])
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] bg-white px-4 py-2 text-xs font-semibold"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={openNewManualOrderModal}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-5 py-2 text-xs font-semibold text-white"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Create Order</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {['all', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderStatusFilter(st)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                        orderStatusFilter === st
                          ? 'bg-[#343A25] text-white'
                          : 'border border-[#E3E0D7] bg-white text-[#5A5B4E] hover:bg-[#EAE7DC]'
                      }`}
                    >
                      {st} ({st === 'all' ? orders.length : orders.filter((o) => o.status === st).length})
                    </button>
                  ))}
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-10 text-center text-sm text-[#5A5B4E]">
                    No orders match your filter. Click &quot;Create Order&quot; to record a manual order or wait for live customer checkouts.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[#E3E0D7] bg-white">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E3E0D7] bg-[#F6F4EE] text-xs text-[#5A5B4E]">
                        <tr>
                          <th className="px-4 py-3">Order #</th>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Items</th>
                          <th className="px-4 py-3">Total</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E0D7]">
                        {filteredOrders.map((o) => (
                          <tr key={o.id}>
                            <td className="px-4 py-3 font-mono text-xs font-bold">{o.orderNumber}</td>
                            <td className="px-4 py-3 text-xs">
                              <p className="font-semibold text-[#24251C]">{o.customerName}</p>
                              <p className="text-[#5A5B4E]">{o.customerEmail}</p>
                            </td>
                            <td className="px-4 py-3 text-xs tabular-nums">{o.items.length}</td>
                            <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                              {formatCurrency(o.total, siteSettings.currencySymbol)}
                            </td>
                            <td className="px-4 py-3 text-xs capitalize">
                              <select
                                aria-label={`Status for ${o.orderNumber}`}
                                value={o.status}
                                onChange={(e) => void updateOrderStatus(o.id, e.target.value as OrderStatus)}
                                className="rounded-full border border-[#E3E0D7] bg-[#F6F4EE] px-2.5 py-1 text-xs font-medium capitalize"
                              >
                                {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedOrder(o);
                                  setTrackingDraft(o.trackingNumber || '');
                                }}
                                className="rounded-full border border-[#E3E0D7] px-3 py-1 text-xs font-medium hover:bg-[#F6F4EE]"
                              >
                                Inspect
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePrintOrderInvoice(o)}
                                className="rounded-full border border-[#E3E0D7] px-3 py-1 text-xs font-medium hover:bg-[#F6F4EE]"
                              >
                                Invoice
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete order ${o.orderNumber}`}
                                onClick={() => deleteOrder(o.id)}
                                className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 3. PRODUCTS MANAGEMENT PAGE */}
            {tab === 'products' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Products Catalog ({filteredProducts.length})</h1>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv('kitchena-products.csv', [
                          ['ID', 'Name', 'Category', 'Price', 'Sale Price', 'Stock', 'Featured', 'Published'],
                          ...filteredProducts.map((p) => [
                            p.id,
                            p.name,
                            p.category,
                            String(p.price),
                            p.salePrice ? String(p.salePrice) : '',
                            String(p.stock),
                            String(p.featured),
                            String(p.published),
                          ]),
                        ])
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] bg-white px-4 py-2 text-xs font-semibold"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={openNewProductModal}
                      className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-5 py-2 text-xs font-semibold text-white"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Product</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <select
                    aria-label="Filter by category"
                    value={productCategoryFilter}
                    onChange={(e) => setProductCategoryFilter(e.target.value)}
                    className="rounded-full border border-[#E3E0D7] bg-white px-4 py-1.5 text-xs font-medium"
                  >
                    <option value="All">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by stock"
                    value={productStockFilter}
                    onChange={(e) => setProductStockFilter(e.target.value as 'all' | 'in' | 'low' | 'out')}
                    className="rounded-full border border-[#E3E0D7] bg-white px-4 py-1.5 text-xs font-medium"
                  >
                    <option value="all">All Stock Levels</option>
                    <option value="in">Healthy Stock (&gt;5)</option>
                    <option value="low">Low Stock (1–5)</option>
                    <option value="out">Out of Stock (0)</option>
                  </select>
                  <select
                    aria-label="Filter by publish status"
                    value={productStatusFilter}
                    onChange={(e) => setProductStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
                    className="rounded-full border border-[#E3E0D7] bg-white px-4 py-1.5 text-xs font-medium"
                  >
                    <option value="all">All Statuses</option>
                    <option value="published">Published Only</option>
                    <option value="draft">Drafts Only</option>
                  </select>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#E3E0D7] bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E3E0D7] bg-[#F6F4EE] text-xs text-[#5A5B4E]">
                      <tr>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Price</th>
                        <th className="px-4 py-3">Stock</th>
                        <th className="px-4 py-3">Featured</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E0D7]">
                      {filteredProducts.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <KitchenImage
                                src={p.images[0]}
                                alt={p.name}
                                wrapperClassName="h-10 w-12 shrink-0 rounded-lg"
                                className="h-full w-full object-cover"
                              />
                              <div>
                                <p className="font-medium">{p.name}</p>
                                <p className="text-[11px] text-[#7B7C70]">{p.slug}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#5A5B4E]">{p.category}</td>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                            {formatCurrency(getEffectivePrice(p), siteSettings.currencySymbol)}
                          </td>
                          <td className={`px-4 py-3 font-semibold tabular-nums ${p.stock <= 5 ? 'text-amber-700' : ''}`}>
                            {p.stock}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <button
                              type="button"
                              onClick={() => void saveProduct({...p, featured: !p.featured})}
                              className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                p.featured ? 'bg-[#EAE7DC] text-[#343A25]' : 'border border-[#E3E0D7] text-[#7B7C70]'
                              }`}
                            >
                              {p.featured ? 'Featured' : 'Standard'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <button
                              type="button"
                              onClick={() => void saveProduct({...p, published: !p.published})}
                              className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                p.published ? 'bg-[#343A25] text-white' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {p.published ? 'Published' : 'Draft'}
                            </button>
                          </td>
                          <td className="space-x-1.5 whitespace-nowrap px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setEditingProduct(p)}
                              className="rounded-full border border-[#E3E0D7] px-3 py-1 text-xs font-medium hover:bg-[#F6F4EE]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              aria-label={`Duplicate ${p.name}`}
                              onClick={() =>
                                void saveProduct({
                                  ...p,
                                  id: `prod-${Date.now()}`,
                                  name: `${p.name} (Copy)`,
                                  slug: `${p.slug}-copy-${Date.now().toString().slice(-4)}`,
                                })
                              }
                              className="rounded-full border border-[#E3E0D7] px-2.5 py-1 text-xs font-medium hover:bg-[#F6F4EE]"
                              title="Duplicate product"
                            >
                              <Copy className="inline h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${p.name}`}
                              onClick={() => deleteProduct(p.id)}
                              className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 4. INVENTORY & STOCK CONTROL PAGE */}
            {tab === 'inventory' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold">Inventory &amp; Stock Control</h1>
                    <p className="text-xs text-[#5A5B4E]">
                      {totalInventoryUnits} total units · Retail valuation{' '}
                      {formatCurrency(totalInventoryValue, siteSettings.currencySymbol)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {(['all', 'low', 'out'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setInventoryFilter(f)}
                        className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
                          inventoryFilter === f
                            ? 'bg-[#343A25] text-white'
                            : 'border border-[#E3E0D7] bg-white text-[#5A5B4E]'
                        }`}
                      >
                        {f === 'all' ? 'All SKUs' : f === 'low' ? 'Low Stock (1–5)' : 'Out of Stock (0)'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#E3E0D7] bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E3E0D7] bg-[#F6F4EE] text-xs text-[#5A5B4E]">
                      <tr>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Current Stock</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Quick Adjust</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E0D7]">
                      {filteredInventory.map((p) => {
                        const draftVal = stockDrafts[p.id] ?? p.stock;
                        return (
                          <tr key={p.id}>
                            <td className="px-4 py-3 font-medium">{p.name}</td>
                            <td className="px-4 py-3 text-xs text-[#5A5B4E]">{p.category}</td>
                            <td className="px-4 py-3 font-bold tabular-nums">{p.stock}</td>
                            <td className="px-4 py-3 text-xs">
                              {p.stock === 0 ? (
                                <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-semibold text-red-800">
                                  Out of Stock
                                </span>
                              ) : p.stock <= 5 ? (
                                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800">
                                  Low Stock
                                </span>
                              ) : (
                                <span className="rounded-full bg-[#EAE7DC] px-2.5 py-0.5 font-semibold text-[#343A25]">
                                  Healthy
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void updateProductStock(p.id, Math.max(0, p.stock - 1))}
                                  className="rounded-full border border-[#E3E0D7] px-2.5 py-1 text-xs font-bold hover:bg-[#F6F4EE]"
                                >
                                  -1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void updateProductStock(p.id, p.stock + 1)}
                                  className="rounded-full border border-[#E3E0D7] px-2.5 py-1 text-xs font-bold hover:bg-[#F6F4EE]"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void updateProductStock(p.id, p.stock + 10)}
                                  className="rounded-full border border-[#343A25] px-2.5 py-1 text-xs font-semibold text-[#343A25] hover:bg-[#EAE7DC]"
                                >
                                  +10 Restock
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  aria-label={`Set stock for ${p.name}`}
                                  value={draftVal}
                                  onChange={(e) =>
                                    setStockDrafts((prev) => ({...prev, [p.id]: Math.max(0, Number(e.target.value))}))
                                  }
                                  className="w-16 rounded-lg border border-[#E3E0D7] bg-[#F6F4EE] px-2 py-1 text-xs tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => void updateProductStock(p.id, draftVal)}
                                  className="rounded-full bg-[#343A25] px-3 py-1 text-xs font-semibold text-white"
                                >
                                  Save
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 5. CATEGORIES MANAGEMENT PAGE */}
            {tab === 'categories' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h1 className="font-display text-2xl font-bold">Categories ({filteredCategories.length})</h1>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCategory({
                        id: `cat-${Date.now()}`,
                        name: '',
                        slug: '',
                        description: '',
                        imageUrl: IMAGES.dutchOven,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Category</span>
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredCategories.map((cat) => {
                    const count = products.filter((p) => p.category === cat.name).length;
                    return (
                      <div key={cat.id} className="space-y-3 rounded-2xl border border-[#E3E0D7] bg-white p-5">
                        <KitchenImage
                          src={cat.imageUrl}
                          alt={cat.name}
                          wrapperClassName="aspect-[16/9] rounded-xl"
                          className="h-full w-full object-cover"
                        />
                        <div className="flex items-center justify-between">
                          <h2 className="font-display text-base font-bold">{cat.name}</h2>
                          <span className="text-xs font-semibold text-[#737A52]">{count} items</span>
                        </div>
                        <p className="line-clamp-2 text-xs text-[#5A5B4E]">{cat.description}</p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setProductCategoryFilter(cat.name);
                              setTab('products');
                            }}
                            className="rounded-full bg-[#F6F4EE] px-3 py-1 text-xs font-medium hover:bg-[#EAE7DC]"
                          >
                            View Products
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCategory(cat)}
                            className="rounded-full border border-[#E3E0D7] px-3.5 py-1 text-xs font-medium"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCategory(cat.id)}
                            className="rounded-full border border-red-200 px-3.5 py-1 text-xs font-medium text-red-700"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 6. CUSTOMERS & CRM PAGE */}
            {tab === 'customers' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Customers ({filteredCustomers.length})</h1>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv('kitchena-customers.csv', [
                          ['UID', 'Name', 'Email', 'Phone', 'Status', 'Orders'],
                          ...filteredCustomers.map((c) => [
                            c.uid,
                            c.displayName,
                            c.email,
                            c.phone || '',
                            c.status,
                            String(orders.filter((o) => o.userId === c.uid || o.customerEmail === c.email).length),
                          ]),
                        ])
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] bg-white px-4 py-2 text-xs font-semibold"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingCustomer({
                          uid: `cust-${Date.now()}`,
                          displayName: '',
                          email: '',
                          phone: '',
                          status: 'active',
                          savedAddresses: [],
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-5 py-2 text-xs font-semibold text-white"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>Add Customer</span>
                    </button>
                  </div>
                </div>

                <div className="flex gap-2">
                  {(['all', 'active', 'suspended'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCustomerStatusFilter(st)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                        customerStatusFilter === st
                          ? 'bg-[#343A25] text-white'
                          : 'border border-[#E3E0D7] bg-white text-[#5A5B4E]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                {filteredCustomers.length === 0 ? (
                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-10 text-center text-sm text-[#5A5B4E]">
                    No customer records yet. Add a customer manually or new customers will appear live as they register.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[#E3E0D7] bg-white">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E3E0D7] bg-[#F6F4EE] text-xs text-[#5A5B4E]">
                        <tr>
                          <th className="px-4 py-3">Name</th>
                          <th className="px-4 py-3">Email &amp; Phone</th>
                          <th className="px-4 py-3">Orders</th>
                          <th className="px-4 py-3">Total Spent</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E0D7]">
                        {filteredCustomers.map((c) => {
                          const custOrders = orders.filter((o) => o.userId === c.uid || o.customerEmail === c.email);
                          const spent = custOrders
                            .filter((o) => o.status !== 'cancelled')
                            .reduce((s, o) => s + o.total, 0);
                          return (
                            <tr key={c.uid}>
                              <td className="px-4 py-3 font-medium">{c.displayName}</td>
                              <td className="px-4 py-3 text-xs text-[#5A5B4E]">
                                <p>{c.email}</p>
                                {c.phone && <p>{c.phone}</p>}
                              </td>
                              <td className="px-4 py-3 tabular-nums">{custOrders.length}</td>
                              <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                                {formatCurrency(spent, siteSettings.currencySymbol)}
                              </td>
                              <td className="px-4 py-3 text-xs capitalize">{c.status}</td>
                              <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setEditingCustomer(c)}
                                  className="rounded-full border border-[#E3E0D7] px-3 py-1 text-xs font-medium"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCustomerStatus(c.uid, c.status === 'active' ? 'suspended' : 'active')
                                  }
                                  className="rounded-full border border-[#E3E0D7] px-3 py-1 text-xs font-medium"
                                >
                                  {c.status === 'active' ? 'Suspend' : 'Activate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteCustomer(c.uid)}
                                  className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700"
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 7. REVIEWS MODERATION PAGE */}
            {tab === 'reviews' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Reviews &amp; Moderation ({filteredReviews.length})</h1>
                  {pendingReviewsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void approveAllPendingReviews()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-5 py-2 text-xs font-semibold text-white"
                    >
                      <CheckCheck className="h-4 w-4" />
                      <span>Approve All Pending ({pendingReviewsCount})</span>
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setReviewStatusFilter(st)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                        reviewStatusFilter === st
                          ? 'bg-[#343A25] text-white'
                          : 'border border-[#E3E0D7] bg-white text-[#5A5B4E]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  {filteredReviews.map((r) => {
                    const productName = products.find((p) => p.id === r.productId)?.name || r.productId;
                    return (
                      <div
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E3E0D7] bg-white p-5"
                      >
                        <div className="max-w-2xl">
                          <p className="text-xs text-[#737A52]">
                            {productName} · {r.authorName} · {r.rating}★ ·{' '}
                            <strong className="capitalize">{r.status}</strong>
                          </p>
                          {r.title && <p className="mt-1 font-display text-sm font-bold">{r.title}</p>}
                          <p className="mt-1 text-sm text-[#5A5B4E]">{r.comment}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => moderateReview(r.id, 'approved')}
                            className="inline-flex items-center gap-1 rounded-full bg-[#343A25] px-4 py-1.5 text-xs font-semibold text-white"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => moderateReview(r.id, 'rejected')}
                            className="rounded-full border border-[#E3E0D7] px-4 py-1.5 text-xs font-medium text-[#5A5B4E]"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteReview(r.id)}
                            className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 8. COUPONS & PROMOTIONS PAGE */}
            {tab === 'coupons' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Coupons &amp; Discounts ({filteredCoupons.length})</h1>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCoupon({
                        code: 'AUTUMN15',
                        type: 'percentage',
                        value: 15,
                        minOrderAmount: 50,
                        usageLimit: 100,
                        usedCount: 0,
                        expiresAt: '2027-12-31',
                        active: true,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    <span>New Coupon</span>
                  </button>
                </div>

                <div className="flex gap-2">
                  {(['all', 'active', 'disabled'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCouponStatusFilter(st)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                        couponStatusFilter === st
                          ? 'bg-[#343A25] text-white'
                          : 'border border-[#E3E0D7] bg-white text-[#5A5B4E]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredCoupons.map((cp) => (
                    <div key={cp.code} className="space-y-2.5 rounded-2xl border border-[#E3E0D7] bg-white p-5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-base font-bold">{cp.code}</span>
                        <button
                          type="button"
                          onClick={() => void saveCoupon({...cp, active: !cp.active})}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            cp.active ? 'bg-[#EAE7DC] text-[#343A25]' : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {cp.active ? 'Active' : 'Paused'}
                        </button>
                      </div>
                      <p className="text-sm text-[#5A5B4E]">
                        {cp.type === 'percentage'
                          ? `${cp.value}% off`
                          : `${formatCurrency(cp.value, siteSettings.currencySymbol)} off`}{' '}
                        · Min {formatCurrency(cp.minOrderAmount, siteSettings.currencySymbol)}
                      </p>
                      <p className="text-xs tabular-nums text-[#7B7C70]">
                        Used {cp.usedCount} / {cp.usageLimit || '∞'} · Expires {cp.expiresAt || 'Never'}
                      </p>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingCoupon(cp)}
                          className="rounded-full border border-[#E3E0D7] px-3 py-1 text-xs font-medium"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCoupon(cp.code)}
                          className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 9. RECIPES CMS PAGE */}
            {tab === 'recipes' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h1 className="font-display text-2xl font-bold">Recipes CMS ({filteredRecipes.length})</h1>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingRecipe({
                        id: `rec-${Date.now()}`,
                        title: '',
                        slug: '',
                        category: 'Weeknight Skillet',
                        cookTime: '30 mins',
                        difficulty: 'Easy',
                        servings: 4,
                        description: '',
                        imageUrl: IMAGES.healthyPrep,
                        ingredients: ['2 tbsp olive oil'],
                        instructions: ['Warm skillet over medium heat.'],
                        relatedProductIds: ['prod-walnut-cast-skillet'],
                        published: true,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Recipe</span>
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {filteredRecipes.map((r) => (
                    <div key={r.id} className="flex gap-4 rounded-2xl border border-[#E3E0D7] bg-white p-5">
                      <KitchenImage
                        src={r.imageUrl}
                        alt={r.title}
                        wrapperClassName="h-24 w-28 shrink-0 rounded-xl"
                        className="h-full w-full object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-[#737A52]">
                          {r.category} · {r.cookTime} · {r.servings} servings
                        </p>
                        <h2 className="mt-1 truncate font-display text-base font-bold">{r.title}</h2>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void saveRecipe({...r, published: !r.published})}
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              r.published ? 'bg-[#343A25] text-white' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {r.published ? 'Published' : 'Draft'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRecipe(r)}
                            className="rounded-full border border-[#E3E0D7] px-3 py-1 text-xs font-medium"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRecipe(r.id)}
                            className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 10. ARTICLES CMS PAGE */}
            {tab === 'articles' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Journal &amp; Articles ({filteredArticles.length})</h1>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingArticle({
                        id: `art-${Date.now()}`,
                        title: '',
                        slug: '',
                        category: 'Cooking Tips',
                        excerpt: '',
                        content: '',
                        author: 'Kitchena Editorial',
                        publishedAt: new Date().toLocaleDateString('en-US', {
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        }),
                        readTime: '5 min read',
                        imageUrl: IMAGES.smallKitchen,
                        placement: 'editors_pick',
                        published: true,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Publish Article</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['all', 'All Placements'],
                      ['featured_journal', 'Featured Journal'],
                      ['explore_main', 'Explore Main'],
                      ['explore_secondary', 'Explore Secondary'],
                      ['editors_pick', "Editor's Picks"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setArticlePlacementFilter(val)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                        articlePlacementFilter === val
                          ? 'bg-[#343A25] text-white'
                          : 'border border-[#E3E0D7] bg-white text-[#5A5B4E]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {filteredArticles.map((a) => (
                    <div key={a.id} className="flex gap-4 rounded-2xl border border-[#E3E0D7] bg-white p-5">
                      <KitchenImage
                        src={a.imageUrl}
                        alt={a.title}
                        wrapperClassName="h-24 w-28 shrink-0 rounded-xl"
                        className="h-full w-full object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-[#737A52]">
                          {a.category} · {a.placement.replace('_', ' ')}
                        </p>
                        <h2 className="mt-1 truncate font-display text-base font-bold">{a.title}</h2>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void saveArticle({...a, published: !a.published})}
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              a.published ? 'bg-[#343A25] text-white' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {a.published ? 'Published' : 'Draft'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingArticle(a)}
                            className="rounded-full border border-[#E3E0D7] px-3 py-1 text-xs font-medium"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteArticle(a.id)}
                            className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 11. NEWSLETTER SUBSCRIBERS PAGE */}
            {tab === 'newsletter' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Newsletter Subscribers ({filteredSubscribers.length})</h1>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv('kitchena-subscribers.csv', [
                        ['Email', 'Source', 'Joined'],
                        ...filteredSubscribers.map((s) => [s.email, s.source, String(s.createdAt || '')]),
                      ])
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#343A25] px-5 py-2 text-xs font-semibold text-[#343A25]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newSubscriberEmail.trim()) return;
                    try {
                      await addSubscriberAdmin(newSubscriberEmail.trim());
                      setNewSubscriberEmail('');
                    } catch (err) {
                      pushToast('error', err instanceof Error ? err.message : 'Unable to add subscriber.');
                    }
                  }}
                  className="flex flex-wrap gap-2 rounded-2xl border border-[#E3E0D7] bg-white p-4"
                >
                  <input
                    type="email"
                    required
                    value={newSubscriberEmail}
                    onChange={(e) => setNewSubscriberEmail(e.target.value)}
                    placeholder="Add subscriber email manually..."
                    className="min-w-[220px] flex-1 rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-5 py-2 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Subscriber</span>
                  </button>
                </form>

                <div className="overflow-x-auto rounded-2xl border border-[#E3E0D7] bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E3E0D7] bg-[#F6F4EE] text-xs text-[#5A5B4E]">
                      <tr>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Source</th>
                        <th className="px-4 py-3">Subscribed</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E0D7]">
                      {filteredSubscribers.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-xs text-[#5A5B4E]">
                            No newsletter subscribers recorded yet.
                          </td>
                        </tr>
                      ) : (
                        filteredSubscribers.map((s) => (
                          <tr key={s.id}>
                            <td className="px-4 py-3 font-medium">{s.email}</td>
                            <td className="px-4 py-3 text-xs text-[#5A5B4E]">{s.source}</td>
                            <td className="px-4 py-3 text-xs text-[#7B7C70]">
                              {s.createdAt ? new Date(String(s.createdAt)).toLocaleString() : '—'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => deleteSubscriberAdmin(s.id)}
                                className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 12. ANALYTICS & REPORTS PAGE */}
            {tab === 'analytics' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Store Analytics &amp; Reports</h1>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv('kitchena-analytics-summary.csv', [
                        ['Metric', 'Value'],
                        ['Total Revenue', totalRevenue.toFixed(2)],
                        ['Average Order Value', avgOrderValue.toFixed(2)],
                        ['Total Orders', String(orders.length)],
                        ['Delivered Orders', String(deliveredOrdersCount)],
                        ['Cancelled Orders', String(cancelledOrdersCount)],
                        ['Total Inventory Units', String(totalInventoryUnits)],
                        ['Retail Inventory Valuation', totalInventoryValue.toFixed(2)],
                        ['Customers', String(allCustomers.length)],
                        ['Newsletter Subscribers', String(subscribers.length)],
                      ])
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-5 py-2 text-xs font-semibold text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Summary CSV</span>
                  </button>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-6">
                    <h2 className="font-display text-base font-bold">Order Status Breakdown</h2>
                    <div className="mt-4 space-y-3">
                      {(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map(
                        (st) => {
                          const cnt = orders.filter((o) => o.status === st).length;
                          const pct = orders.length ? Math.round((cnt / orders.length) * 100) : 0;
                          return (
                            <div key={st} className="space-y-1">
                              <div className="flex justify-between text-xs capitalize">
                                <span>{st}</span>
                                <span className="tabular-nums">
                                  {cnt} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#F6F4EE]">
                                <div className="h-full rounded-full bg-[#737A52]" style={{width: `${pct}%`}} />
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E3E0D7] bg-white p-6">
                    <h2 className="font-display text-base font-bold">Revenue &amp; Inventory Summary</h2>
                    <div className="mt-4 space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-[#5A5B4E]">Gross Active Revenue</span>
                        <span className="font-bold tabular-nums">
                          {formatCurrency(totalRevenue, siteSettings.currencySymbol)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5A5B4E]">Average Order Value</span>
                        <span className="font-bold tabular-nums">
                          {formatCurrency(avgOrderValue, siteSettings.currencySymbol)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5A5B4E]">Total Units in Stock</span>
                        <span className="font-bold tabular-nums">{totalInventoryUnits}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5A5B4E]">Retail Inventory Value</span>
                        <span className="font-bold tabular-nums">
                          {formatCurrency(totalInventoryValue, siteSettings.currencySymbol)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5A5B4E]">Published Articles &amp; Recipes</span>
                        <span className="font-bold tabular-nums">
                          {articles.filter((a) => a.published).length + recipes.filter((r) => r.published).length}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 13. LIVE ACTIVITY & AUDIT LOGS PAGE */}
            {tab === 'logs' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold">Live Activity &amp; Audit Logs ({filteredLogs.length})</h1>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv('kitchena-audit-logs.csv', [
                          ['Timestamp', 'Actor', 'Action', 'Detail'],
                          ...filteredLogs.map((l) => [String(l.createdAt || ''), l.actorEmail, l.action, l.detail]),
                        ])
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] bg-white px-4 py-2 text-xs font-semibold"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void clearActivityLogs()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear Logs</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#E3E0D7] bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E3E0D7] bg-[#F6F4EE] text-xs text-[#5A5B4E]">
                      <tr>
                        <th className="px-4 py-3">Time</th>
                        <th className="px-4 py-3">Action</th>
                        <th className="px-4 py-3">Detail</th>
                        <th className="px-4 py-3">Actor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E0D7]">
                      {filteredLogs.map((l) => (
                        <tr key={l.id}>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-[#7B7C70]">
                            {l.createdAt ? new Date(String(l.createdAt)).toLocaleString() : '—'}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#24251C]">{l.action}</td>
                          <td className="px-4 py-3 text-xs text-[#5A5B4E]">{l.detail}</td>
                          <td className="px-4 py-3 text-xs text-[#737A52]">{l.actorEmail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 14. SETTINGS & SECURITY PAGE */}
            {tab === 'settings' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingSettings(true);
                    try {
                      await saveSiteSettings(settingsDraft);
                    } finally {
                      setSavingSettings(false);
                    }
                  }}
                  className="space-y-5 rounded-3xl border border-[#E3E0D7] bg-white p-6 sm:p-8 lg:col-span-8"
                >
                  <h1 className="font-display text-2xl font-bold">Storefront &amp; Brand Settings</h1>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Brand Name</label>
                      <input
                        type="text"
                        value={settingsDraft.brandName}
                        onChange={(e) => setSettingsDraft({...settingsDraft, brandName: e.target.value})}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Tagline</label>
                      <input
                        type="text"
                        value={settingsDraft.tagline}
                        onChange={(e) => setSettingsDraft({...settingsDraft, tagline: e.target.value})}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#5A5B4E]">Announcement Bar Text</label>
                    <input
                      type="text"
                      value={settingsDraft.announcementText}
                      onChange={(e) => setSettingsDraft({...settingsDraft, announcementText: e.target.value})}
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                    />
                    <label className="mt-2 inline-flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={settingsDraft.announcementVisible}
                        onChange={(e) => setSettingsDraft({...settingsDraft, announcementVisible: e.target.checked})}
                      />
                      <span>Show announcement bar on storefront</span>
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Hero Label</label>
                      <input
                        type="text"
                        value={settingsDraft.heroLabel}
                        onChange={(e) => setSettingsDraft({...settingsDraft, heroLabel: e.target.value})}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Currency Symbol</label>
                      <input
                        type="text"
                        value={settingsDraft.currencySymbol}
                        onChange={(e) => setSettingsDraft({...settingsDraft, currencySymbol: e.target.value})}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#5A5B4E]">Hero Headline</label>
                    <input
                      type="text"
                      value={settingsDraft.heroTitle}
                      onChange={(e) => setSettingsDraft({...settingsDraft, heroTitle: e.target.value})}
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#5A5B4E]">Hero Description</label>
                    <textarea
                      rows={2}
                      value={settingsDraft.heroDescription}
                      onChange={(e) => setSettingsDraft({...settingsDraft, heroDescription: e.target.value})}
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Shipping Fee</label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={settingsDraft.shippingFee}
                        onChange={(e) => setSettingsDraft({...settingsDraft, shippingFee: Number(e.target.value)})}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Free Shipping Threshold</label>
                      <input
                        type="number"
                        min={0}
                        value={settingsDraft.freeShippingThreshold}
                        onChange={(e) =>
                          setSettingsDraft({...settingsDraft, freeShippingThreshold: Number(e.target.value)})
                        }
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Tax Rate (e.g. 0.08)</label>
                      <input
                        type="number"
                        min={0}
                        max={1}
                        step="0.01"
                        value={settingsDraft.taxRate}
                        onChange={(e) => setSettingsDraft({...settingsDraft, taxRate: Number(e.target.value)})}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Support Email</label>
                      <input
                        type="email"
                        value={settingsDraft.contactEmail}
                        onChange={(e) => setSettingsDraft({...settingsDraft, contactEmail: e.target.value})}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5A5B4E]">Support Phone</label>
                      <input
                        type="text"
                        value={settingsDraft.contactPhone}
                        onChange={(e) => setSettingsDraft({...settingsDraft, contactPhone: e.target.value})}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-7 py-3 text-sm font-semibold text-white"
                  >
                    {savingSettings ? <Spinner size="sm" /> : 'Save Storefront Settings'}
                  </button>
                </form>

                <div className="space-y-4 lg:col-span-4">
                  <div className="space-y-3 rounded-3xl border border-[#E3E0D7] bg-white p-6">
                    <div className="flex items-center gap-2 text-[#343A25]">
                      <ShieldCheck className="h-5 w-5" />
                      <h2 className="font-display text-base font-bold">Admin Security &amp; Live Sync</h2>
                    </div>
                    <p className="text-xs text-[#5A5B4E]">
                      Authorized Admin: <strong>{adminEmail}</strong>
                    </p>
                    <p className="text-xs text-[#5A5B4E]">
                      Real-Time Stream: <strong>{realtimeConnected ? 'Connected (Live)' : 'Reconnecting'}</strong>
                    </p>
                    <p className="text-xs text-[#5A5B4E]">
                      Active Storefront Sessions: <strong>{liveShoppers}</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => switchTab('profile')}
                      className="w-full rounded-full bg-[#F6F4EE] py-2.5 text-xs font-semibold text-[#24251C] hover:bg-[#EAE7DC]"
                    >
                      Open Admin Profile &amp; Password
                    </button>
                    <button
                      type="button"
                      onClick={handleSeed}
                      disabled={seeding}
                      className="w-full rounded-full border border-[#343A25] py-2.5 text-xs font-semibold text-[#343A25] hover:bg-[#EAE7DC]"
                    >
                      {seeding ? 'Resetting...' : 'Reset Starter Catalog'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="w-full rounded-full border border-red-200 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Sign Out of Admin Portal
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ADMIN PROFILE PAGE (/admin/profile) */}
            {tab === 'profile' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#E3E0D7] bg-white p-6">
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#343A25] text-[#F6F4EE]">
                      <UserCircle2 className="h-7 w-7" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#737A52]">
                        {adminProfile?.roleTitle || 'Store Administrator'}
                      </p>
                      <h1 className="font-display text-2xl font-bold text-[#24251C]">
                        {adminProfile?.displayName || 'Kitchena Administrator'}
                      </h1>
                      <p className="text-xs text-[#5A5B4E]">
                        {adminEmail} · Last login:{' '}
                        {adminProfile?.lastLoginAt
                          ? new Date(adminProfile.lastLoginAt).toLocaleString()
                          : 'Current session'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout of Admin Portal</span>
                  </button>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setSavingProfile(true);
                      try {
                        await saveAdminProfile({
                          displayName: profileDisplayName,
                          roleTitle: profileRoleTitle,
                          phone: profilePhone,
                          bio: profileBio,
                        });
                      } finally {
                        setSavingProfile(false);
                      }
                    }}
                    className="space-y-4 rounded-3xl border border-[#E3E0D7] bg-white p-6"
                  >
                    <h2 className="font-display text-lg font-bold">Profile Details</h2>
                    <div>
                      <label htmlFor="admin-prof-name" className="block text-xs font-medium text-[#5A5B4E]">
                        Display Name
                      </label>
                      <input
                        id="admin-prof-name"
                        type="text"
                        required
                        value={profileDisplayName}
                        onChange={(e) => setProfileDisplayName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="admin-prof-role" className="block text-xs font-medium text-[#5A5B4E]">
                          Role Title
                        </label>
                        <input
                          id="admin-prof-role"
                          type="text"
                          value={profileRoleTitle}
                          onChange={(e) => setProfileRoleTitle(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-prof-phone" className="block text-xs font-medium text-[#5A5B4E]">
                          Contact Phone
                        </label>
                        <input
                          id="admin-prof-phone"
                          type="tel"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="admin-prof-bio" className="block text-xs font-medium text-[#5A5B4E]">
                        Administrator Notes / Bio
                      </label>
                      <textarea
                        id="admin-prof-bio"
                        rows={3}
                        value={profileBio}
                        onChange={(e) => setProfileBio(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#24251C]"
                    >
                      {savingProfile ? <Spinner size="sm" /> : 'Save Admin Profile'}
                    </button>
                  </form>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setPassError('');
                      if (newAdminPass.length < 8) {
                        setPassError('New administrator password must be at least 8 characters.');
                        return;
                      }
                      if (newAdminPass !== confirmAdminPass) {
                        setPassError('New password confirmation does not match.');
                        return;
                      }
                      setSavingPass(true);
                      try {
                        await changeAdminPassword(currentPass, newAdminPass);
                        setCurrentPass('');
                        setNewAdminPass('');
                        setConfirmAdminPass('');
                      } catch (err: unknown) {
                        setPassError(err instanceof Error ? err.message : 'Unable to update password.');
                      } finally {
                        setSavingPass(false);
                      }
                    }}
                    className="space-y-4 rounded-3xl border border-[#E3E0D7] bg-white p-6"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-[#343A25]" />
                        <h2 className="font-display text-lg font-bold">Security &amp; Password</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPassFields((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#5A5B4E] hover:text-[#24251C]"
                      >
                        {showPassFields ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        <span>{showPassFields ? 'Hide' : 'Show'}</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#5A5B4E]">
                      Credentials are hashed on the server with scrypt and never stored in browser storage.
                    </p>
                    <div>
                      <label htmlFor="admin-cur-pass" className="block text-xs font-medium text-[#5A5B4E]">
                        Current Password
                      </label>
                      <input
                        id="admin-cur-pass"
                        type={showPassFields ? 'text' : 'password'}
                        required
                        value={currentPass}
                        onChange={(e) => setCurrentPass(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-new-pass" className="block text-xs font-medium text-[#5A5B4E]">
                        New Password (8+ chars)
                      </label>
                      <input
                        id="admin-new-pass"
                        type={showPassFields ? 'text' : 'password'}
                        required
                        value={newAdminPass}
                        onChange={(e) => setNewAdminPass(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-conf-pass" className="block text-xs font-medium text-[#5A5B4E]">
                        Confirm New Password
                      </label>
                      <input
                        id="admin-conf-pass"
                        type={showPassFields ? 'text' : 'password'}
                        required
                        value={confirmAdminPass}
                        onChange={(e) => setConfirmAdminPass(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                      />
                    </div>
                    {passError && (
                      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                        {passError}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={savingPass}
                      className="inline-flex items-center gap-2 rounded-full border border-[#343A25] px-6 py-2.5 text-xs font-semibold text-[#343A25] hover:bg-[#343A25] hover:text-white"
                    >
                      {savingPass ? <Spinner size="sm" /> : 'Update Administrator Password'}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* CREATE MANUAL ORDER MODAL */}
        {creatingOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await createManualOrder({
                    customerName: manualOrderDraft.customerName,
                    customerEmail: manualOrderDraft.customerEmail,
                    customerPhone: manualOrderDraft.customerPhone,
                    shippingAddress: {
                      street: manualOrderDraft.street,
                      city: manualOrderDraft.city,
                      state: manualOrderDraft.state,
                      postalCode: manualOrderDraft.postalCode,
                    },
                    deliveryMethod: manualOrderDraft.deliveryMethod,
                    paymentMethod: manualOrderDraft.paymentMethod,
                    status: manualOrderDraft.status,
                    items: [{productId: manualOrderDraft.productId, quantity: manualOrderDraft.quantity}],
                  });
                  setCreatingOrder(false);
                } catch (err) {
                  pushToast('error', err instanceof Error ? err.message : 'Unable to create order.');
                }
              }}
              className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Create Manual Order</h2>
                <button type="button" onClick={() => setCreatingOrder(false)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Customer Name"
                  value={manualOrderDraft.customerName}
                  onChange={(e) => setManualOrderDraft({...manualOrderDraft, customerName: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Customer Email"
                  value={manualOrderDraft.customerEmail}
                  onChange={(e) => setManualOrderDraft({...manualOrderDraft, customerEmail: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  aria-label="Order product"
                  value={manualOrderDraft.productId}
                  onChange={(e) => setManualOrderDraft({...manualOrderDraft, productId: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCurrency(getEffectivePrice(p), siteSettings.currencySymbol)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={manualOrderDraft.quantity}
                  onChange={(e) => setManualOrderDraft({...manualOrderDraft, quantity: Math.max(1, Number(e.target.value))})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Street Address"
                value={manualOrderDraft.street}
                onChange={(e) => setManualOrderDraft({...manualOrderDraft, street: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm"
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="City"
                  value={manualOrderDraft.city}
                  onChange={(e) => setManualOrderDraft({...manualOrderDraft, city: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm"
                />
                <select
                  value={manualOrderDraft.deliveryMethod}
                  onChange={(e) =>
                    setManualOrderDraft({...manualOrderDraft, deliveryMethod: e.target.value as 'standard' | 'express'})
                  }
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                >
                  <option value="standard">Standard</option>
                  <option value="express">Express</option>
                </select>
                <select
                  value={manualOrderDraft.status}
                  onChange={(e) => setManualOrderDraft({...manualOrderDraft, status: e.target.value as OrderStatus})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                >
                  {['pending', 'confirmed', 'processing', 'shipped', 'delivered'].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white">
                Create Order Live
              </button>
            </form>
          </div>
        )}

        {/* CUSTOMER MODAL */}
        {editingCustomer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await saveCustomer(editingCustomer);
                  setEditingCustomer(null);
                } catch (err) {
                  pushToast('error', err instanceof Error ? err.message : 'Unable to save customer.');
                }
              }}
              className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Customer Profile</h2>
                <button type="button" onClick={() => setEditingCustomer(null)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="Full Name"
                value={editingCustomer.displayName}
                onChange={(e) => setEditingCustomer({...editingCustomer, displayName: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={editingCustomer.email}
                onChange={(e) => setEditingCustomer({...editingCustomer, email: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder="Phone"
                value={editingCustomer.phone || ''}
                onChange={(e) => setEditingCustomer({...editingCustomer, phone: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <select
                value={editingCustomer.status}
                onChange={(e) =>
                  setEditingCustomer({...editingCustomer, status: e.target.value as 'active' | 'suspended'})
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
              <button type="submit" className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white">
                Save Customer
              </button>
            </form>
          </div>
        )}

        {/* PRODUCT EDIT MODAL */}
        {editingProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveProduct({
                  ...editingProduct,
                  slug: editingProduct.slug || slugify(editingProduct.name),
                });
                setEditingProduct(null);
              }}
              className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Product Editor</h2>
                <button type="button" onClick={() => setEditingProduct(null)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="Product Name"
                value={editingProduct.name}
                onChange={(e) =>
                  setEditingProduct({...editingProduct, name: e.target.value, slug: slugify(e.target.value)})
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={editingProduct.category}
                  onChange={(e) => setEditingProduct({...editingProduct, category: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Stock"
                  value={editingProduct.stock}
                  onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                />
                <input
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  placeholder="Price"
                  value={editingProduct.price}
                  onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Sale Price (optional)"
                  value={editingProduct.salePrice ?? ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      salePrice: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Image URLs (comma separated)"
                value={editingProduct.images.join(', ')}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    images: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder="Colors (comma separated)"
                value={editingProduct.colors.join(', ')}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    colors: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <textarea
                rows={3}
                placeholder="Product description"
                value={editingProduct.description}
                onChange={(e) => setEditingProduct({...editingProduct, description: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <div className="flex gap-6 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingProduct.featured}
                    onChange={(e) => setEditingProduct({...editingProduct, featured: e.target.checked})}
                  />
                  <span>Featured on Home</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingProduct.published}
                    onChange={(e) => setEditingProduct({...editingProduct, published: e.target.checked})}
                  />
                  <span>Published</span>
                </label>
              </div>
              <button type="submit" className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white">
                Save Product
              </button>
            </form>
          </div>
        )}

        {/* CATEGORY EDIT MODAL */}
        {editingCategory && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveCategory({
                  ...editingCategory,
                  slug: editingCategory.slug || slugify(editingCategory.name),
                });
                setEditingCategory(null);
              }}
              className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Category Editor</h2>
                <button type="button" onClick={() => setEditingCategory(null)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="Category Name"
                value={editingCategory.name}
                onChange={(e) =>
                  setEditingCategory({...editingCategory, name: e.target.value, slug: slugify(e.target.value)})
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder="Image URL"
                value={editingCategory.imageUrl}
                onChange={(e) => setEditingCategory({...editingCategory, imageUrl: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <textarea
                rows={3}
                placeholder="Description"
                value={editingCategory.description}
                onChange={(e) => setEditingCategory({...editingCategory, description: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
              />
              <button type="submit" className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white">
                Save Category
              </button>
            </form>
          </div>
        )}

        {/* ORDER INSPECT MODAL */}
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Order {selectedOrder.orderNumber}</h2>
                <button type="button" onClick={() => setSelectedOrder(null)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-1 rounded-xl bg-[#F6F4EE] p-4 text-xs">
                <p className="text-sm font-semibold">{selectedOrder.customerName}</p>
                <p>
                  {selectedOrder.customerEmail} {selectedOrder.customerPhone ? `· ${selectedOrder.customerPhone}` : ''}
                </p>
                <p>
                  {selectedOrder.shippingAddress.street}, {selectedOrder.shippingAddress.city},{' '}
                  {selectedOrder.shippingAddress.state} {selectedOrder.shippingAddress.postalCode}
                </p>
              </div>
              <div className="space-y-1.5 text-xs">
                {selectedOrder.items.map((it) => (
                  <div key={`${it.productId}-${it.color}`} className="flex justify-between">
                    <span>
                      {it.name} ({it.color}) × {it.quantity}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(it.price * it.quantity, siteSettings.currencySymbol)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-[#E3E0D7] pt-2 text-sm font-bold">
                  <span>Total</span>
                  <span>{formatCurrency(selectedOrder.total, siteSettings.currencySymbol)}</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A5B4E]">Tracking Number</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={trackingDraft}
                    onChange={(e) => setTrackingDraft(e.target.value)}
                    placeholder="e.g. 1Z999AA10123456784"
                    className="flex-1 rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void updateOrderStatus(selectedOrder.id, selectedOrder.status, trackingDraft.trim())
                    }
                    className="rounded-xl bg-[#343A25] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Save Tracking
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={async () => {
                        await updateOrderStatus(selectedOrder.id, st, trackingDraft.trim() || undefined);
                        setSelectedOrder({...selectedOrder, status: st, trackingNumber: trackingDraft.trim() || null});
                      }}
                      className={`rounded-full py-2 text-xs font-semibold capitalize ${
                        selectedOrder.status === st
                          ? 'bg-[#343A25] text-white'
                          : 'border border-[#E3E0D7] text-[#24251C] hover:bg-[#F6F4EE]'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handlePrintOrderInvoice(selectedOrder)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#343A25] py-2.5 text-xs font-semibold text-[#343A25]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Download Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteOrder(selectedOrder.id);
                    setSelectedOrder(null);
                  }}
                  className="rounded-full border border-red-200 px-5 py-2.5 text-xs font-semibold text-red-700"
                >
                  Delete Order
                </button>
              </div>
            </div>
          </div>
        )}

        {/* COUPON MODAL */}
        {editingCoupon && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveCoupon(editingCoupon);
                setEditingCoupon(null);
              }}
              className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Coupon Editor</h2>
                <button type="button" onClick={() => setEditingCoupon(null)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="Code (e.g. WELCOME10)"
                value={editingCoupon.code}
                onChange={(e) => setEditingCoupon({...editingCoupon, code: e.target.value.toUpperCase()})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 font-mono text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editingCoupon.type}
                  onChange={(e) => setEditingCoupon({...editingCoupon, type: e.target.value as 'percentage' | 'fixed'})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed ({siteSettings.currencySymbol.trim() || 'Rs.'})</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={editingCoupon.value}
                  onChange={(e) => setEditingCoupon({...editingCoupon, value: Number(e.target.value)})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Min Order"
                  value={editingCoupon.minOrderAmount}
                  onChange={(e) => setEditingCoupon({...editingCoupon, minOrderAmount: Number(e.target.value)})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                />
                <input
                  type="date"
                  value={editingCoupon.expiresAt || ''}
                  onChange={(e) => setEditingCoupon({...editingCoupon, expiresAt: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={editingCoupon.active}
                  onChange={(e) => setEditingCoupon({...editingCoupon, active: e.target.checked})}
                />
                <span>Coupon Active</span>
              </label>
              <button type="submit" className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white">
                Save Coupon
              </button>
            </form>
          </div>
        )}

        {/* ARTICLE MODAL */}
        {editingArticle && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveArticle({
                  ...editingArticle,
                  slug: editingArticle.slug || slugify(editingArticle.title),
                });
                setEditingArticle(null);
              }}
              className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Article Editor</h2>
                <button type="button" onClick={() => setEditingArticle(null)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="Article Title"
                value={editingArticle.title}
                onChange={(e) =>
                  setEditingArticle({...editingArticle, title: e.target.value, slug: slugify(e.target.value)})
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editingArticle.category}
                  onChange={(e) => setEditingArticle({...editingArticle, category: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                >
                  {['Cooking Tips', 'Product Guides', 'Healthy Eating', 'Kitchen Lifestyle'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={editingArticle.placement}
                  onChange={(e) =>
                    setEditingArticle({...editingArticle, placement: e.target.value as ArticlePlacement})
                  }
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                >
                  <option value="featured_journal">Featured Journal</option>
                  <option value="explore_main">Explore Kitchen Living Main</option>
                  <option value="explore_secondary">Explore Secondary Card</option>
                  <option value="editors_pick">Editor&apos;s Pick</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Image URL"
                value={editingArticle.imageUrl}
                onChange={(e) => setEditingArticle({...editingArticle, imageUrl: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Short excerpt"
                value={editingArticle.excerpt}
                onChange={(e) => setEditingArticle({...editingArticle, excerpt: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <textarea
                rows={5}
                placeholder="Full editorial content"
                value={editingArticle.content}
                onChange={(e) => setEditingArticle({...editingArticle, content: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={editingArticle.published}
                  onChange={(e) => setEditingArticle({...editingArticle, published: e.target.checked})}
                />
                <span>Published</span>
              </label>
              <button type="submit" className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white">
                Save Article
              </button>
            </form>
          </div>
        )}

        {/* RECIPE MODAL */}
        {editingRecipe && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveRecipe({
                  ...editingRecipe,
                  slug: editingRecipe.slug || slugify(editingRecipe.title),
                });
                setEditingRecipe(null);
              }}
              className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Recipe Editor</h2>
                <button type="button" onClick={() => setEditingRecipe(null)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <input
                type="text"
                required
                placeholder="Recipe Title"
                value={editingRecipe.title}
                onChange={(e) =>
                  setEditingRecipe({...editingRecipe, title: e.target.value, slug: slugify(e.target.value)})
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Category"
                  value={editingRecipe.category}
                  onChange={(e) => setEditingRecipe({...editingRecipe, category: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Cook Time"
                  value={editingRecipe.cookTime}
                  onChange={(e) => setEditingRecipe({...editingRecipe, cookTime: e.target.value})}
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                />
                <select
                  value={editingRecipe.difficulty}
                  onChange={(e) =>
                    setEditingRecipe({...editingRecipe, difficulty: e.target.value as 'Easy' | 'Medium' | 'Chef'})
                  }
                  className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Chef">Chef</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Image URL"
                value={editingRecipe.imageUrl}
                onChange={(e) => setEditingRecipe({...editingRecipe, imageUrl: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Short description"
                value={editingRecipe.description}
                onChange={(e) => setEditingRecipe({...editingRecipe, description: e.target.value})}
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <textarea
                rows={3}
                placeholder="Ingredients (one per line)"
                value={editingRecipe.ingredients.join('\n')}
                onChange={(e) =>
                  setEditingRecipe({
                    ...editingRecipe,
                    ingredients: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean),
                  })
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <textarea
                rows={3}
                placeholder="Preparation steps (one per line)"
                value={editingRecipe.instructions.join('\n')}
                onChange={(e) =>
                  setEditingRecipe({
                    ...editingRecipe,
                    instructions: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean),
                  })
                }
                className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
              />
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={editingRecipe.published}
                  onChange={(e) => setEditingRecipe({...editingRecipe, published: e.target.checked})}
                />
                <span>Published</span>
              </label>
              <button type="submit" className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white">
                Save Recipe
              </button>
            </form>
          </div>
        )}

        {/* PROJECT MODAL */}
        {editingProject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveProject(editingProject);
                setEditingProject(null);
              }}
              className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Project Editor</h2>
                <button type="button" onClick={() => setEditingProject(null)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A5B4E]">Project Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Autumn Brass Cookware Drop"
                  value={editingProject.title}
                  onChange={(e) => setEditingProject({...editingProject, title: e.target.value})}
                  className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5A5B4E]">Category</label>
                  <input
                    type="text"
                    value={editingProject.category}
                    onChange={(e) => setEditingProject({...editingProject, category: e.target.value})}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A5B4E]">Status</label>
                  <select
                    value={editingProject.status}
                    onChange={(e) =>
                      setEditingProject({...editingProject, status: e.target.value as ProjectStatus})
                    }
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                  >
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="paused">Paused</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A5B4E]">Owner / Lead</label>
                  <input
                    type="text"
                    value={editingProject.owner}
                    onChange={(e) => setEditingProject({...editingProject, owner: e.target.value})}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A5B4E]">Due Date</label>
                  <input
                    type="date"
                    value={editingProject.dueDate}
                    onChange={(e) => setEditingProject({...editingProject, dueDate: e.target.value})}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A5B4E]">
                    Budget ({siteSettings.currencySymbol.trim() || 'Rs.'})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingProject.budget ?? 0}
                    onChange={(e) => setEditingProject({...editingProject, budget: Number(e.target.value)})}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A5B4E]">Progress ({editingProject.progress}%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editingProject.progress}
                    onChange={(e) => setEditingProject({...editingProject, progress: Number(e.target.value)})}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A5B4E]">Summary</label>
                <textarea
                  rows={3}
                  value={editingProject.summary}
                  onChange={(e) => setEditingProject({...editingProject, summary: e.target.value})}
                  className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                />
              </div>
              <button type="submit" className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white">
                Save Project
              </button>
            </form>
          </div>
        )}
      </div>
    </AdminAuthGate>
  );
};
