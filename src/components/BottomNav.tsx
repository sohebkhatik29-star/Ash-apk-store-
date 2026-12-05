import React from 'react';
import { Home, Grid, Gamepad2, Newspaper, Compass, Download } from 'lucide-react';
import { useLanguage } from '../lib/i18n.js';

interface BottomNavProps {
  currentView: string;
  onNavigate: (view: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentView, onNavigate }) => {
  const { t } = useLanguage();
  // Don't show bottom nav when in admin mode or if view doesn't fit
  if (currentView === 'admin') return null;

  const items = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'apps', label: t('navApps'), icon: Grid },
    { id: 'games', label: t('navGames'), icon: Gamepad2 },
    { id: 'news', label: t('navNews'), icon: Newspaper },
    { id: 'browse', label: t('browse'), icon: Compass },
    { id: 'downloads', label: 'Downloads', icon: Download },
  ];

  return (
    <nav aria-label="Mobile Navigation" className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200/80 dark:border-slate-800/80 pb-safe">
      <div className="flex items-center justify-around h-14 max-w-lg mx-auto px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              id={`bottom-nav-${item.id}`}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center flex-1 h-full py-1 transition-colors cursor-pointer min-w-0 ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {isActive && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
                )}
              </div>
              <span className="text-[9px] sm:text-[10px] mt-0.5 tracking-tight truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
