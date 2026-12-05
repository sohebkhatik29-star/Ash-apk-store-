import { useEffect, useMemo } from 'react';
import { SearchX } from 'lucide-react';
import { Link, useRouter } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { applySeoMeta } from '../lib/seo';
import { AppCard } from '../components/AppCard';
import { SearchBar } from '../components/SearchBar';

export function SearchResultsPage() {
  const { search } = useRouter();
  const { apps, loadingCatalog } = useStore();
  const q = useMemo(() => new URLSearchParams(search).get('q')?.trim() || '', [search]);

  useEffect(() => {
    applySeoMeta({
      title: q ? `Search: ${q} | ASH STORE` : 'Search Android Apps | ASH STORE',
      description: q
        ? `Search results for ${q} on ASH STORE Android app marketplace.`
        : 'Search verified Android applications, utilities, and games on ASH STORE.',
      path: '/search',
      noIndex: true,
    });
  }, [q]);

  const results = useMemo(() => {
    const needle = q.toLowerCase();
    if (!needle) return apps;
    return apps.filter(
      (app) =>
        app.name.toLowerCase().includes(needle) ||
        app.shortDescription.toLowerCase().includes(needle) ||
        app.description.toLowerCase().includes(needle) ||
        app.developer.toLowerCase().includes(needle) ||
        app.category.toLowerCase().includes(needle) ||
        app.slug.toLowerCase().includes(needle)
    );
  }, [apps, q]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-4 pb-6 border-b border-slate-200">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
          {q ? `Search Results for "${q}"` : 'Search ASH STORE'}
        </h1>
        <div className="max-w-2xl">
          <SearchBar initialQuery={q} size="hero" />
        </div>
        {!loadingCatalog && (
          <p className="text-sm text-slate-500 tabular-nums">
            Found {results.length} matching {results.length === 1 ? 'application' : 'applications'}
          </p>
        )}
      </div>

      {loadingCatalog ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="h-40 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {results.map((app) => (
            <AppCard key={app.slug} app={app} />
          ))}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <SearchX className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900">No Results Found</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            No published application matched &ldquo;{q}&rdquo;. Check your spelling, try a shorter
            keyword, or explore all categories.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/apps"
              className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
            >
              Browse All Apps
            </Link>
            <Link
              to="/categories"
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              View Categories
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
