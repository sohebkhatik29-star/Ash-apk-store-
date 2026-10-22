import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar.js';
import { DrawerMenu } from './components/DrawerMenu.js';
import { BottomNav } from './components/BottomNav.js';
import { SearchModal } from './components/SearchModal.js';
import { Footer } from './components/Footer.js';
import { AdBanner } from './components/AdBanner.js';
import { GlobalAdScript } from './components/GlobalAdScript.js';

// Views
import { HomeView } from './views/HomeView.js';
import { AppDetailView } from './views/AppDetailView.js';
import { ListingView } from './views/ListingView.js';
import { NewsView } from './views/NewsView.js';
import { AdminView } from './views/AdminView.js';
import { StaticPagesView } from './views/StaticPagesView.js';

import { SiteSettings } from './types.js';
import { fetchSettings } from './lib/api.js';

export default function App() {
  const [currentView, setCurrentView] = useState<string>('home');
  const [viewParam, setViewParam] = useState<string | undefined>(undefined);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  // Clean White Background state by default
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('liteapk_theme');
    if (saved === 'dark') return true;
    return false; // Default clean pure white background
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('liteapk_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('liteapk_theme', 'light');
    }
  }, [darkMode]);

  // Load site settings
  useEffect(() => {
    async function loadConfig() {
      try {
        const s = await fetchSettings();
        setSettings(s);
        if (s.siteName) {
          document.title = `${s.siteName} - ${s.tagline}`;
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    }
    loadConfig();
  }, []);

  // Sync with URL hash for navigation & shareable URLs
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '');
      if (!hash) {
        setCurrentView('home');
        setViewParam(undefined);
        return;
      }

      const parts = hash.split('/');
      const section = parts[0];
      const param = parts.slice(1).join('/');

      if (section === 'app' && param) {
        setCurrentView('app_detail');
        setViewParam(param);
      } else if (section === 'news_detail' && param) {
        setCurrentView('news_detail');
        setViewParam(param);
      } else if (['admin', 'apps', 'games', 'news', 'browse', 'about', 'faq', 'dmca', 'collections'].includes(section)) {
        setCurrentView(section);
        setViewParam(param || undefined);
      } else {
        setCurrentView('home');
        setViewParam(undefined);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    handleHashChange(); // Run on initial load

    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (view: string, param?: string) => {
    let newHash = '';
    if (view === 'home') {
      newHash = '';
    } else if (view === 'app_detail' && param) {
      newHash = `#/app/${param}`;
    } else if (view === 'news_detail' && param) {
      newHash = `#/news_detail/${param}`;
    } else if (param) {
      newHash = `#/${view}/${param}`;
    } else {
      newHash = `#/${view}`;
    }

    window.location.hash = newHash;
    setCurrentView(view);
    setViewParam(param);
    setIsDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectApp = (slug: string) => {
    navigateTo('app_detail', slug);
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => !prev);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 selection:bg-emerald-500 selection:text-white flex flex-col overflow-x-hidden w-full">
      {/* Top Navbar */}
      <Navbar
        settings={settings}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenDrawer={() => setIsDrawerOpen(true)}
        onNavigate={navigateTo}
        currentView={currentView}
      />

      {/* Slide-out mobile drawer menu matching video */}
      <DrawerMenu
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        currentView={currentView}
        onNavigate={navigateTo}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        settings={settings}
      />

      {/* Global Quick Search Popup Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectApp={handleSelectApp}
      />

      {/* Global Adsterra Popunder / Social Bar Script */}
      {currentView !== 'admin' && (
        <GlobalAdScript code={settings?.adsterraPopunderCode} enabled={!!settings?.enableAds} />
      )}

      {/* Top Header Banner Ad */}
      {currentView !== 'admin' && settings?.enableAds && settings?.adsterraHeaderBannerCode && (
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 pt-1">
          <AdBanner code={settings.adsterraHeaderBannerCode} position="header" />
        </div>
      )}

      {/* Main Page Body Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6">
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

      {/* Footer Banner Ad */}
      {currentView !== 'admin' && settings?.enableAds && settings?.adsterraFooterBannerCode && (
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6">
          <AdBanner code={settings.adsterraFooterBannerCode} position="footer" />
        </div>
      )}

      {/* Footer */}
      <Footer settings={settings} onNavigate={navigateTo} />

      {/* Mobile Sticky Bottom Navigation (Hidden on Admin screen) */}
      {currentView !== 'admin' && (
        <BottomNav currentView={currentView} onNavigate={navigateTo} />
      )}
    </div>
  );
}
