import React, {useEffect, useState} from 'react';
import {ArrowLeft, Check, Heart, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {formatCurrency, getEffectivePrice} from '../utils/commerce';
import {KitchenImage, ProductDetailSkeleton, Spinner} from './Loaders';
import {ProductCard} from './ProductCard';

interface ProductDetailPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({slug, onNavigate}) => {
  const {
    products,
    reviews,
    catalogLoading,
    addToCart,
    toggleWishlist,
    wishlist,
    submitReview,
    user,
    siteSettings,
  } = useStore();

  const product = products.find((p) => p.slug === slug || p.id === slug);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  // Review form
  const [revName, setRevName] = useState(user?.displayName || '');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    if (product) {
      setSelectedImage(0);
      setSelectedColor(product.colors[0] || 'Standard');
      setQuantity(1);
    }
  }, [product?.id]);

  useEffect(() => {
    if (user?.displayName && !revName) setRevName(user.displayName);
  }, [user?.displayName]);

  if (catalogLoading && !product) return <ProductDetailSkeleton />;

  if (!product) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold">Product not found</h1>
        <p className="mt-2 text-sm text-[#5A5B4E]">This kitchenware piece may have been moved or retired.</p>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="mt-6 rounded-full bg-[#343A25] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Back to Shop
        </button>
      </main>
    );
  }

  const effectivePrice = getEffectivePrice(product);
  const hasSale = effectivePrice < product.price;
  const isWishlisted = wishlist.includes(product.id);
  const productReviews = reviews.filter((r) => r.productId === product.id && r.status === 'approved');
  const relatedProducts = products
    .filter((p) => p.id !== product.id && p.published && (p.category === product.category || p.featured))
    .slice(0, 4);

  const handleAddToCart = async () => {
    setAdding(true);
    try {
      await addToCart(product, selectedColor, quantity, true);
    } finally {
      setTimeout(() => setAdding(false), 200);
    }
  };

  const handleBuyNow = async () => {
    setBuyingNow(true);
    try {
      await addToCart(product, selectedColor, quantity, false);
      onNavigate('/checkout');
    } finally {
      setBuyingNow(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    if (!revName.trim() || revComment.trim().length < 4) {
      setReviewError('Please enter your name and a brief review.');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitReview({
        productId: product.id,
        authorName: revName.trim(),
        rating: revRating,
        title: revTitle.trim(),
        comment: revComment.trim(),
      });
      setRevTitle('');
      setRevComment('');
    } finally {
      setSubmittingReview(false);
    }
  };

  // JSON-LD structured data for SEO
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    category: product.category,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'PKR',
      price: effectivePrice,
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(structuredData)}} />

      <button
        type="button"
        onClick={() => onNavigate('/shop')}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#5A5B4E] hover:text-[#24251C]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Kitchen Shop</span>
      </button>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="overflow-hidden rounded-3xl border border-[#E3E0D7] bg-white">
            <KitchenImage
              src={product.images[selectedImage] || product.images[0]}
              alt={product.name}
              priority
              wrapperClassName="aspect-[4/3] w-full"
              className="h-full w-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  aria-label={`View image ${idx + 1} of ${product.name}`}
                  className={`overflow-hidden rounded-xl border-2 transition-all ${
                    selectedImage === idx ? 'border-[#343A25]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <KitchenImage
                    src={img}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    wrapperClassName="h-20 w-24"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-[#E3E0D7] bg-white p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex items-center justify-between text-xs text-[#737A52]">
                <span>{product.category}</span>
                <span>
                  {product.stock > 0 ? `${product.stock} in stock` : 'Currently out of stock'}
                </span>
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold leading-tight text-[#24251C] sm:text-3xl">
                {product.name}
              </h1>

              <div className="mt-3 flex items-center gap-3">
                <div className="flex items-center gap-1 text-sm font-medium text-[#24251C] tabular-nums">
                  <Star className="h-4 w-4 fill-[#737A52] text-[#737A52]" />
                  <span>{product.rating.toFixed(1)}</span>
                </div>
                <span className="text-xs text-[#5A5B4E]">· {product.reviewCount + productReviews.length} reviews</span>
              </div>

              <div className="mt-4 flex items-baseline gap-3 tabular-nums">
                <span className="font-display text-2xl font-bold text-[#24251C]">
                  {formatCurrency(effectivePrice, siteSettings.currencySymbol)}
                </span>
                {hasSale && (
                  <span className="text-base text-[#7B7C70] line-through">
                    {formatCurrency(product.price, siteSettings.currencySymbol)}
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#5A5B4E]">{product.description}</p>

            {/* Color Selection */}
            {product.colors.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#24251C]">
                  Finish: <span className="font-normal text-[#5A5B4E]">{selectedColor}</span>
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                        selectedColor === color
                          ? 'bg-[#343A25] text-white'
                          : 'border border-[#E3E0D7] bg-[#F6F4EE] text-[#24251C] hover:border-[#737A52]'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-full border border-[#E3E0D7] bg-[#F6F4EE] px-2">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-[#24251C]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    className="p-2.5 text-[#24251C]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={adding || product.stock <= 0}
                  onClick={handleAddToCart}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#343A25] py-3.5 text-sm font-semibold text-white hover:bg-[#24251C] transition-colors disabled:bg-[#D8C9B4] disabled:text-[#5A5B4E]"
                >
                  {adding ? (
                    <Spinner size="sm" />
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      <span>{product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  onClick={() => toggleWishlist(product.id)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#E3E0D7] bg-white text-[#24251C] hover:border-[#343A25]"
                >
                  <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-[#343A25] text-[#343A25]' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                disabled={buyingNow || product.stock <= 0}
                onClick={handleBuyNow}
                className="w-full rounded-full border border-[#343A25] bg-[#F6F4EE] py-3 text-sm font-semibold text-[#343A25] hover:bg-[#EAE7DC] transition-colors disabled:opacity-50"
              >
                {buyingNow ? <Spinner size="sm" /> : 'Buy Now'}
              </button>
            </div>

            {/* Guarantees */}
            <div className="space-y-2 border-t border-[#E3E0D7] pt-4 text-xs text-[#5A5B4E]">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-[#737A52]" />
                <span>
                  Free shipping on orders over {formatCurrency(siteSettings.freeShippingThreshold, siteSettings.currencySymbol)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#737A52]" />
                <span>PFAS, PTFE, lead &amp; cadmium-free certified</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#737A52]" />
                <span>30-day kitchen trial &amp; heirloom warranty</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Specifications & Reviews */}
      <div className="mt-14 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="font-display text-xl font-bold text-[#24251C]">Specifications</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white">
            <dl className="divide-y divide-[#E3E0D7]">
              {product.specs.map((spec) => (
                <div key={spec.label} className="grid grid-cols-3 gap-4 px-5 py-3.5 text-sm">
                  <dt className="font-medium text-[#5A5B4E]">{spec.label}</dt>
                  <dd className="col-span-2 text-[#24251C]">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <h2 className="font-display text-xl font-bold text-[#24251C]">Customer Reviews</h2>
          <div className="space-y-4">
            {productReviews.length === 0 ? (
              <p className="rounded-2xl border border-[#E3E0D7] bg-white p-6 text-sm text-[#5A5B4E]">
                Be the first to review {product.name}.
              </p>
            ) : (
              productReviews.map((rev) => (
                <div key={rev.id} className="rounded-2xl border border-[#E3E0D7] bg-white p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#24251C]">{rev.authorName}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#343A25] tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-[#737A52] text-[#737A52]" />
                      {rev.rating.toFixed(1)}
                    </span>
                  </div>
                  {rev.title && <p className="mt-1.5 text-sm font-semibold text-[#24251C]">{rev.title}</p>}
                  <p className="mt-1 text-sm text-[#5A5B4E]">{rev.comment}</p>
                </div>
              ))
            )}
          </div>

          {/* Submit a Review */}
          <form onSubmit={handleReviewSubmit} className="rounded-2xl border border-[#E3E0D7] bg-white p-6 space-y-4">
            <h3 className="font-display text-base font-bold">Write a Review</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rev-name" className="block text-xs font-medium text-[#5A5B4E]">
                  Your Name
                </label>
                <input
                  id="rev-name"
                  type="text"
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm focus:border-[#343A25] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="rev-rating" className="block text-xs font-medium text-[#5A5B4E]">
                  Rating
                </label>
                <select
                  id="rev-rating"
                  value={revRating}
                  onChange={(e) => setRevRating(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm focus:border-[#343A25] focus:outline-none"
                >
                  <option value={5}>5 Stars — Exceptional</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Good</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Needs Improvement</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="rev-title" className="block text-xs font-medium text-[#5A5B4E]">
                Headline
              </label>
              <input
                id="rev-title"
                type="text"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="How does it perform in your kitchen?"
                className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm focus:border-[#343A25] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="rev-comment" className="block text-xs font-medium text-[#5A5B4E]">
                Review
              </label>
              <textarea
                id="rev-comment"
                rows={3}
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-3.5 py-2 text-sm focus:border-[#343A25] focus:outline-none"
              />
            </div>
            {reviewError && <p className="text-xs text-red-700">{reviewError}</p>}
            <button
              type="submit"
              disabled={submittingReview}
              className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#24251C]"
            >
              {submittingReview ? <Spinner size="sm" /> : 'Submit Review'}
            </button>
          </form>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-[#E3E0D7] pt-12">
          <h2 className="font-display text-2xl font-bold text-[#24251C]">Pair With Your Kitchen</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
};
