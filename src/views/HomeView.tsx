import React, { useState, useEffect } from 'react';
import { Sparkles, Gamepad2, Grid, ChevronRight, Flame, ShieldCheck, PackageOpen } from 'lucide-react';
import { BannerSlider } from '../components/BannerSlider.js';
import { AppCard } from '../components/AppCard.js';
import { AdSlot } from '../components/AdSlot.js';
import { AppItem, Banner, SiteSettings } from '../types.js';
import { fetchApps, fetchBanners } from '../lib/api.js';
import { useLanguage } from '../lib/i18n.js';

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
  const [loading, setLoading] = useState(true);

  const adsOn = !!settings?.adsEnabled;

  useEffect(() => {
    async function loadData() {
      try {
        const [bannersData, gamesRes, appsRes, allRes, paidRes] = await Promise.all([
          fetchBanners(),
          fetchApps({ type: 'game', limit: 12, sort: 'newest' }),
          fetchApps({ type: 'app', limit: 16, sort: 'newest' }),
          fetchApps({ limit: 24, sort: 'newest' }),
          fetchApps({ tag: 'paid', limit: 4 }),
        ]);

        setBanners(bannersData);
        setLatestGames(gamesRes.items);
        setLatestApps(appsRes.items);
        setAllRecent(allRes.items);
        setPaidForYou(paidRes.items);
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
      {settings?.showNotice && settings.noticeText && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-800">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{settings.noticeText}</span>
        </div>
      )}

      <h1 className="px-1 text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
        {settings?.siteName || 'AshApk'} — {settings?.tagline || 'Classic & Verified Android APK Store'}
      </h1>

      {adsOn && <AdSlot html={settings?.adHeaderHtml} label="Header Ad" />}

      {banners.length > 0 && <BannerSlider banners={banners} onSelectApp={onSelectApp} />}

      {latestGames.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 tracking-tight">{t('latestGames')}</h2>
            </div>
            <a
              href="/games"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigate('games');
                }
              }}
              className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 hover:underline cursor-pointer"
            >
              <span>{t('more')}</span><ChevronRight className="w-4 h-4" />
            </a>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
            {latestGames.map((game) => (
              <AppCard key={game.id} app={game} variant="compact" onClick={() => onSelectApp(game.slug)} />
            ))}
          </div>
        </section>
      )}

      {adsOn && <AdSlot html={settings?.adInContentHtml} label="In-Content Ad" />}

      {latestApps.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Grid className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 tracking-tight">{t('latestApps')}</h2>
            </div>
            <a
              href="/apps"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigate('apps');
                }
              }}
              className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 hover:underline cursor-pointer"
            >
              <span>{t('more')}</span><ChevronRight className="w-4 h-4" />
            </a>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
            {latestApps.map((app) => (
              <AppCard key={app.id} app={app} variant="compact" onClick={() => onSelectApp(app.slug)} />
            ))}
          </div>
        </section>
      )}

      {allRecent.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 tracking-tight">{t('featured')}</h2>
            </div>
            <a
              href="/browse"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigate('browse');
                }
              }}
              className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 hover:underline cursor-pointer"
            >
              <span>{t('more')}</span><ChevronRight className="w-4 h-4" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allRecent.map((app) => (
              <AppCard key={app.id} app={app} variant="list" onClick={() => onSelectApp(app.slug)} />
            ))}
          </div>
        </section>
      )}

      {allRecent.length === 0 && (
        <div className="py-16 text-center rounded-2xl bg-white border border-slate-200/80 p-8 space-y-3">
          <PackageOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-700">{language === 'hi' ? 'स्टोर में नए ऐप्स जोड़ने के लिए तैयार' : 'Ready to Publish Apps'}</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">{language === 'hi' ? 'एडमिन पैनल में जाएं और अपने पसंदीदा APKs को डायरेक्ट अपलोड करें।' : 'Go to the Admin Panel to upload your APK files and manage your app store catalog.'}</p>
        </div>
      )}

      {paidForYou.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-500 fill-rose-500" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 tracking-tight">{t('paidForYou')}</h2>
            </div>
            <a
              href="/games"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigate('games', 'paid');
                }
              }}
              className="flex items-center gap-0.5 text-xs sm:text-sm font-bold text-emerald-600 hover:underline cursor-pointer"
            >
              <span>{t('more')}</span><ChevronRight className="w-4 h-4" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {paidForYou.map((app) => (
              <AppCard key={app.id} app={app} variant="list" onClick={() => onSelectApp(app.slug)} />
            ))}
          </div>
        </section>
      )}

      {adsOn && <AdSlot html={settings?.adFooterHtml} label="Footer Ad" />}
    </div>
  );
};
