import React, {useEffect, useRef, useState} from 'react';
import {Download, ShieldCheck, Smartphone, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {usePWAInstall} from './PWAWidgets';

interface MobileResponsivePopupProps {
  isAdminArea: boolean;
  onNavigate: (path: string) => void;
}

const MOBILE_QUERY = '(max-width: 767px)';

export const MobileResponsivePopup: React.FC<MobileResponsivePopupProps> = ({isAdminArea, onNavigate}) => {
  const {siteSettings, initialLoading} = useStore();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();

  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia(MOBILE_QUERY).matches : false
  );
  const [open, setOpen] = useState(false);
  const [showInstallTip, setShowInstallTip] = useState(false);
  const dismissedInCurrentMobileSessionRef = useRef(false);
  const wasMobileRef = useRef<boolean>(isMobileViewport);

  // Track viewport transitions into/out of mobile (< 768px)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia(MOBILE_QUERY);

    const handleChange = (matches: boolean) => {
      setIsMobileViewport(matches);
      if (!matches) {
        dismissedInCurrentMobileSessionRef.current = false;
        setOpen(false);
        setShowInstallTip(false);
      } else if (!wasMobileRef.current) {
        dismissedInCurrentMobileSessionRef.current = false;
        setOpen(true);
      }
      wasMobileRef.current = matches;
    };

    const onMediaChange = (e: MediaQueryListEvent) => handleChange(e.matches);
    const onResize = () => handleChange(window.innerWidth < 768);

    mql.addEventListener('change', onMediaChange);
    window.addEventListener('resize', onResize);

    return () => {
      mql.removeEventListener('change', onMediaChange);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Show popup shortly after mount when opened directly on mobile
  useEffect(() => {
    if (!isMobileViewport) return;
    if (initialLoading && !isAdminArea) return;
    if (dismissedInCurrentMobileSessionRef.current) return;

    const timer = setTimeout(() => {
      if (window.matchMedia(MOBILE_QUERY).matches && !dismissedInCurrentMobileSessionRef.current) {
        setOpen(true);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [isMobileViewport, initialLoading, isAdminArea]);

  const dismiss = () => {
    dismissedInCurrentMobileSessionRef.current = true;
    setOpen(false);
    setShowInstallTip(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!isMobileViewport || !open) return null;

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) dismiss();
    } else {
      setShowInstallTip((v) => !v);
    }
  };

  return (
    <div
      role="region"
      aria-label="Mobile install popup"
      data-testid="mobile-top-popup"
      className="md:hidden w-full border-b border-[#D8C9B4] bg-[#EAE7DC]/95 px-3 py-2.5 text-[#24251C] shadow-md backdrop-blur-md animate-fadeInUp"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#343A25] text-[#F6F4EE]">
            {isAdminArea ? <ShieldCheck className="h-4 w-4 text-[#D8C9B4]" /> : <Smartphone className="h-4 w-4 text-[#D8C9B4]" />}
          </div>
          <div className="min-w-0">
            <p id="mobile-popup-title" className="truncate font-display text-xs font-bold text-[#24251C]">
              {isAdminArea ? `${siteSettings.brandName || 'Kitchena'} Mobile Admin` : `Install ${siteSettings.brandName || 'Kitchena'} App`}
            </p>
            <p className="truncate text-[11px] text-[#5A5B4E]">
              {isAdminArea
                ? 'Add Admin Portal to your home screen for quick access'
                : 'Fast mobile shopping & offline kitchen guides'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isInstalled ? (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#24251C]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                dismiss();
                onNavigate(isAdminArea ? '/admin/dashboard' : '/shop');
              }}
              className="inline-flex items-center rounded-full bg-[#343A25] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Open
            </button>
          )}
          <button
            type="button"
            aria-label="Close install popup"
            onClick={dismiss}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#5A5B4E] hover:bg-black/5 hover:text-[#24251C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showInstallTip && !isInstalled && (
        <div className="mx-auto mt-2 flex max-w-7xl items-center justify-between gap-2 rounded-xl border border-[#D8C9B4] bg-white px-3 py-2 text-[11px] leading-snug text-[#24251C]">
          <span>
            {isIOS ? (
              <>
                Tap <strong>Share</strong> in Safari and choose <strong>Add to Home Screen</strong> to install.
              </>
            ) : (
              <>
                Open your browser menu and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </>
            )}
          </span>
          <button
            type="button"
            onClick={dismiss}
            className="shrink-0 rounded-full bg-[#F6F4EE] px-2.5 py-1 text-[11px] font-semibold text-[#343A25]"
          >
            Got it
          </button>
        </div>
      )}
    </div>
  );
};
