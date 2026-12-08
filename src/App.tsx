import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar.js';
import { DrawerMenu } from './components/DrawerMenu.js';
import { BottomNav } from './components/BottomNav.js';
import { SearchModal } from './components/SearchModal.js';
import { Footer } from './components/Footer.js';

import { HomeView } from './views/HomeView.js';
import { AppDetailView } from './views/AppDetailView.js';
import { ListingView } from './views/ListingView.js';
import { NewsView } from './views/NewsView.js';
import { AdminView } from './views/AdminView.js';
import { StaticPagesView } from './views/StaticPagesView.js';
import { MyDownloadsView } from './views/MyDownloadsView.js';

import { SiteSettings } from './types.js';
import { fetchSettings } from './lib/api.js';
import { updateClientSeo } from './lib/seo.js';

const SECTION_ROUTES = ['admin', 'apps', 'games', 'news', 'browse', 'about', 'faq', 'dmca', 'collections', 'downloads'];

function parseRouteParts(rawPath: string): { view: string; param?: string } {
  const cleaned = rawPath.replace(/^\/+|\/+$/g, '');
  if (!cleaned) {
    return { view: 'home', param: undefined };
  }
  const parts = cleaned.split('/').map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  const section = parts[0];
  const param = parts.slice(1).join('/') || undefined;

  if (section === 'app' && param) {
    return { view: 'app_detail', param };
  }
  if (section === 'news_detail' && param) {
    return { view: 'news_detail', param };
  }
  if (SECTION_ROUTES.includes(section)) {
    return { view: section, param };
  }
  return { view: 'home', param: undefined };
}

function buildPathForRoute(view: string, param?: string): string {
  if (view === 'home') return '/';
  if (view === 'app_detail' && param) return `/app/${encodeURIComponent(param)}`;
  if (view === 'news_detail' && param) return `/news_detail/${encodeURIComponent(param)}`;
  if (param) return `/${view}/${encodeURIComponent(param)}`;
  return `/${view}`;
}

function getInitialRoute(): { view: string; param?: string } {
  if (typeof window === 'undefined') return { view: 'home' };
  const hash = window.location.hash || '';
  if (hash.startsWith('#/')) {
    return parseRouteParts(hash.slice(1));
  }
  return parseRouteParts(window.location.pathname);
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [currentView, setCurrentView] = useState<string>(initialRoute.view);
  const [viewParam, setViewParam] = useState<string | undefined>(initialRoute.param);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  // Permanent WHITE theme — never enable dark class
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
    localStorage.setItem('liteapk_theme', 'light');
    localStorage.setItem('liteapk_language', 'en');
  }, []);

  useEffect(() => {
    async function loadConfig() {
      try {
        const s = await fetchSettings();
        setSettings(s);
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    }
    loadConfig();
  }, []);

  useEffect(() => {
    const syncRouteFromLocation = () => {
      const hash = window.location.hash || '';
      if (hash.startsWith('#/')) {
        const legacy = parseRouteParts(hash.slice(1));
        const cleanPath = buildPathForRoute(legacy.view, legacy.param);
        window.history.replaceState({}, '', cleanPath);
        setCurrentView(legacy.view);
        setViewParam(legacy.param);
        return;
      }

      const next = parseRouteParts(window.location.pathname);
      setCurrentView(next.view);
      setViewParam(next.param);
    };

    window.addEventListener('popstate', syncRouteFromLocation);
    window.addEventListener('hashchange', syncRouteFromLocation);
    syncRouteFromLocation();

    return () => {
      window.removeEventListener('popstate', syncRouteFromLocation);
      window.removeEventListener('hashchange', syncRouteFromLocation);
    };
  }, []);

  useEffect(() => {
    if (currentView === 'app_detail' || currentView === 'news_detail') return;
    const siteName = settings?.siteName || 'AshApk';
    const tagline = settings?.tagline || 'Classic & Verified Android APK Store';
    const siteDesc =
      settings?.description ||
      'Download verified Android APKs, classic mods, and mobile games safely with high-speed direct links.';

    const routeLabels: Record<string, string> = {
      games: `Android Games & Mod APKs - ${siteName}`,
      apps: `Android Apps & Mod APKs - ${siteName}`,
      news: `Android Guides & News - ${siteName}`,
      browse: `Browse All APKs & Games - ${siteName}`,
      collections: `Top APK Collections - ${siteName}`,
      about: `About ${siteName}`,
      faq: `FAQ - ${siteName}`,
      dmca: `DMCA Policy - ${siteName}`,
      downloads: `My Downloads - ${siteName}`,
      admin: `Admin Panel - ${siteName}`,
    };

    const title = currentView === 'home' ? `${siteName} - ${tagline}` : routeLabels[currentView] || `${siteName} - ${tagline}`;
    const canonicalPath = buildPathForRoute(currentView, viewParam);
    const robots = currentView === 'admin' || currentView === 'downloads' ? 'noindex, nofollow' : 'index, follow';

    updateClientSeo({ title, description: siteDesc, canonicalPath, robots });
  }, [currentView, viewParam, settings]);

  const navigateTo = (view: string, param?: string) => {
    const newPath = buildPathForRoute(view, param);
    const currentFull = window.location.pathname + window.location.search;
    if (currentFull !== newPath || window.location.hash) {
      window.history.pushState({}, '', newPath);
    }
    setCurrentView(view);
    setViewParam(param);
    setIsDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectApp = (slug: string) => {
    navigateTo('app_detail', slug);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans transition-colors duration-200 selection:bg-emerald-500 selection:text-white flex flex-col overflow-x-hidden w-full">
      <Navbar
        settings={settings}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenDrawer={() => setIsDrawerOpen(true)}
        onNavigate={navigateTo}
        currentView={currentView}
      />

      <DrawerMenu
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        currentView={currentView}
        onNavigate={navigateTo}
        settings={settings}
      />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectApp={handleSelectApp}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6 bg-white">
        {currentView === 'home' && (
          <HomeView
            settings={settings}
            onSelectApp={handleSelectApp}
            onNavigate={navigateTo}
          />
        )}

        {currentView === 'app_detail' && viewParam && (
          <AppDetailView
            slug={viewParam}
            onNavigate={navigateTo}
            onSelectApp={handleSelectApp}
            settings={settings}
          />
        )}

        {currentView === 'games' && (
          <ListingView
            typeFilter="game"
            initialCategory={viewParam}
            onSelectApp={handleSelectApp}
            onNavigate={navigateTo}
          />
        )}

        {currentView === 'apps' && (
          <ListingView
            typeFilter="app"
            initialCategory={viewParam}
            onSelectApp={handleSelectApp}
            onNavigate={navigateTo}
          />
        )}

        {currentView === 'collections' && (
          <ListingView
            typeFilter="all"
            initialCategory={viewParam}
            onSelectApp={handleSelectApp}
            onNavigate={navigateTo}
          />
        )}

        {currentView === 'browse' && (
          <ListingView
            typeFilter="all"
            initialCategory={viewParam}
            onSelectApp={handleSelectApp}
            onNavigate={navigateTo}
          />
        )}

        {currentView === 'downloads' && (
          <MyDownloadsView
            onSelectApp={handleSelectApp}
            onNavigate={navigateTo}
          />
        )}

        {(currentView === 'news' || currentView === 'news_detail') && (
          <NewsView
            articleSlug={currentView === 'news_detail' ? viewParam : undefined}
            onNavigate={navigateTo}
          />
        )}

        {['about', 'faq', 'dmca'].includes(currentView) && (
          <StaticPagesView
            page={currentView as 'about' | 'faq' | 'dmca'}
            settings={settings}
            onNavigate={navigateTo}
          />
        )}

        {currentView === 'admin' && (
          <AdminView
            onNavigateHome={() => navigateTo('home')}
            onSelectApp={handleSelectApp}
          />
        )}
      </main>

      <Footer settings={settings} onNavigate={navigateTo} />

      {currentView !== 'admin' && (
        <BottomNav currentView={currentView} onNavigate={navigateTo} />
      )}
    </div>
  );
}
