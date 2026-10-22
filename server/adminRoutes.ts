import { Request, Response, Express } from 'express';
import path from 'path';
import multer from 'multer';
import { db } from './db.js';
import { requireAdminAuth, AuthRequest, hashPassword } from './auth.js';
import { AppItem, Category, Banner, SiteSettings } from '../src/types.js';

function cleanScreenshotList(raw: any): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((s: any) => String(s || '').trim())
    .filter((s: string) => s.startsWith('http') || s.startsWith('/'));
}

export function setupAdminRoutes(app: Express, uploadsDir: string) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const cleanBase = path.basename(file.originalname, ext).replace(/[^a-z0-9]/gi, '-').toLowerCase();
      cb(null, `${Date.now()}-${cleanBase}${ext}`);
    },
  });
  const upload = multer({ storage, limits: { fileSize: 300 * 1024 * 1024 } });

  app.put('/api/admin/profile', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const user = data.adminUsers.find((u: any) => u.id === req.user?.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const { username, email, newPassword } = req.body || {};
    if (username) user.username = String(username).trim();
    if (email) user.email = String(email).trim();
    if (newPassword && String(newPassword).length >= 6) user.passwordHash = hashPassword(String(newPassword));
    db.save();
    res.json({ id: user.id, username: user.username, email: user.email, role: user.role });
  });

  app.post('/api/admin/apps', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    const raw = req.body;
    if (!raw.title || !raw.developer || !raw.category) {
      return res.status(400).json({ error: 'Title, developer, and category are required' });
    }
    const slug = (raw.slug || raw.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const screenshots = cleanScreenshotList(raw.screenshots);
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
      shortDescription: raw.shortDescription || raw.title,
      description: raw.description || raw.shortDescription || raw.title,
      changelog: Array.isArray(raw.changelog) ? raw.changelog : ['Initial release'],
      downloadLinks: Array.isArray(raw.downloadLinks) ? raw.downloadLinks : [],
      status: raw.status === 'draft' ? 'draft' : 'published',
      featured: Boolean(raw.featured),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    data.apps.unshift(newApp);
    db.save();
    db.logActivity('CREATE_APP', `Created app: ${newApp.title}`, req.user?.username || 'admin');
    res.status(201).json(newApp);
  });

  app.put('/api/admin/apps/:id', requireAdminAuth, (req: AuthRequest, res: Response) => {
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
      screenshots,
      downloadLinks: Array.isArray(raw.downloadLinks) ? raw.downloadLinks : existing.downloadLinks,
    };
    data.apps[index] = updated;
    db.save();
    db.logActivity('UPDATE_APP', `Updated app: ${updated.title}`, req.user?.username || 'admin');
    res.json(updated);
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

  app.put('/api/admin/settings', requireAdminAuth, (req: AuthRequest, res: Response) => {
    const data = db.getData();
    data.settings = { ...data.settings, ...req.body };
    db.save();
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

  app.post('/api/admin/upload', requireAdminAuth, upload.single('file') as any, (req: AuthRequest, res: Response) => {
    if (!req.file) return res.status(400).json({ error: 'No file was selected for upload.' });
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
}
