export type AppType = 'game' | 'app';

export interface DownloadLink {
  id: string;
  title: string;
  version: string;
  type: 'Official' | 'Beta' | 'Mod' | 'Full';
  tag?: string;
  size: string;
  url: string;
  note?: string;
  storedFilename?: string;
  telegramFileId?: string;
  telegramChatId?: number | string;
  telegramMessageId?: number;
}

export interface AppItem {
  id: string;
  title: string;
  slug: string;
  developer: string;
  category: string;
  type: AppType;
  version: string;
  size: string;
  minAndroid: string;
  packageName: string;
  rating: number;
  totalRatings: number;
  views: number;
  downloads: number;
  isEditorChoice: boolean;
  isMod: boolean;
  isOnline: boolean;
  isPaidFree?: boolean;
  modFeatures?: string;
  icon: string;
  banner: string;
  screenshots: string[];
  shortDescription: string;
  description: string;
  changelog: string[];
  downloadLinks: DownloadLink[];
  status: 'published' | 'draft';
  featured: boolean;
  badgeText?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoTitles?: string[];
  seoKeywords?: string[];
  hashtags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  type: 'app' | 'game' | 'both';
  icon: string;
  description?: string;
  order: number;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  appSlug?: string;
  bgGradient: string;
  image: string;
  badge: string;
  active: boolean;
  order: number;
}

export interface NewsArticle {
  id: string;
  title: string;
  slug: string;
  category: 'News' | 'Tutorial' | 'Review';
  summary: string;
  content: string;
  image: string;
  author: string;
  readTime: string;
  views: number;
  publishedAt: string;
}

export interface AppComment {
  id: string;
  appId: string;
  authorName: string;
  rating: number;
  content: string;
  createdAt: string;
  likes: number;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  description: string;
  logoText: string;
  telegramUrl: string;
  telegramBotToken?: string;
  telegramAdminChatId?: string;
  telegramApiId?: string;
  telegramApiHash?: string;
  telegramMtprotoSession?: string;
  gofileToken?: string;
  telegramStorageChannelId?: string;
  telegramChannelId?: string;
  telegramAutoPost?: boolean;
  gptApiToken?: string;
  contactEmail: string;
  downloadTimerSeconds: number;
  noticeText: string;
  showNotice: boolean;
  allowComments: boolean;
  /** Master switch for ads */
  adsEnabled?: boolean;
  /** Banner under header / top of home (320x50, 728x90, responsive) */
  adHeaderHtml?: string;
  /** In-content banner between sections */
  adInContentHtml?: string;
  /** Above download options on app detail */
  adDownloadHtml?: string;
  /** Footer / bottom sticky optional */
  adFooterHtml?: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  details: string;
  adminUser: string;
  timestamp: string;
}

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: 'superadmin' | 'editor';
  createdAt: string;
}

export interface DashboardStats {
  totalApps: number;
  totalGames: number;
  totalDownloads: number;
  totalViews: number;
  totalCategories: number;
  totalNews: number;
  totalComments: number;
  recentUploads: AppItem[];
  recentLogs: ActivityLog[];
}
