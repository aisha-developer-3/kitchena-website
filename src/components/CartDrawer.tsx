import React, {useState} from 'react';
import {Minus, Plus, ShoppingBag, Tag, Trash2, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {calculateOrderTotals, formatCurrency} from '../utils/commerce';
import {KitchenImage, Spinner} from './Loaders';

export const CartDrawer: React.FC<{onNavigate: (path: string) => void}> = ({onNavigate}) => {
  const {
    cart,
    cartSyncing,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    siteSettings,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  if (!isCartOpen) return null;

  const totals = calculateOrderTotals(cart, siteSettings, appliedCoupon, 'standard');
  const threshold = siteSettings.freeShippingThreshold;
  const progressPct = threshold > 0 ? Math.min(100, Math.round((totals.subtotal / threshold) * 100)) : 100;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyingCoupon(true);
    const res = await applyCouponCode(couponInput);
    setCouponFeedback({type: res.valid ? 'success' : 'error', text: res.message});
    if (res.valid) setCouponInput('');
    setApplyingCoupon(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#24251C]/45 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Shopping Cart"
        className="flex h-full w-full max-w-md flex-col bg-[#F6F4EE] text-[#24251C] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E3E0D7] bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#343A25]" />
            <h2 className="font-display text-lg font-bold">Your Kitchen Bag</h2>
            {cartSyncing && <Spinner size="sm" className="text-[#737A52]" label="Syncing cart" />}
          </div>
          <button
            type="button"
            aria-label="Close shopping cart"
            onClick={() => setIsCartOpen(false)}
            className="rounded-full p-2 text-[#5A5B4E] hover:bg-[#EAE7DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free shipping progress */}
        {cart.length > 0 && (
          <div className="border-b border-[#E3E0D7] bg-[#EAE7DC]/60 px-6 py-3">
            <p className="text-xs font-medium text-[#24251C]">
              {totals.freeShippingRemaining > 0
                ? `Add ${formatCurrency(totals.freeShippingRemaining, siteSettings.currencySymbol)} more for Free Shipping`
                : 'You unlocked Free Standard Shipping'}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#D8C9B4]/50">
              <div className="h-full bg-[#343A25] transition-all duration-300" style={{width: `${progressPct}%`}} />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EAE7DC] text-[#737A52]">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold">Your bag is empty</h3>
              <p className="mt-1 max-w-xs text-sm text-[#5A5B4E]">
                Explore heirloom cookware, olive wood utensils, and stoneware crafted for everyday cooking.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  onNavigate('/shop');
                }}
                className="mt-6 rounded-full bg-[#343A25] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#24251C]"
              >
                Explore Kitchenware
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.color}`}
                  className="flex gap-4 rounded-2xl border border-[#E3E0D7] bg-white p-3.5"
                >
                  <KitchenImage
                    src={item.imageUrl}
                    alt={item.name}
                    wrapperClassName="h-20 w-20 shrink-0 rounded-xl"
                    className="h-full w-full object-cover"
                  />
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setIsCartOpen(false);
                            onNavigate(`/product/${item.slug}`);
                          }}
                          className="truncate text-left font-display text-sm font-semibold text-[#24251C] hover:underline"
                        >
                          {item.name}
                        </button>
                        <p className="text-xs text-[#737A52]">{item.color}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeFromCart(item.productId, item.color)}
                        className="rounded-lg p-1 text-[#7B7C70] hover:bg-[#F6F4EE] hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-[#E3E0D7] bg-[#F6F4EE]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.name}`}
                          onClick={() => updateCartQty(item.productId, item.color, item.quantity - 1)}
                          className="p-1.5 text-[#24251C] hover:text-[#343A25]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.name}`}
                          onClick={() => updateCartQty(item.productId, item.color, item.quantity + 1)}
                          className="p-1.5 text-[#24251C] hover:text-[#343A25]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-sm font-semibold tabular-nums">
                        {formatCurrency(item.price * item.quantity, siteSettings.currencySymbol)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E3E0D7] bg-white p-6 space-y-4">
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737A52]" />
                <input
                  type="text"
                  aria-label="Coupon code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (e.g. WELCOME10)"
                  className="w-full rounded-full border border-[#E3E0D7] bg-[#F6F4EE] py-2 pl-9 pr-3 text-xs text-[#24251C] focus:border-[#343A25] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={applyingCoupon}
                className="inline-flex items-center justify-center rounded-full border border-[#343A25] px-4 py-2 text-xs font-semibold text-[#343A25] hover:bg-[#343A25] hover:text-white transition-colors disabled:opacity-50"
              >
                {applyingCoupon ? <Spinner size="sm" /> : 'Apply'}
              </button>
            </form>
            {couponFeedback && (
              <p className={`text-xs ${couponFeedback.type === 'success' ? 'text-[#343A25]' : 'text-red-700'}`}>
                {couponFeedback.text}
              </p>
            )}
            {appliedCoupon && (
              <div className="flex items-center justify-between rounded-xl bg-[#EAE7DC] px-3 py-2 text-xs">
                <span>
                  Applied: <strong>{appliedCoupon.code}</strong>
                </span>
                <button type="button" onClick={removeCoupon} className="font-semibold text-[#343A25] hover:underline">
                  Remove
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5A5B4E]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(totals.subtotal, siteSettings.currencySymbol)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#343A25]">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatCurrency(totals.discount, siteSettings.currencySymbol)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#5A5B4E]">
                <span>Estimated Shipping</span>
                <span className="tabular-nums">
                  {totals.shippingCost === 0
                    ? 'Free'
                    : formatCurrency(totals.shippingCost, siteSettings.currencySymbol)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E3E0D7] pt-2 font-display text-base font-bold">
                <span>Total (excl. tax)</span>
                <span className="tabular-nums">
                  {formatCurrency(totals.subtotal - totals.discount + totals.shippingCost, siteSettings.currencySymbol)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                onNavigate('/checkout');
              }}
              className="w-full rounded-full bg-[#343A25] py-3.5 text-sm font-semibold text-white hover:bg-[#24251C] transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
