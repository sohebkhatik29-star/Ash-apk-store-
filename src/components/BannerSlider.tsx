import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, Flame } from 'lucide-react';
import { Banner } from '../types.js';

interface BannerSliderProps {
  banners: Banner[];
  onSelectApp: (slug: string) => void;
}

export const BannerSlider: React.FC<BannerSliderProps> = ({ banners, onSelectApp }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!banners || banners.length === 0) return null;

  const handleScroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = direction === 'left' ? -320 : 320;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <section className="my-4 sm:my-6">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-orange-500 fill-orange-500 animate-pulse" />
          <h2 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Indispensable on your phone
          </h2>
        </div>
        <div className="hidden sm:flex items-center gap-1">
          <button
            onClick={() => handleScroll('left')}
            aria-label="Previous slide"
            className="p-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleScroll('right')}
            aria-label="Next slide"
            className="p-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Cards Scroll */}
      <div
        ref={scrollRef}
        className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {banners.map((banner) => (
          <a
            key={banner.id}
            href={banner.appSlug ? `/app/${encodeURIComponent(banner.appSlug)}` : '/'}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                if (banner.appSlug) onSelectApp(banner.appSlug);
              }
            }}
            className={`min-w-[280px] sm:min-w-[340px] max-w-[340px] snap-start shrink-0 rounded-2xl p-4 bg-gradient-to-br ${banner.bgGradient} border relative overflow-hidden cursor-pointer group shadow-xs hover:shadow-md transition-all block`}
          >
            {/* Ambient background decoration */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 dark:bg-white/5 rounded-full blur-2xl -mr-8 -mt-8 pointer-events-none" />

            <div className="relative z-10 flex flex-col justify-between h-36">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/80 text-emerald-700 dark:text-emerald-300 backdrop-blur shadow-xs">
                  {banner.badge || 'Featured'}
                </span>
                <img
                  src={banner.image}
                  alt={banner.title}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover shadow-sm group-hover:scale-105 transition-transform"
                />
              </div>

              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white leading-tight line-clamp-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  {banner.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                  {banner.subtitle}
                </p>
              </div>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
};
