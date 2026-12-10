import React from 'react';

interface AshApkLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  subtitle?: string;
  siteName?: string;
}

export const AshApkLogo: React.FC<AshApkLogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
  subtitle,
  siteName,
}) => {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-3xl',
  };

  const resolvedName = (siteName || '').trim() || 'AshApk';

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Site Emblem Icon */}
      <div
        className={`relative ${iconSizes[size]} rounded-full overflow-hidden bg-black shadow-md shadow-emerald-950/20 flex items-center justify-center shrink-0 border border-emerald-500/50 group-hover:scale-105 transition-transform`}
      >
        <img
          src="/favicon-192.png"
          alt={`${resolvedName} Logo`}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Classic Typography */}
      {showText && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1">
            <span
              className={`font-black ${textSizes[size]} tracking-tight leading-none text-slate-900 dark:text-white flex items-center`}
            >
              {resolvedName.toLowerCase() === 'ashapk' ? (
                <>
                  <span className="text-emerald-600 dark:text-emerald-400">Ash</span>
                  <span>Apk</span>
                </>
              ) : (
                <span className="text-slate-900 dark:text-white">{resolvedName}</span>
              )}
            </span>
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-600 dark:text-amber-400 border border-amber-400/40 uppercase tracking-widest scale-90 origin-left">
              CLASSIC
            </span>
          </div>
          {subtitle && (
            <span className="text-[10px] text-slate-500 dark:text-slate-400 tracking-wider font-semibold uppercase mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
