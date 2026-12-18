import React, {useMemo, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, Search, Share2} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {ArticleCardSkeleton, KitchenImage} from './Loaders';
import {ProductCard} from './ProductCard';

export const JournalPage: React.FC<{slug?: string; onNavigate: (path: string) => void}> = ({slug, onNavigate}) => {
  const {articles, products, catalogLoading, pushToast} = useStore();
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const publishedArticles = articles.filter((a) => a.published);
  const categories = ['All', ...Array.from(new Set(publishedArticles.map((a) => a.category)))];
  const activeArticle = slug ? publishedArticles.find((a) => a.slug === slug || a.id === slug) : undefined;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedArticles.filter((a) => {
      if (category !== 'All' && a.category !== category) return false;
      if (!q) return true;
      return `${a.title} ${a.category} ${a.excerpt}`.toLowerCase().includes(q);
    });
  }, [publishedArticles, category, search]);

  if (slug && activeArticle) {
    const relatedArticles = publishedArticles.filter((a) => a.id !== activeArticle.id).slice(0, 2);
    const relatedProducts = products
      .filter((p) => p.published && (activeArticle.relatedProductIds?.includes(p.id) || p.featured))
      .slice(0, 4);

    const articleSchema = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: activeArticle.title,
      author: {'@type': 'Person', name: activeArticle.author},
      datePublished: activeArticle.publishedAt,
      description: activeArticle.excerpt,
    };

    const handleShare = async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        pushToast('success', 'Article link copied to clipboard.');
        setTimeout(() => setCopied(false), 2000);
      } catch {
        pushToast('info', 'Copy the address bar URL to share this article.');
      }
    };

    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(articleSchema)}} />

        <button
          type="button"
          onClick={() => onNavigate('/journal')}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#5A5B4E] hover:text-[#24251C]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Kitchen Journal</span>
        </button>

        <article className="overflow-hidden rounded-3xl border border-[#E3E0D7] bg-white">
          <KitchenImage
            src={activeArticle.imageUrl}
            alt={activeArticle.title}
            priority
            wrapperClassName="aspect-[16/9] w-full"
            className="h-full w-full object-cover"
          />

          <div className="p-6 sm:p-12">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3E0D7] pb-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#737A52]">
                <span>{activeArticle.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.publishedAt}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.readTime}</span>
                <span aria-hidden="true">·</span>
                <span>By {activeArticle.author}</span>
              </div>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E0D7] px-3.5 py-1.5 text-xs font-medium text-[#24251C] hover:bg-[#F6F4EE]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#343A25]" /> : <Share2 className="h-3.5 w-3.5" />}
                <span>{copied ? 'Link Copied' : 'Share'}</span>
              </button>
            </div>

            <h1 className="mt-6 font-display text-3xl font-bold leading-tight text-[#24251C] sm:text-4xl">
              {activeArticle.title}
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-[#5A5B4E]">{activeArticle.excerpt}</p>

            <div className="mt-8 space-y-5 text-base leading-[1.75] text-[#24251C]">
              {activeArticle.content.split('\n\n').map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </div>
        </article>

        {relatedProducts.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-2xl font-bold text-[#24251C]">Featured in This Guide</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
              ))}
            </div>
          </section>
        )}

        {relatedArticles.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-2xl font-bold text-[#24251C]">More From Kitchen Journal</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {relatedArticles.map((a) => (
                <article
                  key={a.id}
                  className="rounded-2xl border border-[#E3E0D7] bg-white p-6 hover:shadow-md transition-shadow"
                >
                  <button type="button" onClick={() => onNavigate(`/journal/${a.slug}`)} className="text-left">
                    <p className="text-xs text-[#737A52]">
                      {a.category} · {a.publishedAt}
                    </p>
                    <h3 className="mt-2 font-display text-lg font-bold text-[#24251C]">{a.title}</h3>
                    <p className="mt-2 text-sm text-[#5A5B4E]">{a.excerpt}</p>
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="border-b border-[#E3E0D7] pb-8">
        <p className="text-xs font-semibold tracking-widest text-[#737A52] uppercase">Kitchena Editorial</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#24251C] sm:text-4xl">
          The Kitchen Living Journal
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5A5B4E]">
          Guides on non-toxic materials, knife craft, compact organization, and calm culinary habits.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Article categories">
            {categories.map((cat) => (
              <button
                key={cat}
                role="tab"
                aria-selected={category === cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-[#343A25] text-white'
                    : 'border border-[#E3E0D7] bg-white text-[#5A5B4E] hover:border-[#737A52]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737A52]" />
            <input
              type="text"
              aria-label="Search journal articles"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search articles..."
              className="w-full rounded-full border border-[#E3E0D7] bg-white py-2 pl-10 pr-4 text-sm focus:border-[#343A25] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {catalogLoading ? (
          [1, 2, 3, 4, 5, 6].map((i) => <ArticleCardSkeleton key={i} />)
        ) : filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-[#E3E0D7] bg-white p-10 text-center text-sm text-[#5A5B4E]">
            No articles found for your search.
          </div>
        ) : (
          filtered.map((art) => (
            <article
              key={art.id}
              className="group overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => onNavigate(`/journal/${art.slug}`)}
                className="flex h-full w-full flex-col text-left"
              >
                <KitchenImage
                  src={art.imageUrl}
                  alt={art.title}
                  wrapperClassName="aspect-[16/10] w-full"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <p className="text-xs text-[#737A52]">
                      {art.category} · {art.publishedAt}
                    </p>
                    <h2 className="mt-2 font-display text-lg font-bold text-[#24251C] group-hover:text-[#343A25]">
                      {art.title}
                    </h2>
                    <p className="mt-2 text-sm text-[#5A5B4E]">{art.excerpt}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#343A25]">
                    Read More <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            </article>
          ))
        )}
      </div>
    </main>
  );
};
