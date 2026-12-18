import React, {useEffect, useState} from 'react';
import {Download, RefreshCw, WifiOff, X} from 'lucide-react';
import {useRegisterSW} from 'virtual:pwa-register/react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const {outcome} = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export const PWAInstallButton: React.FC<{variant?: 'header' | 'footer'}> = ({variant = 'header'}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'header'
            ? 'inline-flex items-center gap-1.5 rounded-full border border-[#D8C9B4] bg-[#EAE7DC] px-3 py-1.5 text-xs font-medium text-[#24251C] hover:bg-[#D8C9B4]/60 transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap'
        }
      >
        <Download className="h-3.5 w-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'header'
              ? 'inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] px-3 py-1.5 text-xs font-medium text-[#24251C] hover:bg-[#EAE7DC] transition-colors whitespace-nowrap shrink-0'
              : 'inline-flex items-center gap-2 rounded-full border border-white/25 px-4 py-2 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap'
          }
        >
          <Download className="h-3.5 w-3.5" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#E3E0D7] bg-[#F6F4EE] p-6 text-[#24251C] shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">Install Kitchena on iOS</h3>
                <button
                  type="button"
                  aria-label="Close install guide"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-full p-1 text-[#5A5B4E] hover:bg-[#EAE7DC]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#5A5B4E]">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-full bg-[#343A25] py-2.5 text-sm font-semibold text-white"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full bg-[#343A25] px-4 py-2 text-xs font-medium text-[#F6F4EE] shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#D8C9B4]" />
      <span>Offline Mode — Viewing cached storefront</span>
    </div>
  );
};

export const PWAUpdateToast: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error('SW registration error:', error);
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-2xl border border-[#D8C9B4] bg-white px-4 py-3 text-sm text-[#24251C] shadow-lg">
      <span>A new version of Kitchena is ready.</span>
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#24251C]"
      >
        <RefreshCw className="h-3 w-3" />
        Update
      </button>
      <button
        type="button"
        aria-label="Dismiss update notification"
        onClick={() => setNeedRefresh(false)}
        className="rounded-full p-1 text-[#5A5B4E] hover:bg-[#EAE7DC]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
