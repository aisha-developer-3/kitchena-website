import React, {useEffect, useState} from 'react';
import {ArrowRight, BookOpen, Clock, Search, Utensils, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {formatCurrency, getEffectivePrice, searchCatalogAndEditorial} from '../utils/commerce';
import {KitchenImage, Spinner} from './Loaders';

interface SearchProps {
  onNavigate: (path: string) => void;
}

export const FloatingSearchBar: React.FC<SearchProps> = ({onNavigate}) => {
  const {products, articles, recipes, searchHistory, recordSearchQuery, siteSettings} = useStore();
  const [queryText, setQueryText] = useState('');
  const [focused, setFocused] = useState(false);
  const [searching, setSearching] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    if (!queryText.trim()) {
      setDebouncedQuery('');
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      setDebouncedQuery(queryText);
      setSearching(false);
    }, 180);
    return () => clearTimeout(t);
  }, [queryText]);

  const results = searchCatalogAndEditorial(debouncedQuery, products, articles, recipes);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (queryText.trim()) {
      recordSearchQuery(queryText);
      onNavigate(`/shop?q=${encodeURIComponent(queryText.trim())}`);
    } else {
      onNavigate('/journal');
    }
    setFocused(false);
  };

  return (
    <div className="relative z-30 mx-auto -mt-7 max-w-3xl px-4">
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-full border border-[#E3E0D7] bg-white p-1.5 pl-4 shadow-lg shadow-[#24251C]/5"
      >
        <Search className="h-4.5 w-4.5 shrink-0 text-[#737A52]" />
        <input
          type="text"
          aria-label="Discover kitchen tools, cookware, recipes and more"
          value={queryText}
          onFocus={() => setFocused(true)}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Discover kitchen tools, cookware, recipes and more..."
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#24251C] placeholder:text-[#7B7C70] focus:outline-none"
        />
        {searching && <Spinner size="sm" className="text-[#737A52]" label="Searching" />}
        {queryText && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQueryText('')}
            className="rounded-full p-1 text-[#7B7C70] hover:bg-[#EAE7DC]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className="rounded-full bg-[#343A25] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#24251C] transition-colors whitespace-nowrap shrink-0"
        >
          Find Inspiration
        </button>
      </form>

      {focused && (
        <div className="mt-2 rounded-2xl border border-[#E3E0D7] bg-white p-5 shadow-xl">
          <div className="flex items-center justify-between border-b border-[#E3E0D7] pb-3">
            <span className="text-xs font-semibold text-[#5A5B4E]">
              {debouncedQuery ? `Results for "${debouncedQuery}"` : 'Quick Inspiration & Recent Searches'}
            </span>
            <button
              type="button"
              onClick={() => setFocused(false)}
              className="text-xs font-medium text-[#737A52] hover:text-[#24251C]"
            >
              Close
            </button>
          </div>

          {!debouncedQuery && searchHistory.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs text-[#7B7C70]">
                <Clock className="h-3 w-3" /> Recent:
              </span>
              {searchHistory.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQueryText(term)}
                  className="rounded-full bg-[#F6F4EE] px-3 py-1 text-xs font-medium text-[#24251C] hover:bg-[#EAE7DC]"
                >
                  {term}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-[#737A52]">Products</p>
              <div className="mt-2 space-y-2">
                {results.products.length === 0 ? (
                  <p className="text-xs text-[#7B7C70]">No matching products.</p>
                ) : (
                  results.products.slice(0, 3).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        recordSearchQuery(p.name);
                        setFocused(false);
                        onNavigate(`/product/${p.slug}`);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left hover:bg-[#F6F4EE]"
                    >
                      <KitchenImage
                        src={p.images[0]}
                        alt={p.name}
                        wrapperClassName="h-11 w-14 shrink-0 rounded-lg"
                        className="h-full w-full object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#24251C]">{p.name}</p>
                        <p className="text-xs text-[#5A5B4E] tabular-nums">
                          {formatCurrency(getEffectivePrice(p), siteSettings.currencySymbol)}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#737A52]">Journal & Recipes</p>
              <div className="mt-2 space-y-2">
                {results.articles.slice(0, 2).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      recordSearchQuery(a.title);
                      setFocused(false);
                      onNavigate(`/journal/${a.slug}`);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-[#F6F4EE]"
                  >
                    <BookOpen className="h-4 w-4 shrink-0 text-[#737A52]" />
                    <span className="truncate text-sm text-[#24251C]">{a.title}</span>
                  </button>
                ))}
                {results.recipes.slice(0, 2).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      recordSearchQuery(r.title);
                      setFocused(false);
                      onNavigate(`/recipes/${r.slug}`);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-[#F6F4EE]"
                  >
                    <Utensils className="h-4 w-4 shrink-0 text-[#737A52]" />
                    <span className="truncate text-sm text-[#24251C]">{r.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const SearchOverlay: React.FC<SearchProps> = ({onNavigate}) => {
  const {isSearchOpen, setIsSearchOpen, products, articles, recipes, searchHistory, recordSearchQuery, siteSettings} =
    useStore();
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!queryText) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 160);
    return () => clearTimeout(t);
  }, [queryText]);

  if (!isSearchOpen) return null;

  const results = searchCatalogAndEditorial(queryText, products, articles, recipes);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#24251C]/50 p-4 pt-16 backdrop-blur-sm">
      <div
        role="dialog"
        aria-label="Search Kitchena"
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E3E0D7] bg-[#F6F4EE] shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-[#E3E0D7] bg-white px-5 py-4">
          <Search className="h-5 w-5 text-[#737A52]" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && queryText.trim()) {
                recordSearchQuery(queryText);
                setIsSearchOpen(false);
                onNavigate(`/shop?q=${encodeURIComponent(queryText.trim())}`);
              }
            }}
            placeholder="Search cookware, utensils, recipes, or kitchen guides..."
            className="flex-1 bg-transparent text-base text-[#24251C] placeholder:text-[#7B7C70] focus:outline-none"
          />
          {loading && <Spinner size="sm" className="text-[#343A25]" />}
          <button
            type="button"
            aria-label="Close search overlay"
            onClick={() => setIsSearchOpen(false)}
            className="rounded-full p-1.5 text-[#5A5B4E] hover:bg-[#EAE7DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-6 space-y-6">
          {searchHistory.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#737A52]">Recent Searches</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {searchHistory.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setQueryText(item)}
                    className="rounded-full border border-[#E3E0D7] bg-white px-3.5 py-1.5 text-xs font-medium text-[#24251C] hover:bg-[#EAE7DC]"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#737A52]">Kitchenware</p>
              <button
                type="button"
                onClick={() => {
                  setIsSearchOpen(false);
                  onNavigate(queryText.trim() ? `/shop?q=${encodeURIComponent(queryText.trim())}` : '/shop');
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#343A25] hover:underline"
              >
                View in Shop <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {results.products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    recordSearchQuery(p.name);
                    setIsSearchOpen(false);
                    onNavigate(`/product/${p.slug}`);
                  }}
                  className="flex items-center gap-3 rounded-xl border border-[#E3E0D7] bg-white p-2.5 text-left hover:border-[#737A52]"
                >
                  <KitchenImage
                    src={p.images[0]}
                    alt={p.name}
                    wrapperClassName="h-14 w-16 shrink-0 rounded-lg"
                    className="h-full w-full object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#24251C]">{p.name}</p>
                    <p className="text-xs text-[#5A5B4E] tabular-nums">
                      {formatCurrency(getEffectivePrice(p), siteSettings.currencySymbol)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-[#737A52]">Journal Articles</p>
              <div className="mt-2 space-y-2">
                {results.articles.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setIsSearchOpen(false);
                      onNavigate(`/journal/${a.slug}`);
                    }}
                    className="block w-full rounded-xl bg-white p-3 text-left text-sm font-medium text-[#24251C] hover:bg-[#EAE7DC]"
                  >
                    {a.title}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#737A52]">Recipes</p>
              <div className="mt-2 space-y-2">
                {results.recipes.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setIsSearchOpen(false);
                      onNavigate(`/recipes/${r.slug}`);
                    }}
                    className="block w-full rounded-xl bg-white p-3 text-left text-sm font-medium text-[#24251C] hover:bg-[#EAE7DC]"
                  >
                    {r.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
