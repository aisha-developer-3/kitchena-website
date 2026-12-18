import React, {lazy, Suspense, useCallback, useEffect, useState} from 'react';
import {CheckCircle2, Info, X, XCircle} from 'lucide-react';
import {AdminAuthGate} from './components/AdminAuthGate';
import {CartDrawer} from './components/CartDrawer';
import {CheckoutPage} from './components/CheckoutPage';
import {CustomerAccountPage} from './components/CustomerAccountPage';
import {ErrorBoundary} from './components/ErrorBoundary';
import {Footer} from './components/Footer';
import {Header} from './components/Header';
import {HomePage} from './components/HomePage';
import {JournalPage} from './components/JournalPage';
import {InitialAppLoader, Spinner, TopProgressBar} from './components/Loaders';
import {OfflineIndicator, PWAUpdateToast} from './components/PWAWidgets';
import {ProductDetailPage} from './components/ProductDetailPage';
import {RecipesPage} from './components/RecipesPage';
import {SearchOverlay} from './components/SearchWidgets';
import {ShopPage} from './components/ShopPage';
import {CollectionsPage, ContactPage, InfoPage} from './components/SupportPages';
import {StoreProvider, useStore} from './context/StoreContext';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({default: m.AdminDashboard}))
);

function parseLocation() {
  const rawPath = window.location.pathname || '/';
  const normalizedPath = rawPath.length > 1 && rawPath.endsWith('/') ? rawPath.slice(0, -1) : rawPath;
  const search = new URLSearchParams(window.location.search);
  return {path: normalizedPath, search};
}

const ToastRegion: React.FC = () => {
  const {toasts, dismissToast} = useStore();
  if (toasts.length === 0) return null;
  return (
    <div aria-live="polite" className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-2.5 rounded-2xl border border-[#E3E0D7] bg-white px-4 py-3 text-xs font-medium text-[#24251C] shadow-lg"
        >
          {t.type === 'success' && <CheckCircle2 className="h-4 w-4 text-[#343A25] shrink-0" />}
          {t.type === 'error' && <XCircle className="h-4 w-4 text-red-700 shrink-0" />}
          {t.type === 'info' && <Info className="h-4 w-4 text-[#737A52] shrink-0" />}
          <span className="flex-1">{t.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(t.id)}
            className="rounded-full p-0.5 text-[#7B7C70] hover:bg-[#F6F4EE]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

const KitchenaRouter: React.FC = () => {
  const {initialLoading, isAdmin, adminChecking, isCustomerSignedIn} = useStore();
  const [loc, setLoc] = useState(parseLocation);
  const [navLoading, setNavLoading] = useState(false);

  useEffect(() => {
    const onPop = () => setLoc(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname + window.location.search) return;
    setNavLoading(true);
    window.history.pushState({}, '', to);
    setLoc(parseLocation());
    window.scrollTo({top: 0, behavior: 'smooth'});
    setTimeout(() => setNavLoading(false), 180);
  }, []);

  const isAdminArea = loc.path === '/admin' || loc.path.startsWith('/admin/');

  // Enforce protected /admin/* redirects and authenticated /admin -> /admin/dashboard redirect
  useEffect(() => {
    if (adminChecking) return;
    if (isAdminArea && !isAdmin && loc.path !== '/admin') {
      window.history.replaceState({}, '', '/admin');
      setLoc(parseLocation());
    } else if (isAdmin && loc.path === '/admin') {
      window.history.replaceState({}, '', '/admin/dashboard');
      setLoc(parseLocation());
    }
  }, [adminChecking, isAdmin, isAdminArea, loc.path]);

  // Dynamic SEO page title
  useEffect(() => {
    const p = loc.path;
    if (p === '/admin') {
      document.title = isAdmin ? 'Dashboard — Kitchena Administrator Portal' : 'Administrator Portal — Kitchena';
    } else if (p === '/admin/projects') {
      document.title = 'Manage Projects — Kitchena Administrator Portal';
    } else if (p === '/admin/settings') {
      document.title = 'Website Settings — Kitchena Administrator Portal';
    } else if (p === '/admin/profile') {
      document.title = 'Admin Profile — Kitchena Administrator Portal';
    } else if (p.startsWith('/admin/')) {
      document.title = 'Dashboard — Kitchena Administrator Portal';
    } else if (p.startsWith('/signin') || p.startsWith('/login')) {
      document.title = isAdmin
        ? 'Dashboard — Kitchena Administrator Portal'
        : isCustomerSignedIn
        ? 'Customer Account — Kitchena'
        : 'Sign In — Kitchena';
    } else if (p.startsWith('/shop')) document.title = 'Shop Kitchenware — Kitchena';
    else if (p.startsWith('/collections')) document.title = 'Collections — Kitchena';
    else if (p.startsWith('/recipes')) document.title = 'Recipes — Kitchena';
    else if (p.startsWith('/journal')) document.title = 'Kitchen Journal — Kitchena';
    else if (p.startsWith('/checkout')) document.title = 'Checkout — Kitchena';
    else if (p.startsWith('/account')) document.title = 'Customer Account — Kitchena';
    else if (p.startsWith('/contact')) document.title = 'Contact Us — Kitchena';
    else document.title = 'Kitchena — Curated Kitchenware & Home Cooking';
  }, [loc.path, isAdmin, isCustomerSignedIn]);

  // Isolated /admin and /admin/* portal routing (never shows the public homepage on /admin)
  if (isAdminArea) {
    if (adminChecking) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F4EE]">
          <Spinner size="lg" className="text-[#343A25]" label="Verifying administrator session" />
        </div>
      );
    }

    if (!isAdmin) {
      return (
        <>
          <TopProgressBar active={navLoading} />
          <AdminAuthGate mode="strict-admin" onNavigate={navigate}>
            <div />
          </AdminAuthGate>
          <ToastRegion />
        </>
      );
    }

    const activeAdminPath = loc.path === '/admin' ? '/admin/dashboard' : loc.path;
    return (
      <>
        <TopProgressBar active={navLoading} />
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#F6F4EE]">
              <Spinner size="lg" className="text-[#343A25]" label="Loading Kitchena Administrator Portal" />
            </div>
          }
        >
          <AdminDashboard currentPath={activeAdminPath} onNavigate={navigate} />
        </Suspense>
        <ToastRegion />
      </>
    );
  }

  // Unified storefront member/admin sign-in page at /signin and /login
  if (loc.path === '/signin' || loc.path === '/login') {
    if (isAdmin) {
      return (
        <>
          <TopProgressBar active={navLoading} />
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center bg-[#F6F4EE]">
                <Spinner size="lg" className="text-[#343A25]" label="Opening Administrator Dashboard" />
              </div>
            }
          >
            <AdminDashboard currentPath="/admin/dashboard" onNavigate={navigate} />
          </Suspense>
          <ToastRegion />
        </>
      );
    }
    if (!isCustomerSignedIn) {
      return (
        <>
          <TopProgressBar active={navLoading} />
          <AdminAuthGate mode="unified" onNavigate={navigate}>
            <div />
          </AdminAuthGate>
          <ToastRegion />
        </>
      );
    }
  }

  const renderPage = () => {
    const {path, search} = loc;
    if (path === '/' || path === '' || path === '/store') {
      return <HomePage onNavigate={navigate} />;
    }
    if (path === '/shop') {
      return (
        <ShopPage
          initialCategory={search.get('category') || 'All'}
          initialQuery={search.get('q') || ''}
          onNavigate={navigate}
        />
      );
    }
    if (path.startsWith('/product/')) {
      const slug = decodeURIComponent(path.replace('/product/', '').split('/')[0]);
      return <ProductDetailPage slug={slug} onNavigate={navigate} />;
    }
    if (path === '/collections') {
      return <CollectionsPage onNavigate={navigate} />;
    }
    if (path === '/recipes') {
      return <RecipesPage onNavigate={navigate} />;
    }
    if (path.startsWith('/recipes/')) {
      const slug = decodeURIComponent(path.replace('/recipes/', '').split('/')[0]);
      return <RecipesPage slug={slug} onNavigate={navigate} />;
    }
    if (path === '/journal') {
      return <JournalPage onNavigate={navigate} />;
    }
    if (path.startsWith('/journal/')) {
      const slug = decodeURIComponent(path.replace('/journal/', '').split('/')[0]);
      return <JournalPage slug={slug} onNavigate={navigate} />;
    }
    if (path === '/checkout') {
      return <CheckoutPage onNavigate={navigate} />;
    }
    if (path === '/account' || ((path === '/signin' || path === '/login') && isCustomerSignedIn)) {
      const modeParam = search.get('mode');
      const initialAuthMode =
        modeParam === 'register' || modeParam === 'forgot' ? modeParam : 'login';
      return (
        <CustomerAccountPage
          initialTab={search.get('tab') || undefined}
          initialAuthMode={initialAuthMode}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/contact') {
      return <ContactPage />;
    }
    if (path === '/shipping') return <InfoPage type="shipping" />;
    if (path === '/returns') return <InfoPage type="returns" />;
    if (path === '/faq') return <InfoPage type="faq" />;
    if (path === '/privacy') return <InfoPage type="privacy" />;
    if (path === '/terms') return <InfoPage type="terms" />;

    return <HomePage onNavigate={navigate} />;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F4EE] text-[#24251C]">
      <InitialAppLoader visible={initialLoading} />
      <TopProgressBar active={navLoading} />
      {isAdmin && (
        <div className="bg-[#24251C] px-4 py-2 text-xs text-[#F6F4EE]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <span>Storefront Preview Mode — Changes made in Administrator Portal sync here in real time.</span>
            <button
              type="button"
              onClick={() => navigate('/admin/dashboard')}
              className="rounded-full bg-[#EAE7DC] px-3.5 py-1 text-xs font-semibold text-[#24251C] hover:bg-white"
            >
              Back to Admin Portal
            </button>
          </div>
        </div>
      )}
      <Header currentPath={loc.path} onNavigate={navigate} />
      <div className="flex-1">{renderPage()}</div>
      <Footer onNavigate={navigate} />
      <CartDrawer onNavigate={navigate} />
      <SearchOverlay onNavigate={navigate} />
      <OfflineIndicator />
      <PWAUpdateToast />
      <ToastRegion />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <KitchenaRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
