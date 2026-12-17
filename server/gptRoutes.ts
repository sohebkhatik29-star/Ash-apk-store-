import { Express, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import dns from 'dns';
import fs from 'fs';
import https from 'https';
import net from 'net';
import path from 'path';
import express from 'express';
import { db } from './db.js';
import { requireAdminAuth, AuthRequest } from './auth.js';
import { saveFileToGridFS } from './fileStorage.js';
import { mirrorUploadToTelegramCloud, postAppAnnouncementToTelegramChannel } from './telegramBot.js';
import { resolveRequestOrigin } from './seo.js';
import { AppItem, DownloadLink } from '../src/types.js';

const MAX_GPT_REMOTE_FILE_BYTES = 600 * 1024 * 1024; // 600 MB (ChatGPT upload limit is 512 MB)

interface GptJobState {
  jobId: string;
  appId: string;
  appSlug: string;
  status: 'downloading' | 'syncing_cloud' | 'done' | 'error';
  message: string;
  updatedAt: string;
}

const gptJobs = new Map<string, GptJobState>();

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function buildSafeFilename(originalName: string): string {
  const ext = path.extname(originalName || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
  const cleanBase =
    path
      .basename(originalName || 'file', path.extname(originalName || ''))
      .replace(/[^a-z0-9]/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'file';
  return `${Date.now()}-${crypto.randomBytes(3).toString('hex')}-${cleanBase}${ext}`;
}

function slugify(text: string): string {
  return (
    String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `app-${Date.now()}`
  );
}

function sanitizePublicAssetUrl(raw: unknown): string {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

function isPrivateIpAddress(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('::ffff:')) {
    return isPrivateIpAddress(lower.slice(7));
  }
  if (net.isIPv6(lower)) {
    return (
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('fec0')
    );
  }
  if (!net.isIPv4(lower)) return true;
  const parts = lower.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isOpenAiFileHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'oaiusercontent.com' ||
    h.endsWith('.oaiusercontent.com') ||
    h === 'openai.com' ||
    h.endsWith('.openai.com') ||
    h.endsWith('.blob.core.windows.net')
  );
}

async function assertSafeDownloadUrl(rawUrl: string, requireOpenAiHost: boolean): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS file download links are allowed.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL credentials are not allowed.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local/internal hosts are not allowed.');
  }
  if (net.isIP(host) && isPrivateIpAddress(host)) {
    throw new Error('Private IP addresses are not allowed.');
  }
  if (requireOpenAiHost && !isOpenAiFileHost(host)) {
    throw new Error(`Untrusted ChatGPT file host: ${host}`);
  }
  const resolved = await dns.promises.lookup(host, { all: true });
  if (!resolved.length || resolved.some((entry) => isPrivateIpAddress(entry.address))) {
    throw new Error('Resolved IP address is not publicly routable.');
  }
  return parsed;
}

async function downloadValidatedRemoteFile(
  rawUrl: string,
  destPath: string,
  uploadsDir: string,
  requireOpenAiHost: boolean
): Promise<number> {
  const normalizedDest = path.resolve(destPath);
  const normalizedBase = path.resolve(uploadsDir);
  if (!normalizedDest.startsWith(normalizedBase + path.sep)) {
    throw new Error('Invalid destination path.');
  }

  const tmpPath = `${normalizedDest}.gptpart`;

  const fetchFollow = async (targetUrl: string, redirectsLeft: number): Promise<number> => {
    const safeUrl = await assertSafeDownloadUrl(targetUrl, redirectsLeft === 3 ? requireOpenAiHost : false);

    return new Promise<number>((resolve, reject) => {
      const req = https.get(safeUrl, { timeout: 30000 }, (res) => {
        const code = res.statusCode || 0;
        if (code >= 300 && code < 400 && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            return reject(new Error('Too many redirects while downloading file.'));
          }
          const nextUrl = new URL(res.headers.location, safeUrl).href;
          fetchFollow(nextUrl, redirectsLeft - 1).then(resolve, reject);
          return;
        }
        if (code < 200 || code >= 300) {
          res.resume();
          return reject(new Error(`File download failed with HTTP ${code}`));
        }

        const headerLen = Number(res.headers['content-length'] || 0);
        if (headerLen > MAX_GPT_REMOTE_FILE_BYTES) {
          res.resume();
          return reject(new Error('File exceeds 600 MB limit.'));
        }

        let totalBytes = 0;
        const stream = fs.createWriteStream(tmpPath);
        res.on('data', (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_GPT_REMOTE_FILE_BYTES) {
            req.destroy();
            stream.destroy();
            fs.rmSync(tmpPath, { force: true });
            reject(new Error('File exceeded 600 MB safety cap during download.'));
          }
        });
        res.on('error', (err) => {
          stream.destroy();
          fs.rmSync(tmpPath, { force: true });
          reject(err);
        });
        stream.on('finish', () => {
          stream.close();
          if (totalBytes <= 0 || !fs.existsSync(tmpPath)) {
            fs.rmSync(tmpPath, { force: true });
            return reject(new Error('Downloaded file was empty.'));
          }
          fs.renameSync(tmpPath, normalizedDest);
          resolve(totalBytes);
        });
        stream.on('error', (err) => {
          fs.rmSync(tmpPath, { force: true });
          reject(err);
        });
        res.pipe(stream);
      });

      req.on('timeout', () => {
        req.destroy();
        fs.rmSync(tmpPath, { force: true });
        reject(new Error('Timed out downloading file from ChatGPT.'));
      });
      req.on('error', (err) => {
        fs.rmSync(tmpPath, { force: true });
        reject(err);
      });
    });
  };

  return fetchFollow(rawUrl, 3);
}

export function resolveGptApiToken(): string {
  const envTok = String(process.env.GPT_API_TOKEN || '').trim();
  if (envTok && !envTok.startsWith('MY_')) return envTok;
  return String(db.getData().settings.gptApiToken || '').trim();
}

function timingSafeEqualsStr(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function requireGptAuth(req: Request, res: Response, next: NextFunction) {
  const configuredToken = resolveGptApiToken();
  if (!configuredToken) {
    return res.status(401).json({
      error: 'ChatGPT API Token is not configured in Admin Panel yet.',
    });
  }
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const altHeaderToken = String(req.headers['x-gpt-token'] || '').trim();
  const provided = bearerToken || altHeaderToken;

  if (!provided || !timingSafeEqualsStr(provided, configuredToken)) {
    return res.status(401).json({ error: 'Invalid or missing ChatGPT API Token.' });
  }
  next();
}

export function buildGptOpenApiSchema(origin: string) {
  const siteName = db.getData().settings.siteName || 'AshApk';
  return {
    openapi: '3.1.0',
    info: {
      title: `${siteName} Publisher API`,
      version: '1.0.0',
      description: `Publish Android APKs, games, icons, and descriptions directly onto ${siteName}.`,
    },
    servers: [{ url: origin }],
    paths: {
      '/api/gpt/categories': {
        get: {
          operationId: 'listCategories',
          summary: 'List valid app/game categories available on the store',
          responses: {
            '200': {
              description: 'List of store categories',
            },
          },
        },
      },
      '/api/gpt/apps': {
        get: {
          operationId: 'listApps',
          summary: 'List existing apps on the store to check slugs or avoid duplicates',
          responses: {
            '200': {
              description: 'Recent apps list',
            },
          },
        },
      },
      '/api/gpt/publish-app': {
        post: {
          operationId: 'publishApp',
          summary: 'Create or update an Android app/game listing and optionally ingest uploaded APK/image files via openaiFileIdRefs',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['title', 'developer', 'category'],
                  properties: {
                    title: { type: 'string', description: 'App or game display title' },
                    developer: { type: 'string', description: 'Publisher/developer name' },
                    category: { type: 'string', description: 'Category name from listCategories' },
                    type: { type: 'string', enum: ['game', 'app'], default: 'game' },
                    version: { type: 'string', description: 'Version string e.g. v1.2.0' },
                    size: { type: 'string', description: 'Human-readable size e.g. 85 MB' },
                    minAndroid: { type: 'string', description: 'Minimum Android version e.g. Android 7.0+' },
                    packageName: { type: 'string', description: 'Android package name e.g. com.studio.game' },
                    modFeatures: { type: 'string', description: 'Comma-separated mod features if modded' },
                    shortDescription: { type: 'string', description: 'Short 1-2 line summary for cards & SEO' },
                    description: { type: 'string', description: 'Detailed description (markdown supported)' },
                    isMod: { type: 'boolean', default: true },
                    isOnline: { type: 'boolean', default: true },
                    status: { type: 'string', enum: ['published', 'draft'], default: 'published' },
                    updateExisting: { type: 'boolean', default: true },
                    downloadUrl: { type: 'string', description: 'Optional external APK/XAPK download URL if no file uploaded' },
                    iconUrl: { type: 'string', description: 'Optional HTTPS image URL for app icon' },
                    bannerUrl: { type: 'string', description: 'Optional HTTPS image URL for app banner' },
                    screenshots: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Optional list of HTTPS screenshot URLs',
                    },
                    openaiFileIdRefs: {
                      type: 'array',
                      description: 'Files uploaded by the user in ChatGPT (APK/XAPK/ZIP or icon/banner images)',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          id: { type: 'string' },
                          mime_type: { type: 'string' },
                          download_link: { type: 'string' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'App created/updated and file sync queued',
            },
          },
        },
      },
      '/api/gpt/job/{jobId}': {
        get: {
          operationId: 'getPublishStatus',
          summary: 'Check background APK download and Telegram Cloud backup progress',
          parameters: [
            {
              name: 'jobId',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Current sync status',
            },
          },
        },
      },
    },
  };
}

export function setupGptRoutes(app: Express, uploadsDir: string) {
  // Admin endpoints for managing the ChatGPT integration token
  app.get('/api/admin/gpt-config', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const token = resolveGptApiToken();
    const origin = resolveRequestOrigin(req);
    res.json({
      configured: Boolean(token),
      token,
      openApiUrl: `${origin}/api/gpt/openapi.json`,
      siteOrigin: origin,
    });
  });

  app.post('/api/admin/gpt-token/generate', requireAdminAuth, async (req: AuthRequest, res: Response) => {
    const newToken = `ashgpt_${crypto.randomBytes(24).toString('hex')}`;
    const data = db.getData();
    data.settings.gptApiToken = newToken;
    await db.saveAndSync();
    db.logActivity('GPT_TOKEN_GENERATED', 'Generated new ChatGPT Publisher API token', req.user?.username || 'admin');
    res.json({ token: newToken });
  });

  app.delete('/api/admin/gpt-token', requireAdminAuth, async (req: AuthRequest, res: Response) => {
    const data = db.getData();
    data.settings.gptApiToken = '';
    await db.saveAndSync();
    db.logActivity('GPT_TOKEN_REVOKED', 'Revoked ChatGPT Publisher API token', req.user?.username || 'admin');
    res.json({ success: true });
  });

  // Public OpenAPI schema endpoint for importing into ChatGPT Custom GPT Actions
  app.get('/api/gpt/openapi.json', (req: Request, res: Response) => {
    const origin = resolveRequestOrigin(req);
    res.json(buildGptOpenApiSchema(origin));
  });

  app.get('/api/gpt/categories', requireGptAuth, (_req: Request, res: Response) => {
    const cats = (db.getData().categories || []).map((c) => ({
      name: c.name,
      slug: c.slug,
      type: c.type,
    }));
    res.json({ categories: cats });
  });

  app.get('/api/gpt/apps', requireGptAuth, (_req: Request, res: Response) => {
    const apps = (db.getData().apps || []).slice(0, 30).map((a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      version: a.version,
      category: a.category,
      size: a.size,
      status: a.status,
    }));
    res.json({ apps });
  });

  app.get('/api/gpt/job/:jobId', requireGptAuth, (req: Request, res: Response) => {
    const job = gptJobs.get(String(req.params.jobId || ''));
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json(job);
  });

  app.post('/api/gpt/publish-app', requireGptAuth, express.json({ limit: '2mb' }), async (req: Request, res: Response) => {
    const raw = req.body || {};
    const title = String(raw.title || '').trim().slice(0, 120);
    const developer = String(raw.developer || '').trim().slice(0, 100);
    const categoryInput = String(raw.category || '').trim().slice(0, 60);

    if (!title || !developer) {
      return res.status(400).json({ error: 'title and developer are required.' });
    }

    const data = db.getData();
    const matchedCat =
      (data.categories || []).find((c) => c.name.toLowerCase() === categoryInput.toLowerCase()) ||
      data.categories?.[0];
    const category = matchedCat?.name || categoryInput || 'Arcade';
    const slug = slugify(title);
    const version = String(raw.version || 'v1.0.0').trim().slice(0, 40);
    const minAndroid = String(raw.minAndroid || 'Android 7.0+').trim().slice(0, 40);
    const modFeatures = String(raw.modFeatures || '').trim().slice(0, 500);
    const shortDescription = String(raw.shortDescription || `${title} ${version} Android APK`).trim().slice(0, 300);
    const description = String(raw.description || shortDescription).trim().slice(0, 8000);
    const isMod = raw.isMod !== undefined ? Boolean(raw.isMod) : Boolean(modFeatures);
    const isOnline = raw.isOnline !== undefined ? Boolean(raw.isOnline) : true;
    const isEditorChoice = Boolean(raw.isEditorChoice);
    const status: 'published' | 'draft' = raw.status === 'draft' ? 'draft' : 'published';
    const appType: 'game' | 'app' = raw.type === 'app' ? 'app' : 'game';

    const fileRefs: Array<{ name?: string; id?: string; mime_type?: string; download_link?: string }> =
      Array.isArray(raw.openaiFileIdRefs) ? raw.openaiFileIdRefs : [];

    const pkgExts = new Set(['.apk', '.xapk', '.apks', '.zip', '.obb']);
    const imgExts = new Set(['.png', '.jpg', '.jpeg', '.webp']);

    const pendingDownloads: Array<{
      kind: 'apk' | 'icon' | 'banner' | 'screenshot';
      url: string;
      safeFilename: string;
      destPath: string;
      originalName: string;
    }> = [];

    let iconUrl = sanitizePublicAssetUrl(raw.iconUrl);
    let bannerUrl = sanitizePublicAssetUrl(raw.bannerUrl);
    const screenshots: string[] = Array.isArray(raw.screenshots)
      ? raw.screenshots.map(sanitizePublicAssetUrl).filter(Boolean).slice(0, 12)
      : [];

    const downloadLinks: DownloadLink[] = [];
    let primaryApkIndex = -1;

    for (const ref of fileRefs) {
      const linkStr = String(ref?.download_link || '').trim();
      const origName = String(ref?.name || 'app.apk').trim();
      const mime = String(ref?.mime_type || '').toLowerCase();
      if (!linkStr) continue;

      let ext = path.extname(origName).toLowerCase();
      if (!ext && mime.includes('android')) ext = '.apk';
      if (!ext && mime.includes('png')) ext = '.png';
      if (!ext && (mime.includes('jpeg') || mime.includes('jpg'))) ext = '.jpg';
      if (!ext && mime.includes('webp')) ext = '.webp';

      if (pkgExts.has(ext) || mime.includes('android') || mime.includes('zip')) {
        const safeFilename = buildSafeFilename(origName.endsWith(ext) ? origName : `${origName}${ext || '.apk'}`);
        const destPath = path.resolve(uploadsDir, safeFilename);
        pendingDownloads.push({
          kind: 'apk',
          url: linkStr,
          safeFilename,
          destPath,
          originalName: origName,
        });
        primaryApkIndex = downloadLinks.length;
        downloadLinks.push({
          id: `dl_${Date.now()}_${downloadLinks.length + 1}`,
          title: `DOWNLOAD ${isMod ? 'MOD APK' : 'APK'} ${version}`,
          version,
          type: isMod ? 'Mod' : 'Official',
          tag: 'RECOMMENDED',
          size: String(raw.size || 'Uploading...'),
          url: `/uploads/${safeFilename}`,
          storedFilename: safeFilename,
        });
      } else if (imgExts.has(ext) || mime.startsWith('image/')) {
        const safeFilename = buildSafeFilename(origName.endsWith(ext) ? origName : `${origName}${ext || '.png'}`);
        const destPath = path.resolve(uploadsDir, safeFilename);
        const publicImgUrl = `/uploads/${safeFilename}`;
        if (!iconUrl) {
          iconUrl = publicImgUrl;
          pendingDownloads.push({ kind: 'icon', url: linkStr, safeFilename, destPath, originalName: origName });
        } else if (!bannerUrl) {
          bannerUrl = publicImgUrl;
          pendingDownloads.push({ kind: 'banner', url: linkStr, safeFilename, destPath, originalName: origName });
        } else if (screenshots.length < 10) {
          screenshots.push(publicImgUrl);
          pendingDownloads.push({ kind: 'screenshot', url: linkStr, safeFilename, destPath, originalName: origName });
        }
      }
    }

    const externalDownload = sanitizePublicAssetUrl(raw.downloadUrl);
    if (downloadLinks.length === 0 && externalDownload) {
      downloadLinks.push({
        id: `dl_${Date.now()}_1`,
        title: `DOWNLOAD ${isMod ? 'MOD APK' : 'APK'} ${version}`,
        version,
        type: isMod ? 'Mod' : 'Official',
        tag: 'RECOMMENDED',
        size: String(raw.size || '50 MB'),
        url: externalDownload,
      });
    }

    const updateExisting = raw.updateExisting !== false;
    const existingIndex = updateExisting ? data.apps.findIndex((a) => a.slug === slug) : -1;
    const nowIso = new Date().toISOString();

    const seoTitle = typeof raw.seoTitle === 'string' ? raw.seoTitle.trim().slice(0, 120) : undefined;
    const seoDescription = typeof raw.seoDescription === 'string' ? raw.seoDescription.trim().slice(0, 180) : undefined;
    const seoTitles = Array.isArray(raw.seoTitles)
      ? raw.seoTitles.map((s: any) => String(s || '').trim()).filter(Boolean).slice(0, 80)
      : undefined;
    const seoKeywords = Array.isArray(raw.seoKeywords)
      ? raw.seoKeywords.map((s: any) => String(s || '').trim()).filter(Boolean).slice(0, 50)
      : undefined;
    const hashtags = Array.isArray(raw.hashtags)
      ? raw.hashtags.map((s: any) => String(s || '').trim()).filter(Boolean).slice(0, 40)
      : undefined;

    let savedApp: AppItem;
    if (existingIndex !== -1) {
      const prev = data.apps[existingIndex];
      savedApp = {
        ...prev,
        title,
        developer,
        category,
        type: appType,
        version,
        size: String(raw.size || prev.size || '50 MB'),
        minAndroid,
        packageName: String(raw.packageName || prev.packageName || `com.${slug.replace(/-/g, '.')}`).slice(0, 120),
        isMod,
        isOnline,
        isEditorChoice,
        modFeatures,
        icon: iconUrl || prev.icon,
        banner: bannerUrl || prev.banner || iconUrl || prev.icon,
        screenshots: screenshots.length > 0 ? screenshots : prev.screenshots,
        shortDescription,
        description,
        downloadLinks: downloadLinks.length > 0 ? downloadLinks : prev.downloadLinks,
        status,
        seoTitle: seoTitle || prev.seoTitle,
        seoDescription: seoDescription || prev.seoDescription,
        seoTitles: seoTitles?.length ? seoTitles : prev.seoTitles,
        seoKeywords: seoKeywords?.length ? seoKeywords : prev.seoKeywords,
        hashtags: hashtags?.length ? hashtags : prev.hashtags,
        updatedAt: nowIso,
      };
      data.apps[existingIndex] = savedApp;
    } else {
      savedApp = {
        id: `app_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        title,
        slug,
        developer,
        category,
        type: appType,
        version,
        size: String(raw.size || '50 MB'),
        minAndroid,
        packageName: String(raw.packageName || `com.${slug.replace(/-/g, '.')}`).slice(0, 120),
        rating: 4.8,
        totalRatings: 1,
        views: 0,
        downloads: 0,
        isEditorChoice,
        isMod,
        isOnline,
        isPaidFree: Boolean(raw.isPaidFree),
        modFeatures,
        icon: iconUrl,
        banner: bannerUrl || iconUrl,
        screenshots,
        shortDescription,
        description,
        changelog: Array.isArray(raw.changelog) && raw.changelog.length ? raw.changelog.map(String) : [`Added ${version}`],
        downloadLinks,
        status,
        featured: true,
        seoTitle,
        seoDescription,
        seoTitles,
        seoKeywords,
        hashtags,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      data.apps.unshift(savedApp);
    }

    db.save();
    db.logActivity('CHATGPT_PUBLISH', `Published via ChatGPT: ${savedApp.title} (${savedApp.version})`, 'chatgpt');

    const origin = resolveRequestOrigin(req);
    const appPageUrl = `${origin}/app/${encodeURIComponent(savedApp.slug)}`;
    const isUpdate = existingIndex !== -1;

    if (pendingDownloads.length === 0) {
      if (savedApp.status === 'published') {
        void postAppAnnouncementToTelegramChannel(savedApp, { origin, isUpdate }).catch((err) => {
          console.warn('[AshApk] Auto Telegram channel post (GPT) failed:', err?.message || err);
        });
      }
      return res.status(201).json({
        success: true,
        appId: savedApp.id,
        slug: savedApp.slug,
        title: savedApp.title,
        pageUrl: appPageUrl,
        message: 'App published immediately to the website.',
      });
    }

    const jobId = `gptjob_${crypto.randomUUID()}`;
    gptJobs.set(jobId, {
      jobId,
      appId: savedApp.id,
      appSlug: savedApp.slug,
      status: 'downloading',
      message: `Downloading ${pendingDownloads.length} attached file(s) from ChatGPT...`,
      updatedAt: new Date().toISOString(),
    });

    // Download & mirror to Telegram Cloud in background so ChatGPT never hits its 45s action timeout
    void (async () => {
      try {
        for (const item of pendingDownloads) {
          const bytes = await downloadValidatedRemoteFile(item.url, item.destPath, uploadsDir, true);
          const sizeStr = formatBytes(bytes);

          if (item.kind === 'apk') {
            const targetApp = db.getData().apps.find((a) => a.id === savedApp.id);
            if (targetApp) {
              targetApp.size = sizeStr;
              if (primaryApkIndex >= 0 && targetApp.downloadLinks[primaryApkIndex]) {
                targetApp.downloadLinks[primaryApkIndex].size = sizeStr;
              }
              db.save({ skipRemoteBackup: true });
            }
          }

          void saveFileToGridFS(item.destPath, item.safeFilename);

          gptJobs.set(jobId, {
            jobId,
            appId: savedApp.id,
            appSlug: savedApp.slug,
            status: 'syncing_cloud',
            message: `Saved ${item.originalName} (${sizeStr}), backing up to Telegram Cloud...`,
            updatedAt: new Date().toISOString(),
          });

          await mirrorUploadToTelegramCloud(item.destPath, item.safeFilename, `🤖 ChatGPT: ${item.originalName}`);
        }

        await db.saveAndSync();
        const latestApp = db.getData().apps.find((a) => a.id === savedApp.id) || savedApp;
        if (latestApp.status === 'published') {
          await postAppAnnouncementToTelegramChannel(latestApp, { origin, isUpdate }).catch((err) => {
            console.warn('[AshApk] Auto Telegram channel post (GPT bg) failed:', err?.message || err);
          });
        }
        gptJobs.set(jobId, {
          jobId,
          appId: savedApp.id,
          appSlug: savedApp.slug,
          status: 'done',
          message: 'All files downloaded, backed up to Telegram Cloud, and announced to channel.',
          updatedAt: new Date().toISOString(),
        });
      } catch (err: any) {
        gptJobs.set(jobId, {
          jobId,
          appId: savedApp.id,
          appSlug: savedApp.slug,
          status: 'error',
          message: err?.message || 'Failed to ingest file from ChatGPT download link.',
          updatedAt: new Date().toISOString(),
        });
      }
    })();

    return res.status(201).json({
      success: true,
      jobId,
      appId: savedApp.id,
      slug: savedApp.slug,
      title: savedApp.title,
      pageUrl: appPageUrl,
      statusCheckUrl: `${origin}/api/gpt/job/${jobId}`,
      message: `App created and ${pendingDownloads.length} file(s) queued for instant background ingest + Telegram Cloud backup.`,
    });
  });
}
