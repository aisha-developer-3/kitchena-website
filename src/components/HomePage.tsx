import React, {useState} from 'react';
import {ArrowRight, Leaf, Recycle, ShieldCheck, Truck} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {IMAGES} from '../data/seedData';
import {formatCurrency, isValidEmail} from '../utils/commerce';
import {ArticleCardSkeleton, KitchenImage, ProductCardSkeleton, Spinner} from './Loaders';
import {ProductCard} from './ProductCard';
import {FloatingSearchBar} from './SearchWidgets';

const EDITOR_CATEGORIES = ['All', 'Cooking Tips', 'Product Guides', 'Healthy Eating', 'Kitchen Lifestyle'];

export const HomePage: React.FC<{onNavigate: (path: string) => void}> = ({onNavigate}) => {
  const {products, articles, siteSettings, catalogLoading, subscribeNewsletter} = useStore();
  const [editorFilter, setEditorFilter] = useState('All');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);
  const [newsFeedback, setNewsFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const featuredProducts = products.filter((p) => p.published && p.featured).slice(0, 4);
  const publishedArticles = articles.filter((a) => a.published);

  const featuredJournal =
    publishedArticles.find((a) => a.placement === 'featured_journal') || publishedArticles[0];
  const exploreMain =
    publishedArticles.find((a) => a.placement === 'explore_main') || publishedArticles[1] || publishedArticles[0];
  const exploreSecondary = publishedArticles
    .filter((a) => a.placement === 'explore_secondary')
    .slice(0, 2);
  const editorsPicksAll = publishedArticles.filter((a) => a.placement === 'editors_pick');
  const filteredEditorsPicks =
    editorFilter === 'All'
      ? editorsPicksAll.slice(0, 4)
      : editorsPicksAll.filter((a) => a.category === editorFilter).slice(0, 4);

  const handleCommunitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      setNewsFeedback({type: 'error', text: 'Please enter a valid email address.'});
      return;
    }
    setSubmittingNews(true);
    try {
      await subscribeNewsletter(newsletterEmail, 'home_community');
      setNewsFeedback({type: 'success', text: 'You are subscribed! Watch your inbox for our next recipe note.'});
      setNewsletterEmail('');
    } finally {
      setSubmittingNews(false);
    }
  };

  return (
    <main className="pb-16">
      {/* C. Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="relative overflow-hidden rounded-3xl bg-[#24251C] text-white shadow-sm">
          <div className="absolute inset-0">
            <KitchenImage
              src={IMAGES.hero}
              alt="Olive-green enameled Dutch oven and cast iron skillet on warm marble kitchen counter"
              priority
              wrapperClassName="h-full w-full"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1A1C12]/88 via-[#24251C]/62 to-[#24251C]/20" />
          </div>

          <div className="relative z-10 grid min-h-[460px] items-center gap-8 px-6 py-14 sm:px-12 lg:min-h-[530px] lg:grid-cols-12 lg:px-14">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-semibold tracking-[0.18em] text-[#D8C9B4] uppercase">
                {siteSettings.heroLabel}
              </p>
              <h1 className="max-w-xl font-display text-3xl font-bold leading-[1.08] tracking-tight text-white text-balance sm:text-5xl lg:text-[3.35rem]">
                {siteSettings.heroTitle}
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-[#F6F4EE]/90 sm:text-base">
                {siteSettings.heroDescription}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/shop')}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-[#24251C] shadow-sm transition-transform duration-150 hover:scale-[1.02] hover:bg-[#F6F4EE]"
                >
                  <span>Shop Now</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Secondary circular emblem matching reference */}
            <div className="hidden lg:flex lg:col-span-5 flex-col items-end justify-between h-full py-4">
              <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border border-[#F6F4EE]/45 bg-[#1A1C12]/58 p-4 text-center shadow-sm backdrop-blur-xs">
                <p className="text-xs font-medium leading-relaxed text-[#F6F4EE]">
                  Cook.
                  <br />
                  Create.
                  <br />
                  Share.
                  <br />
                  <span className="font-semibold text-[#F3EAD8]">A Better Tomorrow.</span>
                </p>
              </div>

              <div className="rounded-2xl border border-[#F6F4EE]/20 bg-[#1A1C12]/48 px-5 py-3 text-center text-[#F6F4EE] shadow-sm backdrop-blur-xs">
                <p className="font-script text-xl leading-tight">
                  Good Food
                  <br />
                  Brighter Days
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* D. Floating Search & Inspiration Bar */}
      <FloatingSearchBar onNavigate={onNavigate} />

      {/* E. Brand Benefits Section */}
      <section aria-label="Kitchena commitments" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {icon: Leaf, title: 'Premium Quality', desc: 'Built to last.'},
            {
              icon: Truck,
              title: 'Free Shipping',
              desc: `On orders over ${formatCurrency(siteSettings.freeShippingThreshold, siteSettings.currencySymbol)}.`,
            },
            {icon: ShieldCheck, title: 'Safe & Non-Toxic', desc: 'Your health matters.'},
            {icon: Recycle, title: 'Sustainable Choices', desc: 'A greener kitchen.'},
          ].map((b) => {
            const Icon = b.icon;
            return (
              <div key={b.title} className="flex items-center gap-4 rounded-2xl px-2 py-2">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#D8C9B4] bg-white text-[#343A25]">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#24251C]">{b.title}</h2>
                  <p className="text-xs text-[#5A5B4E]">{b.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Kitchen Essentials Storefront Grid */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#24251C] sm:text-3xl">
              Signature Kitchen Essentials
            </h2>
            <p className="mt-1 text-sm text-[#5A5B4E]">
              Non-toxic cast iron, olive wood, and forged blades curated for everyday cooking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#343A25] hover:underline whitespace-nowrap"
          >
            <span>View All Products</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {catalogLoading
            ? [1, 2, 3, 4].map((i) => <ProductCardSkeleton key={i} />)
            : featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
              ))}
        </div>
      </section>

      {/* F. Highlights & Inspiration from Our Kitchen Journal */}
      {featuredJournal && (
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
            <h2 className="max-w-xl font-display text-2xl font-bold tracking-tight text-[#24251C] text-balance sm:text-3xl">
              Highlights &amp; Inspiration from Our Kitchen Journal
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/journal')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A5B4E] hover:text-[#24251C]"
            >
              <span>View All Articles</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <article className="grid overflow-hidden rounded-3xl bg-[#343A25] text-[#F6F4EE] lg:grid-cols-12 items-stretch">
            <div className="flex flex-col justify-between p-8 sm:p-10 lg:col-span-5">
              <div>
                <p className="text-xs text-[#D8C9B4]">{featuredJournal.publishedAt}</p>
                <h3 className="mt-3 font-display text-2xl font-bold leading-snug text-white sm:text-3xl">
                  {featuredJournal.title}
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-[#EAE7DC]/85">{featuredJournal.excerpt}</p>
              </div>
              <div className="pt-8">
                <button
                  type="button"
                  onClick={() => onNavigate(`/journal/${featuredJournal.slug}`)}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#D8C9B4]"
                >
                  <span>Read More</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative min-h-[280px] lg:col-span-7">
              <KitchenImage
                src={featuredJournal.imageUrl}
                alt={featuredJournal.title}
                wrapperClassName="h-full w-full lg:h-full"
                className="h-full w-full object-cover"
              />
              <span className="pointer-events-none absolute right-6 top-6 font-script text-2xl text-white/90 drop-shadow-sm">
                Better Meals,
                <br />
                Brighter Days
              </span>
            </div>
          </article>
        </section>
      )}

      {/* G. Explore Kitchen Living Through Our Articles */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          <h2 className="max-w-lg font-display text-2xl font-bold tracking-tight text-[#24251C] text-balance sm:text-3xl">
            Explore Kitchen Living Through Our Articles
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/journal')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A5B4E] hover:text-[#24251C]"
          >
            <span>View All</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {exploreMain && (
          <article className="grid overflow-hidden rounded-3xl bg-[#343A25] text-[#F6F4EE] lg:grid-cols-12 items-stretch">
            <div className="flex flex-col justify-between p-8 sm:p-10 lg:col-span-5">
              <div>
                <p className="text-xs text-[#D8C9B4]">
                  {exploreMain.category} · {exploreMain.publishedAt}
                </p>
                <h3 className="mt-3 font-display text-2xl font-bold leading-snug text-white">{exploreMain.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#EAE7DC]/85">{exploreMain.excerpt}</p>
              </div>
              <div className="pt-6">
                <button
                  type="button"
                  onClick={() => onNavigate(`/journal/${exploreMain.slug}`)}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#D8C9B4]"
                >
                  <span>Read More</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="relative min-h-[250px] lg:col-span-7">
              <KitchenImage
                src={exploreMain.imageUrl}
                alt={exploreMain.title}
                wrapperClassName="h-full w-full"
                className="h-full w-full object-cover"
              />
              <span className="pointer-events-none absolute right-6 top-6 font-script text-2xl text-white/90 drop-shadow-sm">
                More Space,
                <br />
                More Flavour
              </span>
            </div>
          </article>
        )}

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {catalogLoading
            ? [1, 2].map((i) => <ArticleCardSkeleton key={i} />)
            : exploreSecondary.map((art) => (
                <article
                  key={art.id}
                  className="group overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white transition-shadow hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(`/journal/${art.slug}`)}
                    className="block w-full text-left"
                  >
                    <KitchenImage
                      src={art.imageUrl}
                      alt={art.title}
                      wrapperClassName="aspect-[16/9] w-full"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                    <div className="p-6">
                      <p className="text-xs text-[#737A52]">
                        {art.category} · {art.publishedAt}
                      </p>
                      <h3 className="mt-2 font-display text-xl font-bold text-[#24251C] group-hover:text-[#343A25]">
                        {art.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#5A5B4E]">{art.excerpt}</p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#343A25]">
                        Read More <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                </article>
              ))}
        </div>
      </section>

      {/* H. From Our Kitchen to Yours: Editor's Picks */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="space-y-4 pb-6">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#24251C] sm:text-3xl">
            From Our Kitchen to Yours: Editor&apos;s Picks
          </h2>

          <div role="tablist" aria-label="Editor's picks categories" className="flex flex-wrap gap-2">
            {EDITOR_CATEGORIES.map((cat) => {
              const active = editorFilter === cat;
              return (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setEditorFilter(cat)}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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

        <div className="grid gap-6 md:grid-cols-2">
          {filteredEditorsPicks.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-[#E3E0D7] bg-white p-8 text-center text-sm text-[#5A5B4E]">
              No articles in this category yet. Check back soon or explore all articles.
            </div>
          ) : (
            filteredEditorsPicks.map((art) => (
              <article
                key={art.id}
                className="group overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white transition-shadow hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/journal/${art.slug}`)}
                  className="block w-full text-left"
                >
                  <KitchenImage
                    src={art.imageUrl}
                    alt={art.title}
                    wrapperClassName="aspect-[16/10] w-full"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                  <div className="p-6">
                    <p className="text-xs text-[#737A52]">
                      {art.publishedAt} · {art.category}
                    </p>
                    <h3 className="mt-2 font-display text-lg font-bold text-[#24251C] group-hover:text-[#343A25]">
                      {art.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#5A5B4E]">{art.excerpt}</p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#343A25]">
                      Read More <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              </article>
            ))
          )}
        </div>
      </section>

      {/* I. Join Our Kitchen Community */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-[#343A25] text-[#F6F4EE]">
          <div className="grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">Join Our Kitchen Community</h2>
              <p className="max-w-lg text-sm leading-relaxed text-[#EAE7DC]/85">
                Get recipes, expert tips, product updates and kitchen inspiration delivered calmly to your inbox.
              </p>

              <form onSubmit={handleCommunitySubmit} className="mt-4 flex max-w-md flex-col gap-3 sm:flex-row">
                <input
                  type="email"
                  aria-label="Community email address"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Your email address"
                  className="flex-1 rounded-full bg-white px-5 py-3 text-sm text-[#24251C] placeholder:text-[#7B7C70] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingNews}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#D8C9B4] px-6 py-3 text-sm font-semibold text-[#24251C] hover:bg-white transition-colors whitespace-nowrap shrink-0"
                >
                  {submittingNews ? <Spinner size="sm" /> : 'Subscribe'}
                </button>
              </form>

              {newsFeedback && (
                <p
                  role="status"
                  className={`text-xs font-medium ${newsFeedback.type === 'success' ? 'text-[#D8C9B4]' : 'text-amber-200'}`}
                >
                  {newsFeedback.text}
                </p>
              )}
            </div>

            <div className="hidden lg:flex lg:col-span-5 justify-end">
              <div className="relative h-48 w-full max-w-sm overflow-hidden rounded-2xl">
                <KitchenImage
                  src={IMAGES.smallKitchen}
                  alt="Warm sunlit herb jars in Kitchena community kitchen"
                  wrapperClassName="h-full w-full"
                  className="h-full w-full object-cover opacity-85"
                />
                <span className="pointer-events-none absolute right-5 bottom-4 font-script text-2xl text-white drop-shadow">
                  Good Food, Better You
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
