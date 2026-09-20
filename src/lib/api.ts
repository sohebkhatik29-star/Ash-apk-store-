import { AppItem, Category, Banner, NewsArticle, AppComment, SiteSettings, DashboardStats, AdminUser } from '../types.js';

export const API_BASE = '/api';

export async function fetchSettings(): Promise<SiteSettings> {
  const res = await fetch(`${API_BASE}/settings`);
  if (!res.ok) throw new Error('Failed to load settings');
  return res.json();
}

export async function fetchBanners(): Promise<Banner[]> {
  const res = await fetch(`${API_BASE}/banners`);
  if (!res.ok) throw new Error('Failed to load banners');
  return res.json();
}

export async function fetchCategories(): Promise<(Category & { appCount: number })[]> {
  const res = await fetch(`${API_BASE}/categories`);
  if (!res.ok) throw new Error('Failed to load categories');
  return res.json();
}

export interface FetchAppsParams {
  type?: 'game' | 'app' | 'all' | string;
  category?: string;
  tag?: string;
  search?: string;
  sort?: 'newest' | 'popular' | 'rating' | 'views';
  page?: number;
  limit?: number;
}

export interface AppsResponse {
  items: AppItem[];
  total: number;
  page: number;
  totalPages: number;
  hasMore: boolean;
}

export async function fetchApps(params: FetchAppsParams = {}): Promise<AppsResponse> {
  const searchParams = new URLSearchParams();
  if (params.type) searchParams.set('type', params.type);
  if (params.category) searchParams.set('category', params.category);
  if (params.tag) searchParams.set('tag', params.tag);
  if (params.search) searchParams.set('search', params.search);
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());

  const res = await fetch(`${API_BASE}/apps?${searchParams.toString()}`);
  if (!res.ok) throw new Error('Failed to load apps');
  return res.json();
}

export async function fetchAppDetail(slug: string): Promise<{ app: AppItem; relatedApps: AppItem[]; moreFromDev: AppItem[] }> {
  const res = await fetch(`${API_BASE}/apps/${encodeURIComponent(slug)}`);
  if (!res.ok) throw new Error('Failed to load app detail');
  return res.json();
}

export async function triggerDownload(slug: string, linkId: string): Promise<{
  success: boolean;
  title: string;
  version: string;
  size: string;
  downloadUrl: string;
  directFileName: string;
  note: string;
}> {
  const res = await fetch(`${API_BASE}/apps/${encodeURIComponent(slug)}/download/${encodeURIComponent(linkId)}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Failed to initiate download');
  return res.json();
}

export async function fetchNews(): Promise<NewsArticle[]> {
  const res = await fetch(`${API_BASE}/news`);
  if (!res.ok) throw new Error('Failed to load news');
  return res.json();
}

export async function fetchNewsArticle(slug: string): Promise<NewsArticle> {
  const res = await fetch(`${API_BASE}/news/${encodeURIComponent(slug)}`);
  if (!res.ok) throw new Error('Failed to load article');
  return res.json();
}

export async function fetchComments(appId: string): Promise<AppComment[]> {
  const res = await fetch(`${API_BASE}/comments/${encodeURIComponent(appId)}`);
  if (!res.ok) throw new Error('Failed to load comments');
  return res.json();
}

export async function submitComment(appId: string, authorName: string, rating: number, content: string): Promise<AppComment> {
  const res = await fetch(`${API_BASE}/comments/${encodeURIComponent(appId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ authorName, rating, content }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to submit review');
  }
  return res.json();
}

// ---------------- ADMIN API ----------------

function getAdminAuthHeader(): HeadersInit {
  const token = localStorage.getItem('liteapk_admin_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function adminLogin(username: string, password: string): Promise<{ token: string; user: AdminUser }> {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Invalid credentials');
  }
  localStorage.setItem('liteapk_admin_token', data.token);
  return data;
}

export async function adminGetMe(): Promise<AdminUser> {
  const res = await fetch(`${API_BASE}/admin/me`, {
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Unauthorized');
  return res.json();
}

export async function adminGetStats(): Promise<DashboardStats> {
  const res = await fetch(`${API_BASE}/admin/stats`, {
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to fetch admin stats');
  return res.json();
}

export async function adminGetApps(): Promise<AppItem[]> {
  const res = await fetch(`${API_BASE}/admin/apps`, {
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to fetch admin apps');
  return res.json();
}

export async function adminCreateApp(appData: Partial<AppItem>): Promise<AppItem> {
  const res = await fetch(`${API_BASE}/admin/apps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(appData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create app');
  return data;
}

export async function adminUpdateApp(id: string, appData: Partial<AppItem>): Promise<AppItem> {
  const res = await fetch(`${API_BASE}/admin/apps/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(appData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update app');
  return data;
}

export async function adminDeleteApp(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/apps/${id}`, {
    method: 'DELETE',
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to delete app');
}

export async function adminCreateCategory(catData: Partial<Category>): Promise<Category> {
  const res = await fetch(`${API_BASE}/admin/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(catData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create category');
  return data;
}

export async function adminUpdateCategory(id: string, catData: Partial<Category>): Promise<Category> {
  const res = await fetch(`${API_BASE}/admin/categories/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(catData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update category');
  return data;
}

export async function adminDeleteCategory(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/categories/${id}`, {
    method: 'DELETE',
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to delete category');
}

export async function adminCreateBanner(bannerData: Partial<Banner>): Promise<Banner> {
  const res = await fetch(`${API_BASE}/admin/banners`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(bannerData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create banner');
  return data;
}

export async function adminUpdateBanner(id: string, bannerData: Partial<Banner>): Promise<Banner> {
  const res = await fetch(`${API_BASE}/admin/banners/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(bannerData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update banner');
  return data;
}

export async function adminDeleteBanner(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/banners/${id}`, {
    method: 'DELETE',
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to delete banner');
}

export async function adminUpdateSettings(settingsData: Partial<SiteSettings>): Promise<SiteSettings> {
  const res = await fetch(`${API_BASE}/admin/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(settingsData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update settings');
  return data;
}

export async function adminUpdateProfile(profileData: { email?: string; currentPassword?: string; newPassword?: string }): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(profileData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update profile');
}

export async function adminUploadFile(file: File): Promise<{
  url: string;
  filename: string;
  originalName: string;
  size: string;
  sizeBytes: number;
}> {
  const formData = new FormData();
  formData.append('file', file);

  const token = localStorage.getItem('liteapk_admin_token');
  const res = await fetch(`${API_BASE}/admin/upload`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to upload file');
  return data;
}

export interface TelegramBotStatus {
  configured: boolean;
  active: boolean;
  username?: string;
  firstName?: string;
  botId?: number;
  message: string;
}

export async function adminGetTelegramBotStatus(): Promise<TelegramBotStatus> {
  const res = await fetch(`${API_BASE}/admin/telegram-bot/status`, {
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to get Telegram Bot status');
  return res.json();
}

export async function adminRestartTelegramBot(): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/admin/telegram-bot/restart`, {
    method: 'POST',
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to restart Telegram Bot');
  return res.json();
}

