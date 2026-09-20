import React from 'react';

interface AshApkLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  subtitle?: string;
}

export const AshApkLogo: React.FC<AshApkLogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
  subtitle,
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

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Classic Shield / Crest Emblem Icon */}
      <div
        className={`relative ${iconSizes[size]} rounded-xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-slate-900 p-0.5 shadow-md shadow-emerald-950/20 flex items-center justify-center shrink-0 border border-amber-400/40 group-hover:scale-105 transition-transform`}
      >
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full p-1 drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Classic Shield outline */}
          <path
            d="M50 5 L88 20 C88 55 68 85 50 95 C32 85 12 55 12 20 Z"
            fill="url(#shieldGrad)"
            stroke="url(#goldGrad)"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Inner Accent Line */}
          <path
            d="M50 12 L80 24 C80 50 63 76 50 85 C37 76 20 50 20 24 Z"
            fill="none"
            stroke="rgba(251, 191, 36, 0.4)"
            strokeWidth="1.5"
          />
          {/* Classic Stylized Monogram 'A' with star crown */}
          <polygon
            points="50,18 52.5,23 58,23.5 53.8,27 55.2,32 50,29 44.8,32 46.2,27 42,23.5 47.5,23"
            fill="#FBBF24"
          />
          {/* Architectural 'A' Lettermark */}
          <path
            d="M50 35 L66 72 H57.5 L53.5 62 H46.5 L42.5 72 H34 L50 35 Z M50 46 L47.8 56 H52.2 L50 46 Z"
            fill="#FFFFFF"
          />
          {/* Android Antenna Wings subtle classic touch */}
          <circle cx="44" cy="40" r="1.5" fill="#34D399" />
          <circle cx="56" cy="40" r="1.5" fill="#34D399" />

          {/* Gradients */}
          <defs>
            <linearGradient id="shieldGrad" x1="50" y1="5" x2="50" y2="95" gradientUnits="userSpaceOnUse">
              <stop stopColor="#047857" />
              <stop offset="0.6" stopColor="#065f46" />
              <stop offset="1" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="goldGrad" x1="12" y1="5" x2="88" y2="95" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FDE68A" />
              <stop offset="0.5" stopColor="#F59E0B" />
              <stop offset="1" stopColor="#B45309" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Classic Typography */}
      {showText && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1">
            <span
              className={`font-black ${textSizes[size]} tracking-tight leading-none text-slate-900 dark:text-white flex items-center`}
            >
              <span className="text-emerald-600 dark:text-emerald-400">Ash</span>
              <span>Apk</span>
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
