import React, {useEffect, useMemo, useState} from 'react';
import {Search, SlidersHorizontal, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import type {SortOption} from '../types';
import {filterAndSortProducts, formatCurrency} from '../utils/commerce';
import {ProductCardSkeleton} from './Loaders';
import {ProductCard} from './ProductCard';

interface ShopPageProps {
  initialCategory?: string;
  initialQuery?: string;
  onNavigate: (path: string) => void;
}

export const ShopPage: React.FC<ShopPageProps> = ({initialCategory = 'All', initialQuery = '', onNavigate}) => {
  const {products, categories, catalogLoading, siteSettings} = useStore();
  const [search, setSearch] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'All');
  const [maxPrice, setMaxPrice] = useState(70000);
  const [minRating, setMinRating] = useState(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [visibleCount, setVisibleCount] = useState(8);

  useEffect(() => {
    setSelectedCategory(initialCategory || 'All');
  }, [initialCategory]);

  useEffect(() => {
    setSearch(initialQuery || '');
  }, [initialQuery]);

  const filtered = useMemo(
    () =>
      filterAndSortProducts(products, {
        search,
        category: selectedCategory,
        maxPrice,
        minRating,
        inStockOnly,
        sortBy,
      }),
    [products, search, selectedCategory, maxPrice, minRating, inStockOnly, sortBy]
  );

  const visibleProducts = filtered.slice(0, visibleCount);
  const categoryNames = ['All', ...categories.map((c) => c.name)];

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('All');
    setMaxPrice(70000);
    setMinRating(0);
    setInStockOnly(false);
    setSortBy('featured');
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#E3E0D7] pb-8">
        <p className="text-xs font-semibold tracking-widest text-[#737A52] uppercase">Kitchena Storefront</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#24251C] sm:text-4xl">
          Crafted Kitchenware &amp; Culinary Tools
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5A5B4E]">
          Filter by category, material, rating, or availability to find heirloom vessels and everyday utensils.
        </p>

        {/* Category Filter Tabs */}
        <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Product categories">
          {categoryNames.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setVisibleCount(8);
                }}
                className={`rounded-full px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#343A25] text-white'
                    : 'border border-[#E3E0D7] bg-white text-[#5A5B4E] hover:border-[#737A52] hover:text-[#24251C]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="mt-6 grid gap-4 rounded-2xl border border-[#E3E0D7] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 items-center">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737A52]" />
          <input
            type="text"
            aria-label="Search products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Dutch ovens, knives, spoons..."
            className="w-full rounded-full border border-[#E3E0D7] bg-[#F6F4EE] py-2 pl-10 pr-8 text-sm text-[#24251C] focus:border-[#343A25] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search filter"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7B7C70]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="price-range" className="flex justify-between text-xs font-medium text-[#5A5B4E]">
            <span>Max Price</span>
            <span className="tabular-nums font-semibold text-[#24251C]">
              {formatCurrency(maxPrice, siteSettings.currencySymbol)}
            </span>
          </label>
          <input
            id="price-range"
            type="range"
            min={5000}
            max={70000}
            step={1000}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="accent-[#343A25]"
          />
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Minimum rating"
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="w-full rounded-full border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-xs font-medium text-[#24251C] focus:outline-none"
          >
            <option value={0}>All Ratings</option>
            <option value={4.5}>4.5★ &amp; Up</option>
            <option value={4.8}>4.8★ &amp; Up</option>
          </select>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#24251C] whitespace-nowrap cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-4 w-4 rounded accent-[#343A25]"
            />
            <span>In Stock</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#737A52] shrink-0" />
          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="w-full rounded-full border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-xs font-medium text-[#24251C] focus:outline-none"
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating-desc">Highest Rated</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between text-xs text-[#5A5B4E]">
        <span className="tabular-nums">
          Showing {visibleProducts.length} of {filtered.length} products
        </span>
        {(selectedCategory !== 'All' || search || maxPrice < 300 || minRating > 0 || inStockOnly) && (
          <button type="button" onClick={resetFilters} className="font-semibold text-[#343A25] hover:underline">
            Reset Filters
          </button>
        )}
      </div>

      {/* Product Grid */}
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {catalogLoading ? (
          [1, 2, 3, 4, 5, 6, 7, 8].map((i) => <ProductCardSkeleton key={i} />)
        ) : visibleProducts.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-[#E3E0D7] bg-white p-12 text-center">
            <h2 className="font-display text-lg font-bold text-[#24251C]">No matching products found</h2>
            <p className="mt-2 text-sm text-[#5A5B4E]">Try broadening your price range or clearing filters.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-full bg-[#343A25] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Show All Products
            </button>
          </div>
        ) : (
          visibleProducts.map((product) => <ProductCard key={product.id} product={product} onNavigate={onNavigate} />)
        )}
      </div>

      {visibleProducts.length < filtered.length && (
        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 8)}
            className="rounded-full border border-[#343A25] bg-white px-8 py-3 text-sm font-semibold text-[#343A25] hover:bg-[#343A25] hover:text-white transition-colors"
          >
            Load More Kitchenware
          </button>
        </div>
      )}
    </main>
  );
};
