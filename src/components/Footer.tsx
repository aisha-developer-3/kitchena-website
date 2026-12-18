import React, {useState} from 'react';
import {ArrowRight, Instagram, Youtube} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {isValidEmail} from '../utils/commerce';
import {PWAInstallButton} from './PWAWidgets';
import {Spinner} from './Loaders';

export const Footer: React.FC<{onNavigate: (path: string) => void}> = ({onNavigate}) => {
  const {siteSettings, subscribeNewsletter} = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setStatus({type: 'error', text: 'Please enter a valid email address.'});
      return;
    }
    setSubmitting(true);
    try {
      await subscribeNewsletter(email, 'footer');
      setStatus({type: 'success', text: 'Subscribed to Kitchena notes.'});
      setEmail('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t border-[#E3E0D7] bg-[#EAE7DC] text-[#24251C]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand */}
          <div className="lg:col-span-2 space-y-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="inline-flex items-center gap-2.5"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#343A25] text-[#F6F4EE]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 10h14v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-7Z" />
                  <path d="M4 10h16" />
                  <path d="M2 12h3M19 12h3" />
                  <path d="M9 10V8a3 3 0 0 1 6 0v2" />
                </svg>
              </span>
              <span className="font-display text-xl font-bold">{siteSettings.brandName}</span>
            </a>
            <p className="max-w-sm text-sm leading-relaxed text-[#5A5B4E]">
              Thoughtfully crafted, non-toxic cookware, olive wood utensils, and culinary stories designed to bring calm
              joy to everyday cooking.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={siteSettings.socialInstagram || 'https://instagram.com'}
                target="_blank"
                rel="noreferrer"
                aria-label="Kitchena on Instagram"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8C9B4] bg-[#F6F4EE] text-[#24251C] hover:bg-[#343A25] hover:text-white transition-colors"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href={siteSettings.socialYoutube || 'https://youtube.com'}
                target="_blank"
                rel="noreferrer"
                aria-label="Kitchena on YouTube"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8C9B4] bg-[#F6F4EE] text-[#24251C] hover:bg-[#343A25] hover:text-white transition-colors"
              >
                <Youtube className="h-4 w-4" />
              </a>
              <PWAInstallButton variant="header" />
            </div>
          </div>

          {/* Shop */}
          <div>
            <h3 className="font-display text-sm font-bold">Shop</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5A5B4E]">
              {[
                {label: 'Cookware', cat: 'Cookware'},
                {label: 'Kitchen Utensils', cat: 'Kitchen Utensils'},
                {label: 'Bakeware', cat: 'Bakeware'},
                {label: 'Food Storage', cat: 'Food Storage'},
                {label: 'Kitchen Accessories', cat: 'Dining Essentials'},
              ].map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/shop?category=${encodeURIComponent(item.cat)}`)}
                    className="hover:text-[#24251C] hover:underline"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Explore & Support */}
          <div>
            <h3 className="font-display text-sm font-bold">Explore</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#5A5B4E]">
              <li>
                <button type="button" onClick={() => onNavigate('/recipes')} className="hover:text-[#24251C] hover:underline">
                  Recipes
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/journal')} className="hover:text-[#24251C] hover:underline">
                  Kitchen Journal
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/collections')} className="hover:text-[#24251C] hover:underline">
                  Collections
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/contact')} className="hover:text-[#24251C] hover:underline">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/shipping')} className="hover:text-[#24251C] hover:underline">
                  Shipping Information
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/returns')} className="hover:text-[#24251C] hover:underline">
                  Returns & Refunds
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/faq')} className="hover:text-[#24251C] hover:underline">
                  FAQs
                </button>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h3 className="font-display text-sm font-bold">Newsletter</h3>
            <p className="mt-4 text-xs leading-relaxed text-[#5A5B4E]">
              Seasonal recipes, cookware care notes, and early collection releases.
            </p>
            <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-1.5">
              <input
                type="email"
                aria-label="Footer newsletter email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email"
                className="min-w-0 flex-1 rounded-full border border-[#D8C9B4] bg-[#F6F4EE] px-3.5 py-2 text-xs text-[#24251C] placeholder:text-[#7B7C70] focus:border-[#343A25] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Subscribe"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#343A25] text-white hover:bg-[#24251C]"
              >
                {submitting ? <Spinner size="sm" /> : <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
            {status && (
              <p className={`mt-2 text-xs ${status.type === 'success' ? 'text-[#343A25]' : 'text-red-700'}`}>
                {status.text}
              </p>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#D8C9B4] pt-6 text-xs text-[#5A5B4E] sm:flex-row">
          <div className="flex flex-wrap items-center gap-4">
            <span>© {new Date().getFullYear()} Kitchena. All rights reserved.</span>
            <button type="button" onClick={() => onNavigate('/privacy')} className="hover:text-[#24251C] hover:underline">
              Privacy Policy
            </button>
            <button type="button" onClick={() => onNavigate('/terms')} className="hover:text-[#24251C] hover:underline">
              Terms & Conditions
            </button>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#5A5B4E]">
            <span className="rounded border border-[#D8C9B4] bg-[#F6F4EE] px-2 py-0.5">VISA</span>
            <span className="rounded border border-[#D8C9B4] bg-[#F6F4EE] px-2 py-0.5">MASTERCARD</span>
            <span className="rounded border border-[#D8C9B4] bg-[#F6F4EE] px-2 py-0.5">COD</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
