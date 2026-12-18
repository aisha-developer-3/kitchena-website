import React, {useState} from 'react';
import {Heart, KeyRound, LogOut, MapPin, Package, Plus, Trash2, User as UserIcon} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import type {Order, ShippingAddress} from '../types';
import {formatCurrency, isValidEmail} from '../utils/commerce';
import {DashboardSkeleton, Spinner} from './Loaders';
import {ProductCard} from './ProductCard';

type AccountTab = 'overview' | 'orders' | 'wishlist' | 'addresses' | 'settings';

export const CustomerAccountPage: React.FC<{
  initialTab?: string;
  initialAuthMode?: 'login' | 'register' | 'forgot';
  onNavigate: (path: string) => void;
}> = ({initialTab, initialAuthMode = 'login', onNavigate}) => {
  const {
    authReady,
    activeCustomer,
    isCustomerSignedIn,
    orders,
    wishlist,
    products,
    siteSettings,
    signInWithCredentials,
    signInWithGoogle,
    resetPassword,
    changeUserPassword,
    logoutUser,
    updateCustomerProfile,
    cancelCustomerOrder,
  } = useStore();

  const [tab, setTab] = useState<AccountTab>((initialTab as AccountTab) || 'overview');
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>(initialAuthMode);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  React.useEffect(() => {
    setAuthMode(initialAuthMode);
    setAuthError('');
    setAuthNotice('');
  }, [initialAuthMode]);

  React.useEffect(() => {
    if (initialTab) {
      setTab(initialTab as AccountTab);
    }
  }, [initialTab]);

  // Profile & address editing
  const [profileName, setProfileName] = useState(activeCustomer?.displayName || '');
  const [profilePhone, setProfilePhone] = useState(activeCustomer?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  React.useEffect(() => {
    if (activeCustomer) {
      setProfileName(activeCustomer.displayName || '');
      setProfilePhone(activeCustomer.phone || '');
    }
  }, [activeCustomer]);

  const [newAddr, setNewAddr] = useState<ShippingAddress>({
    fullName: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
  });

  if (!authReady) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <DashboardSkeleton />
      </main>
    );
  }

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      onNavigate('/account');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    if (!isValidEmail(emailInput)) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'forgot') {
        await resetPassword(emailInput.trim());
        setAuthNotice('Password reset link sent. Check your inbox.');
      } else if (authMode === 'register') {
        if (!nameInput.trim() || passInput.length < 6) {
          setAuthError('Name and password (at least 6 characters) are required.');
          setAuthBusy(false);
          return;
        }
        const res = await signInWithCredentials(emailInput.trim(), passInput, {
          mode: 'register',
          displayName: nameInput.trim(),
        });
        if (res.role === 'admin') {
          onNavigate('/admin/dashboard');
        }
      } else {
        if (!passInput) {
          setAuthError('Please enter your password.');
          setAuthBusy(false);
          return;
        }
        const res = await signInWithCredentials(emailInput.trim(), passInput, {mode: 'login'});
        if (res.role === 'admin') {
          onNavigate('/admin/dashboard');
        }
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : String(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  if (!isCustomerSignedIn) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6 rounded-3xl border border-[#E3E0D7] bg-white p-7 sm:p-10">
            <p className="text-xs font-semibold tracking-widest text-[#737A52] uppercase">Customer Account</p>
            <h1 className="mt-2 font-display text-2xl font-bold text-[#24251C]">
              {authMode === 'login'
                ? 'Sign in to Kitchena'
                : authMode === 'register'
                ? 'Create your Kitchena account'
                : 'Reset your password'}
            </h1>
            <p className="mt-1.5 text-sm text-[#5A5B4E]">
              Track deliveries, save favorite cookware, and sync your cart across devices.
            </p>

            {/* Primary Google Sign-In */}
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleLogin}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-full border border-[#D8C9B4] bg-[#F6F4EE] py-3 text-sm font-semibold text-[#24251C] hover:bg-[#EAE7DC] transition-colors"
            >
              {authBusy ? (
                <Spinner size="sm" />
              ) : (
                <>
                  <svg className="h-4 w-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <div className="my-6 flex items-center gap-3 text-xs text-[#7B7C70]">
              <span className="h-px flex-1 bg-[#E3E0D7]" />
              <span>or use email</span>
              <span className="h-px flex-1 bg-[#E3E0D7]" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#5A5B4E]">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#5A5B4E]">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                />
              </div>

              {authMode !== 'forgot' && (
                <div>
                  <label htmlFor="auth-pass" className="block text-xs font-medium text-[#5A5B4E]">
                    Password
                  </label>
                  <input
                    id="auth-pass"
                    type="password"
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                  />
                </div>
              )}

              {authError && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{authError}</p>}
              {authNotice && <p className="rounded-xl bg-[#EAE7DC] p-3 text-xs text-[#24251C]">{authNotice}</p>}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white hover:bg-[#24251C]"
              >
                {authBusy ? (
                  <Spinner size="sm" />
                ) : authMode === 'login' ? (
                  'Sign In'
                ) : authMode === 'register' ? (
                  'Create Account'
                ) : (
                  'Send Reset Link'
                )}
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A5B4E]">
              {authMode !== 'register' ? (
                <button type="button" onClick={() => setAuthMode('register')} className="hover:underline">
                  Create an account
                </button>
              ) : (
                <button type="button" onClick={() => setAuthMode('login')} className="hover:underline">
                  Already have an account? Sign in
                </button>
              )}

              {authMode !== 'forgot' ? (
                <button type="button" onClick={() => setAuthMode('forgot')} className="hover:underline">
                  Forgot password?
                </button>
              ) : (
                <button type="button" onClick={() => setAuthMode('login')} className="hover:underline">
                  Back to sign in
                </button>
              )}
            </div>
          </div>

          {/* Guest Quick Access for Wishlist & Local Orders */}
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-3xl border border-[#E3E0D7] bg-[#EAE7DC]/60 p-7">
              <h2 className="font-display text-lg font-bold text-[#24251C]">
                Saved Wishlist ({savedProducts.length})
              </h2>
              <p className="mt-1 text-xs text-[#5A5B4E]">
                Sign in with Google above to sync your saved cookware across devices.
              </p>
              {savedProducts.length > 0 && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {savedProducts.slice(0, 2).map((p) => (
                    <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
                  ))}
                </div>
              )}
            </div>

            {orders.length > 0 && (
              <div className="rounded-3xl border border-[#E3E0D7] bg-white p-7">
                <h2 className="font-display text-lg font-bold text-[#24251C]">Recent Local Orders</h2>
                <div className="mt-4 space-y-3">
                  {orders.slice(0, 3).map((ord) => (
                    <div key={ord.id} className="flex items-center justify-between rounded-xl bg-[#F6F4EE] p-3 text-sm">
                      <div>
                        <p className="font-mono font-semibold">{ord.orderNumber}</p>
                        <p className="text-xs text-[#5A5B4E] capitalize">{ord.status}</p>
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(ord.total, siteSettings.currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateCustomerProfile({displayName: profileName, phone: profilePhone});
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddr.street.trim() || !newAddr.city.trim()) return;
    const current = activeCustomer?.savedAddresses || [];
    if (current.length >= 5) return;
    await updateCustomerProfile({
      savedAddresses: [...current, {...newAddr, fullName: newAddr.fullName || activeCustomer?.displayName || 'Home'}],
    });
    setNewAddr({fullName: '', street: '', city: '', state: '', postalCode: '', country: 'Pakistan'});
  };

  const handleDeleteAddress = async (idx: number) => {
    const current = activeCustomer?.savedAddresses || [];
    await updateCustomerProfile({savedAddresses: current.filter((_, i) => i !== idx)});
  };

  const handleChangePass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) return;
    setSavingPass(true);
    try {
      await changeUserPassword(newPass);
      setNewPass('');
    } finally {
      setSavingPass(false);
    }
  };

  const tabs: {id: AccountTab; label: string; icon: React.ComponentType<{className?: string}>}[] = [
    {id: 'overview', label: 'Overview', icon: UserIcon},
    {id: 'orders', label: 'My Orders', icon: Package},
    {id: 'wishlist', label: 'Wishlist', icon: Heart},
    {id: 'addresses', label: 'Saved Addresses', icon: MapPin},
    {id: 'settings', label: 'Profile & Security', icon: KeyRound},
  ];

  const orderSteps = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3E0D7] pb-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-[#737A52] uppercase">Customer Portal</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#24251C]">
            Welcome, {activeCustomer?.displayName || 'Chef'}
          </h1>
          <p className="text-sm text-[#5A5B4E]">{activeCustomer?.email}</p>
        </div>
        <button
          type="button"
          onClick={logoutUser}
          className="inline-flex items-center gap-2 rounded-full border border-[#E3E0D7] bg-white px-5 py-2 text-xs font-semibold text-[#24251C] hover:bg-[#EAE7DC]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3 space-y-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-colors ${
                  active ? 'bg-[#343A25] text-white' : 'bg-white text-[#5A5B4E] hover:bg-[#EAE7DC] hover:text-[#24251C]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#E3E0D7] bg-white p-5">
                  <p className="text-xs text-[#5A5B4E]">Orders Placed</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">{orders.length}</p>
                </div>
                <div className="rounded-2xl border border-[#E3E0D7] bg-white p-5">
                  <p className="text-xs text-[#5A5B4E]">Saved Wishlist</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">{savedProducts.length}</p>
                </div>
                <div className="rounded-2xl border border-[#E3E0D7] bg-white p-5">
                  <p className="text-xs text-[#5A5B4E]">Saved Addresses</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                    {activeCustomer?.savedAddresses?.length || 0}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E3E0D7] bg-white p-6">
                <h2 className="font-display text-lg font-bold">Recent Order Activity</h2>
                {orders.length === 0 ? (
                  <p className="mt-3 text-sm text-[#5A5B4E]">You have not placed an order yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {orders.slice(0, 3).map((ord) => (
                      <div key={ord.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F6F4EE] p-4 text-sm">
                        <div>
                          <p className="font-mono font-semibold">{ord.orderNumber}</p>
                          <p className="text-xs text-[#5A5B4E] capitalize">Status: {ord.status}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrder(ord);
                            setTab('orders');
                          }}
                          className="text-xs font-semibold text-[#343A25] hover:underline"
                        >
                          View Details →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">My Orders</h2>
              {orders.length === 0 ? (
                <div className="rounded-2xl border border-[#E3E0D7] bg-white p-8 text-center">
                  <p className="text-sm text-[#5A5B4E]">No orders yet.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/shop')}
                    className="mt-4 rounded-full bg-[#343A25] px-6 py-2.5 text-xs font-semibold text-white"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                orders.map((ord) => {
                  const activeIdx = orderSteps.indexOf(ord.status);
                  return (
                    <div key={ord.id} className="rounded-2xl border border-[#E3E0D7] bg-white p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-mono text-sm font-bold">{ord.orderNumber}</p>
                          <p className="text-xs text-[#5A5B4E] capitalize">
                            Status: <strong>{ord.status}</strong>
                            {ord.trackingNumber ? ` · Tracking: ${ord.trackingNumber}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-display text-base font-bold tabular-nums">
                            {formatCurrency(ord.total, siteSettings.currencySymbol)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(selectedOrder?.id === ord.id ? null : ord)}
                            className="rounded-full border border-[#E3E0D7] px-3.5 py-1.5 text-xs font-medium"
                          >
                            {selectedOrder?.id === ord.id ? 'Hide Tracking' : 'Track & Details'}
                          </button>
                          {ord.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => cancelCustomerOrder(ord.id)}
                              className="rounded-full border border-red-200 px-3.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>

                      {selectedOrder?.id === ord.id && (
                        <div className="border-t border-[#E3E0D7] pt-4 space-y-4">
                          {ord.status !== 'cancelled' && (
                            <div className="grid grid-cols-5 gap-2">
                              {orderSteps.map((s, idx) => (
                                <div key={s} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      idx <= activeIdx ? 'bg-[#343A25]' : 'bg-[#E3E0D7]'
                                    }`}
                                  />
                                  <p className="text-[11px] capitalize text-[#5A5B4E]">{s}</p>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="space-y-2 text-xs text-[#5A5B4E]">
                            {ord.items.map((item) => (
                              <div key={`${item.productId}-${item.color}`} className="flex justify-between">
                                <span>
                                  {item.name} ({item.color}) × {item.quantity}
                                </span>
                                <span className="tabular-nums font-medium text-[#24251C]">
                                  {formatCurrency(item.price * item.quantity, siteSettings.currencySymbol)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div>
              <h2 className="font-display text-xl font-bold">Saved Wishlist</h2>
              {savedProducts.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-[#E3E0D7] bg-white p-8 text-center">
                  <p className="text-sm text-[#5A5B4E]">Your wishlist is empty.</p>
                </div>
              ) : (
                <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {savedProducts.map((p) => (
                    <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-bold">Saved Shipping Addresses</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {(activeCustomer?.savedAddresses || []).map((addr, idx) => (
                  <div key={idx} className="flex items-start justify-between rounded-2xl border border-[#E3E0D7] bg-white p-5 text-sm">
                    <div>
                      <p className="font-semibold">{addr.fullName}</p>
                      <p className="text-[#5A5B4E]">{addr.street}</p>
                      <p className="text-[#5A5B4E]">
                        {addr.city}, {addr.state} {addr.postalCode}
                      </p>
                      <p className="text-xs text-[#737A52]">{addr.country}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove address ${addr.street}`}
                      onClick={() => handleDeleteAddress(idx)}
                      className="rounded-lg p-1.5 text-[#7B7C70] hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddAddress} className="rounded-2xl border border-[#E3E0D7] bg-white p-6 space-y-4">
                <h3 className="font-display text-base font-bold">Add New Address</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Recipient Full Name"
                    value={newAddr.fullName}
                    onChange={(e) => setNewAddr({...newAddr, fullName: e.target.value})}
                    className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Street Address"
                    value={newAddr.street}
                    onChange={(e) => setNewAddr({...newAddr, street: e.target.value})}
                    className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="City"
                    value={newAddr.city}
                    onChange={(e) => setNewAddr({...newAddr, city: e.target.value})}
                    className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="State / Region"
                    value={newAddr.state}
                    onChange={(e) => setNewAddr({...newAddr, state: e.target.value})}
                    className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Postal Code"
                    value={newAddr.postalCode}
                    onChange={(e) => setNewAddr({...newAddr, postalCode: e.target.value})}
                    className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Country"
                    value={newAddr.country}
                    onChange={(e) => setNewAddr({...newAddr, country: e.target.value})}
                    className="rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-5 py-2.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save Address</span>
                </button>
              </form>
            </div>
          )}

          {tab === 'settings' && (
            <div className="grid gap-6 md:grid-cols-2">
              <form onSubmit={handleSaveProfile} className="rounded-2xl border border-[#E3E0D7] bg-white p-6 space-y-4">
                <h2 className="font-display text-lg font-bold">Profile Settings</h2>
                <div>
                  <label htmlFor="prof-name" className="block text-xs font-medium text-[#5A5B4E]">
                    Display Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-phone" className="block text-xs font-medium text-[#5A5B4E]">
                    Phone Number
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-full bg-[#343A25] px-6 py-2.5 text-xs font-semibold text-white"
                >
                  {savingProfile ? <Spinner size="sm" /> : 'Update Profile'}
                </button>
              </form>

              <form onSubmit={handleChangePass} className="rounded-2xl border border-[#E3E0D7] bg-white p-6 space-y-4">
                <h2 className="font-display text-lg font-bold">Password Settings</h2>
                <p className="text-xs text-[#5A5B4E]">
                  Set or update an account password (for email/password enabled accounts).
                </p>
                <div>
                  <label htmlFor="new-pass" className="block text-xs font-medium text-[#5A5B4E]">
                    New Password
                  </label>
                  <input
                    id="new-pass"
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPass || newPass.length < 6}
                  className="rounded-full border border-[#343A25] px-6 py-2.5 text-xs font-semibold text-[#343A25] hover:bg-[#343A25] hover:text-white disabled:opacity-50"
                >
                  {savingPass ? <Spinner size="sm" /> : 'Update Password'}
                </button>
              </form>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
