import { useEffect, useMemo, useState } from 'react';
import { Filter } from 'lucide-react';
import { useRouter } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { applySeoMeta } from '../lib/seo';
import { AppCard } from '../components/AppCard';
import { SearchBar } from '../components/SearchBar';

type SortOption = 'trending' | 'downloads' | 'latest' | 'updated' | 'rating';

export function AllAppsPage() {
  const { search } = useRouter();
  const { apps, categories, loadingCatalog } = useStore();

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const [selectedCategory, setSelectedCategory] = useState(params.get('category') || 'All');
  const [sortBy, setSortBy] = useState<SortOption>(
    (params.get('sort') as SortOption) || 'trending'
  );
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  useEffect(() => {
    setSelectedCategory(params.get('category') || 'All');
    const sortParam = params.get('sort') as SortOption | null;
    if (sortParam) setSortBy(sortParam);
  }, [params]);

  useEffect(() => {
    applySeoMeta({
      title:
        selectedCategory === 'All'
          ? 'All Android Apps – Browse Catalog | ASH STORE'
          : `${selectedCategory} Android Apps – Browse & Download | ASH STORE`,
      description:
        'Browse all verified Android applications on ASH STORE. Filter by category, verification status, version, and popularity.',
      path: '/apps',
    });
  }, [selectedCategory]);

  const filteredApps = useMemo(() => {
    let list = [...apps];
    if (selectedCategory !== 'All') {
      list = list.filter((a) => a.category.toLowerCase() === selectedCategory.toLowerCase());
    }
    if (verifiedOnly) {
      list = list.filter((a) => a.verificationStatus === 'verified');
    }
    switch (sortBy) {
      case 'downloads':
        list.sort((a, b) => b.downloadCount - a.downloadCount);
        break;
      case 'latest':
        list.sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || ''));
        break;
      case 'updated':
        list.sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
        break;
      case 'rating':
        list.sort((a, b) => b.rating - a.rating);
        break;
      case 'trending':
      default:
        list.sort((a, b) => {
          if (a.isTrending !== b.isTrending) return a.isTrending ? -1 : 1;
          return b.downloadCount - a.downloadCount;
        });
        break;
    }
    return list;
  }, [apps, selectedCategory, verifiedOnly, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {selectedCategory === 'All' ? 'All Applications' : `${selectedCategory} Apps`}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 tabular-nums">
            Showing {filteredApps.length} published Android{' '}
            {filteredApps.length === 1 ? 'application' : 'applications'}
          </p>
        </div>

        <div className="w-full lg:w-96">
          <SearchBar placeholder="Filter catalog or search by name..." />
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-teal-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.name)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory.toLowerCase() === cat.name.toLowerCase()
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            Verified only
          </label>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort applications"
            className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-teal-700"
          >
            <option value="trending">Sort: Trending</option>
            <option value="downloads">Sort: Most Downloaded</option>
            <option value="latest">Sort: Latest Release</option>
            <option value="updated">Sort: Recently Updated</option>
            <option value="rating">Sort: Highest Rated</option>
          </select>
        </div>
      </div>

      {loadingCatalog ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No matching applications
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Try switching categories or turning off the Verified filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setVerifiedOnly(false);
            }}
            className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredApps.map((app) => (
            <AppCard key={app.slug} app={app} />
          ))}
        </div>
      )}
    </div>
  );
}
