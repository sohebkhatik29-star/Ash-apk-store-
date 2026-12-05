import { Download, Star } from 'lucide-react';
import { Link } from '../lib/router';
import { AppListing } from '../types/marketplace';
import { AppIcon, formatDownloadCount, VerificationLabel } from './AppMedia';

interface AppCardProps {
  app: AppListing;
  compact?: boolean;
}

export function AppCard({ app, compact = false }: AppCardProps) {
  return (
    <Link
      to={`/apps/${app.slug}`}
      className="group block bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 hover:border-teal-600/40 hover:-translate-y-0.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
    >
      <div className="flex items-start gap-4">
        <AppIcon
          src={app.iconUrl}
          alt={`${app.name} icon`}
          sizeClass={compact ? 'w-14 h-14' : 'w-16 h-16'}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-slate-900 group-hover:text-teal-700 transition-colors truncate">
              {app.name}
            </h3>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 tabular-nums shrink-0 pt-0.5">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              {app.rating.toFixed(1)}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="truncate max-w-[140px]">{app.developer}</span>
            <span aria-hidden="true">·</span>
            <span>{app.category}</span>
          </div>

          {!compact && (
            <p className="mt-2.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
              {app.shortDescription}
            </p>
          )}

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-slate-700">
                <Download className="w-3.5 h-3.5 text-slate-400" />
                {formatDownloadCount(app.downloadCount)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{app.fileSize}</span>
              <span aria-hidden="true">·</span>
              <span>v{app.version}</span>
            </div>
            <VerificationLabel status={app.verificationStatus} />
          </div>
        </div>
      </div>
    </Link>
  );
}
