import React from 'react';
import { X, Home, Grid, Gamepad2, Newspaper, Compass, FolderHeart, ExternalLink, HelpCircle, Languages, Shield, Sun, Moon, PackageOpen } from 'lucide-react';
import { SiteSettings } from '../types.js';
import { useLanguage } from '../lib/i18n.js';
import { AshApkLogo } from './AshApkLogo.js';

interface DrawerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (view: string, param?: string) => void;
  currentView: string;
  settings?: SiteSettings | null;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export const DrawerMenu: React.FC<DrawerMenuProps> = ({
  isOpen,
  onClose,
  onNavigate,
  currentView,
  settings,
  darkMode = false,
  onToggleDarkMode,
}) => {
  const { language, setLanguage, t } = useLanguage();
  if (!isOpen) return null;

  const navItems = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'apps', label: t('navApps'), icon: Grid },
    { id: 'games', label: t('navGames'), icon: Gamepad2 },
    { id: 'news', label: t('navNews'), icon: Newspaper },
    { id: 'browse', label: t('navCategories'), icon: Compass },
    { id: 'collections', label: t('navCollections'), icon: FolderHeart },
  ];

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200">
        {/* Drawer Header with clean brand styling */}
        <div className="bg-emerald-600 dark:bg-slate-900 text-white p-4 border-b border-emerald-700 dark:border-slate-800 flex items-center justify-between">
          <AshApkLogo size="sm" />
          <button
            id="btn-close-drawer"
            onClick={onClose}
            aria-label="Close menu"
            className="p-1 text-white/80 hover:text-white hover:bg-emerald-700 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Theme & Language Controls Row */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          {/* Theme switcher */}
          <button
            id="drawer-theme-toggle"
            onClick={onToggleDarkMode}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 shadow-2xs hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors cursor-pointer"
          >
            {darkMode ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Safed (Light)</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-600" />
                <span>Black (Dark)</span>
              </>
            )}
          </button>

          {/* Language Selection */}
          <div className="flex items-center gap-1 bg-slate-200 dark:bg-slate-700 p-0.5 rounded-lg text-xs font-bold">
            <button
              onClick={() => setLanguage('hi')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                language === 'hi'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
              }`}
            >
              हिन्दी
            </button>
            <button
              onClick={() => setLanguage('en')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                language === 'en'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                id={`drawer-link-${item.id}`}
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-5 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white dark:bg-emerald-600'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800/80 hover:text-emerald-600 dark:hover:text-emerald-400'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="my-3 border-t border-slate-200 dark:border-slate-800" />

          {/* Quick Help & External Links */}
          <div className="px-5 py-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {t('communitySupport')}
          </div>

          <a
            href="/api/download-dialog-kit?v=20260930_clean"
            download="AshDialog_Kit.zip"
            className="w-full flex items-center justify-between px-5 py-2.5 text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="flex items-center gap-3">
              <PackageOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>🛠️ Mod Dialog Kit (.ZIP)</span>
            </div>
            <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-extrabold px-1.5 py-0.5 rounded">NEW</span>
          </a>

          <a
            href={settings?.telegramUrl || 'https://t.me/+iRnXrNCaWtwwOTE1'}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-between px-5 py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <span>{t('telegramChannel')}</span>
            <ExternalLink className="w-4 h-4 text-slate-400" />
          </a>

          <button
            onClick={() => {
              onNavigate('faq');
              onClose();
            }}
            className="w-full flex items-center gap-3 px-5 py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-left"
          >
            <HelpCircle className="w-4 h-4 text-slate-400" />
            <span>{t('installGuideTitle')}</span>
          </button>

          <button
            id="drawer-admin-btn"
            onClick={() => {
              onNavigate('admin');
              onClose();
            }}
            className="w-full flex items-center gap-3 px-5 py-2.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-left"
          >
            <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t('navAdmin')}</span>
          </button>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50">
          <p className="font-semibold text-slate-700 dark:text-slate-300">LiteApk Platform v2.6</p>
          <p className="mt-0.5">{t('safeBadgeNotice')}</p>
        </div>
      </div>
    </div>
  );
};
