import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronRight,
  Download,
  Share2,
  RefreshCw,
  Star,
  ShieldCheck,
  Calendar,
  Eye,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Sparkles,
  Send,
  Smartphone,
  ExternalLink,
} from 'lucide-react';
import { AppItem, DownloadLink, AppComment, SiteSettings } from '../types.js';
import { fetchAppDetail, fetchComments, submitComment } from '../lib/api.js';
import { AppCard } from '../components/AppCard.js';
import { DownloadModal } from '../components/DownloadModal.js';
import { ScreenshotLightbox } from '../components/ScreenshotLightbox.js';
import { useLanguage } from '../lib/i18n.js';
import { AdBanner } from '../components/AdBanner.js';

interface AppDetailViewProps {
  slug: string;
  onNavigate: (view: string, param?: string) => void;
  onSelectApp: (slug: string) => void;
  settings?: SiteSettings | null;
}

export const AppDetailView: React.FC<AppDetailViewProps> = ({ slug, onNavigate, onSelectApp, settings }) => {
  const { t } = useLanguage();
  const [app, setApp] = useState<AppItem | null>(null);
  const [relatedApps, setRelatedApps] = useState<AppItem[]>([]);
  const [moreFromDev, setMoreFromDev] = useState<AppItem[]>([]);
  const [comments, setComments] = useState<AppComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'description' | 'mod' | 'reviews'>('description');

  // Download flow state
  const [selectedDownloadLink, setSelectedDownloadLink] = useState<DownloadLink | null>(null);
  const [openAccordion, setOpenAccordion] = useState<string>('official');

  // Screenshot lightbox state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // New review form
  const [authorName, setAuthorName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContent, setReviewContent] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((prev) => (prev === msg ? null : prev)), 3000);
  };

  const downloadSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadDetail() {
      setLoading(true);
      try {
        const data = await fetchAppDetail(slug);
        setApp(data.app);
        setRelatedApps(data.relatedApps);
        setMoreFromDev(data.moreFromDev);

        const commentsData = await fetchComments(data.app.id);
        setComments(commentsData);
      } catch (err) {
        console.error('Failed to load app:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDetail();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug]);

  const handleScrollToDownload = () => {
    if (downloadSectionRef.current) {
      downloadSectionRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleShare = () => {
    if (navigator.share && app) {
      navigator.share({
        title: app.title,
        text: `Download ${app.title} ${app.version} for Android on LiteApk!`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      showToast('App link copied to clipboard!');
    }
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app || !authorName.trim() || !reviewContent.trim()) return;

    setSubmittingReview(true);
    try {
      const newComm = await submitComment(app.id, authorName, reviewRating, reviewContent);
      setComments((prev) => [newComm, ...prev]);
      setAuthorName('');
      setReviewContent('');
      setReviewSuccess(true);
      setTimeout(() => setReviewSuccess(false), 4000);
    } catch (err) {
      showToast('Failed to post review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-400">
        <div className="w-10 h-10 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="mt-3 text-sm font-medium">Loading app package details...</p>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200">App Not Found</h2>
        <p className="text-sm text-slate-500">The application you are looking for may have been removed or moved.</p>
        <button
          onClick={() => onNavigate('home')}
          className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-bold cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 overflow-x-auto py-1">
        <button onClick={() => onNavigate('home')} className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer">
          {t('navHome')}
        </button>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <button
          onClick={() => onNavigate(app.type === 'game' ? 'games' : 'apps')}
          className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer capitalize"
        >
          {app.type === 'game' ? t('navGames') : t('navApps')}
        </button>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <button
          onClick={() => onNavigate('browse', app.category.toLowerCase())}
          className="hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
        >
          {app.category}
        </button>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <span className="text-slate-800 dark:text-slate-200 font-bold truncate">{app.title}</span>
      </nav>

      {/* Main App Hero Header */}
      <div className="relative rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 overflow-hidden shadow-xs">
        {/* Banner Cover with subtle overlay */}
        <div className="relative h-44 sm:h-60 w-full overflow-hidden bg-slate-950">
          <img
            src={app.banner || 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1200&auto=format&fit=crop&q=80'}
            alt={`${app.title} banner`}
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1200&auto=format&fit=crop&q=80';
            }}
            className="w-full h-full object-cover opacity-60 filter blur-xs scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
        </div>

        {/* Content Box Overlapping Banner */}
        <div className="relative px-4 sm:px-6 pb-6 pt-0 -mt-16 sm:-mt-20">
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
            {/* App Icon */}
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden border-4 border-white dark:border-slate-900 shadow-xl bg-slate-100 dark:bg-slate-800 shrink-0">
              <img
                src={app.icon || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80'}
                alt={app.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80';
                }}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Title & Badges */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                {app.isEditorChoice && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-500 text-white shadow-xs">
                    {t('editorChoice')}
                  </span>
                )}
                {app.isMod && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 shadow-xs">
                    {t('modBadge')}
                  </span>
                )}
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-600 dark:text-sky-400 border border-sky-500/30">
                  {app.isOnline ? 'ONLINE' : 'OFFLINE'}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {t('free')}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-snug">
                {app.title} {app.version} {app.isMod ? 'MOD APK' : 'APK'}
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                {app.developer}
              </p>
            </div>
          </div>

          {/* Short Mod Highlights Box */}
          {app.modFeatures && (
            <div className="mt-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200">
              <span className="font-extrabold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                MOD: {app.modFeatures}
              </span>
            </div>
          )}

          {/* Description snippet */}
          <p className="mt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
            {app.shortDescription}
          </p>

          {/* Metric Specs Horizontal Bar matching video */}
          <div className="mt-5 grid grid-cols-4 gap-2 py-3 px-2 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 text-center">
            <div className="border-r border-slate-200 dark:border-slate-700/60">
              <span className="block text-[10px] uppercase font-bold text-slate-400">{t('version')}</span>
              <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 mt-0.5">
                {app.version}
              </span>
              <span className="block text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold">{t('latest')}</span>
            </div>

            <div className="border-r border-slate-200 dark:border-slate-700/60">
              <span className="block text-[10px] uppercase font-bold text-slate-400">{t('size')}</span>
              <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 mt-0.5">
                {app.size}
              </span>
              <span className="block text-[9px] text-slate-400">{t('total')}</span>
            </div>

            <div className="border-r border-slate-200 dark:border-slate-700/60 flex flex-col items-center justify-center">
              <span className="block text-[10px] uppercase font-bold text-slate-400">{t('viewInPlayStore')}</span>
              <span className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Play Store</span>
              </span>
            </div>

            <div>
              <span className="block text-[10px] uppercase font-bold text-slate-400">{t('rating')}</span>
              <div className="flex items-center justify-center gap-0.5 text-xs sm:text-sm font-black text-amber-500 mt-0.5">
                <Star className="w-3.5 h-3.5 fill-amber-400" />
                <span>{app.rating}</span>
              </div>
              <span className="block text-[9px] text-slate-400">{app.totalRatings} {t('reviews')}</span>
            </div>
          </div>

          {/* Action buttons: Big Green Download APK */}
          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            <button
              id="btn-main-download-apk"
              onClick={handleScrollToDownload}
              className="flex-1 py-3.5 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-base shadow-lg shadow-emerald-600/30 hover:shadow-emerald-600/50 flex items-center justify-center gap-2 transition-all cursor-pointer group"
            >
              <Download className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
              <span>{t('downloadApk')}</span>
            </button>

            <div className="flex gap-2">
              <button
                onClick={handleShare}
                aria-label="Share App"
                className="flex-1 sm:flex-initial py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>{t('share')}</span>
              </button>

              <button
                onClick={() => showToast(t('updateRequested'))}
                className="flex-1 sm:flex-initial py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{t('requestUpdate')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Recommended for you Horizontal Strip (matching video) */}
      {relatedApps.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-1.5 px-1">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200 tracking-tight">
              {t('relatedApps')}
            </h3>
            <span className="text-xs text-slate-400">Hand-picked games & apps</span>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
            {relatedApps.map((rel) => (
              <div
                key={rel.id}
                onClick={() => onSelectApp(rel.slug)}
                className="w-24 shrink-0 group cursor-pointer text-center"
              >
                <img
                  src={rel.icon}
                  alt={rel.title}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 mx-auto rounded-2xl object-cover shadow-xs group-hover:scale-105 transition-transform"
                />
                <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 line-clamp-1 mt-1.5 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                  {rel.title}
                </h4>
                <div className="flex items-center justify-center gap-0.5 text-[10px] text-amber-500 mt-0.5">
                  <Star className="w-2.5 h-2.5 fill-amber-400" />
                  <span>{rel.rating}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Detailed Specifications Grid matching video */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs">
        <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-4">
          {t('specifications')}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-400 block mb-0.5">{t('version').toUpperCase()}</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">{app.version}</span>
          </div>
          <div>
            <span className="text-slate-400 block mb-0.5">{t('size').toUpperCase()}</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">{app.size}</span>
          </div>
          <div>
            <span className="text-slate-400 block mb-0.5">{t('category').toUpperCase()}</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">{app.category}</span>
          </div>
          <div>
            <span className="text-slate-400 block mb-0.5">{t('developer').toUpperCase()}</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">{app.developer}</span>
          </div>
          <div>
            <span className="text-slate-400 block mb-0.5">{t('downloads').toUpperCase()}</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {app.views >= 1000000
                ? `${(app.views / 1000000).toFixed(1)}M+`
                : app.views >= 1000
                ? `${(app.views / 1000).toFixed(1)}K+`
                : `${app.views || 100}+`}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block mb-0.5">{t('updatedDate').toUpperCase()}</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {new Date(app.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block mb-0.5">{t('minimumOs')}</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">{app.minAndroid}</span>
          </div>
          <div>
            <span className="text-slate-400 block mb-0.5">{t('securityScan')}</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t('virusFreeNotice')}</span>
            </span>
          </div>
        </div>
      </section>

      {/* Screenshots Gallery Section matching video */}
      {app.screenshots && app.screenshots.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
              {t('screenshots')}
            </h3>
            <span className="text-xs text-slate-400">Click to view full size</span>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-3 scrollbar-none snap-x">
            {app.screenshots.map((img, idx) => (
              <div
                key={idx}
                onClick={() => setLightboxIndex(idx)}
                className="w-64 sm:w-80 shrink-0 aspect-video rounded-2xl overflow-hidden bg-slate-800 border border-slate-200 dark:border-slate-800 group cursor-pointer relative shadow-xs hover:shadow-md transition-all snap-start"
              >
                <img
                  src={img}
                  alt={`Screenshot ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="p-2 bg-black/60 rounded-full text-white text-xs font-semibold backdrop-blur">
                    View
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Tabs: [Description] [MOD Info / Changelog] [Reviews] */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 overflow-hidden shadow-xs">
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          {[
            { id: 'description', label: t('overview') },
            { id: 'mod', label: app.isMod ? t('modFeatures') : t('changelog') },
            { id: 'reviews', label: `${t('reviews')} (${comments.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as 'description' | 'mod' | 'reviews')}
              className={`flex-1 py-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer text-center relative ${
                activeTab === tab.id
                  ? 'text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              {activeTab === tab.id && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400" />
              )}
            </button>
          ))}
        </div>

        <div className="p-5">
          {activeTab === 'description' && (
            <div className="prose dark:prose-invert max-w-none text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-4 leading-relaxed whitespace-pre-line">
              {app.description}
            </div>
          )}

          {activeTab === 'mod' && (
            <div className="space-y-4 text-xs sm:text-sm">
              {app.isMod && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200">
                  <h4 className="font-extrabold text-sm mb-1.5">Unlocked MOD Menu Perks:</h4>
                  <p className="leading-relaxed">{app.modFeatures}</p>
                </div>
              )}

              <div>
                <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 mb-2">What's New in {app.version}:</h4>
                <ul className="space-y-2 list-disc list-inside text-slate-600 dark:text-slate-300">
                  {app.changelog.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-6">
              {/* Post comment form */}
              <form onSubmit={handleAddReview} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">{t('writeReview')}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder={t('yourName')}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    required
                    className="p-2.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 outline-hidden focus:border-emerald-500"
                  />
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{t('yourRating')}:</span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          type="button"
                          key={star}
                          onClick={() => setReviewRating(star)}
                          className="cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 ${star <= reviewRating ? 'text-amber-400 fill-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <textarea
                  rows={3}
                  placeholder={t('yourReviewPlaceholder')}
                  value={reviewContent}
                  onChange={(e) => setReviewContent(e.target.value)}
                  required
                  className="w-full p-2.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 outline-hidden focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingReview ? t('submitting') : t('submitReview')}</span>
                </button>
                {reviewSuccess && (
                  <p className="text-xs text-emerald-600 font-semibold">
                    {t('reviewSuccess')}
                  </p>
                )}
              </form>

              {/* Comments list */}
              <div className="space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">{t('noCommentsYet')}</p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/50 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-slate-800 dark:text-slate-200">{c.authorName}</span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(c.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                      <div className="flex text-amber-400">
                        {Array.from({ length: c.rating }).map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-amber-400" />
                        ))}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{c.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* In-Content Adsterra Banner */}
      {settings?.enableAds && settings?.adsterraInContentBannerCode && (
        <AdBanner code={settings.adsterraInContentBannerCode} position="in-content" />
      )}

      {/* Download Flow Section with Accordions (matching video exact design) */}
      <section ref={downloadSectionRef} className="space-y-4 pt-4">
        <div className="flex items-center gap-2">
          <Download className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
            {t('download')}: {app.title} {app.version}
          </h2>
        </div>

        {/* Download Accordions */}
        <div className="space-y-3">
          {/* Official / Standard Versions Accordion */}
          <div className="rounded-3xl border border-emerald-500/40 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <button
              onClick={() => setOpenAccordion(openAccordion === 'official' ? '' : 'official')}
              className="w-full p-4 bg-emerald-600 dark:bg-emerald-700 text-white font-black text-sm sm:text-base flex items-center justify-between cursor-pointer"
            >
              <span>{app.title} - {t('downloadOptions')}</span>
              {openAccordion === 'official' ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>

            {openAccordion === 'official' && (
              <div className="p-4 space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                  Note: If you are getting a package parsing error in the final version on Android 13/14, install the beta version or grant storage permissions.
                </p>

                <div className="space-y-2.5">
                  {app.downloadLinks.map((link) => (
                    <div
                      key={link.id}
                      onClick={() => setSelectedDownloadLink(link)}
                      className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <Download className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-xs sm:text-sm text-slate-800 dark:text-slate-100 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                              {link.title}
                            </span>
                            {link.tag && (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 shrink-0">
                                ⭐ {link.tag}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {t('version')}: {link.version} • {t('virusFreeNotice')}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                          {link.size}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* More from this Developer */}
      {moreFromDev.length > 0 && (
        <section className="space-y-3 pt-4">
          <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200 tracking-tight">
            {t('moreFromDev')} ({app.developer})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {moreFromDev.map((item) => (
              <AppCard
                key={item.id}
                app={item}
                variant="compact"
                onClick={() => onSelectApp(item.slug)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Active Download Modal with countdown & direct link */}
      {selectedDownloadLink && (
        <DownloadModal
          app={app}
          selectedLink={selectedDownloadLink}
          telegramUrl={settings?.telegramUrl}
          settings={settings}
          onClose={() => setSelectedDownloadLink(null)}
          onSelectOtherLink={(otherLink) => setSelectedDownloadLink(otherLink)}
        />
      )}

      {/* Screenshot Lightbox */}
      {lightboxIndex !== null && app.screenshots && (
        <ScreenshotLightbox
          images={app.screenshots}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onPrev={() => setLightboxIndex((prev) => (prev! > 0 ? prev! - 1 : app.screenshots.length - 1))}
          onNext={() => setLightboxIndex((prev) => (prev! < app.screenshots.length - 1 ? prev! + 1 : 0))}
        />
      )}

      {/* Floating In-App Toast Message */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900/90 text-white dark:bg-white/95 dark:text-slate-900 font-bold text-xs shadow-2xl backdrop-blur-md flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
