import React from 'react';
import { ShieldCheck, HelpCircle, FileText, ArrowLeft, Mail, AlertTriangle } from 'lucide-react';
import { SiteSettings } from '../types.js';
import { useLanguage } from '../lib/i18n.js';

interface StaticPagesViewProps {
  page: 'about' | 'faq' | 'dmca';
  settings?: SiteSettings | null;
  onNavigate: (view: string) => void;
}

export const StaticPagesView: React.FC<StaticPagesViewProps> = ({ page, settings, onNavigate }) => {
  const { language } = useLanguage();
  const isHi = language === 'hi';

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <button
        onClick={() => onNavigate('home')}
        className="inline-flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{isHi ? 'मुख्य पृष्ठ पर वापस जाएं' : 'Return to Home'}</span>
      </button>

      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-6 sm:p-8 shadow-xs space-y-6">
        {page === 'about' && (
          <>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  {isHi ? 'ऐश एपीके (AshApk) के बारे में' : 'About AshApk'}
                </h1>
                <p className="text-xs text-slate-500">
                  {isHi ? 'सुरक्षित, क्लासिक एंड्रॉइड मॉड और टूल्स के लिए समर्पित।' : 'Committed to safe, classic Android modding.'}
                </p>
              </div>
            </div>

            <div className="prose dark:prose-invert text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-4 leading-relaxed">
              <p>
                {isHi
                  ? 'AshApk एक स्वतंत्र पोर्टल है जो दुनिया भर के गेमर्स, डेवलपर्स और मोबाइल प्रेमियों के लिए सत्यापित, मैलवेयर-मुक्त एंड्रॉइड एप्लिकेशन पैकेज (APK), मॉड एपीके और उपयोगी उपयोगिताओं की सुविधा प्रदान करता है।'
                  : 'AshApk is an independent portal providing verified, malware-free Android Application Packages (APKs), Mod APKs, and open utilities for gamers, developers, and mobile enthusiasts around the globe.'}
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white pt-2">
                {isHi ? 'हमारे मुख्य सिद्धांत' : 'Our Core Principles'}
              </h3>
              <ul className="list-disc list-inside space-y-2">
                <li>
                  <span className="font-bold">{isHi ? '100% वायरस-स्कैन:' : '100% Virus-Scanned:'}</span>{' '}
                  {isHi
                    ? 'प्रत्येक अपलोड पैकेज को हमारे एक्टिव सर्वर पर शामिल करने से पहले वायरस-टोटल मल्टी-इंजन विश्लेषण से परखा जाता है।'
                    : 'Every uploaded package is pre-scanned through Virustotal multi-engine analysis before entering our active mirrors.'}
                </li>
                <li>
                  <span className="font-bold">{isHi ? 'अनावश्यक विज्ञापनों से मुक्त:' : 'No Intrusive Clutter:'}</span>{' '}
                  {isHi
                    ? 'हम अनावश्यक विज्ञापनों के बजाय उपयोगकर्ता अनुभव और तेज़ इंस्टॉलेशन को प्राथमिकता देते हैं।'
                    : 'We keep installation fast and lightweight, prioritizing user experience over excessive ads.'}
                </li>
                <li>
                  <span className="font-bold">{isHi ? 'तेज़ क्लाउड मिरर्स:' : 'Fast Cloud Mirrors:'}</span>{' '}
                  {isHi
                    ? 'स्वचालित पुनः प्रयास और चेकसम सत्यापन के साथ उच्च-गति वाले डायरेक्ट डाउनलोड मिरर्स।'
                    : 'Direct high-speed mirrors with automatic resumption and checksum verification.'}
                </li>
              </ul>
            </div>
          </>
        )}

        {page === 'faq' && (
          <>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
                <HelpCircle className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  {isHi ? 'अक्सर पूछे जाने वाले प्रश्न और सहायता' : 'Frequently Asked Questions & Modding Help'}
                </h1>
                <p className="text-xs text-slate-500">
                  {isHi ? 'पैकेज इंस्टॉलेशन और मॉड फीचर्स से जुड़ी समस्याएं हल करें।' : 'Troubleshoot package installation and mod features.'}
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs sm:text-sm">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-slate-900 dark:text-white mb-1">
                  {isHi ? '"अज्ञात ऐप्स इंस्टॉल करें" कैसे सक्षम करें?' : 'How do I enable "Install unknown apps"?'}
                </h3>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isHi
                    ? 'Android 8.0+: सेटिंग्स > ऐप्स > विशेष ऐप एक्सेस > अज्ञात ऐप्स इंस्टॉल करें पर जाएं। जिस ब्राउज़र या फ़ाइल मैनेजर से आपने एपीके डाउनलोड किया है उसे चुनें और "इस स्रोत से अनुमति दें" को सक्षम करें।'
                    : 'On Android 8.0+: Go to Settings > Apps > Special App Access > Install Unknown Apps. Select the browser or file manager you used to download the APK and toggle "Allow from this source".'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-slate-900 dark:text-white mb-1">
                  {isHi ? 'गूगल प्ले प्रोटेक्ट चेतावनी क्यों दिखाता है?' : 'Why does Google Play Protect display a warning?'}
                </h3>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isHi
                    ? 'Play Protect उन ऐप्स को चिह्नित करता है जो मूल Google Play डेवलपर प्रमाणपत्र से हस्ताक्षरित नहीं होते हैं। यदि आप मॉड पर भरोसा करते हैं, तो इंस्टॉलेशन जारी रखने के लिए "Install anyway (unsafe)" चुनें।'
                    : 'Play Protect flags applications not signed with original Google Play developer certificates. If you trust the mod, select "Install anyway (unsafe)" to continue installation.'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-slate-900 dark:text-white mb-1">
                  {isHi ? 'मैं नया मॉड या अपडेट कैसे अनुरोध कर सकता हूँ?' : 'How can I request a new mod or updated version?'}
                </h3>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isHi
                    ? `किसी भी ऐप विवरण पृष्ठ पर "अपडेट का अनुरोध करें" बटन पर क्लिक करें, या हमारे आधिकारिक टेलीग्राम चैनल पर शामिल हों: ${settings?.telegramUrl || 'https://t.me/+iRnXrNCaWtwwOTE1'}।`
                    : `Click the "Request Update" button on any app detail page, or join our official Telegram channel at ${settings?.telegramUrl || 'https://t.me/+iRnXrNCaWtwwOTE1'}.`}
                </p>
              </div>
            </div>
          </>
        )}

        {page === 'dmca' && (
          <>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  {isHi ? 'DMCA कॉपीराइट अस्वीकरण और नोटिस' : 'DMCA Copyright Disclaimer & Notice'}
                </h1>
                <p className="text-xs text-slate-500">
                  {isHi ? 'डिजिटल मिलेनियम कॉपीराइट एक्ट अनुपालन।' : 'Digital Millennium Copyright Act Compliance.'}
                </p>
              </div>
            </div>

            <div className="prose dark:prose-invert text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-4 leading-relaxed">
              <p>
                {isHi
                  ? 'AshApk सॉफ़्टवेयर लेखकों और डिजिटल रचनाकारों के बौद्धिक संपदा अधिकारों का सम्मान करता है। हम डिजिटल मिलेनियम कॉपीराइट एक्ट (17 U.S.C. § 512) का कड़ाई से पालन करते हैं।'
                  : 'AshApk respects the intellectual property rights of software authors and digital creators. We adhere strictly to the Digital Millennium Copyright Act (17 U.S.C. § 512).'}
              </p>
              <p>
                {isHi
                  ? 'इस वेबसाइट पर संदर्भित सभी एपीके पैकेज और ट्रेडमार्क उनके संबंधित स्वामियों की संपत्ति हैं। यदि आप कॉपीराइट स्वामी हैं और मानते हैं कि किसी सामग्री से आपके अधिकारों का उल्लंघन होता है, तो कृपया निम्नलिखित जानकारी के साथ औपचारिक अनुरोध भेजें:'
                  : 'All APK packages and trademarks referenced on this website are properties of their respective trademark holders. If you are a copyright owner or an agent thereof and believe that any content infringes upon your copyrights, please submit a formal takedown request containing:'}
              </p>
              <ul className="list-disc list-inside space-y-1 text-xs">
                <li>{isHi ? 'उल्लंघन किए जाने का दावा किए गए कॉपीराइट कार्य की पहचान।' : 'Identification of the copyrighted work claimed to have been infringed.'}</li>
                <li>{isHi ? 'हटाए जाने वाली सामग्री का सटीक URL।' : 'The exact URL of the material that is to be removed.'}</li>
                <li>{isHi ? 'संपर्क जानकारी (ईमेल, फोन नंबर, पता)।' : 'Contact information (email address, telephone number, mailing address).'}</li>
                <li>{isHi ? 'सद्भावपूर्वक विश्वास का बयान और शपथ पत्र।' : 'A statement of good faith belief and statement made under penalty of perjury.'}</li>
              </ul>
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-200 flex items-center gap-3">
                <Mail className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="font-semibold text-xs">
                  {isHi ? 'DMCA नोटिस यहां भेजें:' : 'Direct DMCA Notices To:'} <span className="underline font-bold">{(settings?.contactEmail || 'support@ashapk.com').trim()}</span>
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
