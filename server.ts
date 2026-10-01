import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { db } from './server/db.js';
import { hashPassword, comparePassword, generateToken, requireAdminAuth, AuthRequest } from './server/auth.js';
import { AppItem, Category, Banner, NewsArticle, SiteSettings } from './src/types.js';
import { initTelegramBot, getTelegramBot } from './server/telegramBot.js';

dotenv.config();

const app = express();
const PORT = 3000;

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Ensure upload directory exists and serve static uploads with attachment headers for APKs
const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Custom handler for /uploads to ensure APKs and downloads trigger file download dialog on mobile/desktop
app.get('/uploads/:filename', (req: Request, res: Response) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(uploadsDir, filename);

  if (fs.existsSync(filePath)) {
    const ext = path.extname(filename).toLowerCase();
    if (ext === '.apk' || ext === '.xapk' || ext === '.zip' || ext === '.obb') {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      return res.download(filePath, filename);
    }
    return res.sendFile(filePath);
  }
  return res.status(404).send('Uploaded file not found');
});

app.use('/uploads', express.static(uploadsDir));

// Multer storage for APK files and images
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const cleanBase = path.basename(file.originalname, ext).replace(/[^a-z0-9]/gi, '-').toLowerCase();
    cb(null, `${Date.now()}-${cleanBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 300 * 1024 * 1024 }, // 300 MB max for APK files
});

// Initialize persistent DB
db.init();

// Simple in-memory rate limiter for public comment/download endpoints
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
function rateLimiter(limit: number, windowMs: number) {
  return (req: Request, res: Response, next: () => void) => {
    const ip = req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown';
    const now = Date.now();
    const entry = rateLimitMap.get(ip);

    if (!entry || now > entry.resetTime) {
      rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
      return next();
    }

    if (entry.count >= limit) {
      return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }

    entry.count++;
    next();
  };
}

// ----------------------------------------------------
// PUBLIC API ROUTES
// ----------------------------------------------------

// Site Settings
app.get('/api/settings', (req: Request, res: Response) => {
  const data = db.getData();
  res.json(data.settings);
});

// Active Banners
app.get('/api/banners', (req: Request, res: Response) => {
  const data = db.getData();
  const activeBanners = data.banners
    .filter((b) => b.active)
    .sort((a, b) => a.order - b.order);
  res.json(activeBanners);
});

// Categories with app counts
app.get('/api/categories', (req: Request, res: Response) => {
  const data = db.getData();
  const categoriesWithCounts = data.categories
    .sort((a, b) => a.order - b.order)
    .map((cat) => {
      const count = data.apps.filter(
        (app) => app.status === 'published' && app.category.toLowerCase() === cat.name.toLowerCase()
      ).length;
      return { ...cat, appCount: count };
    });
  res.json(categoriesWithCounts);
});

// Apps list with filtering, searching, sorting, pagination
app.get('/api/apps', (req: Request, res: Response) => {
  const data = db.getData();
  const type = req.query.type as string | undefined;
  const category = req.query.category as string | undefined;
  const tag = req.query.tag as string | undefined;
  const search = req.query.search as string | undefined;
  const sort = (req.query.sort as string) || 'newest';
  const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
  const limit = Math.max(1, Math.min(60, parseInt(req.query.limit as string, 10) || 16));

  let results = data.apps.filter((app) => app.status === 'published');

  // Filter by type: 'game' or 'app'
  if (type && type !== 'all') {
    results = results.filter((app) => app.type === type);
  }

  // Filter by category slug or name
  if (category && category !== 'all') {
    results = results.filter(
      (app) =>
        app.category.toLowerCase() === category.toLowerCase() ||
        app.category.toLowerCase().replace(/[^a-z0-9]/g, '-') === category.toLowerCase()
    );
  }

  // Filter by special tag
  if (tag) {
    if (tag === 'latest') {
      // already sorted by default, but flag
    } else if (tag === 'popular') {
      results = results.filter((app) => app.downloads > 100000 || app.views > 500000);
    } else if (tag === 'mod') {
      results = results.filter((app) => app.isMod);
    } else if (tag === 'editors') {
      results = results.filter((app) => app.isEditorChoice);
    } else if (tag === 'paid') {
      results = results.filter((app) => app.isPaidFree);
    }
  }

  // Search keyword in title, developer, category, tags
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter(
      (app) =>
        app.title.toLowerCase().includes(q) ||
        app.developer.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q) ||
        (app.modFeatures && app.modFeatures.toLowerCase().includes(q))
    );
  }

  // Sort
  if (sort === 'popular') {
    results.sort((a, b) => b.downloads - a.downloads);
  } else if (sort === 'rating') {
    results.sort((a, b) => b.rating - a.rating);
  } else if (sort === 'views') {
    results.sort((a, b) => b.views - a.views);
  } else {
    // newest default
    results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const total = results.length;
  const startIndex = (page - 1) * limit;
  const items = results.slice(startIndex, startIndex + limit);

  res.json({
    items,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    hasMore: startIndex + limit < total,
  });
});

// App Details by slug
app.get('/api/apps/:slug', (req: Request, res: Response) => {
  const data = db.getData();
  const slug = req.params.slug;
  const appItem = data.apps.find((a) => a.slug === slug || a.id === slug);

  if (!appItem) {
    return res.status(404).json({ error: 'App not found' });
  }

  // Increment view counter
  appItem.views = (appItem.views || 0) + 1;
  db.save();

  // Find related apps in same category or same type
  const relatedApps = data.apps
    .filter(
      (a) =>
        a.id !== appItem.id &&
        a.status === 'published' &&
        (a.category.toLowerCase() === appItem.category.toLowerCase() || a.type === appItem.type)
    )
    .slice(0, 8);

  // Find more from developer
  const moreFromDev = data.apps
    .filter(
      (a) =>
        a.id !== appItem.id &&
        a.status === 'published' &&
        a.developer.toLowerCase() === appItem.developer.toLowerCase()
    )
    .slice(0, 4);

  res.json({
    app: appItem,
    relatedApps,
    moreFromDev,
  });
});

// Direct GET Download endpoint for instant browser/mobile file download
app.get('/api/download/app/:slug/:linkId', (req: Request, res: Response) => {
  const data = db.getData();
  const { slug, linkId } = req.params;
  const appItem = data.apps.find((a) => a.slug === slug || a.id === slug);

  if (!appItem) {
    return res.status(404).send('App not found');
  }

  const link = appItem.downloadLinks.find((l) => l.id === linkId) || appItem.downloadLinks[0];
  if (!link) {
    return res.status(404).send('Download link not configured');
  }

  // Increment download counter
  appItem.downloads = (appItem.downloads || 0) + 1;
  db.save();

  const safeFilename = `${appItem.slug}-${link.version.replace(/[^a-z0-9.]/gi, '-')}.apk`.toLowerCase();

  // If link is an uploaded file
  if (link.url && link.url.startsWith('/uploads/')) {
    const filename = path.basename(link.url);
    const filePath = path.join(uploadsDir, filename);
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      return res.download(filePath, safeFilename);
    }
  }

  // If link points to Telegram CDN path stored by the bot
  if (link.url && (link.url.startsWith('/api/download/telegram/') || link.url.startsWith('api/download/telegram/'))) {
    const telegramPath = link.url.startsWith('/') ? link.url : `/${link.url}`;
    return res.redirect(telegramPath);
  }

  // If link is a direct external URL
  if (link.url && (link.url.startsWith('http://') || link.url.startsWith('https://')) && !link.url.includes('example.com')) {
    return res.redirect(link.url);
  }

  // Fallback only for demo/sample apps that have no real file
  // Do NOT serve a fake tiny APK for real listings
  res.status(404).send(
    `Download file not available for "${appItem.title}". ` +
    `If this app was uploaded via Telegram Bot and is larger than 20MB, Telegram Bot API cannot stream it. ` +
    `Please host the APK on an external CDN (Google Drive / MediaFire / GitHub Releases) and paste the direct link in Admin.`
  );
});

// Download Link click info & counter increment
app.post('/api/apps/:slug/download/:linkId', rateLimiter(30, 60000), (req: Request, res: Response) => {
  const data = db.getData();
  const { slug, linkId } = req.params;
  const appItem = data.apps.find((a) => a.slug === slug || a.id === slug);

  if (!appItem) {
    return res.status(404).json({ error: 'App not found' });
  }

  const link = appItem.downloadLinks.find((l) => l.id === linkId);
  if (!link) {
    return res.status(404).json({ error: 'Download link not found' });
  }

  // Increment downloads count
  appItem.downloads = (appItem.downloads || 0) + 1;
  db.save();

  const fallbackUrl = `/api/download/app/${appItem.slug}/${link.id}`;
  let resolvedUrl = fallbackUrl;
  const u = (link.url || '').trim();
  if ((u.startsWith('http://') || u.startsWith('https://')) && !u.includes('example.com')) {
    resolvedUrl = u;
  } else if (u.startsWith('/api/download/') || u.startsWith('/uploads/')) {
    resolvedUrl = u;
  } else if (u.startsWith('api/download/') || u.startsWith('uploads/')) {
    resolvedUrl = `/${u}`;
  }

  res.json({
    success: true,
    title: appItem.title,
    version: link.version,
    size: link.size,
    downloadUrl: resolvedUrl,
    directDownloadUrl: resolvedUrl,
    directFileName: `${appItem.slug}-${link.version}.apk`.toLowerCase(),
    note: link.note || '',
  });
});

// Download physical uploaded file by filename
app.get('/api/download/file/:filename', (req: Request, res: Response) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(uploadsDir, filename);
  if (fs.existsSync(filePath)) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.download(filePath, filename);
  } else {
    res.status(404).send('File not found');
  }
});

// Direct Streaming Download endpoint from Telegram Storage CDN
app.get('/api/download/telegram/:fileId/:filename?', async (req: Request, res: Response) => {
  const { fileId, filename } = req.params;
  const bot = getTelegramBot();
  const safeFilename = filename || `app-download-${Date.now()}.apk`;

  if (!bot) {
    return res.status(503).json({ error: 'Telegram Bot Storage CDN is currently offline or bot token missing.' });
  }

  try {
    const fileLink = await bot.getFileLink(fileId);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    return res.redirect(fileLink);
  } catch (error: any) {
    console.error('Error getting Telegram file link:', error);
    const msg = (error?.message || '').toLowerCase();
    // Telegram Bot API hard limit: files larger than ~20MB cannot be downloaded via getFile
    if (msg.includes('file is too big') || msg.includes('too large') || msg.includes('20')) {
      return res.status(413).send(
        'This APK is larger than Telegram Bot API download limit (20 MB). ' +
        'Please re-upload using an external direct link (Google Drive / MediaFire / GitHub Releases) in Admin panel, ' +
        'or host the file on your own CDN.'
      );
    }
    return res.status(500).json({ error: 'Failed to stream file from Telegram.', details: error.message });
  }
});

// News / Tutorials
app.get('/api/news', (req: Request, res: Response) => {
  const data = db.getData();
  res.json(data.news);
});

app.get('/api/news/:slug', (req: Request, res: Response) => {
  const data = db.getData();
  const article = data.news.find((n) => n.slug === req.params.slug || n.id === req.params.slug);
  if (!article) {
    return res.status(404).json({ error: 'Article not found' });
  }
  article.views = (article.views || 0) + 1;
  db.save();
  res.json(article);
});

// Comments / Reviews for app
app.get('/api/comments/:appId', (req: Request, res: Response) => {
  const data = db.getData();
  const comments = data.comments
    .filter((c) => c.appId === req.params.appId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json(comments);
});

app.post('/api/comments/:appId', rateLimiter(5, 60000), (req: Request, res: Response) => {
  const data = db.getData();
  const appId = req.params.appId;
  const { authorName, content, rating } = req.body;

  if (!authorName || !content || !authorName.trim() || !content.trim()) {
    return res.status(400).json({ error: 'Name and comment are required.' });
  }

  const sanitizedRating = Math.max(1, Math.min(5, Number(rating) || 5));

  const newComment = {
    id: `comm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    appId,
    authorName: authorName.trim().slice(0, 40),
    rating: sanitizedRating,
    content: content.trim().slice(0, 800),
    createdAt: new Date().toISOString(),
    likes: 0,
  };

  data.comments.unshift(newComment);

  // Recalculate app rating average
  const appItem = data.apps.find((a) => a.id === appId || a.slug === appId);
  if (appItem) {
    const allAppComments = data.comments.filter((c) => c.appId === appItem.id);
    const totalRatingSum = allAppComments.reduce((acc, curr) => acc + curr.rating, 0);
    appItem.totalRatings = (appItem.totalRatings || 0) + 1;
    appItem.rating = Number((totalRatingSum / allAppComments.length).toFixed(1));
  }

  db.save();
  res.status(201).json(newComment);
});
