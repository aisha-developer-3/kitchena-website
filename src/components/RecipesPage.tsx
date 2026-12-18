import React, {useMemo, useState} from 'react';
import {ArrowLeft, Check, ChefHat, Clock, Search, Users} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {ArticleCardSkeleton, KitchenImage} from './Loaders';
import {ProductCard} from './ProductCard';

export const RecipesPage: React.FC<{slug?: string; onNavigate: (path: string) => void}> = ({slug, onNavigate}) => {
  const {recipes, products, catalogLoading} = useStore();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});

  const publishedRecipes = recipes.filter((r) => r.published);
  const categories = ['All', ...Array.from(new Set(publishedRecipes.map((r) => r.category)))];

  const activeRecipe = slug ? publishedRecipes.find((r) => r.slug === slug || r.id === slug) : undefined;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedRecipes.filter((r) => {
      if (category !== 'All' && r.category !== category) return false;
      if (!q) return true;
      return `${r.title} ${r.category} ${r.description}`.toLowerCase().includes(q);
    });
  }, [publishedRecipes, category, search]);

  if (slug && activeRecipe) {
    const relatedProducts = products.filter(
      (p) => p.published && (activeRecipe.relatedProductIds?.includes(p.id) || p.featured)
    ).slice(0, 4);

    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('/recipes')}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#5A5B4E] hover:text-[#24251C]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All Kitchena Recipes</span>
        </button>

        <article className="overflow-hidden rounded-3xl border border-[#E3E0D7] bg-white">
          <KitchenImage
            src={activeRecipe.imageUrl}
            alt={activeRecipe.title}
            priority
            wrapperClassName="aspect-[16/9] w-full"
            className="h-full w-full object-cover"
          />

          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#737A52]">
              <span>{activeRecipe.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {activeRecipe.cookTime}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <ChefHat className="h-3.5 w-3.5" /> {activeRecipe.difficulty}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> Serves {activeRecipe.servings}
              </span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold text-[#24251C] sm:text-4xl">{activeRecipe.title}</h1>
            <p className="mt-3 text-base leading-relaxed text-[#5A5B4E]">{activeRecipe.description}</p>

            <div className="mt-10 grid gap-10 border-t border-[#E3E0D7] pt-8 md:grid-cols-12">
              <div className="md:col-span-5">
                <h2 className="font-display text-xl font-bold text-[#24251C]">Ingredients</h2>
                <ul className="mt-4 space-y-2.5">
                  {activeRecipe.ingredients.map((ing, idx) => {
                    const checked = Boolean(checkedIngredients[idx]);
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckedIngredients((prev) => ({...prev, [idx]: !prev[idx]}))
                          }
                          className="flex w-full items-start gap-3 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-[#F6F4EE]"
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              checked
                                ? 'border-[#343A25] bg-[#343A25] text-white'
                                : 'border-[#D8C9B4] bg-white'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <span className={checked ? 'line-through text-[#7B7C70]' : 'text-[#24251C]'}>{ing}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="md:col-span-7">
                <h2 className="font-display text-xl font-bold text-[#24251C]">Preparation</h2>
                <ol className="mt-4 space-y-4">
                  {activeRecipe.instructions.map((step, idx) => (
                    <li key={idx} className="flex gap-4">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#343A25] text-xs font-bold text-white tabular-nums">
                        {idx + 1}
                      </span>
                      <p className="pt-0.5 text-sm leading-relaxed text-[#24251C]">{step}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </article>

        {relatedProducts.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-2xl font-bold text-[#24251C]">Tools Used in This Recipe</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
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
        <p className="text-xs font-semibold tracking-widest text-[#737A52] uppercase">Culinary Studio</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#24251C] sm:text-4xl">
          Seasonal Recipes &amp; Everyday Techniques
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5A5B4E]">
          Tested recipes built around honest cookware—from slow Dutch oven braises to effortless sheet-pan prep.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Recipe categories">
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
              aria-label="Search recipes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipes..."
              className="w-full rounded-full border border-[#E3E0D7] bg-white py-2 pl-10 pr-4 text-sm focus:border-[#343A25] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {catalogLoading ? (
          [1, 2, 3, 4].map((i) => <ArticleCardSkeleton key={i} />)
        ) : filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-[#E3E0D7] bg-white p-10 text-center text-sm text-[#5A5B4E]">
            No recipes match your filter.
          </div>
        ) : (
          filtered.map((rec) => (
            <article
              key={rec.id}
              className="group overflow-hidden rounded-2xl border border-[#E3E0D7] bg-white transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => onNavigate(`/recipes/${rec.slug}`)}
                className="block w-full text-left"
              >
                <KitchenImage
                  src={rec.imageUrl}
                  alt={rec.title}
                  wrapperClassName="aspect-[16/9] w-full"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="p-6">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#737A52]">
                    <span>{rec.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.cookTime}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.difficulty}</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-bold text-[#24251C] group-hover:text-[#343A25]">
                    {rec.title}
                  </h2>
                  <p className="mt-2 text-sm text-[#5A5B4E]">{rec.description}</p>
                </div>
              </button>
            </article>
          ))
        )}
      </div>
    </main>
  );
};
