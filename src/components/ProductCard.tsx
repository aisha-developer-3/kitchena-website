import React, {useState} from 'react';
import {Heart, ShoppingBag, Star} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import type {Product} from '../types';
import {formatCurrency, getEffectivePrice} from '../utils/commerce';
import {KitchenImage, Spinner} from './Loaders';

interface ProductCardProps {
  product: Product;
  onNavigate: (path: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({product, onNavigate}) => {
  const {addToCart, toggleWishlist, wishlist, siteSettings} = useStore();
  const [adding, setAdding] = useState(false);
  const [togglingWish, setTogglingWish] = useState(false);

  const isWishlisted = wishlist.includes(product.id);
  const effectivePrice = getEffectivePrice(product);
  const hasSale = effectivePrice < product.price;

  const handleAdd = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setAdding(true);
    try {
      await addToCart(product, product.colors[0], 1, true);
    } finally {
      setTimeout(() => setAdding(false), 220);
    }
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setTogglingWish(true);
    try {
      await toggleWishlist(product.id);
    } finally {
      setTogglingWish(false);
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#EAE7DC]">
        <button
          type="button"
          onClick={() => onNavigate(`/product/${product.slug}`)}
          className="block h-full w-full text-left focus-visible:outline-2 focus-visible:outline-[#343A25]"
          aria-label={`View ${product.name}`}
        >
          <KitchenImage
            src={product.images[0]}
            alt={product.name}
            wrapperClassName="h-full w-full"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          disabled={togglingWish}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          onClick={handleWishlist}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#24251C] shadow-xs backdrop-blur-xs hover:bg-white transition-colors"
        >
          {togglingWish ? (
            <Spinner size="sm" />
          ) : (
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#343A25] text-[#343A25]' : ''}`} />
          )}
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#737A52]">
            <span className="truncate">{product.category}</span>
            <span className="inline-flex items-center gap-1 text-[#24251C] tabular-nums shrink-0">
              <Star className="h-3.5 w-3.5 fill-[#737A52] text-[#737A52]" />
              {product.rating.toFixed(1)}
            </span>
          </div>
          <h3 className="mt-1.5 font-display text-base font-semibold leading-snug text-[#24251C]">
            <a
              href={`/product/${product.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/product/${product.slug}`);
              }}
              className="hover:text-[#343A25]"
            >
              {product.name}
            </a>
          </h3>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-[#F6F4EE]">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="font-display text-base font-bold text-[#24251C]">
              {formatCurrency(effectivePrice, siteSettings.currencySymbol)}
            </span>
            {hasSale && (
              <span className="text-xs text-[#7B7C70] line-through">
                {formatCurrency(product.price, siteSettings.currencySymbol)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={adding || product.stock <= 0}
            onClick={handleAdd}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#343A25] px-4 py-2 text-xs font-semibold text-white hover:bg-[#24251C] transition-colors disabled:bg-[#D8C9B4] disabled:text-[#5A5B4E] whitespace-nowrap shrink-0"
          >
            {adding ? (
              <Spinner size="sm" />
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{product.stock > 0 ? 'Add' : 'Sold Out'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
