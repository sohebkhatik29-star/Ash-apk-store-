import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { db } from './server/db.js';
import { comparePassword, generateToken, requireAdminAuth, AuthRequest } from './server/auth.js';
import { initTelegramBot, getTelegramBot } from './server/telegramBot.js';
import { setupAdminRoutes } from './server/adminRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.get('/uploads/:filename', (req: Request, res: Response) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(uploadsDir, filename);
  if (fs.existsSync(filePath)) {
    const ext = path.extname(filename).toLowerCase();
    if (['.apk', '.xapk', '.zip', '.obb'].includes(ext)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      return res.download(filePath, filename);
    }
    return res.sendFile(filePath);
  }
  return res.status(404).send('Uploaded file not found');
});

app.use('/uploads', express.static(uploadsDir));

db.init();

app.get('/api/settings', (_req: Request, res: Response) => {
  res.json(db.getData().settings);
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
  const search = req.query.search as string | undefined;
  const sort = (req.query.sort as string) || 'newest';
  const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
  const limit = Math.max(1, Math.min(60, parseInt(req.query.limit as string, 10) || 16));
  let results = data.apps.filter((app: any) => app.status === 'published');
  if (type && type !== 'all') results = results.filter((app: any) => app.type === type);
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
      app.category.toLowerCase().includes(q)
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
  db.save();
  const relatedApps = data.apps.filter((a: any) => a.id !== appItem.id && a.status === 'published' && (a.category.toLowerCase() === appItem.category.toLowerCase() || a.type === appItem.type)).slice(0, 8);
  const moreFromDev = data.apps.filter((a: any) => a.id !== appItem.id && a.status === 'published' && a.developer.toLowerCase() === appItem.developer.toLowerCase()).slice(0, 4);
  res.json({ app: appItem, relatedApps, moreFromDev });
});

app.get('/api/download/app/:slug/:linkId', (req: Request, res: Response) => {
  const data = db.getData();
  const { slug, linkId } = req.params;
  const appItem = data.apps.find((a: any) => a.slug === slug || a.id === slug);
  if (!appItem) return res.status(404).send('App not found');
  const link = appItem.downloadLinks.find((l: any) => l.id === linkId) || appItem.downloadLinks[0];
  if (!link) return res.status(404).send('Download link not configured');
  appItem.downloads = (appItem.downloads || 0) + 1;
  db.save();
  const safeFilename = `${appItem.slug}-${String(link.version).replace(/[^a-z0-9.]/gi, '-')}.apk`.toLowerCase();
  if (link.url && link.url.startsWith('/uploads/')) {
    const filename = path.basename(link.url);
    const filePath = path.join(uploadsDir, filename);
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      return res.download(filePath, safeFilename);
    }
  }
  if (link.url && (link.url.startsWith('/api/download/telegram/') || link.url.startsWith('api/download/telegram/'))) {
    const telegramPath = link.url.startsWith('/') ? link.url : `/${link.url}`;
    return res.redirect(telegramPath);
  }
  if (link.url && (link.url.startsWith('http://') || link.url.startsWith('https://')) && !link.url.includes('example.com')) {
    return res.redirect(link.url);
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

app.get('/api/news', (_req: Request, res: Response) => res.json(db.getData().news));
app.get('/api/news/:slug', (req: Request, res: Response) => {
  const article = db.getData().news.find((n: any) => n.slug === req.params.slug || n.id === req.params.slug);
  if (!article) return res.status(404).json({ error: 'Article not found' });
  article.views = (article.views || 0) + 1;
  db.save();
  res.json(article);
});

app.get('/api/comments/:appId', (req: Request, res: Response) => {
  const comments = db.getData().comments.filter((c: any) => c.appId === req.params.appId).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json(comments);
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
    totalNews: data.news.length,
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

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AshApk] Server running on http://0.0.0.0:${PORT}`);
    initTelegramBot();
  });
}

startServer();
