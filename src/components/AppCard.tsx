import React, { useState } from 'react';
import { Star, Download, Sparkles, CheckCircle2, Gamepad2 } from 'lucide-react';
import { AppItem } from '../types.js';

interface AppCardProps {
  app: AppItem;
  variant?: 'compact' | 'list' | 'detailed';
  onClick: () => void;
}

export const AppCard: React.FC<AppCardProps> = ({ app, variant = 'compact', onClick }) => {
  const [imgError, setImgError] = useState(false);
  const fallbackIcon = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80';
  const appHref = `/app/${encodeURIComponent(app.slug)}`;

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      onClick();
    }
  };

  if (variant === 'list') {
    return (
      <a
        href={appHref}
        onClick={handleLinkClick}
        className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={imgError || !app.icon ? fallbackIcon : app.icon}
            alt={app.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-14 h-14 rounded-2xl object-cover shadow-xs group-hover:scale-105 transition-transform shrink-0 bg-slate-100 dark:bg-slate-800"
          />
          <div className="min-w-0">
            <h4 className="font-bold text-sm sm:text-base text-slate-800 dark:text-slate-100 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
              {app.title}
            </h4>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span className="flex items-center gap-0.5 font-bold text-amber-500">
                <Star className="w-3 h-3 fill-amber-400" />
                {app.rating}
              </span>
              <span>•</span>
              <span className="truncate">{app.category}</span>
            </div>
            {app.badgeText && (
              <span className="inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                {app.badgeText}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
          <span className="text-xs text-slate-400 font-medium">{app.size}</span>
          <span
            aria-label={`Download ${app.title}`}
            className="p-2 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition-colors"
          >
            <Download className="w-4 h-4" />
          </span>
        </div>
      </a>
    );
  }

  // Compact card (as seen in Latest Games / Latest Apps horizontal grid)
  return (
    <a
      href={appHref}
      onClick={handleLinkClick}
      className="flex flex-col group cursor-pointer w-full text-left"
    >
      <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-800/70 group-hover:shadow-lg group-hover:border-emerald-500/50 transition-all">
        <img
          src={imgError || !app.icon ? fallbackIcon : app.icon}
          alt={app.title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Badges on card */}
        <div className="absolute top-1.5 right-1.5 flex flex-col gap-1 items-end">
          {app.isEditorChoice && (
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-500 text-white shadow-xs">
              TOP
            </span>
          )}
          {app.isMod && (
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 shadow-xs">
              MOD
            </span>
          )}
        </div>

        {/* Hover overlay with download prompt */}
        <div className="absolute inset-0 bg-emerald-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <span className="p-2 bg-emerald-600 text-white rounded-full shadow-lg transform scale-75 group-hover:scale-100 transition-transform">
            <Download className="w-4 h-4" />
          </span>
        </div>
      </div>

      <div className="mt-2 px-0.5">
        <h3 className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 line-clamp-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
          {app.title}
        </h3>
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
          <span className="flex items-center gap-0.5 font-semibold text-amber-500">
            {app.rating}
            <Star className="w-2.5 h-2.5 fill-amber-400" />
          </span>
          <span className="truncate max-w-[60px]">{app.size}</span>
        </div>
      </div>
    </a>
  );
};
