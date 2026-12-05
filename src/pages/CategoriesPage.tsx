import { useEffect, useMemo } from 'react';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { Link } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { applySeoMeta } from '../lib/seo';
import { AppCard } from '../components/AppCard';

export function CategoriesPage({ activeCategorySlug }: { activeCategorySlug?: string }) {
  const { apps, categories, loadingCatalog } = useStore();

  const selectedCategory = useMemo(() => {
    if (!activeCategorySlug) return null;
    return categories.find((c) => c.slug === activeCategorySlug) || null;
  }, [categories, activeCategorySlug]);

  useEffect(() => {
    applySeoMeta({
      title: selectedCategory
        ? `${selectedCategory.name} Android Apps – Categories | ASH STORE`
        : 'Android App Categories – Browse by Type | ASH STORE',
      description: selectedCategory
        ? `Browse verified ${selectedCategory.name} Android apps on ASH STORE. ${selectedCategory.description}`
        : 'Explore Android app categories on ASH STORE including Entertainment, Education, Games, Tools, Photography, Music, Video Players, and Productivity.',
      path: selectedCategory ? `/categories/${selectedCategory.slug}` : '/categories',
    });
  }, [selectedCategory]);

  const appsByCategory = useMemo(() => {
    const map = new Map<string, typeof apps>();
    for (const app of apps) {
      const key = app.category.toLowerCase();
      const existing = map.get(key) || [];
      existing.push(app);
      map.set(key, existing);
    }
    return map;
  }, [apps]);

  const selectedApps = useMemo(() => {
    if (!selectedCategory) return [];
    return appsByCategory.get(selectedCategory.name.toLowerCase()) || [];
  }, [appsByCategory, selectedCategory]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {selectedCategory ? selectedCategory.name : 'App Categories'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            {selectedCategory
              ? selectedCategory.description
              : 'Explore Android applications across curated software categories.'}
          </p>
        </div>
        {selectedCategory && (
          <Link
            to="/categories"
            className="text-sm font-medium text-teal-700 hover:underline whitespace-nowrap"
          >
            All Categories
          </Link>
        )}
      </div>

      {loadingCatalog ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : selectedCategory ? (
        selectedApps.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {selectedApps.map((app) => (
              <AppCard key={app.slug} app={app} />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              No apps in {selectedCategory.name} yet
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Check back soon or browse other active categories.
            </p>
            <Link
              to="/apps"
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
            >
              View All Apps
            </Link>
          </div>
        )
      ) : categories.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-600">
            No categories have been created yet. Sign in to the Admin Dashboard to configure categories.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => {
            const catApps = appsByCategory.get(cat.name.toLowerCase()) || [];
            return (
              <Link
                key={cat.id}
                to={`/categories/${cat.slug}`}
                className="group bg-white border border-slate-200 rounded-2xl p-6 hover:border-teal-600/50 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                      <LayoutGrid className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {catApps.length} {catApps.length === 1 ? 'app' : 'apps'}
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-lg font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                    {cat.name}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    {cat.description || `Browse verified ${cat.name} Android apps.`}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-teal-700">
                  <span>Open category</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
