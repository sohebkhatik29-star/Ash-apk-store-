import React, { useState, useEffect } from 'react';
import { Download, Trash2, Star, PackageOpen, Clock } from 'lucide-react';
import {
  getDownloadHistory,
  removeFromDownloadHistory,
  clearDownloadHistory,
  DownloadedAppEntry,
} from '../lib/downloadHistory.js';

interface MyDownloadsViewProps {
  onSelectApp: (slug: string) => void;
  onNavigate: (view: string) => void;
}

/** Example: 23 Oct 2026 · 11:20 AM */
function formatFullDateTime(ms: number): string {
  try {
    const d = new Date(ms);
    const datePart = d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return '';
  }
}

export const MyDownloadsView: React.FC<MyDownloadsViewProps> = ({ onSelectApp, onNavigate }) => {
  const [items, setItems] = useState<DownloadedAppEntry[]>([]);

  const refresh = () => setItems(getDownloadHistory());

  useEffect(() => {
    refresh();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Re-read when user comes back to this tab
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const handleRemove = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    removeFromDownloadHistory(slug);
    refresh();
  };

  const handleClearAll = () => {
    if (!items.length) return;
    if (window.confirm('Clear all download history?')) {
      clearDownloadHistory();
      refresh();
    }
  };

  return (
    <div className="space-y-4 pb-20">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-black text-slate-900">Your Downloads</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {items.length === 0
              ? 'Apps you download will appear here'
              : `${items.length} app${items.length === 1 ? '' : 's'} downloaded on this device`}
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="text-xs font-bold text-rose-600 hover:text-rose-700 px-2 py-1.5 rounded-lg hover:bg-rose-50 cursor-pointer"
          >
            Clear all
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="py-16 flex flex-col items-center justify-center text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center">
            <PackageOpen className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-sm font-bold text-slate-700">No downloads yet</p>
          <p className="text-xs text-slate-500 max-w-xs">
            Jab aap website se APK download karoge, yahan list mein aa jayega — date, time, mahina aur saal ke saath.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="mt-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold cursor-pointer"
          >
            Browse apps
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((app) => (
            <div
              key={`${app.slug}-${app.downloadedAt}`}
              onClick={() => onSelectApp(app.slug)}
              className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="w-14 h-14 rounded-2xl overflow-hidden bg-slate-100 shrink-0">
                {app.icon ? (
                  <img
                    src={app.icon}
                    alt=""
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-lg font-black text-emerald-600">
                    {(app.title || 'A').slice(0, 1)}
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-bold text-sm text-slate-900 truncate">{app.title}</h3>
                  {app.isMod && (
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 shrink-0">
                      MOD
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {app.version}{app.size ? ` · ${app.size}` : ''}
                  {app.developer ? ` · ${app.developer}` : ''}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-slate-500">
                  {typeof app.rating === 'number' && (
                    <span className="flex items-center gap-0.5 text-amber-500 font-semibold">
                      <Star className="w-3 h-3 fill-amber-400" />
                      {app.rating}
                    </span>
                  )}
                  <span className="flex items-center gap-1 font-medium text-emerald-700">
                    <Clock className="w-3 h-3" />
                    {formatFullDateTime(app.downloadedAt)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center gap-1 shrink-0">
                <span className="p-2 rounded-full bg-emerald-50 text-emerald-600">
                  <Download className="w-4 h-4" />
                </span>
                <button
                  type="button"
                  onClick={(e) => handleRemove(app.slug, e)}
                  aria-label="Remove from history"
                  className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
