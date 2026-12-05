import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Download,
  ExternalLink,
  FileCheck,
  HardDrive,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { Link } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { fetchAppBySlug, incrementAppDownloadCount, isSafeHttpOrLocalUrl } from '../lib/db';
import { buildAppSeo, applySeoMeta } from '../lib/seo';
import { AppListing } from '../types/marketplace';
import { AppCard } from '../components/AppCard';
import { AppIcon, formatDownloadCount, VerificationLabel } from '../components/AppMedia';

interface AppDetailsViewProps {
  app: AppListing;
  relatedApps?: AppListing[];
  isPreview?: boolean;
  onDownloadIncremented?: () => void;
}

export function AppDetailsView({
  app,
  relatedApps = [],
  isPreview = false,
  onDownloadIncremented,
}: AppDetailsViewProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [localDownloads, setLocalDownloads] = useState(app.downloadCount);

  useEffect(() => {
    setLocalDownloads(app.downloadCount);
    setDownloadError(null);
    setDownloadFeedback(null);
  }, [app]);

  const hasDownloadTarget = Boolean(app.downloadUrl && isSafeHttpOrLocalUrl(app.downloadUrl));

  const getLocalUploadPath = (rawUrl: string): string | null => {
    if (!rawUrl) return null;
    if (rawUrl.startsWith('/uploads/')) return rawUrl;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.origin === window.location.origin && parsed.pathname.startsWith('/uploads/')) {
        return parsed.pathname;
      }
    } catch {
      return null;
    }
    return null;
  };

  const handleDownload = async () => {
    if (isPreview) {
      setDownloadFeedback('Preview mode active — downloads are disabled until published.');
      return;
    }
    setDownloadError(null);
    setDownloadFeedback(null);

    if (!hasDownloadTarget) {
      setDownloadError(
        'No authorized APK file or official download URL is currently available for this listing.'
      );
      return;
    }

    if (app.verificationStatus === 'rejected') {
      setDownloadError('Downloads are disabled because this package failed safety verification.');
      return;
    }

    const localUploadPath = getLocalUploadPath(app.downloadUrl);

    setDownloading(true);
    try {
      if (localUploadPath) {
        const checkResp = await fetch(
          `/api/check-local-file?url=${encodeURIComponent(localUploadPath)}`
        );
        const checkData = await checkResp.json();
        if (!checkData?.available) {
          setDownloadError(
            'The hosted APK file could not be located on server storage. Re-upload the APK in Admin or check external link.'
          );
          setDownloading(false);
          return;
        }
      }

      await incrementAppDownloadCount(app.appId);
      setLocalDownloads((prev) => prev + 1);
      onDownloadIncremented?.();

      if (localUploadPath) {
        const safeFileName = `${app.slug}-v${app.version}.apk`.replace(/[^a-zA-Z0-9._-]/g, '-');
        const downloadHref = `${localUploadPath}?downloadName=${encodeURIComponent(safeFileName)}`;
        window.location.assign(downloadHref);
        setDownloadFeedback(`Downloading ${safeFileName} (${app.fileSize})...`);
      } else {
        window.open(app.downloadUrl, '_blank', 'noopener,noreferrer');
        setDownloadFeedback('Opened official developer download link in a new tab.');
      }
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : 'Could not initiate download. Please try again.'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/apps/${app.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${app.name} on ASH STORE`,
          text: app.shortDescription,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall back to clipboard copy if user cancels or share fails
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      setShareCopied(false);
    }
  };

  const formattedUpdated = app.updatedAt
    ? app.updatedAt.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
    : app.releaseDate || 'Not recorded';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
        <Link to="/" className="hover:text-teal-700">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to={`/apps?category=${encodeURIComponent(app.category)}`} className="hover:text-teal-700">
          {app.category}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-900 font-medium truncate">{app.name}</span>
      </nav>

      {/* Main Header + Primary Download Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            <AppIcon src={app.iconUrl} alt={`${app.name} icon`} sizeClass="w-20 h-20 sm:w-24 sm:h-24" />
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                {app.name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600">
                <span className="font-medium text-teal-800">{app.developer}</span>
                <span aria-hidden="true">·</span>
                <span>{app.category}</span>
                <span aria-hidden="true">·</span>
                <VerificationLabel status={app.verificationStatus} />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <div className="flex items-center gap-1.5 font-mono tabular-nums text-slate-900">
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                  <span className="font-semibold text-sm">{app.rating.toFixed(1)}</span>
                  <span className="text-slate-500">rating</span>
                </div>
                <div className="font-mono tabular-nums">
                  <span className="font-semibold text-sm text-slate-900">
                    {formatDownloadCount(localDownloads)}
                  </span>{' '}
                  downloads
                </div>
                <div className="font-mono tabular-nums">
                  <span className="font-semibold text-sm text-slate-900">{app.fileSize}</span>{' '}
                  size
                </div>
                <div className="font-mono tabular-nums">
                  <span className="font-semibold text-sm text-slate-900">v{app.version}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            {hasDownloadTarget && app.verificationStatus !== 'rejected' ? (
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {app.downloadType === 'official_link' ? (
                  <ExternalLink className="w-4 h-4" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {downloading
                  ? 'Preparing Download...'
                  : app.downloadType === 'official_link'
                  ? 'Download from Official Site'
                  : `Download APK (${app.fileSize})`}
              </button>
            ) : (
              <div className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-sm font-medium whitespace-nowrap">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                {app.verificationStatus === 'rejected'
                  ? 'Download Disabled (Rejected)'
                  : 'APK Package Unavailable'}
              </div>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {shareCopied ? <Check className="w-4 h-4 text-emerald-700" /> : <Share2 className="w-4 h-4" />}
              {shareCopied ? 'Link Copied' : 'Share App'}
            </button>
          </div>
        </div>

        {downloadError && (
          <div className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{downloadError}</span>
          </div>
        )}

        {downloadFeedback && (
          <div className="mt-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2.5">
            <Check className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{downloadFeedback}</span>
          </div>
        )}

        {!hasDownloadTarget && !downloadError && (
          <div className="mt-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              This listing is verified in the directory, but no authorized APK binary or official
              external URL has been attached yet. Store administrators can upload the package in the
              Admin Dashboard.
            </span>
          </div>
        )}
      </div>

      {/* Screenshots */}
      {app.screenshotUrls.length > 0 && (
        <section aria-labelledby="screenshots-heading">
          <h2 id="screenshots-heading" className="font-display text-lg font-bold text-slate-900 mb-4">
            Screenshots
          </h2>
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {app.screenshotUrls.map((shot, idx) => (
              <button
                key={`${shot}-${idx}`}
                type="button"
                onClick={() => setLightboxImage(shot)}
                className="shrink-0 w-72 sm:w-80 aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900 snap-start hover:border-teal-600 transition-colors cursor-pointer"
              >
                <img
                  src={shot}
                  alt={`${app.name} screenshot ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Description & Technical Details Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">About {app.name}</h2>
          <p className="text-sm font-medium text-slate-700">{app.shortDescription}</p>
          <div className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
            {app.description}
          </div>
        </section>

        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Release Specifications
            </h2>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Version</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">{app.version}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5" />
                  Size
                </dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">{app.fileSize}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5" />
                  Compatibility
                </dt>
                <dd className="font-medium text-slate-900">{app.androidCompatibility}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Release Date</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {app.releaseDate || 'N/A'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Last Updated</dt>
                <dd className="font-mono text-slate-900 tabular-nums">{formattedUpdated}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Category</dt>
                <dd>
                  <Link
                    to={`/apps?category=${encodeURIComponent(app.category)}`}
                    className="text-teal-700 font-medium hover:underline"
                  >
                    {app.category}
                  </Link>
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Developer</dt>
                <dd className="font-medium text-slate-900 text-right">{app.developer}</dd>
              </div>
              {app.privacyPolicyUrl && (
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Privacy Policy</dt>
                  <dd>
                    <a
                      href={app.privacyPolicyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-teal-700 font-medium hover:underline"
                    >
                      Developer Policy
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              {app.verificationStatus === 'verified' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-700" />
              )}
              Safety &amp; Verification
            </h2>
            <div className="text-xs text-slate-600 leading-relaxed space-y-2">
              <p>
                Status: <VerificationLabel status={app.verificationStatus} />
              </p>
              <p>
                {app.verificationStatus === 'verified'
                  ? 'Publisher distribution permission confirmed and metadata reviewed by ASH STORE administration.'
                  : app.verificationStatus === 'rejected'
                  ? 'This submission did not meet ASH STORE safety or authorization standards.'
                  : 'This listing is currently awaiting manual safety and distribution review. Never claim an unverified file is virus-free.'}
              </p>
              {app.sha256Checksum && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="font-medium text-slate-700 flex items-center gap-1 mb-1">
                    <FileCheck className="w-3.5 h-3.5 text-teal-700" />
                    APK SHA-256 Checksum
                  </p>
                  <p className="font-mono text-[11px] break-all text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-200">
                    {app.sha256Checksum}
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Related Applications */}
      {relatedApps.length > 0 && (
        <section aria-labelledby="related-heading">
          <h2 id="related-heading" className="font-display text-xl font-bold text-slate-900 mb-4">
            Related Applications
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {relatedApps.map((rel) => (
              <AppCard key={rel.slug} app={rel} compact />
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close screenshot preview"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Screenshot preview"
            referrerPolicy="no-referrer"
            className="max-w-4xl w-full max-h-[85vh] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

export function AppDetailsPage({ slug }: { slug: string }) {
  const { apps, refreshCatalog } = useStore();
  const [app, setApp] = useState<AppListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchAppBySlug(slug)
      .then((loaded) => {
        if (!active) return;
        setApp(loaded);
        if (loaded) {
          applySeoMeta(buildAppSeo(loaded));
        } else {
          applySeoMeta({
            title: 'App Not Found | ASH STORE',
            description: 'The requested Android application listing could not be found on ASH STORE.',
            path: `/apps/${slug}`,
            noIndex: true,
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load app details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const relatedApps = useMemo(() => {
    if (!app) return [];
    const sameCat = apps.filter(
      (item) => item.slug !== app.slug && item.category.toLowerCase() === app.category.toLowerCase()
    );
    const others = apps.filter(
      (item) => item.slug !== app.slug && item.category.toLowerCase() !== app.category.toLowerCase()
    );
    return [...sameCat, ...others].slice(0, 3);
  }, [app, apps]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="h-44 bg-white border border-slate-200 rounded-2xl animate-pulse" />
        <div className="h-64 bg-white border border-slate-200 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-800 text-sm">
          {error}
        </div>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-2xl p-10">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Application Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            We could not find a published listing for &ldquo;{slug}&rdquo; on ASH STORE.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/apps"
              className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
            >
              Browse All Apps
            </Link>
            <Link
              to="/"
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Back Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AppDetailsView
      app={app}
      relatedApps={relatedApps}
      onDownloadIncremented={() => {
        refreshCatalog();
      }}
    />
  );
}
