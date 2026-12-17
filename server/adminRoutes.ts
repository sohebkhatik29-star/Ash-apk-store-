import { Request, Response, Express, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import express from 'express';
import multer from 'multer';
import { db } from './db.js';
import { requireAdminAuth, AuthRequest, hashPassword } from './auth.js';
import { AppItem, Category, Banner, SiteSettings } from '../src/types.js';
import {
  initTelegramBot,
  getTelegramBotStatusInfo,
  mirrorUploadToTelegramCloud,
  getCloudSyncStatus,
  postAppAnnouncementToTelegramChannel,
  normalizeTelegramChannelTarget,
} from './telegramBot.js';
import { saveFileToGridFS } from './fileStorage.js';
import { generateAppSeoWithGemini } from './aiSeo.js';
import { resolveRequestOrigin } from './seo.js';

function mirrorUploadToTelegramBg(filePath: string, filename: string, originalName?: string) {
  const caption = originalName ? `☁️ ${originalName}` : undefined;
  void mirrorUploadToTelegramCloud(filePath, filename, caption);
}

function enrichDownloadLinksWithTelegramMeta(rawLinks: any): any[] {
  if (!Array.isArray(rawLinks)) return [];
  return rawLinks.map((link: any) => {
    if (!link || typeof link !== 'object') return link;
    const rawUrl = String(link.url || '').trim();
    const cleanedUrl = rawUrl.split('?')[0];
    const isLocalUpload = cleanedUrl.startsWith('/uploads/') || cleanedUrl.startsWith('uploads/');
    const storedFilename = link.storedFilename || (isLocalUpload ? path.basename(cleanedUrl) : '');
    if (!storedFilename) return link;

    const tgMeta = db.getTelegramFile(storedFilename);
    return {
      ...link,
      storedFilename,
      ...(tgMeta?.fileId && !link.telegramFileId ? { telegramFileId: tgMeta.fileId } : {}),
      ...(tgMeta?.chatId !== undefined && link.telegramChatId === undefined
        ? { telegramChatId: tgMeta.chatId }
        : {}),
      ...(tgMeta?.messageId !== undefined && link.telegramMessageId === undefined
        ? { telegramMessageId: tgMeta.messageId }
        : {}),
    };
  });
}

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024 * 1024; // 3 GB
const MAX_CHUNK_BYTES = 10 * 1024 * 1024; // 10 MB per chunk

interface UploadSession {
  uploadId: string;
  originalName: string;
  safeFilename: string;
  expectedSize: number;
  chunkSize: number;
  totalChunks: number;
  receivedIndices: Set<number>;
  receivedBytes: number;
  tmpPath: string;
  createdAt: number;
}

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
  return `${Date.now()}-${cleanBase}${ext}`;
}

function moveFileSafe(srcPath: string, destPath: string) {
  try {
    fs.renameSync(srcPath, destPath);
  } catch {
    fs.copyFileSync(srcPath, destPath);
    fs.unlinkSync(srcPath);
  }
}

function cleanScreenshotList(raw: any): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((s: any) => String(s || '').trim())
    .filter((s: string) => s.startsWith('http') || s.startsWith('/'));
}

function normalizeSeoList(raw: unknown, splitRegex: RegExp, maxItems: number): string[] {
  const arr = Array.isArray(raw)
    ? raw.map((x) => String(x || '').trim())
    : typeof raw === 'string'
      ? raw.split(splitRegex).map((x) => x.trim())
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    if (!item) continue;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function setupAdminRoutes(app: Express, uploadsDir: string) {
  const uploadsTmpDir = path.join(uploadsDir, '.tmp');
  if (!fs.existsSync(uploadsTmpDir)) {
    fs.mkdirSync(uploadsTmpDir, { recursive: true });
  }
  // Clean abandoned temp chunks on server startup
  try {
    for (const entry of fs.readdirSync(uploadsTmpDir)) {
      fs.rmSync(path.join(uploadsTmpDir, entry), { force: true });
    }
  } catch {
    // ignore cleanup errors
  }

  const uploadSessions = new Map<string, UploadSession>();

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      cb(null, buildSafeFilename(file.originalname));
    },
  });
  const upload = multer({ storage, limits: { fileSize: MAX_UPLOAD_BYTES } });
  const chunkUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_CHUNK_BYTES, files: 1 },
  });

  app.put('/api/admin/profile', requireAdminAuth, async (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const user = data.adminUsers.find((u: any) => u.id === req.user?.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const { username, email, newPassword } = req.body || {};
    if (username) user.username = String(username).trim();
    if (email) user.email = String(email).trim();
    if (newPassword && String(newPassword).length >= 6) user.passwordHash = hashPassword(String(newPassword));
    await db.saveAndSync();
    res.json({ id: user.id, username: user.username, email: user.email, role: user.role });
  });

  app.post('/api/admin/apps', requireAdminAuth, async (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const raw = req.body;
    if (!raw.title || !raw.developer || !raw.category) {
      return res.status(400).json({ error: 'Title, developer, and category are required' });
    }
    const slug = (raw.slug || raw.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const screenshots = cleanScreenshotList(raw.screenshots);

    let seoTitle = typeof raw.seoTitle === 'string' ? raw.seoTitle.trim().slice(0, 120) : '';
    let seoDescription = typeof raw.seoDescription === 'string' ? raw.seoDescription.trim().slice(0, 180) : '';
    let seoTitles = normalizeSeoList(raw.seoTitles, /\r?\n/, 100);
    let seoKeywords = normalizeSeoList(raw.seoKeywords, /[,\r\n]+/, 60);
    let hashtags = normalizeSeoList(raw.hashtags, /[\s,\r\n]+/, 40).map((t) =>
      t.startsWith('#') ? t : `#${t.replace(/^#+/, '')}`
    );
    let shortDescription = String(raw.shortDescription || '').trim();
    let description = String(raw.description || '').trim();

    const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (
      geminiKey &&
      !geminiKey.startsWith('MY_') &&
      (!seoTitle || seoTitles.length === 0)
    ) {
      try {
        const aiSeo = await generateAppSeoWithGemini({
          prompt: `${raw.title} ${raw.isMod ? 'mod apk' : 'apk'} download for android`,
          title: String(raw.title).trim(),
          developer: String(raw.developer).trim(),
          category: String(raw.category).trim(),
          type: raw.type === 'app' ? 'app' : 'game',
          version: String(raw.version || 'v1.0.0').trim(),
          size: String(raw.size || '50 MB').trim(),
          minAndroid: String(raw.minAndroid || 'Android 7.0+').trim(),
          modFeatures: String(raw.modFeatures || '').trim(),
          categoriesList: (data.categories || []).map((c) => c.name),
          siteName: data.settings.siteName || 'AshApk',
        });
        if (!seoTitle) seoTitle = aiSeo.seoTitle;
        if (!seoDescription) seoDescription = aiSeo.seoDescription;
        if (seoTitles.length === 0) seoTitles = aiSeo.seoTitles;
        if (seoKeywords.length === 0) seoKeywords = aiSeo.seoKeywords;
        if (hashtags.length === 0) hashtags = aiSeo.hashtags;
        if (!shortDescription || shortDescription === raw.title.trim()) {
          shortDescription = aiSeo.shortDescription;
        }
        if (!description || description === raw.title.trim()) {
          description = aiSeo.description;
        }
      } catch (err: any) {
        console.warn('[AshApk] Auto AI SEO during create-app skipped:', err?.message || err);
      }
    }

    const newApp: AppItem = {
      id: `app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: raw.title.trim(),
      slug,
      developer: raw.developer.trim(),
      category: raw.category,
      type: raw.type === 'app' ? 'app' : 'game',
      version: raw.version || 'v1.0.0',
      size: raw.size || '50 MB',
      minAndroid: raw.minAndroid || 'Android 6.0+',
      packageName: raw.packageName || `com.${raw.developer.toLowerCase().replace(/[^a-z0-9]/g, '')}.${slug.replace(/[^a-z0-9]/g, '')}`,
      rating: Number(raw.rating) || 4.5,
      totalRatings: Number(raw.totalRatings) || 0,
      views: Number(raw.views) || 0,
      downloads: Number(raw.downloads) || 0,
      isEditorChoice: Boolean(raw.isEditorChoice),
      isMod: Boolean(raw.isMod),
      isOnline: Boolean(raw.isOnline),
      isPaidFree: Boolean(raw.isPaidFree),
      badgeText: raw.badgeText || '',
      modFeatures: raw.modFeatures || '',
      icon: raw.icon || '',
      banner: raw.banner || '',
      screenshots,
      shortDescription: shortDescription || raw.title,
      description: description || shortDescription || raw.title,
      changelog: Array.isArray(raw.changelog) ? raw.changelog : ['Initial release'],
      downloadLinks: enrichDownloadLinksWithTelegramMeta(raw.downloadLinks),
      status: raw.status === 'draft' ? 'draft' : 'published',
      featured: Boolean(raw.featured),
      seoTitle: seoTitle || undefined,
      seoDescription: seoDescription || undefined,
      seoTitles,
      seoKeywords,
      hashtags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    data.apps.unshift(newApp);
    db.save();
    db.logActivity('CREATE_APP', `Created app: ${newApp.title}`, req.user?.username || 'admin');
    let telegramPost: Record<string, any> | undefined;
    if (newApp.status === 'published') {
      const origin = resolveRequestOrigin(req);
      telegramPost = await Promise.race([
        postAppAnnouncementToTelegramChannel(newApp, { origin, isUpdate: false }).catch((err: any) => ({
          ok: false,
          error: err?.message || 'Telegram post failed',
        })),
        new Promise<{ ok: false; skipped: true; error: string }>((resolve) =>
          setTimeout(() => resolve({ ok: false, skipped: true, error: 'Posting in background...' }), 6500)
        ),
      ]);
    }
    res.status(201).json(telegramPost ? { ...newApp, _telegramPost: telegramPost } : newApp);
  });

  app.post('/api/admin/ai-seo', requireAdminAuth, express.json(), async (req: AuthRequest, res: Response) => {
    try {
      const raw = req.body || {};
      const prompt = String(raw.prompt || '').trim();
      const title = String(raw.title || '').trim();
      if (!prompt && !title) {
        return res.status(400).json({ error: 'Enter an App Title or AI Search Prompt first.' });
      }
      const data = db.getData();
      const result = await generateAppSeoWithGemini({
        prompt,
        title,
        developer: String(raw.developer || '').trim(),
        category: String(raw.category || '').trim(),
        type: raw.type === 'app' ? 'app' : raw.type === 'game' ? 'game' : undefined,
        version: String(raw.version || '').trim(),
        size: String(raw.size || '').trim(),
        minAndroid: String(raw.minAndroid || '').trim(),
        modFeatures: String(raw.modFeatures || '').trim(),
        categoriesList: (data.categories || []).map((c) => c.name),
        siteName: data.settings.siteName || 'AshApk',
      });
      res.json(result);
    } catch (err: any) {
      const msg = err?.message || 'Gemini AI SEO generation failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 400 : 502;
      res.status(status).json({ error: msg });
    }
  });

  app.put('/api/admin/apps/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const index = data.apps.findIndex((a: any) => a.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'App not found' });
    const existing = data.apps[index];
    const raw = req.body;
    const screenshots = Array.isArray(raw.screenshots)
      ? cleanScreenshotList(raw.screenshots)
      : (existing.screenshots || []);
    const updated: AppItem = {
      ...existing,
      ...raw,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
      downloads: raw.downloads !== undefined ? Number(raw.downloads) : existing.downloads,
      views: raw.views !== undefined ? Number(raw.views) : existing.views,
      rating: raw.rating !== undefined ? Number(raw.rating) : existing.rating,
      totalRatings: raw.totalRatings !== undefined ? Number(raw.totalRatings) : existing.totalRatings,
      seoTitle: raw.seoTitle !== undefined ? String(raw.seoTitle || '').trim().slice(0, 120) : existing.seoTitle,
      seoDescription: raw.seoDescription !== undefined ? String(raw.seoDescription || '').trim().slice(0, 180) : existing.seoDescription,
      seoTitles: raw.seoTitles !== undefined ? normalizeSeoList(raw.seoTitles, /\r?\n/, 100) : existing.seoTitles,
      seoKeywords: raw.seoKeywords !== undefined ? normalizeSeoList(raw.seoKeywords, /[,\r\n]+/, 60) : existing.seoKeywords,
      hashtags: raw.hashtags !== undefined
        ? normalizeSeoList(raw.hashtags, /[\s,\r\n]+/, 40).map((t) => (t.startsWith('#') ? t : `#${t.replace(/^#+/, '')}`))
        : existing.hashtags,
      screenshots,
      downloadLinks: enrichDownloadLinksWithTelegramMeta(
        Array.isArray(raw.downloadLinks) ? raw.downloadLinks : existing.downloadLinks
      ),
    };
    data.apps[index] = updated;
    db.save();
    db.logActivity('UPDATE_APP', `Updated app: ${updated.title}`, req.user?.username || 'admin');
    const publishedNow = existing.status !== 'published' && updated.status === 'published';
    const explicitChannelPost = Boolean(raw.postToChannel);
    let telegramPost: Record<string, any> | undefined;
    if (updated.status === 'published' && (publishedNow || explicitChannelPost)) {
      const origin = resolveRequestOrigin(req);
      telegramPost = await Promise.race([
        postAppAnnouncementToTelegramChannel(updated, {
          origin,
          isUpdate: !publishedNow,
          force: explicitChannelPost,
        }).catch((err: any) => ({
          ok: false,
          error: err?.message || 'Telegram post failed',
        })),
        new Promise<{ ok: false; skipped: true; error: string }>((resolve) =>
          setTimeout(() => resolve({ ok: false, skipped: true, error: 'Posting in background...' }), 6500)
        ),
      ]);
    }
    res.json(telegramPost ? { ...updated, _telegramPost: telegramPost } : updated);
  });

  app.post('/api/admin/apps/:id/post-telegram', requireAdminAuth, express.json(), async (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const targetApp = data.apps.find((a: any) => a.id === req.params.id);
    if (!targetApp) return res.status(404).json({ error: 'App not found' });
    const origin = resolveRequestOrigin(req);
    const result = await postAppAnnouncementToTelegramChannel(targetApp, {
      origin,
      isUpdate: Boolean(req.body?.isUpdate),
      force: true,
    });
    if (!result.ok) {
      return res.status(400).json({ error: result.error || 'Failed to post to Telegram channel', ...result });
    }
    res.json(result);
  });

  app.delete('/api/admin/apps/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const index = data.apps.findIndex((a: any) => a.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'App not found' });
    const removed = data.apps.splice(index, 1)[0];
    db.save();
    db.logActivity('DELETE_APP', `Deleted app: ${removed.title}`, req.user?.username || 'admin');
    res.json({ success: true, deleted: removed.id });
  });

  app.get('/api/admin/categories', requireAdminAuth, (_req: AuthRequest, res: Response) => {
    res.json(db.getData().categories);
  });

  app.post('/api/admin/categories', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const raw = req.body;
    if (!raw.name) return res.status(400).json({ error: 'Name required' });
    const cat: Category = {
      id: `cat_${Date.now()}`,
      name: raw.name.trim(),
      slug: (raw.slug || raw.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      type: raw.type || 'both',
      icon: raw.icon || '📱',
      description: raw.description || '',
      order: Number(raw.order) || data.categories.length + 1,
    };
    data.categories.push(cat);
    db.save();
    res.status(201).json(cat);
  });

  app.put('/api/admin/categories/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const index = data.categories.findIndex((c: any) => c.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Category not found' });
    data.categories[index] = { ...data.categories[index], ...req.body, id: data.categories[index].id };
    db.save();
    res.json(data.categories[index]);
  });

  app.delete('/api/admin/categories/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const index = data.categories.findIndex((c: any) => c.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Category not found' });
    data.categories.splice(index, 1);
    db.save();
    res.json({ success: true });
  });

  app.get('/api/admin/banners', requireAdminAuth, (_req: AuthRequest, res: Response) => {
    res.json(db.getData().banners);
  });

  app.post('/api/admin/banners', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const raw = req.body;
    const banner: Banner = {
      id: `ban_${Date.now()}`,
      title: raw.title || '',
      subtitle: raw.subtitle || '',
      appSlug: raw.appSlug || '',
      bgGradient: raw.bgGradient || 'from-blue-600 to-purple-600',
      image: raw.image || '',
      badge: raw.badge || '',
      active: raw.active !== false,
      order: Number(raw.order) || data.banners.length + 1,
    };
    data.banners.push(banner);
    db.save();
    res.status(201).json(banner);
  });

  app.put('/api/admin/banners/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const index = data.banners.findIndex((b: any) => b.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Banner not found' });
    data.banners[index] = { ...data.banners[index], ...req.body, id: data.banners[index].id };
    db.save();
    res.json(data.banners[index]);
  });

  app.delete('/api/admin/banners/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const index = data.banners.findIndex((b: any) => b.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Banner not found' });
    data.banners.splice(index, 1);
    db.save();
    res.json({ success: true });
  });

  app.get('/api/admin/settings', requireAdminAuth, (_req: AuthRequest, res: Response) => {
    res.json(db.getData().settings);
  });

  app.put('/api/admin/settings', requireAdminAuth, async (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const preservedSession = data.settings.telegramMtprotoSession;
    const preservedGptToken = data.settings.gptApiToken;
    const body: Record<string, any> = { ...(req.body || {}) };
    for (const key of ['siteName', 'tagline', 'description', 'logoText', 'telegramUrl', 'contactEmail', 'noticeText']) {
      if (typeof body[key] === 'string') {
        body[key] = body[key].trim();
      }
    }
    if (typeof body.telegramChannelId === 'string') {
      const rawCh = body.telegramChannelId.trim();
      body.telegramChannelId = rawCh ? normalizeTelegramChannelTarget(rawCh) || rawCh : '';
    }
    if (
      body.telegramBotToken !== undefined &&
      body.telegramBotToken !== data.settings.telegramBotToken
    ) {
      data.settings = {
        ...data.settings,
        ...body,
        telegramMtprotoSession: '',
        gptApiToken: preservedGptToken,
      };
    } else {
      data.settings = {
        ...data.settings,
        ...body,
        telegramMtprotoSession: preservedSession,
        gptApiToken: preservedGptToken,
      };
    }
    await db.saveAndSync();
    res.json(data.settings);
  });

  app.get('/api/admin/logs', requireAdminAuth, (_req: AuthRequest, res: Response) => {
    res.json(db.getData().activityLogs || []);
  });

  app.delete('/api/admin/logs', requireAdminAuth, (_req: AuthRequest, res: Response) => {
    const data = db.getData();
    data.activityLogs = [];
    db.save();
    res.json({ success: true });
  });

  app.get('/api/admin/telegram-bot/status', requireAdminAuth, (_req: AuthRequest, res: Response) => {
    res.json(getTelegramBotStatusInfo());
  });

  app.post('/api/admin/telegram-bot/restart', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
    const result = await initTelegramBot();
    const status = getTelegramBotStatusInfo();
    res.json({ ...status, success: result.success, message: result.message });
  });

  // Chunked upload initialization (supports parallel chunks up to 3 GB)
  app.post('/api/admin/upload/init', requireAdminAuth, express.json(), async (req: AuthRequest, res: Response) => {
    const fileName = String(req.body?.fileName || '').trim();
    const fileSize = Number(req.body?.fileSize || 0);
    const totalChunks = Number(req.body?.totalChunks || 0);
    const requestedChunkSize = Number(req.body?.chunkSize || 4 * 1024 * 1024);
    const chunkSize =
      Number.isInteger(requestedChunkSize) && requestedChunkSize >= 1024 && requestedChunkSize <= MAX_CHUNK_BYTES
        ? requestedChunkSize
        : 4 * 1024 * 1024;

    if (!fileName || fileSize <= 0 || fileSize > MAX_UPLOAD_BYTES) {
      return res.status(400).json({ error: 'File size must be between 1 byte and 3 GB.' });
    }
    if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 4000) {
      return res.status(400).json({ error: 'Invalid chunk count for file upload.' });
    }

    const uploadId = crypto.randomUUID();
    const safeFilename = buildSafeFilename(fileName);
    const tmpPath = path.join(uploadsTmpDir, `${uploadId}.part`);
    await fs.promises.writeFile(tmpPath, Buffer.alloc(0));

    uploadSessions.set(uploadId, {
      uploadId,
      originalName: fileName,
      safeFilename,
      expectedSize: fileSize,
      chunkSize,
      totalChunks,
      receivedIndices: new Set<number>(),
      receivedBytes: 0,
      tmpPath,
      createdAt: Date.now(),
    });

    res.json({ uploadId, chunkSize });
  });

  // High-speed parallel chunk upload (accepts zero-overhead raw binary OR multipart FormData)
  const rawChunkParser = express.raw({ type: 'application/octet-stream', limit: '10mb' });
  app.post(
    '/api/admin/upload/chunk',
    requireAdminAuth,
    (req: Request, res: Response, next: NextFunction) => {
      const ct = String(req.headers['content-type'] || '').toLowerCase();
      if (ct.includes('application/octet-stream')) {
        return rawChunkParser(req, res, next);
      }
      return (chunkUpload.single('chunk') as any)(req, res, next);
    },
    async (req: AuthRequest, res: Response) => {
      const uploadId = String(req.headers['x-upload-id'] || '').trim();
      const chunkIndex = Number(req.headers['x-chunk-index']);
      const buffer: Buffer | undefined = Buffer.isBuffer(req.body) ? req.body : req.file?.buffer;

      if (!uploadId || !buffer || !Number.isInteger(chunkIndex)) {
        return res.status(400).json({ error: 'Missing upload chunk metadata or payload.' });
      }

      const session = uploadSessions.get(uploadId);
      if (!session) {
        return res.status(404).json({ error: 'Upload session not found or expired.' });
      }

      if (chunkIndex < 0 || chunkIndex >= session.totalChunks) {
        return res.status(400).json({
          error: `Invalid chunk index ${chunkIndex} (total chunks: ${session.totalChunks}).`,
        });
      }

      const offset = chunkIndex * session.chunkSize;
      const expectedLen = Math.min(session.chunkSize, session.expectedSize - offset);
      if (offset < 0 || offset >= session.expectedSize || buffer.length !== expectedLen) {
        return res.status(400).json({
          error: `Chunk ${chunkIndex} size mismatch (expected ${expectedLen}, got ${buffer.length}).`,
        });
      }

      try {
        const fh = await fs.promises.open(session.tmpPath, 'r+');
        try {
          await fh.write(buffer, 0, buffer.length, offset);
        } finally {
          await fh.close();
        }

        if (!session.receivedIndices.has(chunkIndex)) {
          session.receivedIndices.add(chunkIndex);
          session.receivedBytes += buffer.length;
        }

        res.json({
          receivedChunks: session.receivedIndices.size,
          totalChunks: session.totalChunks,
          receivedBytes: session.receivedBytes,
        });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to write upload chunk.' });
      }
    }
  );

  // Finalize chunked upload into public/uploads
  app.post('/api/admin/upload/complete', requireAdminAuth, express.json(), async (req: AuthRequest, res: Response) => {
    const uploadId = String(req.body?.uploadId || '').trim();
    const session = uploadSessions.get(uploadId);
    if (!session) {
      return res.status(404).json({ error: 'Upload session not found.' });
    }

    try {
      if (session.receivedIndices.size !== session.totalChunks) {
        await fs.promises.rm(session.tmpPath, { force: true }).catch(() => {});
        uploadSessions.delete(uploadId);
        return res.status(400).json({ error: 'Upload incomplete: missing file chunks.' });
      }

      const finalPath = path.join(uploadsDir, session.safeFilename);
      const stat = await fs.promises.stat(session.tmpPath);
      if (stat.size !== session.expectedSize) {
        await fs.promises.rm(session.tmpPath, { force: true }).catch(() => {});
        uploadSessions.delete(uploadId);
        return res.status(400).json({ error: 'Uploaded file size mismatch.' });
      }

      moveFileSafe(session.tmpPath, finalPath);
      uploadSessions.delete(uploadId);
      void saveFileToGridFS(finalPath, session.safeFilename);
      mirrorUploadToTelegramBg(finalPath, session.safeFilename, session.originalName);

      const sizeFormatted = formatBytes(stat.size);
      db.logActivity('UPLOAD_FILE', `Uploaded: ${session.originalName} (${sizeFormatted})`, req.user?.username || 'admin');

      res.json({
        url: `/uploads/${session.safeFilename}`,
        filename: session.safeFilename,
        originalName: session.originalName,
        size: sizeFormatted,
        sizeBytes: stat.size,
      });
    } catch (err: any) {
      await fs.promises.rm(session.tmpPath, { force: true }).catch(() => {});
      uploadSessions.delete(uploadId);
      res.status(500).json({ error: err?.message || 'Failed to finalize uploaded file.' });
    }
  });

  app.get('/api/admin/upload/cloud-status', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const filename = String(req.query.filename || '').trim();
    if (!filename) {
      return res.status(400).json({ error: 'filename is required' });
    }
    res.json(getCloudSyncStatus(filename));
  });

  app.post('/api/admin/upload', requireAdminAuth, upload.single('file') as any, (req: AuthRequest, res: Response) => {
    if (!req.file) return res.status(400).json({ error: 'No file was selected for upload.' });
    const filePath = path.join(uploadsDir, req.file.filename);
    void saveFileToGridFS(filePath, req.file.filename, req.file.mimetype);
    mirrorUploadToTelegramBg(filePath, req.file.filename, req.file.originalname);
    const fileUrl = `/uploads/${req.file.filename}`;
    const sizeFormatted = formatBytes(req.file.size);
    db.logActivity('UPLOAD_FILE', `Uploaded: ${req.file.originalname} (${sizeFormatted})`, req.user?.username || 'admin');
    res.json({
      url: fileUrl,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: sizeFormatted,
      sizeBytes: req.file.size,
    });
  });

  app.use('/api/admin', (err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 3 GB upload limit.' : err.message;
      return res.status(400).json({ error: msg });
    }
    return res.status(500).json({ error: err?.message || 'Admin API error' });
  });
}
