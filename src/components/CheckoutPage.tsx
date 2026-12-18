import React, {useState} from 'react';
import {CheckCircle2, Lock, ShieldCheck, Truck} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import type {Order, ShippingAddress} from '../types';
import {calculateOrderTotals, EXPRESS_SHIPPING_SURCHARGE, formatCurrency, isValidEmail} from '../utils/commerce';
import {KitchenImage, Spinner} from './Loaders';

const STEPS = [
  'Customer Info',
  'Shipping Address',
  'Delivery Method',
  'Payment Method',
  'Order Review',
  'Confirmation',
];

export const CheckoutPage: React.FC<{onNavigate: (path: string) => void}> = ({onNavigate}) => {
  const {cart, user, customerProfile, appliedCoupon, applyCouponCode, removeCoupon, siteSettings, placeOrder} =
    useStore();

  const [step, setStep] = useState(0);
  const [customerName, setCustomerName] = useState(customerProfile?.displayName || user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(customerProfile?.email || user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(customerProfile?.phone || '');

  const savedAddr = customerProfile?.savedAddresses?.[0];
  const [address, setAddress] = useState<ShippingAddress>({
    fullName: savedAddr?.fullName || customerProfile?.displayName || '',
    street: savedAddr?.street || '',
    city: savedAddr?.city || '',
    state: savedAddr?.state || '',
    postalCode: savedAddr?.postalCode || '',
    country: savedAddr?.country || 'United States',
  });

  const [deliveryMethod, setDeliveryMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card_gateway' | 'bank_transfer'>('cod');
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const totals = calculateOrderTotals(cart, siteSettings, appliedCoupon, deliveryMethod);

  if (cart.length === 0 && !confirmedOrder) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold">Your checkout bag is empty</h1>
        <p className="mt-2 text-sm text-[#5A5B4E]">Add kitchenware items to your bag before checking out.</p>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="mt-6 rounded-full bg-[#343A25] px-7 py-3 text-sm font-semibold text-white"
        >
          Browse Kitchenware
        </button>
      </main>
    );
  }

  const validateCurrentStep = (): boolean => {
    setError('');
    if (step === 0) {
      if (!customerName.trim() || !isValidEmail(customerEmail) || customerPhone.trim().length < 6) {
        setError('Please provide your full name, a valid email address, and phone number.');
        return false;
      }
    }
    if (step === 1) {
      if (!address.street.trim() || !address.city.trim() || !address.state.trim() || !address.postalCode.trim()) {
        setError('Please complete all required shipping address fields.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) {
      setStep((s) => Math.min(4, s + 1));
    }
  };

  const handlePlaceOrder = async () => {
    setError('');
    setPlacing(true);
    try {
      const order = await placeOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: {
          ...address,
          fullName: address.fullName.trim() || customerName.trim(),
        },
        deliveryMethod,
        paymentMethod,
        subtotal: totals.subtotal,
        discount: totals.discount,
        shippingCost: totals.shippingCost,
        tax: totals.tax,
        total: totals.total,
      });
      setConfirmedOrder(order);
      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order. Please check your details.');
    } finally {
      setPlacing(false);
    }
  };

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await applyCouponCode(couponInput);
    setCouponMsg(res.message);
    if (res.valid) setCouponInput('');
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-[#24251C]">Checkout</h1>
        {/* 6-step Progress Bar */}
        <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {STEPS.map((label, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <div key={label} className="space-y-1.5">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    done || active ? 'bg-[#343A25]' : 'bg-[#D8C9B4]/60'
                  }`}
                />
                <p className={`text-[11px] font-medium truncate ${active ? 'text-[#24251C]' : 'text-[#7B7C70]'}`}>
                  {idx + 1}. {label}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {step === 5 && confirmedOrder ? (
        <section className="mx-auto max-w-2xl rounded-3xl border border-[#E3E0D7] bg-white p-8 sm:p-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EAE7DC] text-[#343A25]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <p className="mt-4 text-xs font-semibold tracking-wider text-[#737A52] uppercase">Order Confirmed</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-[#24251C]">
            Thank you, {confirmedOrder.customerName}
          </h2>
          <p className="mt-2 text-sm text-[#5A5B4E]">
            Order <span className="font-mono font-semibold text-[#24251C]">{confirmedOrder.orderNumber}</span> is
            confirmed and preparing for shipment.
          </p>

          <div className="mt-6 rounded-2xl border border-[#E3E0D7] bg-[#F6F4EE] p-5 text-left text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-[#5A5B4E]">Payment Method</span>
              <span className="font-medium capitalize">
                {confirmedOrder.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : confirmedOrder.paymentMethod.replace('_', ' ')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5A5B4E]">Delivery</span>
              <span className="font-medium capitalize">{confirmedOrder.deliveryMethod}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5A5B4E]">Shipping To</span>
              <span className="font-medium">
                {confirmedOrder.shippingAddress.street}, {confirmedOrder.shippingAddress.city}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E3E0D7] pt-2 font-display text-base font-bold">
              <span>Total</span>
              <span className="tabular-nums">
                {formatCurrency(confirmedOrder.total, siteSettings.currencySymbol)}
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/account?tab=orders')}
              className="rounded-full bg-[#343A25] px-6 py-3 text-sm font-semibold text-white hover:bg-[#24251C]"
            >
              Track My Order
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/shop')}
              className="rounded-full border border-[#E3E0D7] bg-white px-6 py-3 text-sm font-semibold text-[#24251C] hover:bg-[#EAE7DC]"
            >
              Continue Shopping
            </button>
          </div>
        </section>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Multi-Step Form */}
          <div className="lg:col-span-7 rounded-3xl border border-[#E3E0D7] bg-white p-6 sm:p-8 space-y-6">
            {step === 0 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">1. Customer Information</h2>
                <div>
                  <label htmlFor="co-name" className="block text-xs font-medium text-[#5A5B4E]">
                    Full Name
                  </label>
                  <input
                    id="co-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="co-email" className="block text-xs font-medium text-[#5A5B4E]">
                      Email Address
                    </label>
                    <input
                      id="co-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="co-phone" className="block text-xs font-medium text-[#5A5B4E]">
                      Phone Number
                    </label>
                    <input
                      id="co-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+1 503 555 0140"
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">2. Shipping Address</h2>
                <div>
                  <label htmlFor="co-street" className="block text-xs font-medium text-[#5A5B4E]">
                    Street Address
                  </label>
                  <input
                    id="co-street"
                    type="text"
                    value={address.street}
                    onChange={(e) => setAddress({...address, street: e.target.value})}
                    placeholder="742 Evergreen Terrace"
                    className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="co-city" className="block text-xs font-medium text-[#5A5B4E]">
                      City
                    </label>
                    <input
                      id="co-city"
                      type="text"
                      value={address.city}
                      onChange={(e) => setAddress({...address, city: e.target.value})}
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="co-state" className="block text-xs font-medium text-[#5A5B4E]">
                      State / Region
                    </label>
                    <input
                      id="co-state"
                      type="text"
                      value={address.state}
                      onChange={(e) => setAddress({...address, state: e.target.value})}
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="co-postal" className="block text-xs font-medium text-[#5A5B4E]">
                      Postal Code
                    </label>
                    <input
                      id="co-postal"
                      type="text"
                      value={address.postalCode}
                      onChange={(e) => setAddress({...address, postalCode: e.target.value})}
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="co-country" className="block text-xs font-medium text-[#5A5B4E]">
                      Country
                    </label>
                    <input
                      id="co-country"
                      type="text"
                      value={address.country}
                      onChange={(e) => setAddress({...address, country: e.target.value})}
                      className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm focus:border-[#343A25] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">3. Delivery Method</h2>
                <label
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 ${
                    deliveryMethod === 'standard' ? 'border-[#343A25] bg-[#F6F4EE]' : 'border-[#E3E0D7]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="delivery"
                      checked={deliveryMethod === 'standard'}
                      onChange={() => setDeliveryMethod('standard')}
                      className="accent-[#343A25]"
                    />
                    <div>
                      <p className="font-display text-sm font-bold">Standard Carbon-Neutral Ground</p>
                      <p className="text-xs text-[#5A5B4E]">
                        3–5 business days (Free over {formatCurrency(siteSettings.freeShippingThreshold, siteSettings.currencySymbol)})
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {totals.subtotal - totals.discount >= siteSettings.freeShippingThreshold
                      ? 'Free'
                      : formatCurrency(siteSettings.shippingFee, siteSettings.currencySymbol)}
                  </span>
                </label>

                <label
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 ${
                    deliveryMethod === 'express' ? 'border-[#343A25] bg-[#F6F4EE]' : 'border-[#E3E0D7]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="delivery"
                      checked={deliveryMethod === 'express'}
                      onChange={() => setDeliveryMethod('express')}
                      className="accent-[#343A25]"
                    />
                    <div>
                      <p className="font-display text-sm font-bold">Express Air Delivery</p>
                      <p className="text-xs text-[#5A5B4E]">1–2 business days with priority handling</p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    +{formatCurrency(EXPRESS_SHIPPING_SURCHARGE, siteSettings.currencySymbol)}
                  </span>
                </label>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">4. Payment Method</h2>
                <p className="text-xs text-[#5A5B4E]">
                  Kitchena never stores raw payment card numbers on its servers.
                </p>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${
                    paymentMethod === 'cod' ? 'border-[#343A25] bg-[#F6F4EE]' : 'border-[#E3E0D7]'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 accent-[#343A25]"
                  />
                  <div>
                    <p className="font-display text-sm font-bold">Cash on Delivery (COD)</p>
                    <p className="text-xs text-[#5A5B4E]">
                      Pay by cash or mobile terminal upon courier arrival. Total due:{' '}
                      <strong className="tabular-nums">{formatCurrency(totals.total, siteSettings.currencySymbol)}</strong>
                    </p>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${
                    paymentMethod === 'bank_transfer' ? 'border-[#343A25] bg-[#F6F4EE]' : 'border-[#E3E0D7]'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'bank_transfer'}
                    onChange={() => setPaymentMethod('bank_transfer')}
                    className="mt-1 accent-[#343A25]"
                  />
                  <div>
                    <p className="font-display text-sm font-bold">Direct Bank Transfer</p>
                    <p className="text-xs text-[#5A5B4E]">Receive invoice and transfer instructions on confirmation.</p>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${
                    paymentMethod === 'card_gateway' ? 'border-[#343A25] bg-[#F6F4EE]' : 'border-[#E3E0D7]'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'card_gateway'}
                    onChange={() => setPaymentMethod('card_gateway')}
                    className="mt-1 accent-[#343A25]"
                  />
                  <div>
                    <p className="font-display text-sm font-bold">Hosted Card Gateway (Configure in Admin)</p>
                    <p className="text-xs text-[#5A5B4E]">
                      Requires Stripe or Payment Gateway keys configured by your store administrator; orders placed now
                      are queued as pending payment.
                    </p>
                  </div>
                </label>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <h2 className="font-display text-xl font-bold">5. Review Your Order</h2>
                <div className="rounded-2xl bg-[#F6F4EE] p-4 text-sm space-y-1.5">
                  <p className="font-semibold">{customerName}</p>
                  <p className="text-[#5A5B4E]">
                    {customerEmail} · {customerPhone}
                  </p>
                  <p className="text-[#5A5B4E]">
                    {address.street}, {address.city}, {address.state} {address.postalCode}, {address.country}
                  </p>
                  <p className="text-xs text-[#737A52] capitalize pt-1">
                    {deliveryMethod} delivery ·{' '}
                    {paymentMethod === 'cod' ? 'Cash on Delivery' : paymentMethod.replace('_', ' ')}
                  </p>
                </div>

                <div className="space-y-3">
                  {cart.map((item) => (
                    <div key={`${item.productId}-${item.color}`} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-3">
                        <KitchenImage
                          src={item.imageUrl}
                          alt={item.name}
                          wrapperClassName="h-12 w-14 rounded-lg"
                          className="h-full w-full object-cover"
                        />
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <p className="text-xs text-[#5A5B4E]">
                            {item.color} × {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(item.price * item.quantity, siteSettings.currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between border-t border-[#E3E0D7] pt-5">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="rounded-full border border-[#E3E0D7] px-5 py-2.5 text-sm font-medium text-[#24251C] hover:bg-[#F6F4EE]"
                >
                  Back
                </button>
              ) : (
                <span />
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-full bg-[#343A25] px-7 py-3 text-sm font-semibold text-white hover:bg-[#24251C]"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={placing}
                  onClick={handlePlaceOrder}
                  className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-8 py-3 text-sm font-semibold text-white hover:bg-[#24251C]"
                >
                  {placing ? <Spinner size="sm" /> : <Lock className="h-4 w-4" />}
                  <span>Place Order</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Order Summary */}
          <aside className="lg:col-span-5">
            <div className="rounded-3xl border border-[#E3E0D7] bg-white p-6 space-y-5">
              <h2 className="font-display text-lg font-bold">Order Summary</h2>
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={`${item.productId}-${item.color}`} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.name}</p>
                      <p className="text-xs text-[#5A5B4E]">
                        {item.color} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums shrink-0">
                      {formatCurrency(item.price * item.quantity, siteSettings.currencySymbol)}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCoupon} className="flex gap-2 border-t border-[#E3E0D7] pt-4">
                <input
                  type="text"
                  aria-label="Checkout coupon code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon code (WELCOME10)"
                  className="flex-1 rounded-full border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2 text-xs focus:border-[#343A25] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full border border-[#343A25] px-4 py-2 text-xs font-semibold text-[#343A25] hover:bg-[#343A25] hover:text-white"
                >
                  Apply
                </button>
              </form>
              {couponMsg && <p className="text-xs text-[#343A25]">{couponMsg}</p>}
              {appliedCoupon && (
                <div className="flex items-center justify-between rounded-xl bg-[#EAE7DC] px-3 py-2 text-xs">
                  <span>Active code: {appliedCoupon.code}</span>
                  <button type="button" onClick={removeCoupon} className="font-semibold underline">
                    Remove
                  </button>
                </div>
              )}

              <div className="space-y-2 border-t border-[#E3E0D7] pt-4 text-sm">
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
                  <span>Shipping</span>
                  <span className="tabular-nums">
                    {totals.shippingCost === 0
                      ? 'Free'
                      : formatCurrency(totals.shippingCost, siteSettings.currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5A5B4E]">
                  <span>Estimated Tax</span>
                  <span className="tabular-nums">{formatCurrency(totals.tax, siteSettings.currencySymbol)}</span>
                </div>
                <div className="flex justify-between border-t border-[#E3E0D7] pt-3 font-display text-lg font-bold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatCurrency(totals.total, siteSettings.currencySymbol)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-[#F6F4EE] p-3 text-xs text-[#5A5B4E]">
                <Truck className="h-4 w-4 text-[#737A52] shrink-0" />
                <span>Free returns within 30 days on unused cookware.</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#737A52]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Protected by Firebase authenticated checkout.</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
};
