import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronRight,
  Download,
  Star,
  ShieldCheck,
  Sparkles,
  Share2,
} from 'lucide-react';
import { AppItem, DownloadLink, AppComment, SiteSettings } from '../types.js';
import { fetchAppDetail, fetchComments, submitComment } from '../lib/api.js';
import { DownloadModal } from '../components/DownloadModal.js';
import { ScreenshotLightbox } from '../components/ScreenshotLightbox.js';
import { AdSlot } from '../components/AdSlot.js';
import { useLanguage } from '../lib/i18n.js';
import { updateClientSeo } from '../lib/seo.js';

interface AppDetailViewProps {
  slug: string;
  onNavigate: (view: string, param?: string) => void;
  onSelectApp: (slug: string) => void;
  settings?: SiteSettings | null;
}

function formatCount(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M+`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K+`;
  return String(n || 0);
}

export const AppDetailView: React.FC<AppDetailViewProps> = ({ slug, onNavigate, onSelectApp, settings }) => {
  const { t } = useLanguage();
  const [app, setApp] = useState<AppItem | null>(null);
  const [relatedApps, setRelatedApps] = useState<AppItem[]>([]);
  const [moreFromDev, setMoreFromDev] = useState<AppItem[]>([]);
  const [comments, setComments] = useState<AppComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'description' | 'mod' | 'reviews'>('description');
  const [selectedDownloadLink, setSelectedDownloadLink] = useState<DownloadLink | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContent, setReviewContent] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const downloadSectionRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((prev) => (prev === msg ? null : prev)), 3000);
  };

  const handleShareApp = async () => {
    if (!app) return;
    const siteName = settings?.siteName || 'AshApk';
    const shareData = {
      title: `${app.title} ${app.version} - ${siteName}`,
      text: app.shortDescription || `Download ${app.title} APK safely on ${siteName}`,
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setShareCopied(true);
        showToast(t('linkCopied') || 'Link copied!');
        setTimeout(() => setShareCopied(false), 2000);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setShareCopied(true);
        showToast(t('linkCopied') || 'Link copied!');
        setTimeout(() => setShareCopied(false), 2000);
      } catch {
        showToast('Share failed');
      }
    }
  };

  useEffect(() => {
    async function loadDetail() {
      setLoading(true);
      try {
        const data = await fetchAppDetail(slug);
        setApp(data.app);
        setRelatedApps(data.relatedApps);
        setMoreFromDev(data.moreFromDev);

        const siteName = settings?.siteName || 'AshApk';
        const modTag = data.app.isMod ? 'MOD APK' : 'APK';
        const firstFeature = data.app.isMod && data.app.modFeatures
          ? ` (${data.app.modFeatures.split(',')[0].trim()})`
          : '';
        const defaultSeoTitle = `${data.app.title} ${modTag} ${data.app.version}${firstFeature} Download - ${siteName}`;
        const seoTitle = data.app.seoTitle?.trim() ? data.app.seoTitle.trim() : defaultSeoTitle;
        const rawDesc = data.app.seoDescription || data.app.shortDescription || data.app.description || '';
        const cleanDesc = rawDesc.replace(/[#*_`>\[\]]/g, '').replace(/\s+/g, ' ').trim();
        const seoDesc = (cleanDesc || `Download ${data.app.title} ${data.app.version} ${modTag} safely on ${siteName}.`).slice(0, 160);
        const combinedKeywords = [
          ...(data.app.seoKeywords || []),
          ...(data.app.seoTitles || []).slice(0, 15),
          ...(data.app.hashtags || []).map((h) => h.replace(/^#/, '')),
        ];
        updateClientSeo({
          title: seoTitle,
          description: seoDesc,
          keywords: combinedKeywords,
          canonicalPath: `/app/${encodeURIComponent(data.app.slug)}`,
        });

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
  }, [slug, settings?.siteName]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-400">
        <div className="w-10 h-10 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="mt-3 text-sm font-medium">Loading...</p>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">App Not Found</h2>
        <button onClick={() => onNavigate('home')} className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-bold cursor-pointer">
          Return Home
        </button>
      </div>
    );
  }

  const shots = (app.screenshots || []).filter((s) => s && String(s).trim());
  const links = app.downloadLinks || [];
  const adsOn = !!settings?.adsEnabled;

  return (
    <div className="space-y-6 pb-12">
      <nav className="flex items-center gap-1.5 text-xs text-slate-500 overflow-x-auto py-1">
        <a
          href="/"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onNavigate('home');
            }
          }}
          className="hover:text-emerald-600 cursor-pointer"
        >
          {t('navHome')}
        </a>
        <ChevronRight className="w-3.5 h-3.5" />
        <a
          href={app.type === 'game' ? '/games' : '/apps'}
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onNavigate(app.type === 'game' ? 'games' : 'apps');
            }
          }}
          className="hover:text-emerald-600 cursor-pointer"
        >
          {app.category}
        </a>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-800 font-bold truncate">{app.title}</span>
      </nav>

      <div className="relative rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        <div className="relative h-44 sm:h-60 w-full overflow-hidden bg-slate-200">
          {app.banner ? (
            <img src={app.banner} alt="" className="w-full h-full object-cover opacity-70" referrerPolicy="no-referrer" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-emerald-100 to-slate-200" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-white via-white/40 to-transparent" />
        </div>

        <div className="relative px-4 sm:px-6 pb-6 -mt-16">
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden border-4 border-white shadow-xl bg-slate-100 shrink-0">
              {app.icon ? (
                <img src={app.icon} alt={app.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-3xl font-black text-emerald-600">{app.title.slice(0, 1)}</div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {app.isMod && <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500 text-slate-950">MOD</span>}
                {app.isEditorChoice && <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-500 text-white">TOP</span>}
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900">{app.title} {app.version}</h1>
              <p className="text-sm font-semibold text-slate-500">{app.developer}</p>
            </div>
          </div>

          {app.modFeatures && (
            <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <span className="font-extrabold">MOD: {app.modFeatures}</span>
            </div>
          )}

          <p className="mt-3 text-sm text-slate-600 line-clamp-3">{app.shortDescription}</p>

          <div className="mt-5 grid grid-cols-5 gap-1 sm:gap-2 py-3 px-1.5 sm:px-2 rounded-2xl bg-slate-50 border border-slate-200 text-center">
            <div className="border-r border-slate-200">
              <span className="block text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">Version</span>
              <span className="text-xs sm:text-sm font-black text-slate-800">{app.version}</span>
            </div>
            <div className="border-r border-slate-200">
              <span className="block text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">Size</span>
              <span className="text-xs sm:text-sm font-black text-slate-800">{app.size}</span>
            </div>
            <div className="border-r border-slate-200">
              <span className="block text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">Downloads</span>
              <span className="text-xs sm:text-sm font-black text-slate-800">{formatCount(app.downloads || 0)}</span>
            </div>
            <div className="border-r border-slate-200">
              <span className="block text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">Rating</span>
              <span className="flex items-center justify-center gap-0.5 text-xs sm:text-sm font-black text-amber-500">
                <Star className="w-3.5 h-3.5 fill-amber-400" />{app.rating}
              </span>
            </div>
            <div>
              <span className="block text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">Share</span>
              <button
                type="button"
                onClick={handleShareApp}
                aria-label="Share app"
                title={shareCopied ? (t('linkCopied') || 'Copied!') : (t('share') || 'Share')}
                className="inline-flex items-center justify-center gap-1 mx-auto mt-0.5 px-2 py-0.5 rounded-lg text-emerald-600 hover:bg-emerald-50 font-black text-xs sm:text-sm transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden xs:inline sm:inline">{shareCopied ? 'Done' : 'Share'}</span>
              </button>
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => downloadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-base shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-5 h-5" />
              {t('downloadApk')}
            </button>
          </div>
        </div>
      </div>

      {adsOn && <AdSlot html={settings?.adHeaderHtml} label="Header Ad" />}

      <section className="rounded-3xl bg-white border border-slate-200 p-5">
        <h3 className="text-sm font-extrabold text-slate-800 uppercase mb-4">{t('specifications')}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div><span className="text-slate-400 block mb-0.5">VERSION</span><span className="font-bold">{app.version}</span></div>
          <div><span className="text-slate-400 block mb-0.5">SIZE</span><span className="font-bold">{app.size}</span></div>
          <div><span className="text-slate-400 block mb-0.5">CATEGORY</span><span className="font-bold text-emerald-600">{app.category}</span></div>
          <div><span className="text-slate-400 block mb-0.5">DEVELOPER</span><span className="font-bold">{app.developer}</span></div>
          <div><span className="text-slate-400 block mb-0.5">DOWNLOADS</span><span className="font-bold">{formatCount(app.downloads || 0)}</span></div>
          <div><span className="text-slate-400 block mb-0.5">UPDATED</span><span className="font-bold">{new Date(app.updatedAt).toLocaleDateString()}</span></div>
          <div><span className="text-slate-400 block mb-0.5">MIN OS</span><span className="font-bold">{app.minAndroid}</span></div>
          <div><span className="text-slate-400 block mb-0.5">SECURITY</span><span className="font-bold text-emerald-600 flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" />Verified</span></div>
        </div>
      </section>

      {shots.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-extrabold text-slate-800 px-1">{t('screenshots')}</h3>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {shots.map((src, idx) => (
              <button key={idx} type="button" onClick={() => setLightboxIndex(idx)} className="shrink-0 w-28 h-48 rounded-2xl overflow-hidden border border-slate-200 cursor-pointer">
                <img src={src} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex gap-2">
          {(['description', 'mod', 'reviews'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${activeTab === tab ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {tab === 'description' ? t('overview') : tab === 'mod' ? t('modFeatures') : t('reviews')}
            </button>
          ))}
        </div>
        {activeTab === 'description' && <div className="text-sm text-slate-600 whitespace-pre-wrap">{app.description}</div>}
        {activeTab === 'mod' && <div className="text-sm text-slate-600">{app.modFeatures || 'Official package'}</div>}
        {activeTab === 'reviews' && (
          <div className="space-y-3">
            {comments.length === 0 && <p className="text-sm text-slate-400">{t('noCommentsYet')}</p>}
            {comments.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex justify-between text-xs font-bold"><span>{c.authorName}</span><span className="text-amber-500">{c.rating}★</span></div>
                <p className="text-sm text-slate-600 mt-1">{c.content}</p>
              </div>
            ))}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!authorName.trim() || !reviewContent.trim()) return;
                setSubmittingReview(true);
                try {
                  const newComm = await submitComment(app.id, authorName, reviewRating, reviewContent);
                  setComments((prev) => [newComm, ...prev]);
                  setAuthorName('');
                  setReviewContent('');
                  setReviewSuccess(true);
                } catch {
                  showToast('Failed to post review');
                } finally {
                  setSubmittingReview(false);
                }
              }}
              className="space-y-2 pt-2 border-t border-slate-100"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-500 mr-1">Rating:</span>
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setReviewRating(starVal)}
                    aria-label={`Rate ${starVal} stars`}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        starVal <= reviewRating
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <input value={authorName} onChange={(e) => setAuthorName(e.target.value)} placeholder={t('yourName')} className="w-full p-2 rounded-xl border border-slate-200 text-sm" />
              <textarea value={reviewContent} onChange={(e) => setReviewContent(e.target.value)} placeholder={t('yourReviewPlaceholder')} rows={3} className="w-full p-2 rounded-xl border border-slate-200 text-sm" />
              <button type="submit" disabled={submittingReview} className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-bold cursor-pointer">{submittingReview ? t('submitting') : t('submitReview')}</button>
              {reviewSuccess && <p className="text-xs text-emerald-600">{t('reviewSuccess')}</p>}
            </form>
          </div>
        )}
      </section>

      {adsOn && <AdSlot html={settings?.adDownloadHtml || settings?.adInContentHtml} label="Download Ad" />}

      <section ref={downloadSectionRef} className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
        <h3 className="text-sm font-extrabold text-slate-800">{t('downloadOptions')}</h3>
        {links.map((link) => (
          <button
            key={link.id}
            type="button"
            onClick={() => setSelectedDownloadLink(link)}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-left cursor-pointer"
          >
            <div>
              <p className="font-bold text-slate-800 text-sm">{link.title}</p>
              <p className="text-xs text-slate-500">{link.version} · {link.size} · {link.type}</p>
            </div>
            <Download className="w-5 h-5 text-emerald-600" />
          </button>
        ))}
        {links.length === 0 && <p className="text-sm text-slate-400">No download links configured.</p>}
      </section>

      <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-slate-800">
          FAQ: {app.title} {app.version} ({app.isMod ? 'MOD APK' : 'APK'})
        </h2>
        <div className="space-y-2.5 text-xs text-slate-600">
          <div>
            <h3 className="font-bold text-slate-800">How to download and install {app.title} on Android?</h3>
            <p>
              Tap the Download APK button above, save the {app.size} installer, enable Install Unknown Apps in Android Settings if prompted, and open the file to install.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-slate-800">Is {app.title} {app.version} safe and verified?</h3>
            <p>
              Yes, every APK listed on {settings?.siteName || 'AshApk'} is checked before publishing and requires {app.minAndroid}.
            </p>
          </div>
          {app.modFeatures && (
            <div>
              <h3 className="font-bold text-slate-800">What MOD features are included in {app.title}?</h3>
              <p>{app.modFeatures}</p>
            </div>
          )}
        </div>
      </section>

      {((app.seoTitles && app.seoTitles.length > 0) || (app.hashtags && app.hashtags.length > 0)) && (
        <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
          {app.hashtags && app.hashtags.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Tags</h3>
              <div className="flex flex-wrap gap-1.5">
                {app.hashtags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700"
                  >
                    {tag.startsWith('#') ? tag : `#${tag}`}
                  </span>
                ))}
              </div>
            </div>
          )}

          {app.seoTitles && app.seoTitles.length > 0 && (
            <details open className="group pt-2 border-t border-slate-100">
              <summary className="text-xs font-extrabold uppercase tracking-wide text-slate-600 cursor-pointer select-none flex items-center justify-between">
                <span>Popular Searches &amp; Related Titles ({app.seoTitles.length})</span>
                <span className="text-emerald-600 text-[11px] font-bold group-open:hidden">Show all</span>
                <span className="text-slate-400 text-[11px] font-bold hidden group-open:inline">Hide</span>
              </summary>
              <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
                {app.seoTitles.slice(0, 20).map((titleItem, idx) => (
                  <li key={idx} className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
                    {titleItem}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {relatedApps.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-emerald-500" />{t('relatedApps')}</h3>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {relatedApps.map((rel) => (
              <a
                key={rel.id}
                href={`/app/${encodeURIComponent(rel.slug)}`}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onSelectApp(rel.slug);
                  }
                }}
                className="w-24 shrink-0 text-center cursor-pointer block"
              >
                {rel.icon ? <img src={rel.icon} alt={rel.title} className="w-20 h-20 mx-auto rounded-2xl object-cover" referrerPolicy="no-referrer" /> : <div className="w-20 h-20 mx-auto rounded-2xl bg-slate-100" />}
                <p className="font-bold text-xs text-slate-800 line-clamp-1 mt-1">{rel.title}</p>
              </a>
            ))}
          </div>
        </section>
      )}

      {selectedDownloadLink && (
        <DownloadModal
          app={app}
          selectedLink={selectedDownloadLink}
          onClose={() => setSelectedDownloadLink(null)}
          onSelectOtherLink={(link) => setSelectedDownloadLink(link)}
          telegramUrl={settings?.telegramUrl}
        />
      )}

      {lightboxIndex !== null && (
        <ScreenshotLightbox
          images={shots}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}

      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
