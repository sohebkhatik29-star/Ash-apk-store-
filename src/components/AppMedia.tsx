import { useState } from 'react';
import { Clock, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react';
import { VerificationStatus } from '../types/marketplace';

interface AppIconProps {
  src: string;
  alt: string;
  sizeClass?: string;
}

export function AppIcon({ src, alt, sizeClass = 'w-14 h-14' }: AppIconProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} rounded-2xl bg-gradient-to-br from-slate-800 to-teal-800 text-white flex items-center justify-center shrink-0 border border-slate-200`}
        aria-label={alt}
      >
        <Smartphone className="w-1/2 h-1/2 opacity-90" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${sizeClass} rounded-2xl object-cover shrink-0 border border-slate-200 bg-slate-100`}
    />
  );
}

export function VerificationLabel({ status }: { status: VerificationStatus }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        Verified
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Pending Review
    </span>
  );
}

export function formatDownloadCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}
