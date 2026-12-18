import React, {useState} from 'react';
import {ChevronDown, Heart, Menu, Search, ShoppingBag, User as UserIcon, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {MobileResponsivePopup} from './MobileResponsivePopup';
import {PWAInstallButton} from './PWAWidgets';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const Header: React.FC<HeaderProps> = ({currentPath, onNavigate}) => {
  const {siteSettings, cart, wishlist, isAdmin, isCustomerSignedIn, setIsCartOpen, setIsSearchOpen, categories} = useStore();
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navItems = [
    {label: 'Home', path: '/'},
    {label: 'Shop', path: '/shop', hasMega: true},
    {label: 'Collections', path: '/collections'},
    {label: 'Recipes', path: '/recipes'},
    {label: 'News', path: '/journal'},
    {label: 'Contact', path: '/contact'},
  ];

  const isActive = (path: string) => {
    if (path === '/') return currentPath === '/' || currentPath === '' || currentPath === '/store';
    return currentPath.startsWith(path);
  };

  return (
    <div className="sticky top-0 z-40">
      {siteSettings.announcementVisible && !announcementDismissed && (
        <div className="bg-[#343A25] text-[#F6F4EE]">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 text-xs sm:px-6">
            <span className="w-6 shrink-0" aria-hidden="true" />
            <p className="truncate text-center font-medium tracking-wide">{siteSettings.announcementText}</p>
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={() => setAnnouncementDismissed(true)}
              className="rounded-full p-1 text-[#D8C9B4] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <header
        className="border-b border-[#E3E0D7] bg-[#F6F4EE]/95 backdrop-blur-md"
        onMouseLeave={() => setMegaMenuOpen(false)}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:gap-4 xl:gap-8">
          {/* Zone 1: Brand Mark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#343A25]"
          >
            <span className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-[#343A25] text-[#F6F4EE]">
              <svg className="h-4.5 w-4.5 sm:h-5 sm:w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 10h14v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-7Z" />
                <path d="M4 10h16" />
                <path d="M2 12h3M19 12h3" />
                <path d="M9 10V8a3 3 0 0 1 6 0v2" />
              </svg>
            </span>
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#24251C]">
              {siteSettings.brandName || 'Kitchena'}
            </span>
          </a>

          {/* Zone 2: Desktop Single-Line Navigation */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 xl:gap-2">
            {navItems.map((item) => {
              const active = isActive(item.path);
              return (
                <div
                  key={item.path}
                  className="relative"
                  onMouseEnter={() => {
                    if (item.hasMega) setMegaMenuOpen(true);
                    else setMegaMenuOpen(false);
                  }}
                >
                  <a
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      setMegaMenuOpen(false);
                      onNavigate(item.path);
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-3 xl:px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#EAE7DC] text-[#24251C]'
                        : 'text-[#5A5B4E] hover:text-[#24251C] hover:bg-[#EAE7DC]/60'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.hasMega && <ChevronDown className="h-3.5 w-3.5 opacity-70" />}
                  </a>
                </div>
              );
            })}
          </nav>

          {/* Zone 3: Interactive Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="header" />
            </div>

            <button
              type="button"
              aria-label="Search catalog and articles"
              onClick={() => setIsSearchOpen(true)}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-[#24251C] hover:bg-[#EAE7DC] transition-colors"
            >
              <Search className="h-4.5 w-4.5" />
            </button>

            <button
              type="button"
              aria-label={`Wishlist (${wishlist.length} saved)`}
              onClick={() => onNavigate('/account?tab=wishlist')}
              className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-[#24251C] hover:bg-[#EAE7DC] transition-colors"
            >
              <Heart className="h-4.5 w-4.5" />
              {wishlist.length > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#737A52] px-1 text-[10px] font-bold text-white tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label={`Shopping cart (${cartCount} items)`}
              onClick={() => setIsCartOpen(true)}
              className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-[#24251C] hover:bg-[#EAE7DC] transition-colors"
            >
              <ShoppingBag className="h-4.5 w-4.5" />
              {cartCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#343A25] px-1 text-[10px] font-bold text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => onNavigate('/admin/dashboard')}
                className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-3.5 py-2 sm:px-5 sm:py-2.5 text-xs font-semibold text-white hover:bg-[#24251C] transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span>Admin Portal</span>
              </button>
            ) : isCustomerSignedIn ? (
              <button
                type="button"
                onClick={() => onNavigate('/account')}
                className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-3.5 py-2 sm:px-5 sm:py-2.5 text-xs font-semibold text-white hover:bg-[#24251C] transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span>Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('/signin')}
                className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-4 py-2 sm:px-5 sm:py-2.5 text-xs font-semibold text-white hover:bg-[#24251C] transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Open mobile menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-[#24251C] hover:bg-[#EAE7DC] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mega Menu for Shop Categories */}
        {megaMenuOpen && (
          <div className="hidden lg:block border-t border-[#E3E0D7] bg-[#F6F4EE] shadow-lg">
            <div className="mx-auto grid max-w-7xl grid-cols-4 gap-6 px-6 py-7">
              <div className="col-span-3 grid grid-cols-4 gap-4">
                {categories.slice(0, 8).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setMegaMenuOpen(false);
                      onNavigate(`/shop?category=${encodeURIComponent(cat.name)}`);
                    }}
                    className="group rounded-xl border border-transparent bg-white/70 p-3.5 text-left hover:border-[#D8C9B4] hover:bg-white transition-all"
                  >
                    <p className="font-display text-sm font-semibold text-[#24251C] group-hover:text-[#343A25]">
                      {cat.name}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-[#5A5B4E]">{cat.description}</p>
                  </button>
                ))}
              </div>
              <div className="flex flex-col justify-between rounded-2xl bg-[#343A25] p-5 text-[#F6F4EE]">
                <div>
                  <p className="text-xs font-medium text-[#D8C9B4]">Featured Collection</p>
                  <p className="mt-1 font-display text-lg font-bold">Heirloom Cast Iron</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#EAE7DC]/80">
                    Non-toxic mineral enamel built for generations of slow simmering and crisp loaves.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMegaMenuOpen(false);
                    onNavigate('/shop?category=Cookware');
                  }}
                  className="mt-4 inline-flex w-fit items-center rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#24251C]"
                >
                  Explore Cookware →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E3E0D7] bg-[#F6F4EE] px-4 py-4 lg:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {navItems.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileMenuOpen(false);
                    onNavigate(item.path);
                  }}
                  className={`rounded-xl px-4 py-3 text-sm font-medium ${
                    isActive(item.path) ? 'bg-[#EAE7DC] text-[#24251C]' : 'text-[#5A5B4E]'
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-3 flex flex-wrap items-center gap-2.5 border-t border-[#E3E0D7] pt-3">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('/admin/dashboard');
                    }}
                    className="flex-1 rounded-full bg-[#343A25] py-2.5 text-center text-sm font-semibold text-white"
                  >
                    Admin Portal
                  </button>
                ) : isCustomerSignedIn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('/account');
                    }}
                    className="flex-1 rounded-full bg-[#343A25] py-2.5 text-center text-sm font-semibold text-white"
                  >
                    My Account
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigate('/signin');
                      }}
                      className="flex-1 rounded-full bg-[#343A25] py-2.5 text-center text-sm font-semibold text-white"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigate('/account?mode=register');
                      }}
                      className="flex-1 rounded-full border border-[#D8C9B4] bg-white py-2.5 text-center text-sm font-semibold text-[#24251C]"
                    >
                      Create Account
                    </button>
                  </>
                )}
                <PWAInstallButton variant="header" />
              </div>
            </nav>
          </div>
        )}
      </header>
      <MobileResponsivePopup isAdminArea={false} onNavigate={onNavigate} />
    </div>
  );
};
