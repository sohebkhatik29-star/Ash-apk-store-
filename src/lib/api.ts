import { AppItem, Category, Banner, AppComment, SiteSettings, DashboardStats, AdminUser } from '../types.js';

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
    keepalive: true,
  });
  if (!res.ok) throw new Error('Failed to initiate download');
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

export async function checkUploadedFileAvailable(url: string, options?: { warm?: boolean }): Promise<boolean> {
  try {
    const warmParam = options?.warm ? '&warm=1' : '';
    const res = await fetch(`${API_BASE}/check-upload?url=${encodeURIComponent(url)}${warmParam}`);
    if (!res.ok) return true;
    const data = await res.json();
    return data.available !== false;
  } catch {
    return true;
  }
}

function uploadViaXhr<T>(
  url: string,
  headers: Record<string, string>,
  body: Document | XMLHttpRequestBodyInit,
  onUploadProgress?: (loaded: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onUploadProgress?.(ev.loaded);
      }
    };
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as T);
        } else {
          reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(
          new Error(
            xhr.status >= 200 && xhr.status < 300
              ? 'Unexpected response from server.'
              : `Upload failed (${xhr.status}): ${(xhr.responseText || '').slice(0, 120)}`
          )
        );
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading.'));
    xhr.ontimeout = () => reject(new Error('Upload request timed out.'));
    xhr.send(body);
  });
}

export async function adminUploadFile(
  file: File,
  onProgress?: (percent: number, loadedBytes: number, totalBytes: number, speedBps?: number) => void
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
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const startTime = Date.now();

  const reportProgress = (loadedBytes: number) => {
    const clamped = Math.min(file.size, Math.max(0, loadedBytes));
    const percent = Math.min(99, Math.round((clamped / file.size) * 100));
    const elapsedSec = Math.max(0.15, (Date.now() - startTime) / 1000);
    onProgress?.(percent, clamped, file.size, clamped / elapsedSec);
  };

  onProgress?.(0, 0, file.size, 0);

  // Fast single-request path for files <= 4 MB (icons, banners, screenshots, small APKs)
  const DIRECT_FAST_LIMIT = 4 * 1024 * 1024;
  if (file.size <= DIRECT_FAST_LIMIT) {
    const form = new FormData();
    form.append('file', file, file.name);
    const result = await uploadViaXhr<{
      url: string;
      filename: string;
      originalName: string;
      size: string;
      sizeBytes: number;
    }>(`${API_BASE}/admin/upload`, authHeaders, form, reportProgress);
    const elapsedSec = Math.max(0.1, (Date.now() - startTime) / 1000);
    onProgress?.(100, file.size, file.size, file.size / elapsedSec);
    return result;
  }

  // Parallel raw-binary chunk upload (4 concurrent streams = 3x-5x faster)
  const CHUNK_SIZE = 4 * 1024 * 1024;
  const CONCURRENCY = 4;
  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));

  const initRes = await fetch(`${API_BASE}/admin/upload/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      fileName: file.name,
      fileSize: file.size,
      totalChunks,
      chunkSize: CHUNK_SIZE,
    }),
  });
  const initData = await parseJsonSafe(initRes);
  if (!initRes.ok || !initData.uploadId) {
    throw new Error(initData.error || 'Failed to initialize upload');
  }

  const uploadId = String(initData.uploadId);
  const chunkLoadedBytes = new Array<number>(totalChunks).fill(0);
  let lastReportAt = 0;

  const emitCombinedProgress = (force = false) => {
    const now = Date.now();
    if (!force && now - lastReportAt < 100) return;
    lastReportAt = now;
    let totalLoaded = 0;
    for (let i = 0; i < totalChunks; i++) {
      totalLoaded += chunkLoadedBytes[i];
    }
    reportProgress(totalLoaded);
  };

  let nextIndex = 0;
  const uploadWorker = async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= totalChunks) return;

      const start = index * CHUNK_SIZE;
      const end = Math.min(file.size, start + CHUNK_SIZE);
      const slice = file.slice(start, end);
      const chunkLen = end - start;

      let uploaded = false;
      let lastError: Error | null = null;

      for (let attempt = 0; attempt < 3 && !uploaded; attempt++) {
        try {
          await uploadViaXhr(
            `${API_BASE}/admin/upload/chunk`,
            {
              ...authHeaders,
              'Content-Type': 'application/octet-stream',
              'x-upload-id': uploadId,
              'x-chunk-index': String(index),
            },
            slice,
            (loadedInChunk) => {
              chunkLoadedBytes[index] = Math.min(chunkLen, loadedInChunk);
              emitCombinedProgress(false);
            }
          );
          chunkLoadedBytes[index] = chunkLen;
          emitCombinedProgress(true);
          uploaded = true;
        } catch (err: any) {
          chunkLoadedBytes[index] = 0;
          lastError = err instanceof Error ? err : new Error('Chunk upload failed');
          if (attempt < 2) {
            await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          }
        }
      }

      if (!uploaded) {
        throw lastError || new Error(`Failed to upload chunk ${index + 1}`);
      }
    }
  };

  const workerCount = Math.min(CONCURRENCY, totalChunks);
  await Promise.all(Array.from({ length: workerCount }, () => uploadWorker()));

  const completeRes = await fetch(`${API_BASE}/admin/upload/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ uploadId }),
  });
  const completeData = await parseJsonSafe(completeRes);
  if (!completeRes.ok) {
    throw new Error(completeData.error || 'Failed to finalize uploaded file');
  }

  const elapsedSec = Math.max(0.1, (Date.now() - startTime) / 1000);
  onProgress?.(100, file.size, file.size, file.size / elapsedSec);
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
  channelId?: string;
  autoPostEnabled?: boolean;
  message: string;
}

export async function adminPostAppToTelegram(
  appId: string,
  opts?: { isUpdate?: boolean }
): Promise<{ ok: boolean; mode?: string; channelId?: string; messageId?: number; error?: string }> {
  const res = await fetch(`${API_BASE}/admin/apps/${encodeURIComponent(appId)}/post-telegram`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify({ isUpdate: Boolean(opts?.isUpdate) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to post to Telegram channel');
  }
  return data;
}

export async function adminGetTelegramBotStatus(): Promise<TelegramBotStatus> {
  const res = await fetch(`${API_BASE}/admin/telegram-bot/status`, {
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to get Telegram Bot status');
  return res.json();
}

export interface CloudSyncStatus {
  status: 'idle' | 'syncing' | 'synced' | 'error';
  percent: number;
  message: string;
  updatedAt: number;
}

export async function adminGetUploadCloudStatus(filename: string): Promise<CloudSyncStatus> {
  const res = await fetch(`${API_BASE}/admin/upload/cloud-status?filename=${encodeURIComponent(filename)}`, {
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to fetch cloud sync status');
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

export interface GptConfig {
  configured: boolean;
  token: string;
  openApiUrl: string;
  siteOrigin: string;
}

export async function adminGetGptConfig(): Promise<GptConfig> {
  const res = await fetch(`${API_BASE}/admin/gpt-config`, {
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to load ChatGPT config');
  return res.json();
}

export async function adminGenerateGptToken(): Promise<{ token: string }> {
  const res = await fetch(`${API_BASE}/admin/gpt-token/generate`, {
    method: 'POST',
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to generate ChatGPT API token');
  return res.json();
}

export async function adminRevokeGptToken(): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/gpt-token`, {
    method: 'DELETE',
    headers: getAdminAuthHeader(),
  });
  if (!res.ok) throw new Error('Failed to revoke ChatGPT API token');
}

export interface AiSeoResult {
  title: string;
  developer: string;
  category: string;
  type: 'game' | 'app';
  version: string;
  minAndroid: string;
  packageName: string;
  seoTitle: string;
  seoDescription: string;
  shortDescription: string;
  description: string;
  seoTitles: string[];
  seoKeywords: string[];
  hashtags: string[];
}

export async function adminGenerateAppSeo(payload: {
  prompt?: string;
  title?: string;
  developer?: string;
  category?: string;
  type?: 'game' | 'app';
  version?: string;
  size?: string;
  minAndroid?: string;
  modFeatures?: string;
}): Promise<AiSeoResult> {
  const res = await fetch(`${API_BASE}/admin/ai-seo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeader() },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'AI SEO generation failed');
  }
  return data;
}
