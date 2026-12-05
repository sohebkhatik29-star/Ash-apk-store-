import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, LayoutGrid, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { Link } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { applySeoMeta } from '../lib/seo';
import { AppCard } from '../components/AppCard';
import { AppIcon, formatDownloadCount, VerificationLabel } from '../components/AppMedia';
import { SearchBar } from '../components/SearchBar';

type FeedTab = 'trending' | 'most_downloaded' | 'latest' | 'recently_updated';

export function HomePage() {
  const { apps, categories, loadingCatalog, catalogError, isAdmin } = useStore();
  const [activeTab, setActiveTab] = useState<FeedTab>('trending');

  useEffect(() => {
    applySeoMeta({
      title: 'ASH STORE – Verified Android App Marketplace & Downloads',
      description:
        'Explore verified Android applications, screenshots, version details, and authorized APK downloads on ASH STORE.',
      path: '/',
      image: '/src/assets/images/ash_hero_banner_1796459291341.jpg',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'ASH STORE',
        url: window.location.origin,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${window.location.origin}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    });
  }, []);

  const featuredApps = useMemo(() => {
    const flagged = apps.filter((a) => a.isFeatured);
    return (flagged.length > 0 ? flagged : apps).slice(0, 6);
  }, [apps]);

  const trendingApps = useMemo(() => {
    const flagged = apps.filter((a) => a.isTrending);
    return (flagged.length > 0 ? flagged : [...apps].sort((a, b) => b.downloadCount - a.downloadCount)).slice(0, 6);
  }, [apps]);

  const mostDownloadedApps = useMemo(
    () => [...apps].sort((a, b) => b.downloadCount - a.downloadCount).slice(0, 6),
    [apps]
  );

  const latestApps = useMemo(
    () =>
      [...apps]
        .sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || ''))
        .slice(0, 6),
    [apps]
  );

  const recentlyUpdatedApps = useMemo(
    () =>
      [...apps]
        .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0))
        .slice(0, 6),
    [apps]
  );

  const activeFeedApps = useMemo(() => {
    switch (activeTab) {
      case 'trending':
        return trendingApps;
      case 'most_downloaded':
        return mostDownloadedApps;
      case 'latest':
        return latestApps;
      case 'recently_updated':
        return recentlyUpdatedApps;
    }
  }, [activeTab, trendingApps, mostDownloadedApps, latestApps, recentlyUpdatedApps]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const app of apps) {
      map.set(app.category, (map.get(app.category) || 0) + 1);
    }
    return map;
  }, [apps]);

  return (
    <div className="space-y-14 pb-8">
      {/* Storefront Hero */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-teal-800 mb-3">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Authorized Android App Distribution</span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
                Discover verified Android apps with transparent release records.
              </h1>

              <p className="mt-4 text-base text-slate-600 max-w-2xl leading-relaxed">
                ASH STORE brings direct developer links, verified APK packages, version history,
                and full technical specifications to mobile, tablet, and desktop browsers.
              </p>

              <div className="mt-7 max-w-xl">
                <SearchBar size="hero" placeholder="Search apps by name (e.g. Story TV)..." />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link
                  to="/apps"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors whitespace-nowrap"
                >
                  Browse All Apps
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/categories"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Explore Categories
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-56 sm:h-72 lg:h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
                <img
                  src="/src/assets/images/ash_hero_banner_1796459291341.jpg"
                  alt="Android smartphone showcasing verified apps on ASH STORE"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <p className="text-xs text-teal-200 font-medium">ASH STORE Catalog</p>
                  <p className="text-sm font-display font-semibold mt-0.5 tabular-nums">
                    {loadingCatalog
                      ? 'Loading verified catalog...'
                      : `${apps.length} Published Applications · ${categories.length} Categories`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
        {catalogError && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-800">
            {catalogError}
          </div>
        )}

        {!loadingCatalog && apps.length === 0 && (
          <section className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center">
            <h2 className="font-display text-xl font-bold text-slate-900">
              ASH STORE Catalog is Ready for First Publication
            </h2>
            <p className="mt-2 text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
              No published applications are currently in the database. Sign in as the store
              administrator to add your first Android app or initialize the starter catalog
              (including Story TV and 11 categories).
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={isAdmin ? '/admin' : '/admin/login'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors"
              >
                {isAdmin ? 'Open Admin Dashboard' : 'Admin Sign In'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        )}

        {/* Featured Applications */}
        {(loadingCatalog || featuredApps.length > 0) && (
          <section aria-labelledby="featured-heading">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2 id="featured-heading" className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  Featured Applications
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Hand-picked Android releases reviewed for clean distribution.
                </p>
              </div>
              <Link
                to="/apps"
                className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                View all
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {loadingCatalog ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {featuredApps.map((app) => (
                  <AppCard key={app.slug} app={app} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Popular Categories */}
        {categories.length > 0 && (
          <section aria-labelledby="categories-heading">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2 id="categories-heading" className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  Popular Categories
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Browse Android apps organized by functional domain.
                </p>
              </div>
              <Link
                to="/categories"
                className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                All categories
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {categories.slice(0, 12).map((cat) => {
                const count = categoryCounts.get(cat.name) || 0;
                return (
                  <Link
                    key={cat.id}
                    to={`/apps?category=${encodeURIComponent(cat.name)}`}
                    className="bg-white border border-slate-200 rounded-xl p-4 hover:border-teal-600/50 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <LayoutGrid className="w-4 h-4 text-teal-700 shrink-0" />
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {count}
                      </span>
                    </div>
                    <p className="font-display text-sm font-semibold text-slate-900 truncate">
                      {cat.name}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Trending, Most Downloaded, Latest, Recently Updated */}
        {apps.length > 0 && (
          <section aria-labelledby="discovery-heading">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 id="discovery-heading" className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  Explore Releases
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Switch between trending picks, top downloads, latest releases, and recent updates.
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl">
                {(
                  [
                    { id: 'trending', label: 'Trending' },
                    { id: 'most_downloaded', label: 'Most Downloaded' },
                    { id: 'latest', label: 'Latest' },
                    { id: 'recently_updated', label: 'Recently Updated' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activeFeedApps.map((app) => (
                <AppCard key={`${activeTab}-${app.slug}`} app={app} />
              ))}
            </div>
          </section>
        )}

        {/* Two-column editorial split: Most Downloaded vs Recently Updated */}
        {apps.length > 0 && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-teal-700" />
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Most Downloaded Apps
                  </h2>
                </div>
                <Link to="/apps?sort=downloads" className="text-xs font-medium text-teal-700 hover:underline">
                  Full list
                </Link>
              </div>
              <ul className="divide-y divide-slate-100">
                {mostDownloadedApps.slice(0, 5).map((app, index) => (
                  <li key={app.slug}>
                    <Link
                      to={`/apps/${app.slug}`}
                      className="py-3.5 flex items-center gap-3.5 hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <span className="w-5 text-xs font-mono font-semibold text-slate-400 tabular-nums text-center">
                        {index + 1}
                      </span>
                      <AppIcon src={app.iconUrl} alt={app.name} sizeClass="w-11 h-11" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{app.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {app.category} · {app.fileSize}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-700 shrink-0">
                        {formatDownloadCount(app.downloadCount)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-teal-700" />
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Recently Updated Apps
                  </h2>
                </div>
                <Link to="/apps?sort=updated" className="text-xs font-medium text-teal-700 hover:underline">
                  Full list
                </Link>
              </div>
              <ul className="divide-y divide-slate-100">
                {recentlyUpdatedApps.slice(0, 5).map((app) => (
                  <li key={app.slug}>
                    <Link
                      to={`/apps/${app.slug}`}
                      className="py-3.5 flex items-center gap-3.5 hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <AppIcon src={app.iconUrl} alt={app.name} sizeClass="w-11 h-11" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{app.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          v{app.version} · {app.developer}
                        </p>
                      </div>
                      <VerificationLabel status={app.verificationStatus} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
