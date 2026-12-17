import React, { useState, useEffect } from 'react';
import { X, Download, ShieldCheck, CheckCircle2, ChevronDown, ChevronUp, Send, AlertTriangle, HelpCircle } from 'lucide-react';
import { AppItem, DownloadLink } from '../types.js';
import { triggerDownload, checkUploadedFileAvailable } from '../lib/api.js';
import { addToDownloadHistory } from '../lib/downloadHistory.js';
import { useLanguage } from '../lib/i18n.js';

interface DownloadModalProps {
  app: AppItem;
  selectedLink: DownloadLink;
  onClose: () => void;
  onSelectOtherLink?: (link: DownloadLink) => void;
  telegramUrl?: string;
}

function getPackageExtension(url: string): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.xapk')) return '.xapk';
  if (clean.endsWith('.apks')) return '.apks';
  if (clean.endsWith('.zip')) return '.zip';
  if (clean.endsWith('.obb')) return '.obb';
  return '.apk';
}

function resolveDirectDownloadUrl(app: AppItem, selectedLink: DownloadLink, cleanFileName: string): { url: string; isExternal: boolean } {
  const raw = (selectedLink.url || '').trim();

  if ((raw.startsWith('http://') || raw.startsWith('https://')) && !raw.includes('example.com')) {
    return { url: raw, isExternal: true };
  }

  if (raw.startsWith('/uploads/') || raw.startsWith('uploads/')) {
    const normalized = raw.startsWith('/') ? raw : `/${raw}`;
    const sep = normalized.includes('?') ? '&' : '?';
    return {
      url: `${normalized}${sep}downloadName=${encodeURIComponent(cleanFileName)}`,
      isExternal: false,
    };
  }

  if (raw.startsWith('/api/download/') || raw.startsWith('api/download/')) {
    return { url: raw.startsWith('/') ? raw : `/${raw}`, isExternal: false };
  }

  return {
    url: `/api/download/app/${encodeURIComponent(app.slug)}/${encodeURIComponent(selectedLink.id)}`,
    isExternal: false,
  };
}

export const DownloadModal: React.FC<DownloadModalProps> = ({
  app,
  selectedLink,
  onClose,
  onSelectOtherLink,
  telegramUrl,
}) => {
  const { t, language } = useLanguage();
  const [countdown, setCountdown] = useState(4);
  const [isReady, setIsReady] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [fileMissingError, setFileMissingError] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const rawLinkUrl = (selectedLink.url || '').trim();
  const pkgExt = getPackageExtension(rawLinkUrl);
  const slugBase = app.slug.slice(0, 48).replace(/-+$/g, '');
  const versionPart = (selectedLink.version || app.version || 'v1').replace(/[^a-z0-9.]/gi, '-');
  const cleanFileName = `${slugBase}-${versionPart}${pkgExt}`.toLowerCase();
  const { url: directDownloadUrl, isExternal } = resolveDirectDownloadUrl(app, selectedLink, cleanFileName);
  const fallbackRouteUrl = `/api/download/app/${encodeURIComponent(app.slug)}/${encodeURIComponent(selectedLink.id)}`;

  const saveToHistory = () => {
    addToDownloadHistory({
      id: app.id,
      slug: app.slug,
      title: app.title,
      version: selectedLink.version || app.version,
      icon: app.icon,
      developer: app.developer,
      size: selectedLink.size || app.size,
      rating: app.rating,
      isMod: app.isMod,
    });
  };

  useEffect(() => {
    setCountdown(4);
    setIsReady(false);
    setDownloadStarted(false);
    setFileMissingError(false);

    let cancelled = false;
    if (rawLinkUrl.startsWith('/uploads/') || rawLinkUrl.startsWith('uploads/')) {
      checkUploadedFileAvailable(rawLinkUrl, { warm: true }).then((ok) => {
        if (!cancelled && !ok) {
          setFileMissingError(true);
        }
      });
    }

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsReady(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [selectedLink, rawLinkUrl]);

  const handlePrimaryDownloadClick = () => {
    if (fileMissingError) return;
    saveToHistory();
    void triggerDownload(app.slug, selectedLink.id).catch(() => {});
    // Defer visual state update slightly so Android Chrome processes the native <a> download gesture cleanly
    window.setTimeout(() => {
      setDownloadStarted(true);
      setDownloading(false);
    }, 200);
  };

  const progressPercentage = Math.min(100, Math.round(((4 - countdown) / 4) * 100));

  const faqs = language === 'hi' ? [
    {
      q: 'APK क्या है और इसे कैसे इंस्टॉल करें?',
      a: 'एंड्रॉइड पर एपीके फ़ाइल इंस्टॉल करने के लिए: 1. APK फ़ाइल डाउनलोड करें। 2. डाउनलोड्स फ़ोल्डर खोलें। 3. फ़ाइल पर टैप करें और "Install" चुनें। यदि "Install unknown apps" का संकेत मिले, तो ब्राउज़र या फ़ाइल मैनेजर को अनुमति दें।',
    },
    {
      q: 'XAPK क्या है और इसे कैसे इंस्टॉल करें?',
      a: 'XAPK एक पैकेज संग्रह है जिसमें APK फ़ाइल और OBB गेम डेटा शामिल होता है। इसे XAPK इंस्टॉलर से इंस्टॉल करें या OBB फ़ाइल को Android/obb फ़ोल्डर में एक्सट्रैक्ट करें।',
    },
    {
      q: 'यदि मॉड काम न करे तो क्या करें?',
      a: 'यदि मॉड काम नहीं कर रहा है: पहले अपने डिवाइस से मूल Google Play संस्करण अनइंस्टॉल करें, आवश्यक अनुमतियां दें, और जांचें कि आपका एंड्रॉइड संस्करण न्यूनतम आवश्यकता को पूरा करता है।',
    },
    {
      q: '"App not installed" त्रुटि कैसे ठीक करें?',
      a: 'यह तब होता है जब पुराना या असंगत संस्करण पहले से इंस्टॉल हो। अपने डेटा का बैकअप लें, मौजूदा ऐप हटाएं, कम से कम 2GB स्टोरेज खाली करें और पुनः इंस्टॉल करें।',
    },
    {
      q: 'डेटा खोए बिना मॉड कैसे अपडेट करें?',
      a: 'पुराने संस्करण को हटाए बिना नए APK संस्करण को सीधे पुराने पर इंस्टॉल करें, बशर्ते दोनों एक ही हस्ताक्षर प्रमाणपत्र से हों।',
    },
  ] : [
    {
      q: 'What is APK INSTALLER? How to install?',
      a: 'To install APK files on Android: 1. Download the APK file. 2. Open Files/Downloads on your phone. 3. Tap the file and select "Install". If prompted with "Install unknown apps", grant permission for your browser or file manager.',
    },
    {
      q: 'What is XAPK? How to install?',
      a: 'XAPK is an archive format containing the APK file and OBB game data cache. Use a standard XAPK installer or unzip the OBB file into Android/obb directory before launching.',
    },
    {
      q: 'What causes mods to not work properly?',
      a: 'If a mod does not activate: ensure you uninstall any previous official Google Play version first, grant storage/overlay permissions if required, and make sure your Android OS version meets the minimum requirements.',
    },
    {
      q: 'How to fix "App not installed" error?',
      a: 'This usually occurs when you already have an incompatible signature or version installed. Backup your game saves, uninstall the existing app, free up at least 2GB of internal storage, and install again.',
    },
    {
      q: 'How to update mods without losing data?',
      a: 'Simply install the newer APK version directly over the old version WITHOUT uninstalling first, provided both APKs are signed with the same mod certificate.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 z-10 max-h-[92vh] flex flex-col my-auto animate-in zoom-in-95 duration-150">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span className="font-bold text-sm text-slate-800 dark:text-slate-100">
              {language === 'hi' ? 'सुरक्षित डाउनलोड गेटवे' : 'Safe Download Gateway'}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div className="flex items-center gap-3">
            <img
              src={app.icon || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80'}
              alt={app.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80';
              }}
              className="w-16 h-16 rounded-2xl object-cover shadow-sm shrink-0 bg-slate-100 dark:bg-slate-800"
            />
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white leading-snug">
                {app.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {app.developer} • <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{selectedLink.version}</span>
              </p>
              <span className="inline-block mt-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {t('size')}: {selectedLink.size}
              </span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              {language === 'hi' ? 'आप डाउनलोड कर रहे हैं:' : 'You are downloading:'}
            </p>
            <p className="font-mono text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 break-all mb-3">
              {cleanFileName}
            </p>

            {!isReady ? (
              <div className="space-y-3 py-2">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t('pleaseWait')}...
                </p>
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full transition-all duration-1000 ease-out"
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
                <p className="text-xs font-bold text-slate-400">
                  {language === 'hi' ? `${countdown} सेकंड में तैयार` : `Ready in ${countdown}s`}
                </p>
              </div>
            ) : fileMissingError ? (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                {language === 'hi'
                  ? 'यह APK फ़ाइल सर्वर पर उपलब्ध नहीं है। कृपया एडमिन पैनल से दोबारा अपलोड करें या दूसरा लिंक चुनें।'
                  : 'This uploaded APK file is no longer present on server storage. Please re-upload it in Admin or choose another link.'}
              </div>
            ) : (
              <div className="space-y-3 py-1 animate-in fade-in zoom-in-95 duration-200">
                <a
                  id="btn-confirm-download"
                  href={directDownloadUrl}
                  download={cleanFileName}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  onClick={handlePrimaryDownloadClick}
                  aria-disabled={downloading}
                  className="w-full py-3.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-base shadow-lg shadow-emerald-600/30 hover:shadow-emerald-600/50 flex items-center justify-center gap-2 transition-all cursor-pointer group"
                >
                  <Download className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
                  <span>{downloadStarted ? (language === 'hi' ? 'फिर से डाउनलोड करें' : 'Download Again') : t('downloadNow')} ({selectedLink.size})</span>
                </a>

                {downloadStarted && (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-left">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <p className="text-xs text-emerald-800 dark:text-emerald-200 font-medium">
                        {t('downloadSuccess')} {t('checkDownloads')}
                      </p>
                    </div>
                    <a
                      href={isExternal ? directDownloadUrl : fallbackRouteUrl}
                      download={cleanFileName}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      onClick={saveToHistory}
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{language === 'hi' ? 'अगर डाउनलोड शुरू नहीं हुआ, तो यहाँ क्लिक करें' : 'Click here if download did not start automatically'}</span>
                    </a>
                  </div>
                )}

                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {t('checkDownloads')}
                </p>
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              <span>{t('howToInstallTitle')}</span>
            </div>
            <p className="leading-relaxed">
              {t('safeInstallNotice')}
            </p>
          </div>

          <a
            href={telegramUrl || 'https://t.me/+iRnXrNCaWtwwOTE1'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 p-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-sm shadow-sm transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{t('telegramChannel')}</span>
          </a>

          {app.downloadLinks.length > 1 && (
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                {language === 'hi' ? 'अन्य उपलब्ध संस्करण' : 'Other Available Version(s)'}
              </h4>
              <div className="space-y-1.5">
                {app.downloadLinks
                  .filter((l) => l.id !== selectedLink.id)
                  .map((link) => (
                    <button
                      key={link.id}
                      onClick={() => onSelectOtherLink && onSelectOtherLink(link)}
                      className="w-full flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <span className="truncate">{link.title}</span>
                      <span className="text-slate-400 font-mono shrink-0 ml-2">{link.size}</span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              <HelpCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{t('faqsHeader')}</span>
            </div>
            <div className="space-y-2">
              {faqs.map((faq, index) => {
                const isOpen = openFaq === index;
                return (
                  <div
                    key={index}
                    className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                  >
                    <button
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      className="w-full p-3 flex items-center justify-between text-left text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="p-3 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800/60 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
