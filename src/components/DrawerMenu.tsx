import React from 'react';
import { X, Home, Grid, Gamepad2, Newspaper, Compass, FolderHeart, ExternalLink, HelpCircle, Shield } from 'lucide-react';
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
}) => {
  const { t } = useLanguage();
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
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200">
        <div className="bg-emerald-600 text-white p-4 border-b border-emerald-700 flex items-center justify-between">
          <AshApkLogo size="sm" />
          <button
            id="btn-close-drawer"
            onClick={onClose}
            aria-label="Close menu"
            className="p-1 text-white/80 hover:text-white hover:bg-emerald-700 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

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
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-600'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="my-3 border-t border-slate-200" />

          <div className="px-5 py-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {t('communitySupport')}
          </div>

          <a
            href={settings?.telegramUrl || 'https://t.me/+iRnXrNCaWtwwOTE1'}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-between px-5 py-2.5 text-sm text-slate-600 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
          >
            <span>{t('telegramChannel')}</span>
            <ExternalLink className="w-4 h-4 text-slate-400" />
          </a>

          <button
            onClick={() => {
              onNavigate('faq');
              onClose();
            }}
            className="w-full flex items-center gap-3 px-5 py-2.5 text-sm text-slate-600 hover:text-emerald-600 hover:bg-slate-50 transition-colors cursor-pointer text-left"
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
            className="w-full flex items-center gap-3 px-5 py-2.5 text-sm font-semibold text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer text-left"
          >
            <Shield className="w-4 h-4 text-emerald-600" />
            <span>{t('navAdmin')}</span>
          </button>
        </div>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 bg-slate-50">
          <p className="font-semibold text-slate-700">AshApk Platform</p>
          <p className="mt-0.5">{t('safeBadgeNotice')}</p>
        </div>
      </div>
    </div>
  );
};
