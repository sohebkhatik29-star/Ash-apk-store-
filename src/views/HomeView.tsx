import React, { useState, useEffect } from 'react';
import { Sparkles, Gamepad2, Grid, ChevronRight, Layers, Flame, BookOpen, ShieldCheck, ArrowRight, PackageOpen } from 'lucide-react';
import { BannerSlider } from '../components/BannerSlider.js';
import { AppCard } from '../components/AppCard.js';
import { AppItem, Banner, NewsArticle, SiteSettings } from '../types.js';
import { fetchApps, fetchBanners, fetchNews } from '../lib/api.js';
import { useLanguage } from '../lib/i18n.js';
import { SmaliKitModal } from '../components/SmaliKitModal.js';
import { AdBanner } from '../components/AdBanner.js';

interface HomeViewProps {
  settings?: SiteSettings | null;
  onSelectApp: (slug: string) => void;
  onNavigate: (view: string, param?: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ settings, onSelectApp, onNavigate }) => {
  const { t, language } = useLanguage();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [latestGames, setLatestGames] = useState<AppItem[]>([]);
  const [latestApps, setLatestApps] = useState<AppItem[]>([]);
  const [allRecent, setAllRecent] = useState<AppItem[]>([]);
  const [paidForYou, setPaidForYou] = useState<AppItem[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSmaliModalOpen, setIsSmaliModalOpen] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const [bannersData, gamesRes, appsRes, allRes, paidRes, newsData] = await Promise.all([
          fetchBanners(),
          fetchApps({ type: 'game', limit: 8, sort: 'newest' }),
          fetchApps({ type: 'app', limit: 8, sort: 'newest' }),
          fetchApps({ limit: 12, sort: 'newest' }),
          fetchApps({ tag: 'paid', limit: 4 }),
          fetchNews(),
        ]);

        setBanners(bannersData);
        setLatestGames(gamesRes.items);
        setLatestApps(appsRes.items);
        setAllRecent(allRes.items);
        setPaidForYou(paidRes.items);
        setNews(newsData.slice(0, 3));
      } catch (err) {
        console.error('Failed to load homepage data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-400">
        <div className="w-10 h-10 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="mt-3 text-sm font-medium">{t('loading')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-10">
      {/* Global Safety Notice from settings */}
      {settings?.showNotice && settings.noticeText && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-medium">{settings.noticeText}</span>
        </div>
      )}

      {/* MT Manager Mod Dialog Kit Download Card */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
              Ready for MT Manager
            </span>
            <span className="text-xs text-emerald-100">Fresh 3.1 KB Smali Hook Kit</span>
          </div>
          <h3 className="text-base sm:text-lg font-black tracking-tight">
            🛠️ AshApk Mod Dialog Smali Hook Kit (v3)
          </h3>
          <p className="text-xs text-emerald-100 max-w-xl">
            1-Click Dialog injection for Mod APKs with "🌐 Visit Website", "❌ Don't Show Again", and "🎮 Start Game" buttons. 100% Tested with MT Manager!
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto shrink-0">
          <button
            onClick={() => setIsSmaliModalOpen(true)}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-white/15 hover:bg-white/25 active:scale-95 border border-white/30 text-white transition font-bold text-xs sm:text-sm rounded-xl text-center shadow-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>📖 Codes & Guide</span>
          </button>
          <a
            href="/api/download-dialog-kit?v=20261001_v3"
            download="AshDialog_Kit.zip"
            className="flex-1 sm:flex-none px-5 py-2.5 bg-white text-emerald-800 hover:bg-emerald-50 active:scale-95 transition font-extrabold text-xs sm:text-sm rounded-xl text-center shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <PackageOpen className="w-4 h-4" />
            <span>⚡ Download ZIP</span>
          </a>
        </div>
      </div>

      {/* 1. Indispensable on your phone (Banner Carousel if any exist) */}
      {banners.length > 0 && <BannerSlider banners={banners} onSelectApp={onSelectApp} />}

      {/* In-Content Adsterra Banner */}
      {settings?.enableAds && settings?.adsterraInContentBannerCode && (
        <AdBanner code={settings.adsterraInContentBannerCode} position="in-content" />
      )}

      {/* 2. Latest Games Section (if games exist) */}
      {latestGames.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                {t('latestGames')}
              </h2>
            </div>
            <button
              onClick={() => onNavigate('games')}
              className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <span>{t('more')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
            {latestGames.map((game) => (
              <AppCard
                key={game.id}
                app={game}
                variant="compact"
                onClick={() => onSelectApp(game.slug)}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. Must Have Collections Section */}
      <section>
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-500" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
              {t('mustHaveCollections')}
            </h2>
          </div>
          <button
            onClick={() => onNavigate('collections')}
            className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            <span>{t('more')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              title: 'Born for Battle',
              count: 'Action & Combat',
              gradient: 'from-blue-600/20 to-indigo-700/30 border-blue-500/30',
              query: 'action',
              image: 'https://images.unsplash.com/photo-1519074069444-1ba4ea16e6f1?w=400&auto=format&fit=crop&q=80',
            },
            {
              title: 'Tools & Utilities',
              count: 'High Productivity',
              gradient: 'from-emerald-600/20 to-teal-700/30 border-emerald-500/30',
              query: 'tools',
              image: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=400&auto=format&fit=crop&q=80',
            },
            {
              title: 'Arcade & Casual',
              count: 'Fast & Fun',
              gradient: 'from-amber-600/20 to-orange-700/30 border-amber-500/30',
              query: 'arcade',
              image: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&auto=format&fit=crop&q=80',
            },
            {
              title: 'Audio & Video',
              count: 'Media Players',
              gradient: 'from-purple-600/20 to-pink-700/30 border-purple-500/30',
              query: 'music-audio',
              image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400&auto=format&fit=crop&q=80',
            },
          ].map((col, idx) => (
            <div
              key={idx}
              onClick={() => onNavigate('browse', col.query)}
              className={`rounded-2xl p-4 bg-gradient-to-br ${col.gradient} border relative overflow-hidden group cursor-pointer hover:shadow-md transition-all flex flex-col justify-between h-32`}
            >
              <div className="flex justify-between items-start">
                <span className="font-bold text-[10px] sm:text-xs px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200">
                  {col.count}
                </span>
                <img
                  src={col.image}
                  alt={col.title}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-lg object-cover shadow-xs group-hover:scale-110 transition-transform"
                />
              </div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white line-clamp-2 group-hover:text-emerald-500 transition-colors">
                {col.title}
              </h3>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Latest Apps Section (if apps exist) */}
      {latestApps.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Grid className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                {t('latestApps')}
              </h2>
            </div>
            <button
              onClick={() => onNavigate('apps')}
              className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <span>{t('more')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
            {latestApps.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                variant="compact"
                onClick={() => onSelectApp(app.slug)}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4b. All Recent Apps (if only games or only apps exist or single catalog) */}
      {latestGames.length === 0 && latestApps.length === 0 && allRecent.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                {t('featured')}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
            {allRecent.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                variant="compact"
                onClick={() => onSelectApp(app.slug)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Empty Store Fallback */}
      {allRecent.length === 0 && (
        <div className="py-16 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 space-y-3">
          <PackageOpen className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
            {language === 'hi' ? 'स्टोर में नए ऐप्स जोड़ने के लिए तैयार' : 'Ready to Publish Apps'}
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {language === 'hi'
              ? 'एडमिन पैनल में जाएं और अपने पसंदीदा APKs को डायरेक्ट अपलोड करें।'
              : 'Go to the Admin Panel to upload your APK files and manage your app store catalog.'}
          </p>
        </div>
      )}

      {/* 5. Paid For You Section */}
      {paidForYou.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-500 fill-rose-500" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                {t('paidForYou')}
              </h2>
            </div>
            <button
              onClick={() => onNavigate('games', 'paid')}
              className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <span>{t('more')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {paidForYou.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                variant="list"
                onClick={() => onSelectApp(app.slug)}
              />
            ))}
          </div>
        </section>
      )}

      {/* 6. News & Tutorials Section */}
      {news.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                {t('latestNews')}
              </h2>
            </div>
            <button
              onClick={() => onNavigate('news')}
              className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <span>{t('allNews')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {news.map((item) => (
              <article
                key={item.id}
                onClick={() => onNavigate('news_detail', item.slug)}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 overflow-hidden hover:shadow-lg transition-all cursor-pointer group flex flex-col"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={item.image}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shadow-xs">
                    {item.category}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1">
                      <span>{new Date(item.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      <span>•</span>
                      <span>{item.readTime}</span>
                    </div>
                    <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">
                      {item.summary}
                    </p>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <span>{t('readArticle')}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 1-Click Smali Viewer & Guide Modal */}
      <SmaliKitModal isOpen={isSmaliModalOpen} onClose={() => setIsSmaliModalOpen(false)} />
    </div>
  );
};
