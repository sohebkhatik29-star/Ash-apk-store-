import React, { createContext, useContext, useState } from 'react';

export type Language = 'hi' | 'en';

export interface Translations {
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

const en: Translations = {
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
  toggleLang: 'English',
  currentLangLabel: 'EN',
  communitySupport: 'Community & Support',
  telegramChannel: 'Telegram Channel',
  installGuideTitle: 'How to install APK/XAPK',
  safeBadgeNotice: '100% Safe & Verified Mod Store',
  browse: 'Browse',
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
};

const translations: Record<Language, Translations> = {
  en,
  hi: en, // English only — Hindi maps to English
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: keyof Translations) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Force English only
  const [language] = useState<Language>('en');

  const setLanguage = (_lang: Language) => {
    // no-op — English only
    localStorage.setItem('liteapk_language', 'en');
  };

  const toggleLanguage = () => {
    // no-op
  };

  const t = (key: keyof Translations): string => {
    return translations.en[key] || key;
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
    return {
      language: 'en',
      setLanguage: () => {},
      toggleLanguage: () => {},
      t: (key) => translations.en[key] || key,
    };
  }
  return context;
};
