import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'hi' | 'en';

export interface Translations {
  // Navigation & General
  navHome: string;
  navApps: string;
  navGames: string;
  navNews: string;
  navCategories: string;
  navCollections: string;
  navAdmin: string;
  searchPlaceholder: string;
  searchInputPrompt: string;
  trendingSearches: string;
  share: string;
  linkCopied: string;
  toggleTheme: string;
  toggleLang: string;
  currentLangLabel: string;
  communitySupport: string;
  telegramChannel: string;
  installGuideTitle: string;
  safeBadgeNotice: string;
  browse: string;

  // Home Page
  indispensable: string;
  latestGames: string;
  latestApps: string;
  mustHaveCollections: string;
  paidForYou: string;
  newsAndTutorials: string;
  more: string;
  download: string;
  free: string;
  modBadge: string;
  loadingCatalogue: string;
  viewAllArticles: string;
  unlocked: string;
  premium: string;
  featured: string;

  // App Detail
  back: string;
  downloadApk: string;
  fastDirect: string;
  requestUpdate: string;
  updateRequested: string;
  overview: string;
  changelog: string;
  modFeatures: string;
  reviews: string;
  screenshots: string;
  downloadOptions: string;
  officialRelease: string;
  moddedApk: string;
  olderVersions: string;
  betaRelease: string;
  virusFreeNotice: string;
  developer: string;
  category: string;
  version: string;
  size: string;
  minAndroid: string;
  updatedDate: string;
  rating: string;
  downloads: string;
  writeReview: string;
  yourName: string;
  yourRating: string;
  yourReviewPlaceholder: string;
  submitReview: string;
  submitting: string;
  reviewSuccess: string;
  relatedApps: string;
  moreFromDev: string;
  viewInPlayStore: string;
  noCommentsYet: string;

  // Download Modal
  preparingLink: string;
  pleaseWait: string;
  downloadNow: string;
  downloading: string;
  downloadSuccess: string;
  checkDownloads: string;
  safeInstallNotice: string;
  howToInstallTitle: string;
  step1: string;
  step2: string;
  step3: string;
  faqsHeader: string;
  close: string;

  // Listing / Filter
  all: string;
  filterCategory: string;
  sortBy: string;
  newest: string;
  popular: string;
  topRated: string;
  mostDownloaded: string;
  loadMore: string;
  loadingMore: string;
  noResultsFound: string;
  allAppsAndGames: string;

  // Footer & Static
  aboutUs: string;
  usefulSections: string;
  community: string;
  dmcaNotice: string;
  rightsReserved: string;
  returnHome: string;
  faqHeader: string;
  faqSub: string;
  editorChoice: string;
  latest: string;
  total: string;
  specifications: string;
  minimumOs: string;
  securityScan: string;
  latestNews: string;
  allNews: string;
  readArticle: string;
  loading: string;
}

const translations: Record<Language, Translations> = {
  hi: {
    // Nav
    navHome: 'होम',
    navApps: 'ऐप्स',
    navGames: 'गेम्स',
    navNews: 'समाचार',
    navCategories: 'श्रेणियां',
    navCollections: 'जरूरी संग्रह',
    navAdmin: 'व्यवस्थापक',
    searchPlaceholder: 'ऐप्स, गेम्स और मॉड खोजें...',
    searchInputPrompt: 'ऐप, गेम या मॉड का नाम टाइप करें...',
    trendingSearches: 'ट्रेंडिंग सर्च',
    share: 'शेयर',
    linkCopied: 'लिंक कॉपी हुआ!',
    toggleTheme: 'थीम बदलें',
    toggleLang: 'English में बदलें',
    currentLangLabel: 'हिन्दी',
    communitySupport: 'कम्युनिटी और सहायता',
    telegramChannel: 'टेलीग्राम चैनल से जुड़ें',
    installGuideTitle: 'APK/XAPK कैसे इंस्टॉल करें?',
    safeBadgeNotice: '100% सुरक्षित और वायरस-मुक्त मॉड स्टोर',
    browse: 'ब्राउज़ करें',

    // Home
    indispensable: 'आपके फोन के लिए जरूरी ऐप्स',
    latestGames: 'नवीनतम गेम्स',
    latestApps: 'नवीनतम ऐप्स',
    mustHaveCollections: 'जरूरी संग्रह',
    paidForYou: 'आपके लिए मुफ्त और अनलॉक',
    newsAndTutorials: 'समाचार और ट्यूटोरियल्स',
    more: 'और देखें',
    download: 'डाउनलोड',
    free: 'मुफ्त',
    modBadge: 'मॉड',
    loadingCatalogue: 'AshApk स्टोर लोड हो रहा है...',
    viewAllArticles: 'सभी लेख और गाइड देखें',
    unlocked: 'अनलॉक',
    premium: 'प्रीमियम',
    featured: 'विशेष रुप से प्रदर्शित ऐप्स और गेम्स',

    // App Detail
    back: 'पीछे जाएं',
    downloadApk: 'APK डाउनलोड करें',
    fastDirect: 'हाई-स्पीड डायरेक्ट लिंक',
    requestUpdate: 'अपडेट का अनुरोध करें',
    updateRequested: 'अनुरोध भेजा गया!',
    overview: 'विवरण',
    changelog: 'परिवर्तन लॉग (Changelog)',
    modFeatures: 'मॉड सुविधाएं',
    reviews: 'समीक्षाएं',
    screenshots: 'स्क्रीनशॉट्स',
    downloadOptions: 'डाउनलोड विकल्प और सभी संस्करण',
    officialRelease: 'आधिकारिक संस्करण (Official)',
    moddedApk: 'मॉड एपीके (अनलॉक / प्रीमियम)',
    olderVersions: 'पुराने संस्करण',
    betaRelease: 'बीटा संस्करण',
    virusFreeNotice: '100% सत्यापित और वायरस-मुक्त APK पैकेज',
    developer: 'डेवलपर',
    category: 'श्रेणी',
    version: 'संस्करण',
    size: 'आकार',
    minAndroid: 'न्यूनतम एंड्रॉइड',
    updatedDate: 'अंतिम अपडेट',
    rating: 'रेटिंग',
    downloads: 'डाउनलोड्स',
    writeReview: 'समीक्षा लिखें',
    yourName: 'आपका नाम',
    yourRating: 'रेटिंग चुनें',
    yourReviewPlaceholder: 'इस ऐप या मॉड के बारे में अपनी राय साझा करें...',
    submitReview: 'समीक्षा सबमिट करें',
    submitting: 'सबमिट हो रहा है...',
    reviewSuccess: 'आपकी समीक्षा सफलतापूर्वक जुड़ गई!',
    relatedApps: 'संबंधित ऐप्स और गेम्स',
    moreFromDev: 'इस डेवलपर से अन्य ऐप्स',
    viewInPlayStore: 'Google Play पर देखें',
    noCommentsYet: 'अभी तक कोई समीक्षा नहीं है। पहली समीक्षा आप जोड़ें!',

    // Download Modal
    preparingLink: 'आपका सुरक्षित डाउनलोड लिंक तैयार हो रहा है...',
    pleaseWait: 'कृपया कुछ सेकंड प्रतीक्षा करें',
    downloadNow: 'अब डाउनलोड करें',
    downloading: 'डाउनलोड शुरू हो रहा है...',
    downloadSuccess: 'डाउनलोड शुरू हो गया!',
    checkDownloads: 'यदि डाउनलोड स्वचालित रूप से प्रारंभ नहीं होता है, तो नीचे बटन पर दोबारा क्लिक करें।',
    safeInstallNotice: 'सुरक्षा सूचना: Google Play Protect गैर-प्ले स्टोर ऐप्स पर चेतावनी दे सकता है। इसे अनदेखा कर "Install anyway" चुनें।',
    howToInstallTitle: 'सुरक्षित इंस्टालेशन गाइड (APK/XAPK):',
    step1: '1. APK फ़ाइल डाउनलोड होने के बाद नोटिफिकेशन बार या डाउनलोड्स फ़ोल्डर खोलें।',
    step2: '2. सिस्टम सेटिंग्स में "Install Unknown Apps" (अज्ञात स्रोत) को चालू करें।',
    step3: '3. "Install Anyway" पर टैप करें और ऐप का आनंद लें!',
    faqsHeader: 'अक्सर पूछे जाने वाले सवाल (FAQs)',
    close: 'बंद करें',

    // Listing / Filter
    all: 'सभी',
    filterCategory: 'श्रेणी चुनें',
    sortBy: 'क्रमबद्ध करें',
    newest: 'नवीनतम',
    popular: 'सबसे लोकप्रिय',
    topRated: 'उच्चतम रेटेड',
    mostDownloaded: 'सर्वाधिक डाउनलोड',
    loadMore: 'और लोड करें',
    loadingMore: 'लोड हो रहा है...',
    noResultsFound: 'कोई ऐप्स या गेम्स नहीं मिले।',
    allAppsAndGames: 'सभी ऐप्स और गेम्स',

    // Footer & Static
    aboutUs: 'हमारे बारे में',
    usefulSections: 'महत्वपूर्ण अनुभाग',
    community: 'कम्युनिटी',
    dmcaNotice: 'डीएमसीए और अस्वीकरण',
    rightsReserved: 'सर्वाधिकार सुरक्षित।',
    returnHome: 'होम पर वापस जाएं',
    faqHeader: 'अक्सर पूछे जाने वाले सवाल और सहायता',
    faqSub: 'ऐप और गेम इंस्टालेशन से जुड़ी सभी समस्याओं का समाधान।',
    editorChoice: 'संपादक की पसंद',
    latest: 'नवीनतम',
    total: 'कुल',
    specifications: 'विशेष विवरण और जानकारी',
    minimumOs: 'न्यूनतम ओएस',
    securityScan: 'सुरक्षा स्कैन',
    latestNews: 'नवीनतम समाचार और ट्यूटोरियल्स',
    allNews: 'सभी समाचार',
    readArticle: 'लेख पढ़ें',
    loading: 'लोड हो रहा है...',
  },
  en: {
    // Nav
    navHome: 'Home',
    navApps: 'Apps',
    navGames: 'Games',
    navNews: 'News',
    navCategories: 'Categories',
    navCollections: 'Collections',
    navAdmin: 'Admin',
    searchPlaceholder: 'Search apps & games...',
    searchInputPrompt: 'Search by app or game title...',
    trendingSearches: 'Trending Searches',
    share: 'Share',
    linkCopied: 'Link Copied!',
    toggleTheme: 'Toggle Theme',
    toggleLang: 'Switch to हिन्दी',
    currentLangLabel: 'EN',
    communitySupport: 'Community & Support',
    telegramChannel: 'Telegram Channel',
    installGuideTitle: 'How to install APK/XAPK',
    safeBadgeNotice: '100% Safe & Verified Mod Store',
    browse: 'Browse',

    // Home
    indispensable: 'Indispensable on your phone',
    latestGames: 'Latest Games',
    latestApps: 'Latest Apps',
    mustHaveCollections: 'Must-Have Collections',
    paidForYou: 'Paid for you',
    newsAndTutorials: 'News & Tutorials',
    more: 'More',
    download: 'Download',
    free: 'Free',
    modBadge: 'MOD',
    loadingCatalogue: 'Loading AshApk catalogue...',
    viewAllArticles: 'View all guides & articles',
    unlocked: 'Unlocked',
    premium: 'Premium',
    featured: 'Featured Apps & Games',

    // App Detail
    back: 'Back',
    downloadApk: 'Download APK',
    fastDirect: 'Direct High-Speed Link',
    requestUpdate: 'Request Update',
    updateRequested: 'Request Submitted!',
    overview: 'Overview',
    changelog: 'Changelog',
    modFeatures: 'MOD Features',
    reviews: 'Reviews',
    screenshots: 'Screenshots',
    downloadOptions: 'Download Options & Versions',
    officialRelease: 'Official Release',
    moddedApk: 'Modded APK (Unlocked)',
    olderVersions: 'Older Versions',
    betaRelease: 'Beta Release',
    virusFreeNotice: '100% Working & Virus-Free APK',
    developer: 'Developer',
    category: 'Category',
    version: 'Version',
    size: 'Size',
    minAndroid: 'Min Android',
    updatedDate: 'Last Updated',
    rating: 'Rating',
    downloads: 'Downloads',
    writeReview: 'Write a Review',
    yourName: 'Your Name',
    yourRating: 'Select Rating',
    yourReviewPlaceholder: 'Share your experience with this mod...',
    submitReview: 'Submit Review',
    submitting: 'Submitting...',
    reviewSuccess: 'Review submitted successfully!',
    relatedApps: 'Related Apps & Games',
    moreFromDev: 'More from this Developer',
    viewInPlayStore: 'View in Google Play',
    noCommentsYet: 'No reviews yet. Be the first to leave one!',

    // Download Modal
    preparingLink: 'Your download link is preparing...',
    pleaseWait: 'Please wait a few seconds',
    downloadNow: 'Download APK Now',
    downloading: 'Starting Download...',
    downloadSuccess: 'Download Started!',
    checkDownloads: 'If download does not begin automatically, click the button below.',
    safeInstallNotice: 'Safety notice: Play Protect warnings are standard for APKs downloaded outside Google Play.',
    howToInstallTitle: 'How to Install APK/XAPK Safely:',
    step1: '1. Download the APK file and open it from notifications or Downloads.',
    step2: '2. Grant permission for "Install unknown apps" in system settings if prompted.',
    step3: '3. Tap "Install Anyway" and launch your modded app or game!',
    faqsHeader: 'Frequently Asked Questions',
    close: 'Close',

    // Listing / Filter
    all: 'All',
    filterCategory: 'Select Category',
    sortBy: 'Sort by',
    newest: 'Newest',
    popular: 'Most Popular',
    topRated: 'Top Rated',
    mostDownloaded: 'Most Downloaded',
    loadMore: 'Load More',
    loadingMore: 'Loading more...',
    noResultsFound: 'No apps found matching criteria.',
    allAppsAndGames: 'All Apps & Games',

    // Footer & Static
    aboutUs: 'About Us',
    usefulSections: 'Useful Sections',
    community: 'Community',
    dmcaNotice: 'DMCA & Disclaimer',
    rightsReserved: 'All rights reserved.',
    returnHome: 'Return to Home',
    faqHeader: 'Frequently Asked Questions & Modding Help',
    faqSub: 'Troubleshoot package installation and mod features.',
    editorChoice: "Editor's Choice",
    latest: 'Latest',
    total: 'Total',
    specifications: 'Specification & Info',
    minimumOs: 'MINIMUM OS',
    securityScan: 'SECURITY SCAN',
    latestNews: 'Latest News & Tutorials',
    allNews: 'All News',
    readArticle: 'Read Article',
    loading: 'Loading...',
  },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: keyof Translations) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Default to 'hi' (Hindi) as requested
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('liteapk_language');
    if (saved === 'en' || saved === 'hi') {
      return saved;
    }
    return 'hi'; // Default active language is Hindi
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('liteapk_language', lang);
  };

  const toggleLanguage = () => {
    setLanguage(language === 'hi' ? 'en' : 'hi');
  };

  const t = (key: keyof Translations): string => {
    return translations[language][key] || translations['en'][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    // Fallback if rendered outside provider
    return {
      language: 'hi',
      setLanguage: () => {},
      toggleLanguage: () => {},
      t: (key) => translations['hi'][key] || key,
    };
  }
  return context;
};
