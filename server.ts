import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { db } from './server/db.js';
import { comparePassword, generateToken, requireAdminAuth, AuthRequest } from './server/auth.js';
import {
  initTelegramBot,
  getTelegramBot,
  recoverTelegramFileToDisk,
  streamTelegramFileToResponse,
} from './server/telegramBot.js';
import { restoreFileFromGridFS, hasFileInGridFS, streamFileFromGridFS } from './server/fileStorage.js';
import { setupAdminRoutes } from './server/adminRoutes.js';
import { setupGptRoutes } from './server/gptRoutes.js';
import {
  resolveRequestOrigin,
  injectSeoIntoHtml,
  buildRobotsTxt,
  buildSitemapXml,
} from './server/seo.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
const legacyUploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

function resolveUploadedFilePath(rawFilename: string): string | null {
  const filename = path.basename(String(rawFilename || '').split('?')[0]);
  if (!filename || filename === '.' || filename === '..') return null;

  const primaryPath = path.resolve(uploadsDir, filename);
  if (primaryPath.startsWith(uploadsDir + path.sep) && fs.existsSync(primaryPath)) {
    const stat = fs.statSync(primaryPath);
    if (stat.isFile()) return primaryPath;
  }

  const fallbackPath = path.resolve(legacyUploadsDir, filename);
  if (fallbackPath.startsWith(legacyUploadsDir + path.sep) && fs.existsSync(fallbackPath)) {
    const stat = fs.statSync(fallbackPath);
    if (stat.isFile()) return fallbackPath;
  }

  return null;
}

function sendUploadedPackageFile(req: Request, res: Response, filePath: string, downloadFilename?: string) {
  const ext = path.extname(filePath).toLowerCase();
  const requestedName = String(req.query.downloadName || '').trim();
  const safeRequestedName =
    requestedName && /^[a-zA-Z0-9._-]+$/.test(requestedName) ? requestedName : '';
  const finalName = safeRequestedName || downloadFilename || path.basename(filePath);

  if (['.apk', '.xapk', '.apks', '.zip', '.obb'].includes(ext)) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${finalName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(filePath, { acceptRanges: true });
}

function findTelegramRecoveryMeta(filename: string) {
  const cleanName = path.basename(String(filename || '').split('?')[0]);
  if (!cleanName) return null;

  const indexed = db.getTelegramFile(cleanName);
  if (indexed && (indexed.fileId || indexed.messageId || (indexed.parts && indexed.parts.length > 0))) {
    return indexed;
  }

  const apps = db.getData().apps || [];
  for (const appItem of apps) {
    for (const link of appItem.downloadLinks || []) {
      const linkUrlBase = link.url ? path.basename(String(link.url).split('?')[0]) : '';
      if (
        (link.storedFilename === cleanName || linkUrlBase === cleanName) &&
        (link.telegramFileId || link.telegramMessageId)
      ) {
        return {
          fileId: link.telegramFileId,
          chatId: link.telegramChatId,
          messageId: link.telegramMessageId,
        };
      }
    }
  }
  return null;
}

async function ensureUploadedFileOnDisk(rawFilename: string): Promise<string | null> {
  const existing = resolveUploadedFilePath(rawFilename);
  if (existing) return existing;

  const filename = path.basename(String(rawFilename || '').split('?')[0]);
  if (!filename || filename === '.' || filename === '..') return null;

  const destPath = path.resolve(uploadsDir, filename);
  if (!destPath.startsWith(uploadsDir + path.sep)) return null;

  const restoredGridFS = await restoreFileFromGridFS(filename, destPath);
  if (restoredGridFS && fs.existsSync(destPath)) {
    return destPath;
  }

  const tgMeta = findTelegramRecoveryMeta(filename);
  if (tgMeta) {
    const recoveredTg = await recoverTelegramFileToDisk(tgMeta, destPath);
    if (recoveredTg && fs.existsSync(destPath)) {
      return destPath;
    }
  }

  return null;
}

async function serveOrStreamUpload(
  req: Request,
  res: Response,
  rawFilename: string,
  downloadFilename?: string
): Promise<boolean> {
  const existing = resolveUploadedFilePath(rawFilename);
  if (existing) {
    sendUploadedPackageFile(req, res, existing, downloadFilename);
    return true;
  }

  const filename = path.basename(String(rawFilename || '').split('?')[0]);
  if (!filename || filename === '.' || filename === '..') return false;

  const destPath = path.resolve(uploadsDir, filename);
  if (!destPath.startsWith(uploadsDir + path.sep)) return false;

  const requestedName = String(req.query.downloadName || '').trim();
  const safeRequestedName =
    requestedName && /^[a-zA-Z0-9._-]+$/.test(requestedName) ? requestedName : '';
  const finalName = safeRequestedName || downloadFilename || filename;

  if (await hasFileInGridFS(filename)) {
    const gridOutcome = await streamFileFromGridFS(filename, destPath, req, res, finalName);
    if (gridOutcome === 'sent' || res.headersSent) return true;
  }

  const tgMeta = findTelegramRecoveryMeta(filename);
  if (tgMeta) {
    const tgOutcome = await streamTelegramFileToResponse(tgMeta, destPath, req, res, finalName);
    if (tgOutcome === 'sent' || res.headersSent) return true;
  }

  if (!res.headersSent) {
    const fallbackPath = await ensureUploadedFileOnDisk(filename);
    if (fallbackPath) {
      sendUploadedPackageFile(req, res, fallbackPath, downloadFilename);
      return true;
    }
  }

  return res.headersSent;
}

app.get('/uploads/:filename', async (req: Request, res: Response) => {
  const served = await serveOrStreamUpload(req, res, req.params.filename);
  if (!served && !res.headersSent) {
    return res.status(404).send('Uploaded file not found');
  }
});

app.use('/uploads', express.static(uploadsDir, { acceptRanges: true }));
app.use('/uploads', express.static(legacyUploadsDir, { acceptRanges: true }));

app.get('/api/check-upload', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  const shouldWarm = String(req.query.warm || '') === '1';
  const cleaned = rawUrl.split('?')[0];
  if (!cleaned.startsWith('/uploads/') && !cleaned.startsWith('uploads/')) {
    return res.json({ available: true });
  }
  const filePath = resolveUploadedFilePath(cleaned);
  if (filePath) {
    try {
      const stat = fs.statSync(filePath);
      return res.json({ available: stat.isFile() && stat.size > 0, sizeBytes: stat.size });
    } catch {
      return res.json({ available: false });
    }
  }
  const filename = path.basename(cleaned);
  const destPath = path.resolve(uploadsDir, filename);
  const inGrid = await hasFileInGridFS(filename);
  if (inGrid) {
    if (shouldWarm && destPath.startsWith(uploadsDir + path.sep)) {
      void restoreFileFromGridFS(filename, destPath).catch(() => {});
    }
    return res.json({ available: true, recoverable: 'mongodb', warming: shouldWarm });
  }
  const tgMeta = findTelegramRecoveryMeta(filename);
  if (tgMeta) {
    if (shouldWarm && destPath.startsWith(uploadsDir + path.sep)) {
      void recoverTelegramFileToDisk(tgMeta, destPath).catch(() => {});
    }
    return res.json({ available: true, recoverable: 'telegram', warming: shouldWarm });
  }
  return res.json({ available: false });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    mongoConnected: db.isMongoConnected(),
    telegramBackupActive: db.isTelegramBackupActive(),
    appsCount: db.getData().apps.length,
    cloudFilesCount: Object.keys(db.getData().telegramFiles || {}).length,
  });
});

app.get('/api/settings', (_req: Request, res: Response) => {
  const {
    telegramBotToken: _bt,
    telegramApiId: _aid,
    telegramApiHash: _ah,
    telegramMtprotoSession: _ms,
    telegramAdminChatId: _ac,
    gofileToken: _gt,
    gptApiToken: _gpt,
    ...publicSettings
  } = db.getData().settings;
  res.json(publicSettings);
});

app.get('/api/banners', (_req: Request, res: Response) => {
  const data = db.getData();
  res.json(data.banners.filter((b: any) => b.active).sort((a: any, b: any) => a.order - b.order));
});

app.get('/api/categories', (_req: Request, res: Response) => {
  const data = db.getData();
  res.json(data.categories.sort((a: any, b: any) => a.order - b.order).map((cat: any) => ({
    ...cat,
    appCount: data.apps.filter((app: any) => app.status === 'published' && app.category.toLowerCase() === cat.name.toLowerCase()).length,
  })));
});

app.get('/api/apps', (req: Request, res: Response) => {
  const data = db.getData();
  const type = req.query.type as string | undefined;
  const category = req.query.category as string | undefined;
  const tag = req.query.tag as string | undefined;
  const search = req.query.search as string | undefined;
  const sort = (req.query.sort as string) || 'newest';
  const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
  const limit = Math.max(1, Math.min(60, parseInt(req.query.limit as string, 10) || 16));
  let results = data.apps.filter((app: any) => app.status === 'published');
  if (type && type !== 'all') results = results.filter((app: any) => app.type === type);
  if (tag === 'paid') results = results.filter((app: any) => Boolean(app.isPaidFree));
  if (category && category !== 'all') {
    results = results.filter((app: any) =>
      app.category.toLowerCase() === category.toLowerCase() ||
      app.category.toLowerCase().replace(/[^a-z0-9]/g, '-') === category.toLowerCase()
    );
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter((app: any) =>
      app.title.toLowerCase().includes(q) ||
      app.developer.toLowerCase().includes(q) ||
      app.category.toLowerCase().includes(q) ||
      String(app.seoTitle || '').toLowerCase().includes(q) ||
      String(app.seoDescription || '').toLowerCase().includes(q) ||
      (Array.isArray(app.seoTitles) && app.seoTitles.some((t: string) => t.toLowerCase().includes(q))) ||
      (Array.isArray(app.seoKeywords) && app.seoKeywords.some((k: string) => k.toLowerCase().includes(q))) ||
      (Array.isArray(app.hashtags) && app.hashtags.some((h: string) => h.toLowerCase().includes(q)))
    );
  }
  if (sort === 'popular') results.sort((a: any, b: any) => b.downloads - a.downloads);
  else if (sort === 'rating') results.sort((a: any, b: any) => b.rating - a.rating);
  else results.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const total = results.length;
  const startIndex = (page - 1) * limit;
  const items = results.slice(startIndex, startIndex + limit);
  res.json({ items, total, page, totalPages: Math.ceil(total / limit), hasMore: startIndex + limit < total });
});

app.get('/api/apps/:slug', (req: Request, res: Response) => {
  const data = db.getData();
  const appItem = data.apps.find((a: any) => a.slug === req.params.slug || a.id === req.params.slug);
  if (!appItem) return res.status(404).json({ error: 'App not found' });
  appItem.views = (appItem.views || 0) + 1;
  db.save({ skipRemoteBackup: true });
  const relatedApps = data.apps.filter((a: any) => a.id !== appItem.id && a.status === 'published' && (a.category.toLowerCase() === appItem.category.toLowerCase() || a.type === appItem.type)).slice(0, 8);
  const moreFromDev = data.apps.filter((a: any) => a.id !== appItem.id && a.status === 'published' && a.developer.toLowerCase() === appItem.developer.toLowerCase()).slice(0, 4);
  res.json({ app: appItem, relatedApps, moreFromDev });
});

app.get('/api/download/app/:slug/:linkId', async (req: Request, res: Response) => {
  const data = db.getData();
  const { slug, linkId } = req.params;
  const appItem = data.apps.find((a: any) => a.slug === slug || a.id === slug);
  if (!appItem) return res.status(404).send('App not found');
  const link = appItem.downloadLinks.find((l: any) => l.id === linkId) || appItem.downloadLinks[0];
  if (!link) return res.status(404).send('Download link not configured');
  if (req.method === 'GET') {
    appItem.downloads = (appItem.downloads || 0) + 1;
    db.save();
  }
  const rawUrl = String(link.url || '').trim();
  const cleanUrl = rawUrl.split('?')[0];
  const extFromUrl = path.extname(cleanUrl).toLowerCase();
  const packageExt = ['.apk', '.xapk', '.apks', '.zip', '.obb'].includes(extFromUrl) ? extFromUrl : '.apk';
  const safeFilename = `${appItem.slug}-${String(link.version).replace(/[^a-z0-9.]/gi, '-')}${packageExt}`.toLowerCase();

  if (cleanUrl.startsWith('/uploads/') || cleanUrl.startsWith('uploads/')) {
    const served = await serveOrStreamUpload(req, res, cleanUrl, safeFilename);
    if (served || res.headersSent) {
      return;
    }
    if (
      link.telegramFileId &&
      link.telegramFileId !== 'mtproto' &&
      link.telegramFileId !== 'mtproto-multipart'
    ) {
      return res.redirect(`/api/download/telegram/${encodeURIComponent(link.telegramFileId)}/${encodeURIComponent(safeFilename)}`);
    }
    return res.status(404).send(`Uploaded APK file for "${appItem.title}" was not found on server storage. Please re-upload it in Admin or use a persistent external link.`);
  }
  if (rawUrl && (rawUrl.startsWith('/api/download/telegram/') || rawUrl.startsWith('api/download/telegram/'))) {
    const telegramPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
    return res.redirect(telegramPath);
  }
  if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) && !rawUrl.includes('example.com')) {
    return res.redirect(rawUrl);
  }
  res.status(404).send(`Download file not available for "${appItem.title}". Large Telegram files (>20MB) need external CDN links.`);
});

app.post('/api/apps/:slug/download/:linkId', (req: Request, res: Response) => {
  const data = db.getData();
  const appItem = data.apps.find((a: any) => a.slug === req.params.slug || a.id === req.params.slug);
  if (!appItem) return res.status(404).json({ error: 'App not found' });
  const link = appItem.downloadLinks.find((l: any) => l.id === req.params.linkId);
  if (!link) return res.status(404).json({ error: 'Download link not found' });
  appItem.downloads = (appItem.downloads || 0) + 1;
  db.save();
  const fallbackUrl = `/api/download/app/${appItem.slug}/${link.id}`;
  let resolvedUrl = fallbackUrl;
  const u = (link.url || '').trim();
  if ((u.startsWith('http://') || u.startsWith('https://')) && !u.includes('example.com')) resolvedUrl = u;
  else if (u.startsWith('/api/download/') || u.startsWith('/uploads/')) resolvedUrl = u;
  else if (u.startsWith('api/download/') || u.startsWith('uploads/')) resolvedUrl = `/${u}`;
  res.json({ success: true, title: appItem.title, version: link.version, size: link.size, downloadUrl: resolvedUrl, directDownloadUrl: resolvedUrl, directFileName: `${appItem.slug}-${link.version}.apk`.toLowerCase(), note: link.note || '' });
});

app.get('/api/download/telegram/:fileId/:filename?', async (req: Request, res: Response) => {
  const { fileId, filename } = req.params;
  const bot = getTelegramBot();
  const safeFilename = filename || `app-download-${Date.now()}.apk`;
  if (!bot) return res.status(503).json({ error: 'Telegram Bot offline or token missing.' });
  try {
    const fileLink = await bot.getFileLink(fileId);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    return res.redirect(fileLink);
  } catch (error: any) {
    const msg = (error?.message || '').toLowerCase();
    if (msg.includes('file is too big') || msg.includes('too large') || msg.includes('20')) {
      return res.status(413).send('APK larger than Telegram Bot API limit (20 MB). Use external direct link in Admin.');
    }
    return res.status(500).json({ error: 'Failed to stream from Telegram.', details: error.message });
  }
});

app.get('/api/comments/:appId', (req: Request, res: Response) => {
  const comments = db.getData().comments.filter((c: any) => c.appId === req.params.appId).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json(comments);
});

app.post('/api/comments/:appId', async (req: Request, res: Response) => {
  const data = db.getData();
  if (data.settings?.allowComments === false) {
    return res.status(403).json({ error: 'Comments are currently disabled' });
  }
  const appItem = data.apps.find((a: any) => a.id === req.params.appId || a.slug === req.params.appId);
  if (!appItem) {
    return res.status(404).json({ error: 'App not found' });
  }
  const authorName = String(req.body?.authorName || '').trim().slice(0, 60);
  const content = String(req.body?.content || '').trim().slice(0, 1000);
  const rawRating = Number(req.body?.rating);
  const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, Math.round(rawRating))) : 5;

  if (!authorName || !content) {
    return res.status(400).json({ error: 'Name and review text are required' });
  }

  const newComment = {
    id: `comm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    appId: appItem.id,
    authorName,
    rating,
    content,
    createdAt: new Date().toISOString(),
    likes: 0,
  };

  data.comments.unshift(newComment);
  const prevTotal = Number(appItem.totalRatings) || 0;
  const prevRating = Number(appItem.rating) || 4.5;
  appItem.totalRatings = prevTotal + 1;
  appItem.rating = Number((((prevRating * prevTotal) + rating) / (prevTotal + 1)).toFixed(1));
  await db.saveAndSync();
  return res.status(201).json(newComment);
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  const data = db.getData();
  const user = data.adminUsers.find((u: any) => u.username.toLowerCase() === String(username).trim().toLowerCase() || u.email.toLowerCase() === String(username).trim().toLowerCase());
  if (!user || !comparePassword(String(password).trim(), user.passwordHash)) return res.status(401).json({ error: 'Invalid username or password' });
  const token = generateToken({ id: user.id, username: user.username, role: user.role });
  res.json({ token, user: { id: user.id, username: user.username, email: user.email, role: user.role } });
});

app.get('/api/admin/me', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const user = db.getData().adminUsers.find((u: any) => u.id === req.user?.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ id: user.id, username: user.username, email: user.email, role: user.role });
});

app.get('/api/admin/stats', requireAdminAuth, (_req: AuthRequest, res: Response) => {
  const data = db.getData();
  res.json({
    totalApps: data.apps.filter((a: any) => a.type === 'app').length,
    totalGames: data.apps.filter((a: any) => a.type === 'game').length,
    totalDownloads: data.apps.reduce((s: number, a: any) => s + (a.downloads || 0), 0),
    totalViews: data.apps.reduce((s: number, a: any) => s + (a.views || 0), 0),
    totalCategories: data.categories.length,
    totalNews: 0,
    totalComments: data.comments.length,
    recentUploads: data.apps.slice().sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6),
    recentLogs: (data.activityLogs || []).slice(0, 10),
  });
});

app.get('/api/admin/apps', requireAdminAuth, (_req: AuthRequest, res: Response) => {
  res.json(db.getData().apps.slice().sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

// Full admin CRUD: create, update, delete apps + upload + categories + banners + settings
setupAdminRoutes(app, uploadsDir);
setupGptRoutes(app, uploadsDir);

app.get('/robots.txt', (req: Request, res: Response) => {
  const origin = resolveRequestOrigin(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, max-age=0, must-revalidate');
  res.send(buildRobotsTxt(origin));
});

app.get('/ads.txt', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, max-age=0, must-revalidate');
  res.send('google.com, pub-1827204979975619, DIRECT, f08c47fec0942fa0\n');
});

app.get('/favicon.ico', (_req: Request, res: Response) => {
  const candidates = [
    path.join(process.cwd(), 'dist', 'favicon.ico'),
    path.join(process.cwd(), 'public', 'favicon.ico'),
  ];
  for (const icoPath of candidates) {
    if (fs.existsSync(icoPath)) {
      res.setHeader('Content-Type', 'image/x-icon');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(icoPath);
    }
  }
  return res.status(404).end();
});

app.get('/sitemap.xml', (req: Request, res: Response) => {
  const origin = resolveRequestOrigin(req);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=1800');
  res.send(buildSitemapXml(origin));
});

function isHtmlPageRequest(req: Request): boolean {
  if (req.method !== 'GET') return false;
  const reqPath = req.path || '/';
  if (
    reqPath.startsWith('/api/') ||
    reqPath.startsWith('/uploads/') ||
    reqPath.startsWith('/assets/') ||
    reqPath.startsWith('/src/') ||
    reqPath.startsWith('/@') ||
    reqPath.startsWith('/node_modules/') ||
    reqPath === '/robots.txt' ||
    reqPath === '/ads.txt' ||
    reqPath === '/sitemap.xml' ||
    reqPath === '/favicon.ico'
  ) {
    return false;
  }
  if (path.extname(reqPath)) return false;
  const accept = String(req.headers.accept || '*/*');
  return accept.includes('text/html') || accept.includes('*/*');
}

async function startServer() {
  await db.init();
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(async (req: Request, res: Response, next) => {
      if (!isHtmlPageRequest(req)) return next();
      try {
        const indexPath = path.join(process.cwd(), 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const seoHtml = injectSeoIntoHtml(transformed, req.path, resolveRequestOrigin(req));
        return res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(seoHtml);
      } catch (err) {
        return next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    const distIndexPath = path.join(distPath, 'index.html');
    const cachedDistHtml = fs.existsSync(distIndexPath) ? fs.readFileSync(distIndexPath, 'utf-8') : '';
    app.get('/index.html', (_req: Request, res: Response) => {
      return res.redirect(301, '/');
    });
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        return res.status(404).send('Not found');
      }
      const rawHtml = cachedDistHtml || (fs.existsSync(distIndexPath) ? fs.readFileSync(distIndexPath, 'utf-8') : '');
      if (!rawHtml) {
        return res.status(500).send('Frontend build not found');
      }
      const seoHtml = injectSeoIntoHtml(rawHtml, req.path, resolveRequestOrigin(req));
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(seoHtml);
    });
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AshApk] Server running on http://0.0.0.0:${PORT}`);
    void initTelegramBot().then((result) => {
      if (result.success && !db.getData().telegramBackup?.messageId) {
        void db.forceTelegramBackup();
      }
    });
  });
}

const shutdown = async () => {
  await db.flush().catch(() => {});
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

startServer();
