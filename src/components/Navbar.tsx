import React from 'react';
import { Menu, Search, Shield, Share2 } from 'lucide-react';
import { SiteSettings } from '../types.js';
import { useLanguage } from '../lib/i18n.js';
import { AshApkLogo } from './AshApkLogo.js';

interface NavbarProps {
  settings?: SiteSettings | null;
  onOpenDrawer: () => void;
  onOpenSearch: () => void;
  onNavigate: (view: string, param?: string) => void;
  currentView: string;
  isDark?: boolean;
  darkMode?: boolean;
  onToggleTheme?: () => void;
  onToggleDarkMode?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  settings,
  onOpenDrawer,
  onOpenSearch,
  onNavigate,
  currentView,
}) => {
  const [copied, setCopied] = React.useState(false);
  const { t } = useLanguage();

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: settings?.siteName || 'AshApk',
        text: settings?.description || 'Fast, safe, and free APK and Game downloads.',
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const navItems = [
    { id: 'home', label: t('navHome') },
    { id: 'apps', label: t('navApps') },
    { id: 'games', label: t('navGames') },
    { id: 'news', label: t('navNews') },
    { id: 'browse', label: t('navCategories') },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur border-b border-slate-200/80 transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            id="btn-open-drawer"
            onClick={onOpenDrawer}
            aria-label="Open menu"
            className="p-2 -ml-1 text-slate-700 hover:text-emerald-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <Menu className="w-6 h-6" />
          </button>

          <button
            id="brand-logo-btn"
            onClick={() => onNavigate('home')}
            className="flex items-center group text-left cursor-pointer"
          >
            <AshApkLogo size="md" />
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-1 lg:gap-2">
          {navItems.map((nav) => {
            const isActive = currentView === nav.id;
            return (
              <button
                key={nav.id}
                id={`nav-link-${nav.id}`}
                onClick={() => onNavigate(nav.id)}
                className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  isActive
                    ? 'text-emerald-600 bg-emerald-50'
                    : 'text-slate-600 hover:text-emerald-600 hover:bg-slate-100'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <button
            id="btn-search-trigger"
            onClick={onOpenSearch}
            aria-label="Search apps and games"
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">{t('searchPlaceholder')}</span>
          </button>

          <button
            id="btn-share"
            onClick={handleShare}
            aria-label="Share site"
            title={copied ? t('linkCopied') : t('share')}
            className="relative p-2 text-slate-600 hover:text-emerald-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
          >
            <Share2 className="w-5 h-5" />
            {copied && (
              <span className="absolute -bottom-7 right-0 text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded shadow whitespace-nowrap animate-bounce">
                {t('linkCopied')}
              </span>
            )}
          </button>

          <button
            id="btn-admin-portal"
            onClick={() => onNavigate('admin')}
            title="Admin Dashboard"
            aria-label="Admin Dashboard"
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-100/70 border border-emerald-300 hover:bg-emerald-200 rounded-full transition-colors cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('navAdmin')}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
