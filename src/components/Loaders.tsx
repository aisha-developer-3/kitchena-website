import React, {useState} from 'react';
import {UtensilsCrossed} from 'lucide-react';

export const Spinner: React.FC<{size?: 'sm' | 'md' | 'lg'; className?: string; label?: string}> = ({
  size = 'sm',
  className = '',
  label = 'Loading',
}) => {
  const dims = size === 'sm' ? 'h-4 w-4 border-2' : size === 'md' ? 'h-6 w-6 border-2' : 'h-10 w-10 border-[3px]';
  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-block rounded-full border-current border-t-transparent animate-spin ${dims} ${className}`}
    />
  );
};

export const DotsLoader: React.FC<{label?: string; className?: string}> = ({label = 'Processing', className = ''}) => (
  <span role="status" aria-label={label} className={`inline-flex items-center gap-1 ${className}`}>
    <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.3s]" />
    <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.15s]" />
    <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce" />
  </span>
);

export const TopProgressBar: React.FC<{active: boolean}> = ({active}) => {
  if (!active) return null;
  return (
    <div aria-label="Page loading" role="progressbar" className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-[#EAE7DC] overflow-hidden">
      <div className="h-full w-1/2 bg-[#343A25] animate-[shimmer_1.1s_infinite_linear]" />
    </div>
  );
};

export const InitialAppLoader: React.FC<{visible: boolean}> = ({visible}) => {
  if (!visible) return null;
  return (
    <div
      role="status"
      aria-label="Loading Kitchena"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F6F4EE] transition-opacity duration-300"
    >
      <div className="relative flex items-center justify-center h-20 w-20">
        <div className="absolute inset-0 rounded-full border-2 border-[#D8C9B4]" />
        <div className="absolute inset-0 rounded-full border-2 border-[#343A25] border-t-transparent animate-spin" />
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#343A25] text-[#F6F4EE]">
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 10h14v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-7Z" />
            <path d="M4 10h16" />
            <path d="M2 12h3M19 12h3" />
            <path d="M9 10V8a3 3 0 0 1 6 0v2" />
          </svg>
        </div>
      </div>
      <p className="mt-4 font-display text-lg font-bold tracking-tight text-[#24251C]">Kitchena</p>
      <p className="mt-1 text-xs text-[#737A52]">Preparing your kitchen studio</p>
    </div>
  );
};

export const KitchenImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  priority?: boolean;
}> = ({src, alt, className = '', wrapperClassName = '', priority = false}) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-[#EAE7DC] ${wrapperClassName}`}>
      {!loaded && !failed && <div aria-hidden="true" className="absolute inset-0 kitchena-shimmer" />}
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'} ${className}`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EAE7DC] to-[#D8C9B4]/60 p-4 text-center text-[#5A5B4E]">
          <UtensilsCrossed className="h-7 w-7 opacity-60" />
          <span className="mt-2 text-xs font-medium line-clamp-2">{alt}</span>
        </div>
      )}
    </div>
  );
};

export const ProductCardSkeleton: React.FC = () => (
  <div className="overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white p-3">
    <div className="aspect-[4/3] w-full rounded-xl kitchena-shimmer" />
    <div className="mt-4 space-y-2.5 px-1 pb-2">
      <div className="h-3 w-24 rounded kitchena-shimmer" />
      <div className="h-5 w-4/5 rounded kitchena-shimmer" />
      <div className="flex items-center justify-between pt-2">
        <div className="h-5 w-16 rounded kitchena-shimmer" />
        <div className="h-9 w-24 rounded-full kitchena-shimmer" />
      </div>
    </div>
  </div>
);

export const ArticleCardSkeleton: React.FC = () => (
  <div className="overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white p-4">
    <div className="aspect-[4/3] w-full rounded-xl kitchena-shimmer" />
    <div className="mt-4 space-y-2">
      <div className="h-3 w-28 rounded kitchena-shimmer" />
      <div className="h-5 w-3/4 rounded kitchena-shimmer" />
      <div className="h-4 w-full rounded kitchena-shimmer" />
    </div>
  </div>
);

export const ProductDetailSkeleton: React.FC = () => (
  <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
    <div className="grid gap-10 lg:grid-cols-2">
      <div className="aspect-[4/3] w-full rounded-2xl kitchena-shimmer" />
      <div className="space-y-4">
        <div className="h-4 w-32 rounded kitchena-shimmer" />
        <div className="h-10 w-3/4 rounded kitchena-shimmer" />
        <div className="h-6 w-28 rounded kitchena-shimmer" />
        <div className="h-24 w-full rounded kitchena-shimmer" />
        <div className="h-12 w-full rounded-full kitchena-shimmer" />
      </div>
    </div>
  </div>
);

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6">
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-28 rounded-2xl border border-[#E3E0D7] bg-white p-5">
          <div className="h-3 w-24 rounded kitchena-shimmer" />
          <div className="mt-4 h-7 w-28 rounded kitchena-shimmer" />
        </div>
      ))}
    </div>
    <div className="h-72 rounded-2xl border border-[#E3E0D7] bg-white kitchena-shimmer" />
  </div>
);
