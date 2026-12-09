import React, { useState, useEffect } from 'react';
import { Sparkles, Filter, ChevronDown, Grid, Gamepad2, Compass, Layers } from 'lucide-react';
import { AppItem, Category } from '../types.js';
import { fetchApps, fetchCategories } from '../lib/api.js';
import { AppCard } from '../components/AppCard.js';
import { useLanguage } from '../lib/i18n.js';

interface ListingViewProps {
  typeFilter?: 'game' | 'app' | 'all';
  initialCategory?: string;
  initialTag?: string;
  onSelectApp: (slug: string) => void;
  onNavigate: (view: string, param?: string) => void;
}

export const ListingView: React.FC<ListingViewProps> = ({
  typeFilter = 'all',
  initialCategory,
  initialTag,
  onSelectApp,
  onNavigate,
}) => {
  const { t, language } = useLanguage();
  const [apps, setApps] = useState<AppItem[]>([]);
  const [categories, setCategories] = useState<(Category & { appCount: number })[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'all');
  const [selectedSort, setSelectedSort] = useState<'newest' | 'popular' | 'rating'>('newest');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setSelectedCategory(initialCategory || 'all');
  }, [initialCategory, typeFilter]);

  useEffect(() => {
    async function loadCats() {
      try {
        const cats = await fetchCategories();
        // Filter categories relevant to typeFilter
        if (typeFilter !== 'all') {
          setCategories(cats.filter((c) => c.type === typeFilter || c.type === 'both'));
        } else {
          setCategories(cats);
        }
      } catch (err) {
        console.error('Failed to load categories:', err);
      }
    }
    loadCats();
  }, [typeFilter]);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setPage(1);
      try {
        const appType = typeFilter === 'all' ? undefined : typeFilter;
        const res = await fetchApps({
          type: appType,
          category: selectedCategory === 'all' ? undefined : selectedCategory,
          tag: initialTag,
          sort: selectedSort,
          page: 1,
          limit: 18,
        });
        setApps(res.items);
        setTotalCount(res.total);
        setHasMore(res.hasMore);
      } catch (err) {
        console.error('Failed to load apps:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [typeFilter, selectedCategory, selectedSort, initialTag]);

  const handleLoadMore = async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const appType = typeFilter === 'all' ? undefined : typeFilter;
      const res = await fetchApps({
        type: appType,
        category: selectedCategory === 'all' ? undefined : selectedCategory,
        tag: initialTag,
        sort: selectedSort,
        page: nextPage,
        limit: 18,
      });
      setApps((prev) => [...prev, ...res.items]);
      setPage(nextPage);
      setHasMore(res.hasMore);
    } catch (err) {
      console.error('Error loading more:', err);
    } finally {
      setLoadingMore(false);
    }
  };

  const pageTitle =
    typeFilter === 'game'
      ? t('navGames')
      : typeFilter === 'app'
      ? t('navApps')
      : initialTag === 'paid'
      ? t('paidForYou')
      : t('allAppsAndGames');

  return (
    <div className="space-y-6 pb-12">
      {/* Header with Title & Sort options */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            {typeFilter === 'game' ? (
              <Gamepad2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Grid className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{pageTitle}</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
              ({totalCount})
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {language === 'hi' ? 'उच्च-गति डायरेक्ट डाउनलोड लिंक के साथ सत्यापित एंड्रॉइड एपीके पैकेज।' : 'Browse through hundreds of verified Android APK packages with direct high-speed download mirrors.'}
          </p>
        </div>

        {/* Sort Selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">{t('sortBy')}:</span>
          <select
            value={selectedSort}
            onChange={(e) => setSelectedSort(e.target.value as any)}
            className="text-xs font-bold px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 outline-hidden cursor-pointer"
          >
            <option value="newest">{t('newest')}</option>
            <option value="popular">{t('popular')}</option>
            <option value="rating">{t('topRated')}</option>
          </select>
        </div>
      </div>

      {/* Category Pills Slider */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setSelectedCategory('all')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            selectedCategory === 'all'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-500'
          }`}
        >
          {t('all')}
        </button>

        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.name.toLowerCase())}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              selectedCategory === cat.name.toLowerCase()
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-500'
            }`}
          >
            <span>{cat.name}</span>
            {cat.appCount > 0 && <span className="ml-1 opacity-70">({cat.appCount})</span>}
          </button>
        ))}
      </div>

      {/* Apps Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-400">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="mt-3 text-xs">{t('loadingCatalogue')}</p>
        </div>
      ) : apps.length === 0 ? (
        <div className="py-20 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{t('noResultsFound')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-6 gap-3 sm:gap-4">
          {apps.map((item) => (
            <AppCard
              key={item.id}
              app={item}
              variant="compact"
              onClick={() => onSelectApp(item.slug)}
            />
          ))}
        </div>
      )}

      {/* Load More Button */}
      {hasMore && (
        <div className="text-center pt-4">
          <button
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="px-6 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            {loadingMore ? t('loadingMore') : t('loadMore')}
          </button>
        </div>
      )}
    </div>
  );
};
