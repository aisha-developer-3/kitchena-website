import React, {useState} from 'react';
import {ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Store} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {isValidEmail} from '../utils/commerce';
import {Spinner} from './Loaders';
import {MobileResponsivePopup} from './MobileResponsivePopup';

export const AdminAuthGate: React.FC<{
  mode?: 'unified' | 'strict-admin';
  onNavigate?: (path: string) => void;
  children: React.ReactNode;
}> = ({mode = 'strict-admin', onNavigate, children}) => {
  const {isAdmin, adminSignIn, signInWithCredentials, signInWithGoogle, requestAdminPasswordReset} = useStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [redirecting, setRedirecting] = useState(false);

  if (isAdmin && !redirecting) {
    return <>{children}</>;
  }

  const isUnified = mode === 'unified';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      if (isUnified) {
        const result = await signInWithCredentials(email.trim(), password, {rememberMe});
        setPassword('');
        if (result.role === 'admin') {
          setSuccessMsg('Administrator authenticated. Opening dashboard...');
          setRedirecting(true);
          setTimeout(() => {
            setRedirecting(false);
            onNavigate?.('/admin/dashboard');
          }, 260);
        } else {
          onNavigate?.('/account');
        }
      } else {
        setRedirecting(true);
        await adminSignIn(email.trim(), password, rememberMe);
        setPassword('');
        setSuccessMsg('Authentication verified. Redirecting to Administrator Dashboard...');
        setTimeout(() => {
          setRedirecting(false);
          onNavigate?.('/admin/dashboard');
        }, 280);
      }
    } catch (err: unknown) {
      setRedirecting(false);
      setError(err instanceof Error ? err.message : 'Access denied. Invalid credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!isValidEmail(recoveryEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      const msg = await requestAdminPasswordReset(recoveryEmail.trim());
      setSuccessMsg(msg);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to process recovery request.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      await signInWithGoogle();
      onNavigate?.('/account');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F4EE]">
      <MobileResponsivePopup isAdminArea={!isUnified} onNavigate={onNavigate || (() => undefined)} />
      <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl border border-[#E3E0D7] bg-white p-7 sm:p-9 shadow-sm transition-all">
        {/* Brand & Admin Portal Header */}
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#343A25] text-[#F6F4EE] shadow-xs">
            {isUnified ? (
              <Lock className="h-5 w-5" />
            ) : (
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 10h14v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-7Z" />
                <path d="M4 10h16" />
                <path d="M2 12h3M19 12h3" />
                <path d="M9 10V8a3 3 0 0 1 6 0v2" />
              </svg>
            )}
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-widest text-[#737A52] uppercase">
              {isUnified ? 'Kitchena Member & Admin' : 'Kitchena Security'}
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#24251C]">
              {isUnified ? 'Sign In to Kitchena' : 'Administrator Portal'}
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm text-[#5A5B4E]">
          {isUnified
            ? 'Sign in with your Gmail and password to access your account or store administration.'
            : 'Secure access to your website dashboard'}
        </p>

        {!isUnified && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#E3E0D7] bg-[#F6F4EE] p-3.5 text-xs text-[#5A5B4E]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#343A25]" />
            <p>
              Protected control area. Enter your authorized administrator credentials to manage products, projects,
              analytics, and storefront settings.
            </p>
          </div>
        )}

        {forgotMode && !isUnified ? (
          <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#343A25]">
              <KeyRound className="h-4 w-4" />
              <span>Administrator Password Recovery</span>
            </div>
            <div>
              <label htmlFor="adm-recovery-email" className="block text-xs font-medium text-[#5A5B4E]">
                Administrator Email Address
              </label>
              <input
                id="adm-recovery-email"
                type="email"
                autoComplete="email"
                required
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                placeholder="Enter your administrator email"
                className="mt-1.5 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm text-[#24251C] focus:border-[#343A25] focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#24251C] disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Spinner size="sm" />
                  <span>Sending Request...</span>
                </>
              ) : (
                <span>Request Recovery Instructions</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError('');
                setSuccessMsg('');
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E3E0D7] py-2.5 text-xs font-semibold text-[#5A5B4E] hover:bg-[#F6F4EE] hover:text-[#24251C]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Administrator Login</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="adm-email" className="block text-xs font-medium text-[#5A5B4E]">
                Email Address
              </label>
              <input
                id="adm-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isUnified ? 'Enter your Gmail or email address' : 'admin@kitchena.com'}
                className="mt-1.5 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm text-[#24251C] focus:border-[#343A25] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="adm-pass" className="block text-xs font-medium text-[#5A5B4E]">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="adm-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] py-2.5 pl-4 pr-11 text-sm text-[#24251C] focus:border-[#343A25] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#5A5B4E] hover:text-[#24251C]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#5A5B4E]">
                <input
                  id="adm-remember"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D8C9B4] text-[#343A25] focus:ring-[#343A25]"
                />
                <span>Remember Me</span>
              </label>

              {!isUnified && (
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setRecoveryEmail(email);
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="font-medium text-[#343A25] hover:underline"
                >
                  Forgot Password?
                </button>
              )}
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || redirecting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#343A25] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#24251C] disabled:opacity-60"
            >
              {busy || redirecting ? (
                <>
                  <Spinner size="sm" />
                  <span>{redirecting ? 'Redirecting to Dashboard...' : 'Authenticating...'}</span>
                </>
              ) : (
                <span>{isUnified ? 'Sign In' : 'Login'}</span>
              )}
            </button>
          </form>
        )}

        {isUnified && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-[#7B7C70]">
              <span className="h-px flex-1 bg-[#E3E0D7]" />
              <span>customer quick login</span>
              <span className="h-px flex-1 bg-[#E3E0D7]" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="flex w-full items-center justify-center gap-3 rounded-full border border-[#D8C9B4] bg-[#F6F4EE] py-2.5 text-sm font-semibold text-[#24251C] transition-colors hover:bg-[#EAE7DC] disabled:opacity-60"
            >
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
              <span>Continue with Google (Customer)</span>
            </button>
          </>
        )}

        {onNavigate && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E0D7] pt-4 text-xs text-[#5A5B4E]">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 font-medium text-[#343A25] hover:text-[#24251C] hover:underline"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Back to Website</span>
            </button>
            {isUnified && (
              <button
                type="button"
                onClick={() => onNavigate('/account?mode=register')}
                className="font-medium hover:text-[#24251C] hover:underline"
              >
                New customer? Create account
              </button>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
