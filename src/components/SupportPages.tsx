import React, {useState} from 'react';
import {ArrowRight, ChevronDown, Mail, MapPin, Phone} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {formatCurrency, isValidEmail} from '../utils/commerce';
import {KitchenImage, Spinner} from './Loaders';

export const CollectionsPage: React.FC<{onNavigate: (path: string) => void}> = ({onNavigate}) => {
  const {categories, products} = useStore();
  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#E3E0D7] pb-8">
        <p className="text-xs font-semibold tracking-widest text-[#737A52] uppercase">Curated Collections</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#24251C] sm:text-4xl">
          Tools Grouped by Culinary Craft
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5A5B4E]">
          Explore every category from enameled Dutch ovens to borosilicate pantry canisters.
        </p>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((cat) => {
          const count = products.filter((p) => p.published && p.category === cat.name).length;
          return (
            <article
              key={cat.id}
              className="group overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => onNavigate(`/shop?category=${encodeURIComponent(cat.name)}`)}
                className="flex h-full w-full flex-col text-left"
              >
                <KitchenImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  wrapperClassName="aspect-[4/3] w-full"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <p className="text-xs text-[#737A52] tabular-nums">{count} pieces</p>
                    <h2 className="mt-1 font-display text-lg font-bold text-[#24251C]">{cat.name}</h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5A5B4E]">{cat.description}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#343A25]">
                    Shop Collection <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            </article>
          );
        })}
      </div>
    </main>
  );
};

export const ContactPage: React.FC = () => {
  const {siteSettings, pushToast} = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !isValidEmail(email) || message.trim().length < 8) {
      setError('Please enter your name, a valid email, and a message.');
      return;
    }
    setSending(true);
    setTimeout(() => {
      setSending(false);
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
      pushToast('success', 'Inquiry sent! Our kitchen specialists will reply within 24 hours.');
    }, 300);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-xs font-semibold tracking-widest text-[#737A52] uppercase">Customer Concierge</p>
          <h1 className="font-display text-3xl font-bold text-[#24251C]">Get in Touch</h1>
          <p className="text-sm leading-relaxed text-[#5A5B4E]">
            Questions about cast iron care, wholesale orders, or your recent delivery? Our Portland culinary team is
            happy to help.
          </p>

          <div className="space-y-4 pt-2 text-sm text-[#24251C]">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-[#737A52]" />
              <span>{siteSettings.contactEmail}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-[#737A52]" />
              <span>{siteSettings.contactPhone}</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-[#737A52]" />
              <span>418 NW 11th Ave, Portland, OR</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-7 rounded-3xl border border-[#E3E0D7] bg-white p-8 space-y-4">
          <h2 className="font-display text-xl font-bold">Send Us a Note</h2>
          <div>
            <label htmlFor="c-name" className="block text-xs font-medium text-[#5A5B4E]">
              Name
            </label>
            <input
              id="c-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="c-email" className="block text-xs font-medium text-[#5A5B4E]">
              Email
            </label>
            <input
              id="c-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="c-msg" className="block text-xs font-medium text-[#5A5B4E]">
              Message
            </label>
            <textarea
              id="c-msg"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E3E0D7] bg-[#F6F4EE] px-4 py-2.5 text-sm"
            />
          </div>
          {error && <p className="text-xs text-red-700">{error}</p>}
          {sent && <p className="text-xs font-medium text-[#343A25]">Thank you — your message was received.</p>}
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-full bg-[#343A25] px-7 py-3 text-sm font-semibold text-white"
          >
            {sending ? <Spinner size="sm" /> : 'Send Message'}
          </button>
        </form>
      </div>
    </main>
  );
};

export const InfoPage: React.FC<{type: 'shipping' | 'returns' | 'faq' | 'privacy' | 'terms'}> = ({type}) => {
  const {siteSettings} = useStore();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const faqs = [
    {
      q: 'Are Kitchena enameled Dutch ovens compatible with induction cooktops?',
      a: 'Yes. All Kitchena cast iron cookware features a flat ferromagnetic base engineered for induction, gas, electric, ceramic, and oven use up to 500°F.',
    },
    {
      q: 'Are your non-stick and enameled surfaces free from PFAS and PTFE?',
      a: 'Completely. We never use synthetic fluoropolymer coatings. Our enameled iron and flaxseed-seasoned skillets are third-party tested free of PFAS, PTFE, lead, and cadmium.',
    },
    {
      q: 'How long does shipping take?',
      a: `Standard ground shipping arrives in 3–5 business days and is complimentary on orders over ${formatCurrency(siteSettings.freeShippingThreshold, siteSettings.currencySymbol)}.`,
    },
    {
      q: 'How do I care for olive wood utensils?',
      a: 'Hand wash with warm mild soap, dry immediately with a linen towel, and rub lightly with beeswax or food-safe mineral oil once a month.',
    },
  ];

  const titles: Record<typeof type, string> = {
    shipping: 'Shipping Information',
    returns: 'Returns & Refunds',
    faq: 'Frequently Asked Questions',
    privacy: 'Privacy Policy',
    terms: 'Terms & Conditions',
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-[#E3E0D7] bg-white p-8 sm:p-12">
        <p className="text-xs font-semibold tracking-widest text-[#737A52] uppercase">Kitchena Care</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#24251C]">{titles[type]}</h1>

        {type === 'faq' ? (
          <div className="mt-8 divide-y divide-[#E3E0D7]">
            {faqs.map((item, idx) => (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left font-display text-base font-semibold text-[#24251C]"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && <p className="mt-3 text-sm leading-relaxed text-[#5A5B4E]">{item.a}</p>}
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#5A5B4E]">
            {type === 'shipping' && (
              <>
                <p>
                  Orders placed before 2:00 PM PST ship the same business day from our Portland, Oregon fulfillment
                  studio in plastic-free molded pulp packaging.
                </p>
                <p>
                  Standard ground shipping is complimentary on orders over{' '}
                  {formatCurrency(siteSettings.freeShippingThreshold, siteSettings.currencySymbol)} (otherwise{' '}
                  {formatCurrency(siteSettings.shippingFee, siteSettings.currencySymbol)}). Express 1–2 day air delivery is available at checkout.
                </p>
              </>
            )}
            {type === 'returns' && (
              <>
                <p>
                  Cook with confidence: every Kitchena piece carries a 30-day home trial. Unused items in original
                  packaging qualify for free return shipping and a full refund.
                </p>
                <p>
                  Heirloom cast iron and forged steel knives are covered against manufacturing defects for the lifetime
                  of the original owner.
                </p>
              </>
            )}
            {type === 'privacy' && (
              <>
                <p>
                  Kitchena collects only the personal information needed to fulfill your orders, sync your cart and
                  wishlist, and deliver subscribed editorial notes.
                </p>
                <p>
                  We never store raw payment card numbers on our servers and never sell customer data to third parties.
                </p>
              </>
            )}
            {type === 'terms' && (
              <>
                <p>
                  By placing an order through Kitchena, you agree to provide accurate delivery and contact information.
                  Promotional coupons apply before tax and shipping unless otherwise stated.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
};
