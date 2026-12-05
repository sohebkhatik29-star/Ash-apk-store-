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

export function formatBytesDisplay(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

async function parseJsonSafe(res: Response): Promise<Record<string, any>> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      res.ok
        ? 'Unexpected response from server.'
        : `Upload failed (${res.status}): ${text.slice(0, 120) || res.statusText}`
    );
  }
}

export async function checkUploadedFileAvailable(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/check-upload?url=${encodeURIComponent(url)}`);
    if (!res.ok) return true;
    const data = await res.json();
    return data.available !== false;
  } catch {
    return true;
  }
}

export async function adminUploadFile(
  file: File,
  onProgress?: (percent: number, loadedBytes: number, totalBytes: number) => void
): Promise<{
  url: string;
  filename: string;
  originalName: string;
  size: string;
  sizeBytes: number;
}> {
  const MAX_BYTES = 3 * 1024 * 1024 * 1024; // 3 GB
  if (file.size <= 0 || file.size > MAX_BYTES) {
    throw new Error('File size must be between 1 byte and 3 GB.');
  }

  const token = localStorage.getItem('liteapk_admin_token');
  const authHeaders: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

  const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB chunks (3 GB = 384 chunks)
  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  onProgress?.(0, 0, file.size);

  const initRes = await fetch(`${API_BASE}/admin/upload/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      fileName: file.name,
      fileSize: file.size,
      totalChunks,
    }),
  });
  const initData = await parseJsonSafe(initRes);
  if (!initRes.ok || !initData.uploadId) {
    throw new Error(initData.error || 'Failed to initialize upload');
  }

  const uploadId = String(initData.uploadId);

  for (let index = 0; index < totalChunks; index++) {
    const start = index * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const slice = file.slice(start, end);

    let uploaded = false;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < 3 && !uploaded; attempt++) {
      try {
        const chunkForm = new FormData();
        chunkForm.append('chunk', slice, file.name);

        const chunkRes = await fetch(`${API_BASE}/admin/upload/chunk`, {
          method: 'POST',
          headers: {
            ...authHeaders,
            'x-upload-id': uploadId,
            'x-chunk-index': String(index),
          },
          body: chunkForm,
        });

        const chunkData = await parseJsonSafe(chunkRes);
        if (!chunkRes.ok) {
          throw new Error(chunkData.error || `Chunk ${index + 1} failed`);
        }
        uploaded = true;
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error('Chunk upload failed');
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        }
      }
    }

    if (!uploaded) {
      throw lastError || new Error(`Failed to upload chunk ${index + 1}`);
    }

    const percent = Math.min(99, Math.round((end / file.size) * 100));
    onProgress?.(percent, end, file.size);
  }

  const completeRes = await fetch(`${API_BASE}/admin/upload/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ uploadId }),
  });
  const completeData = await parseJsonSafe(completeRes);
  if (!completeRes.ok) {
    throw new Error(completeData.error || 'Failed to finalize uploaded file');
  }

  onProgress?.(100, file.size, file.size);
  return completeData as {
    url: string;
    filename: string;
    originalName: string;
    size: string;
    sizeBytes: number;
  };
}

export interface TelegramBotStatus {
  configured: boolean;
  active: boolean;
  connected?: boolean;
  username?: string;
  botUsername?: string;
  firstName?: string;
  botId?: number;
  mtprotoConfigured?: boolean;
  adminTelegramId?: string;
  message: string;
}

export async function adminGetTelegramBotStatus(): Promise<TelegramBotStatus> {
  const res = await fetch(`${API_BASE}/admin/telegram-bot/status`, {
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to get Telegram Bot status');
  return res.json();
}

export async function adminRestartTelegramBot(): Promise<TelegramBotStatus & { success: boolean }> {
  const res = await fetch(`${API_BASE}/admin/telegram-bot/restart`, {
    method: 'POST',
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to restart Telegram Bot');
  return res.json();
}

