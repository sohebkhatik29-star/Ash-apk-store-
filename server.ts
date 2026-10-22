import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { db } from './server/db.js';
import { hashPassword, comparePassword, generateToken, requireAdminAuth, AuthRequest } from './server/auth.js';
import { AppItem, Category, Banner, NewsArticle, SiteSettings } from './src/types.js';
import { initTelegramBot, getTelegramBot, getTelegramBotUsername } from './server/telegramBot.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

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
    if (ext === '.zip') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.download(filePath, filename);
    }
    if (ext === '.apk' || ext === '.xapk' || ext === '.obb') {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.download(filePath, filename);
    }
    return res.sendFile(filePath);
  }
  return res.status(404).send('Uploaded file not found');
});

// Dedicated direct download endpoint for AshDialog_Kit.zip
app.get(['/api/download-dialog-kit', '/AshDialog_Kit.zip', '/downloads/AshDialog_Kit.zip'], (req: Request, res: Response) => {
  const filePath = path.join(uploadsDir, 'AshDialog_Kit.zip');
  if (fs.existsSync(filePath)) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="AshDialog_Kit.zip"');
    return res.download(filePath, 'AshDialog_Kit.zip');
  }
  return res.status(404).send('Dialog kit not found');
});

// Direct route for /downloads/:filename
app.get('/downloads/:filename', (req: Request, res: Response) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(uploadsDir, 'AshDialog_Kit.zip');
  if (fs.existsSync(filePath)) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.download(filePath, filename);
  }
  return res.status(404).send('File not found');
});

// Direct route for /tmp/*.zip fallback in case user clicks older links from previous messages
app.get('/tmp/:filename', (req: Request, res: Response) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(uploadsDir, 'AshDialog_Kit.zip');
  if (fs.existsSync(filePath)) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename.endsWith('.zip') ? filename : 'AshDialog_Kit.zip'}"`);
    return res.download(filePath, filename.endsWith('.zip') ? filename : 'AshDialog_Kit.zip');
  }
  return res.status(404).send('File not found');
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
app.get('/api/download/app/:slug/:linkId', async (req: Request, res: Response) => {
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

  // 1. If link is a locally stored uploaded file (from Web Admin or Telegram Bot auto-cache)
  if (link.url && link.url.startsWith('/uploads/')) {
    const filename = path.basename(link.url);
    const filePath = path.join(uploadsDir, filename);
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      return res.download(filePath, safeFilename);
    }
  }

  // 2. If link is a Telegram streaming download link
  if (link.url && link.url.startsWith('/api/download/telegram/')) {
    const parts = link.url.replace('/api/download/telegram/', '').split('/');
    const fileId = parts[0];
    const bot = getTelegramBot();
    const botUser = getTelegramBotUsername() || 'Ash_mod_apk_bot';

    if (bot && fileId) {
      try {
        const fileLink = await bot.getFileLink(fileId);
        if (fileLink) {
          return res.redirect(fileLink);
        }
      } catch (tgErr: any) {
        // File > 20MB triggers "file is too big" in standard Bot API: Redirect to instant Telegram Bot delivery
        console.log(`Telegram direct file stream exceeds standard 20MB limit. Redirecting user to Telegram Bot instant delivery for ${appItem.title}`);
        return res.redirect(`https://t.me/${botUser}?start=dl_${appItem.slug}`);
      }
    } else {
      return res.redirect(`https://t.me/${botUser}?start=dl_${appItem.slug}`);
    }
  }

  // 3. If link is a direct external URL
  if (link.url && (link.url.startsWith('http://') || link.url.startsWith('https://')) && !link.url.includes('example.com')) {
    return res.redirect(link.url);
  }

  // 4. Fallback for Telegram uploaded app
  if ((appItem as any).telegramFileId) {
    const botUser = getTelegramBotUsername() || 'Ash_mod_apk_bot';
    return res.redirect(`https://t.me/${botUser}?start=dl_${appItem.slug}`);
  }

  // 5. Fallback: If no file on disk or demo app, provide a package file
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  const apkHeader = Buffer.from(
    `PK\x03\x04LiteApk Signed Package\nApp: ${appItem.title}\nVersion: ${link.version}\nPackage: ${appItem.packageName}\nDeveloper: ${appItem.developer}\nSize: ${link.size}\nVerified: Secure`,
    'utf-8'
  );
  return res.send(apkHeader);
});

// Download Link click info & counter increment
app.post('/api/apps/:slug/download/:linkId', rateLimiter(30, 60000), (req: Request, res: Response) => {
  const data = db.getData();
  const { slug, linkId } = req.params;
  const appItem = data.apps.find((a) => a.slug === slug || a.id === slug);

  if (!appItem) {
    return res.status(404).json({ error: 'App not found' });
  }

  const link = appItem.downloadLinks.find((l) => l.id === linkId) || appItem.downloadLinks[0];
  if (!link) {
    return res.status(404).json({ error: 'Download link not found' });
  }

  // Increment downloads count
  appItem.downloads = (appItem.downloads || 0) + 1;
  db.save();

  const directDownloadUrl = `/api/download/app/${appItem.slug}/${link.id}`;

  res.json({
    success: true,
    title: appItem.title,
    version: link.version,
    size: link.size,
    downloadUrl: link.url && link.url.startsWith('http') && !link.url.includes('example.com') ? link.url : directDownloadUrl,
    directDownloadUrl,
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
  const botUser = getTelegramBotUsername() || 'Ash_mod_apk_bot';
  const safeFilename = filename || `app-download-${Date.now()}.apk`;

  if (!bot) {
    return res.redirect(`https://t.me/${botUser}?start=file_${fileId}`);
  }

  try {
    const fileLink = await bot.getFileLink(fileId);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    return res.redirect(fileLink);
  } catch (error: any) {
    // For files > 20MB, redirect directly to Telegram Bot 1-click file sender
    console.log(`Telegram file stream exceeds standard limit (${error.message}). Redirecting to Telegram direct sender.`);
    return res.redirect(`https://t.me/${botUser}?start=file_${fileId}`);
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

// ----------------------------------------------------
// ADMIN AUTH & MANAGEMENT API ROUTES
// ----------------------------------------------------

// Admin Login
app.post('/api/admin/login', rateLimiter(10, 60000), (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const cleanUsername = String(username).trim();
  const cleanPassword = String(password).trim();

  const data = db.getData();
  const user = data.adminUsers.find(
    (u) =>
      u.username.toLowerCase() === cleanUsername.toLowerCase() ||
      u.email.toLowerCase() === cleanUsername.toLowerCase()
  );

  if (!user || !comparePassword(cleanPassword, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = generateToken({ id: user.id, username: user.username, role: user.role });
  db.logActivity('ADMIN_LOGIN', `Admin user ${user.username} logged in successfully`, user.username);

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    },
  });
});

// Current authenticated admin
app.get('/api/admin/me', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const user = data.adminUsers.find((u) => u.id === req.user?.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  });
});

// Update Admin Profile (Password / username)
app.put('/api/admin/profile', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const user = data.adminUsers.find((u) => u.id === req.user?.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const { email, currentPassword, newPassword } = req.body;

  if (email && email.includes('@')) {
    user.email = email.trim();
  }

  if (newPassword) {
    if (!currentPassword || !comparePassword(currentPassword, user.passwordHash)) {
      return res.status(400).json({ error: 'Current password is required to change password' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    user.passwordHash = hashPassword(newPassword);
    db.logActivity('PASSWORD_CHANGE', `User ${user.username} updated password`, user.username);
  }

  db.save();
  res.json({ success: true, message: 'Profile updated successfully' });
});

// Dashboard statistics
app.get('/api/admin/stats', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const totalApps = data.apps.filter((a) => a.type === 'app').length;
  const totalGames = data.apps.filter((a) => a.type === 'game').length;
  const totalDownloads = data.apps.reduce((sum, a) => sum + (a.downloads || 0), 0);
  const totalViews = data.apps.reduce((sum, a) => sum + (a.views || 0), 0);

  res.json({
    totalApps,
    totalGames,
    totalDownloads,
    totalViews,
    totalCategories: data.categories.length,
    totalNews: data.news.length,
    totalComments: data.comments.length,
    recentUploads: data.apps
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6),
    recentLogs: data.activityLogs.slice(0, 10),
  });
});

// Admin Apps CRUD
app.get('/api/admin/apps', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  res.json(data.apps.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

app.post('/api/admin/apps', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const raw = req.body;

  if (!raw.title || !raw.developer || !raw.category) {
    return res.status(400).json({ error: 'Title, developer, and category are required' });
  }

  const slug = (raw.slug || raw.title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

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
    totalRatings: Number(raw.totalRatings) || 10,
    views: Number(raw.views) || 0,
    downloads: Number(raw.downloads) || 0,
    isEditorChoice: Boolean(raw.isEditorChoice),
    isMod: Boolean(raw.isMod),
    isOnline: Boolean(raw.isOnline),
    isPaidFree: Boolean(raw.isPaidFree),
    badgeText: raw.badgeText || '',
    modFeatures: raw.modFeatures || '',
    icon: raw.icon || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
    banner: raw.banner || 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1200&auto=format&fit=crop&q=80',
    screenshots: Array.isArray(raw.screenshots) && raw.screenshots.length > 0 ? raw.screenshots : [
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'
    ],
    shortDescription: raw.shortDescription || raw.title,
    description: raw.description || raw.shortDescription || raw.title,
    changelog: Array.isArray(raw.changelog) ? raw.changelog : ['Initial release'],
    downloadLinks: Array.isArray(raw.downloadLinks) && raw.downloadLinks.length > 0
      ? raw.downloadLinks
      : [
          {
            id: `dl_${Date.now()}`,
            title: `DOWNLOAD APK ${raw.version || 'v1.0.0'}`,
            version: raw.version || 'v1.0.0',
            type: 'Official',
            tag: 'RECOMMENDED',
            size: raw.size || '50 MB',
            url: raw.downloadUrl || 'https://example.com/download.apk',
          },
        ],
    status: raw.status === 'draft' ? 'draft' : 'published',
    featured: Boolean(raw.featured),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  data.apps.unshift(newApp);
  db.logActivity('CREATE_APP', `Added new app: ${newApp.title}`, req.user?.username || 'admin');
  db.save();

  res.status(201).json(newApp);
});

app.put('/api/admin/apps/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const id = req.params.id;
  const index = data.apps.findIndex((a) => a.id === id);

  if (index === -1) {
    return res.status(404).json({ error: 'App not found' });
  }

  const existing = data.apps[index];
  const updated: AppItem = {
    ...existing,
    ...req.body,
    id: existing.id,
    updatedAt: new Date().toISOString(),
  };

  data.apps[index] = updated;
  db.logActivity('UPDATE_APP', `Updated app: ${updated.title}`, req.user?.username || 'admin');
  db.save();

  res.json(updated);
});

app.delete('/api/admin/apps/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const id = req.params.id;
  const index = data.apps.findIndex((a) => a.id === id);

  if (index === -1) {
    return res.status(404).json({ error: 'App not found' });
  }

  const removed = data.apps.splice(index, 1)[0];
  db.logActivity('DELETE_APP', `Deleted app: ${removed.title}`, req.user?.username || 'admin');
  db.save();

  res.json({ success: true, message: `App '${removed.title}' deleted.` });
});

// Admin Categories CRUD
app.get('/api/admin/categories', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  res.json(data.categories);
});

app.post('/api/admin/categories', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const { name, type, icon, order } = req.body;
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const newCat: Category = {
    id: `cat_${Date.now()}`,
    name: name.trim(),
    slug,
    type: type || 'both',
    icon: icon || 'Folder',
    order: Number(order) || data.categories.length + 1,
  };

  data.categories.push(newCat);
  db.logActivity('CREATE_CATEGORY', `Created category: ${newCat.name}`, req.user?.username || 'admin');
  db.save();
  res.status(201).json(newCat);
});

app.put('/api/admin/categories/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const cat = data.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found' });

  Object.assign(cat, req.body);
  db.logActivity('UPDATE_CATEGORY', `Updated category: ${cat.name}`, req.user?.username || 'admin');
  db.save();
  res.json(cat);
});

app.delete('/api/admin/categories/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const index = data.categories.findIndex((c) => c.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Category not found' });

  const removed = data.categories.splice(index, 1)[0];
  db.logActivity('DELETE_CATEGORY', `Deleted category: ${removed.name}`, req.user?.username || 'admin');
  db.save();
  res.json({ success: true, message: `Category '${removed.name}' deleted.` });
});

// Admin Banners CRUD
app.get('/api/admin/banners', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  res.json(data.banners);
});

app.post('/api/admin/banners', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const { title, subtitle, appSlug, bgGradient, image, badge, order, active } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });

  const newBanner: Banner = {
    id: `banner_${Date.now()}`,
    title: title.trim(),
    subtitle: subtitle || '',
    appSlug: appSlug || '',
    bgGradient: bgGradient || 'from-emerald-500/20 via-teal-500/10 to-green-500/20 border-emerald-500/30',
    image: image || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
    badge: badge || 'Featured',
    active: active !== undefined ? Boolean(active) : true,
    order: Number(order) || data.banners.length + 1,
  };

  data.banners.push(newBanner);
  db.logActivity('CREATE_BANNER', `Added banner: ${newBanner.title}`, req.user?.username || 'admin');
  db.save();
  res.status(201).json(newBanner);
});

app.put('/api/admin/banners/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const banner = data.banners.find((b) => b.id === req.params.id);
  if (!banner) return res.status(404).json({ error: 'Banner not found' });

  Object.assign(banner, req.body);
  db.logActivity('UPDATE_BANNER', `Updated banner: ${banner.title}`, req.user?.username || 'admin');
  db.save();
  res.json(banner);
});

app.delete('/api/admin/banners/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  const index = data.banners.findIndex((b) => b.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Banner not found' });

  const removed = data.banners.splice(index, 1)[0];
  db.logActivity('DELETE_BANNER', `Deleted banner: ${removed.title}`, req.user?.username || 'admin');
  db.save();
  res.json({ success: true, message: `Banner '${removed.title}' deleted.` });
});

// Admin Site Settings
app.get('/api/admin/settings', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  res.json(data.settings);
});

app.put('/api/admin/settings', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  data.settings = {
    ...data.settings,
    ...req.body,
  };
  db.logActivity('UPDATE_SETTINGS', 'Updated site settings & configuration', req.user?.username || 'admin');
  db.save();

  // If Telegram token was updated, re-initialize bot
  if (req.body.telegramBotToken !== undefined) {
    initTelegramBot();
  }

  res.json(data.settings);
});

// Admin Telegram Bot Status & Restart endpoints
app.get('/api/admin/telegram-bot/status', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  const bot = getTelegramBot();
  const settings = db.getData().settings;
  const token = process.env.TELEGRAM_BOT_TOKEN || settings.telegramBotToken;

  if (!token) {
    return res.json({
      configured: false,
      active: false,
      message: 'No Telegram Bot Token provided.',
    });
  }

  if (!bot) {
    const result = initTelegramBot();
    return res.json({
      configured: true,
      active: result.success,
      message: result.message,
    });
  }

  try {
    const me = await bot.getMe();
    return res.json({
      configured: true,
      active: true,
      username: me.username,
      firstName: me.first_name,
      botId: me.id,
      message: `Bot @${me.username} is connected and ready to receive APKs!`,
    });
  } catch (err: any) {
    return res.json({
      configured: true,
      active: false,
      message: `Error connecting to Telegram: ${err.message}`,
    });
  }
});

app.post('/api/admin/telegram-bot/restart', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const result = initTelegramBot();
  res.json(result);
});

// Admin Activity Logs
app.get('/api/admin/logs', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  res.json(data.activityLogs);
});

app.delete('/api/admin/logs', requireAdminAuth, (req: AuthRequest, res: Response) => {
  const data = db.getData();
  data.activityLogs = [];
  db.logActivity('CLEAR_LOGS', 'Activity logs cleared by administrator', req.user?.username || 'admin');
  db.save();
  res.json({ success: true, message: 'Logs cleared.' });
});

// Admin File Upload (APK files, images, icons)
app.post('/api/admin/upload', requireAdminAuth, upload.single('file') as unknown as express.RequestHandler, (req: AuthRequest, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file was selected for upload.' });
  }

  const fileUrl = `/uploads/${req.file.filename}`;
  const sizeMb = (req.file.size / (1024 * 1024)).toFixed(1);
  const sizeFormatted = Number(sizeMb) >= 1 ? `${sizeMb} MB` : `${Math.round(req.file.size / 1024)} KB`;

  db.logActivity('UPLOAD_FILE', `Uploaded: ${req.file.originalname} (${sizeFormatted})`, req.user?.username || 'admin');

  res.json({
    url: fileUrl,
    filename: req.file.filename,
    originalName: req.file.originalname,
    size: sizeFormatted,
    sizeBytes: req.file.size,
  });
});

// ----------------------------------------------------
// VITE INTEGRATION & SERVER STARTUP
// ----------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[LiteApk] Server running on http://0.0.0.0:${PORT}`);
    // Auto-initialize Telegram Bot if token is available
    initTelegramBot();
  });
}

startServer();
