import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

interface AuthenticatedRequest extends Request {
  adminUid?: string;
}

interface UploadSession {
  uploadId: string;
  adminUid: string;
  uploadType: 'icon' | 'screenshot' | 'apk';
  ext: string;
  expectedSize: number;
  totalChunks: number;
  receivedChunks: number;
  receivedBytes: number;
  tmpPath: string;
  createdAt: number;
}

const MAX_APK_BYTES = 3 * 1024 * 1024 * 1024; // 3 GB
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_CHUNK_BYTES = 10 * 1024 * 1024; // 10 MB per chunk

const rootDir = process.cwd();
const configPath = path.resolve(rootDir, 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const uploadsBaseDir = path.resolve(rootDir, 'uploads');
const uploadsTmpDir = path.resolve(uploadsBaseDir, 'tmp');
const uploadSubdirs = ['icons', 'screenshots', 'apks', 'tmp'] as const;
for (const sub of uploadSubdirs) {
  fs.mkdirSync(path.join(uploadsBaseDir, sub), { recursive: true });
}

// Clean up abandoned temp upload files on startup
try {
  for (const entry of fs.readdirSync(uploadsTmpDir)) {
    const entryPath = path.resolve(uploadsTmpDir, entry);
    if (entryPath.startsWith(uploadsTmpDir + path.sep)) {
      fs.rmSync(entryPath, { force: true });
    }
  }
} catch {
  // ignore cleanup errors
}

const uploadSessions = new Map<string, UploadSession>();

const DEFAULT_ADMIN_EMAILS = new Set(
  [
    'sohebkhatik29@gmail.com',
    ...(process.env.ADMIN_EMAILS ? process.env.ADMIN_EMAILS.split(',').map((s) => s.trim().toLowerCase()) : []),
  ].filter(Boolean)
);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hasValidMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false;
  if (ext === '.png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (ext === '.apk') {
    // Valid APK packages are ZIP archives starting with PK\x03\x04
    return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }
  return false;
}

function readHeaderBytes(filePath: string, length = 12): Buffer {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function moveFileSafe(srcPath: string, destPath: string) {
  try {
    fs.renameSync(srcPath, destPath);
  } catch {
    fs.copyFileSync(srcPath, destPath);
    fs.unlinkSync(srcPath);
  }
}

function validateUploadMeta(uploadType: string, originalName: string, fileSize: number): { ext: string } | { error: string } {
  if (uploadType !== 'icon' && uploadType !== 'screenshot' && uploadType !== 'apk') {
    return { error: 'Invalid upload type specified.' };
  }
  const ext = path.extname(originalName || '').toLowerCase();
  if (uploadType === 'apk') {
    if (ext !== '.apk') {
      return { error: 'Only authorized .apk package files are permitted for APK upload.' };
    }
    if (fileSize <= 0 || fileSize > MAX_APK_BYTES) {
      return { error: 'APK file size must be between 1 byte and 3 GB.' };
    }
  } else {
    const allowedImageExts = new Set(['.png', '.jpg', '.jpeg', '.webp']);
    if (!allowedImageExts.has(ext)) {
      return { error: 'Only PNG, JPG, JPEG, or WebP images are allowed.' };
    }
    if (fileSize <= 0 || fileSize > MAX_IMAGE_BYTES) {
      return { error: 'Image file size must be between 1 byte and 10 MB.' };
    }
  }
  return { ext };
}

const singleUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsTmpDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: MAX_APK_BYTES,
    files: 1,
  },
});

const chunkUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CHUNK_BYTES,
    files: 1,
  },
});

async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in as an administrator.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !DEFAULT_ADMIN_EMAILS.has(email)) {
      res.status(403).json({ error: 'Access denied. Verified administrator privileges required.' });
      return;
    }
    req.adminUid = decoded.uid;
    next();
  } catch (err) {
    console.error('Auth verification failed:', err instanceof Error ? err.message : err);
    res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}

async function fetchPublishedAppsForSitemap(): Promise<Array<{ slug: string; updatedAt?: string }>> {
  try {
    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(dbId)}/documents:runQuery?key=${encodeURIComponent(
      firebaseConfig.apiKey
    )}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'apps' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'publicationStatus' },
              op: 'EQUAL',
              value: { stringValue: 'published' },
            },
          },
          limit: 500,
        },
      }),
    });

    if (!response.ok) return [];
    const rows = (await response.json()) as Array<{
      document?: {
        fields?: {
          slug?: { stringValue?: string };
          updatedAt?: { timestampValue?: string };
        };
      };
    }>;

    const results: Array<{ slug: string; updatedAt?: string }> = [];
    for (const row of rows) {
      const slug = row.document?.fields?.slug?.stringValue;
      if (slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        results.push({
          slug,
          updatedAt: row.document?.fields?.updatedAt?.timestampValue,
        });
      }
    }
    return results;
  } catch {
    return [];
  }
}

function getRequestOrigin(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

async function finalizeUploadedFile(
  tmpPath: string,
  uploadType: 'icon' | 'screenshot' | 'apk',
  ext: string,
  actualSize: number
) {
  const header = readHeaderBytes(tmpPath, 12);
  if (!hasValidMagicBytes(header, ext)) {
    fs.rmSync(tmpPath, { force: true });
    throw new Error(
      uploadType === 'apk'
        ? 'Invalid APK signature. File does not appear to be a valid Android package archive.'
        : 'File contents do not match the declared image format.'
    );
  }

  const folderMap = {
    icon: 'icons',
    screenshot: 'screenshots',
    apk: 'apks',
  } as const;
  const targetSubdir = folderMap[uploadType];
  const targetDir = path.resolve(uploadsBaseDir, targetSubdir);
  const safeFileName = `${crypto.randomUUID()}${ext}`;
  const resolvedTarget = path.resolve(targetDir, safeFileName);

  if (!resolvedTarget.startsWith(targetDir + path.sep)) {
    fs.rmSync(tmpPath, { force: true });
    throw new Error('Invalid target path.');
  }

  const sha256Checksum = await computeFileSha256(tmpPath);
  moveFileSafe(tmpPath, resolvedTarget);

  return {
    url: `/uploads/${targetSubdir}/${safeFileName}`,
    sizeFormatted: formatFileSize(actualSize),
    sizeBytes: actualSize,
    sha256Checksum,
    fileName: safeFileName,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'ash-store' });
  });

  // Chunked upload initialization (supports up to 500 MB APKs cleanly through proxies)
  app.post('/api/upload/init', requireAdmin, express.json(), (req: AuthenticatedRequest, res) => {
    const uploadType = String(req.body?.uploadType || '').trim();
    const fileName = String(req.body?.fileName || '').trim();
    const fileSize = Number(req.body?.fileSize || 0);
    const totalChunks = Number(req.body?.totalChunks || 0);

    const validated = validateUploadMeta(uploadType, fileName, fileSize);
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }

    if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 2000) {
      res.status(400).json({ error: 'Invalid chunk count for upload.' });
      return;
    }

    const uploadId = crypto.randomUUID();
    const tmpPath = path.resolve(uploadsTmpDir, `${uploadId}.part`);
    if (!tmpPath.startsWith(uploadsTmpDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(tmpPath, Buffer.alloc(0));
    uploadSessions.set(uploadId, {
      uploadId,
      adminUid: req.adminUid || '',
      uploadType: uploadType as 'icon' | 'screenshot' | 'apk',
      ext: validated.ext,
      expectedSize: fileSize,
      totalChunks,
      receivedChunks: 0,
      receivedBytes: 0,
      tmpPath,
      createdAt: Date.now(),
    });

    res.json({ uploadId });
  });

  // Append individual <= 6 MB chunk to temp file
  app.post(
    '/api/upload/chunk',
    requireAdmin,
    chunkUpload.single('chunk'),
    (req: AuthenticatedRequest, res) => {
      const uploadId = String(req.headers['x-upload-id'] || '').trim();
      const chunkIndex = Number(req.headers['x-chunk-index']);
      const file = req.file;

      if (!uploadId || !file || !Number.isInteger(chunkIndex)) {
        res.status(400).json({ error: 'Missing chunk metadata or payload.' });
        return;
      }

      const session = uploadSessions.get(uploadId);
      if (!session || session.adminUid !== req.adminUid) {
        res.status(404).json({ error: 'Upload session not found or unauthorized.' });
        return;
      }

      if (chunkIndex !== session.receivedChunks) {
        res.status(400).json({
          error: `Unexpected chunk order (expected ${session.receivedChunks}, got ${chunkIndex}).`,
        });
        return;
      }

      const maxAllowed = session.uploadType === 'apk' ? MAX_APK_BYTES : MAX_IMAGE_BYTES;
      if (session.receivedBytes + file.size > maxAllowed) {
        fs.rmSync(session.tmpPath, { force: true });
        uploadSessions.delete(uploadId);
        res.status(400).json({ error: 'Uploaded file exceeds maximum permitted size.' });
        return;
      }

      fs.appendFileSync(session.tmpPath, file.buffer);
      session.receivedChunks += 1;
      session.receivedBytes += file.size;

      res.json({
        receivedChunks: session.receivedChunks,
        totalChunks: session.totalChunks,
        receivedBytes: session.receivedBytes,
      });
    }
  );

  // Finalize chunked upload, verify magic signature + SHA-256, publish to /uploads
  app.post('/api/upload/complete', requireAdmin, express.json(), async (req: AuthenticatedRequest, res) => {
    const uploadId = String(req.body?.uploadId || '').trim();
    const session = uploadSessions.get(uploadId);

    if (!session || session.adminUid !== req.adminUid) {
      res.status(404).json({ error: 'Upload session not found or unauthorized.' });
      return;
    }

    try {
      if (session.receivedChunks !== session.totalChunks) {
        fs.rmSync(session.tmpPath, { force: true });
        uploadSessions.delete(uploadId);
        res.status(400).json({ error: 'Upload incomplete: missing file chunks.' });
        return;
      }

      const stat = fs.statSync(session.tmpPath);
      const result = await finalizeUploadedFile(
        session.tmpPath,
        session.uploadType,
        session.ext,
        stat.size
      );
      uploadSessions.delete(uploadId);
      res.json(result);
    } catch (err) {
      fs.rmSync(session.tmpPath, { force: true });
      uploadSessions.delete(uploadId);
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to finalize uploaded file.',
      });
    }
  });

  // Single-request upload fallback (streamed to disk via multer.diskStorage)
  app.post('/api/upload', requireAdmin, singleUpload.single('file'), async (req, res) => {
    const file = req.file;
    try {
      const uploadType = String(req.body?.uploadType || '').trim();
      if (!file) {
        res.status(400).json({ error: 'No file selected for upload.' });
        return;
      }

      const validated = validateUploadMeta(uploadType, file.originalname, file.size);
      if ('error' in validated) {
        fs.rmSync(file.path, { force: true });
        res.status(400).json({ error: validated.error });
        return;
      }

      const result = await finalizeUploadedFile(
        file.path,
        uploadType as 'icon' | 'screenshot' | 'apk',
        validated.ext,
        file.size
      );
      res.json(result);
    } catch (err) {
      if (file?.path) fs.rmSync(file.path, { force: true });
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to process uploaded file.',
      });
    }
  });

  app.get('/api/check-local-file', (req, res) => {
    const rawUrl = String(req.query.url || '');
    let relPath = '';
    if (rawUrl.startsWith('/uploads/')) {
      relPath = rawUrl.slice('/uploads/'.length);
    } else {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.pathname.startsWith('/uploads/')) {
          relPath = parsed.pathname.slice('/uploads/'.length);
        }
      } catch {
        res.json({ available: false });
        return;
      }
    }

    if (!relPath) {
      res.json({ available: false });
      return;
    }

    const resolved = path.resolve(uploadsBaseDir, relPath);
    if (!resolved.startsWith(uploadsBaseDir + path.sep)) {
      res.json({ available: false });
      return;
    }
    try {
      const stat = fs.statSync(resolved);
      res.json({ available: stat.isFile() && stat.size > 0, sizeBytes: stat.size });
    } catch {
      res.json({ available: false });
    }
  });

  // Serve uploaded icons, screenshots, and APKs with Range resume & clean APK filename
  app.use(
    '/uploads',
    (req, res, next) => {
      const cleaned = req.path.replace(/^\/+/, '');
      if (cleaned.startsWith('tmp/') || cleaned === 'tmp') {
        res.status(403).end('Forbidden');
        return;
      }
      const resolved = path.resolve(uploadsBaseDir, cleaned);
      if (!resolved.startsWith(uploadsBaseDir + path.sep)) {
        res.status(403).end('Forbidden');
        return;
      }
      if (resolved.toLowerCase().endsWith('.apk')) {
        const rawDownloadName = String(req.query.downloadName || '').trim();
        const safeDownloadName =
          rawDownloadName && /^[a-zA-Z0-9._-]+$/.test(rawDownloadName) && rawDownloadName.toLowerCase().endsWith('.apk')
            ? rawDownloadName
            : path.basename(resolved);
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
        res.setHeader('Cache-Control', 'public, max-age=31536000');
      }
      next();
    },
    express.static(uploadsBaseDir, {
      fallthrough: false,
      acceptRanges: true,
    })
  );

  app.use('/uploads', (_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(404).json({ error: 'Requested file not found.' });
  });

  app.get('/robots.txt', (req, res) => {
    const origin = getRequestOrigin(req);
    res.type('text/plain');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/\n\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const origin = getRequestOrigin(req);
    const staticPaths = [
      { loc: '/', changefreq: 'daily', priority: '1.0' },
      { loc: '/apps', changefreq: 'daily', priority: '0.9' },
      { loc: '/categories', changefreq: 'weekly', priority: '0.8' },
      { loc: '/about', changefreq: 'monthly', priority: '0.5' },
      { loc: '/contact', changefreq: 'monthly', priority: '0.5' },
      { loc: '/privacy', changefreq: 'yearly', priority: '0.3' },
      { loc: '/terms', changefreq: 'yearly', priority: '0.3' },
      { loc: '/disclaimer', changefreq: 'yearly', priority: '0.3' },
    ];
    const publishedApps = await fetchPublishedAppsForSitemap();

    const urlsXml = [
      ...staticPaths.map(
        (p) =>
          `  <url>\n    <loc>${escapeXml(`${origin}${p.loc}`)}</loc>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`
      ),
      ...publishedApps.map((a) => {
        const lastmod = a.updatedAt ? `\n    <lastmod>${escapeXml(a.updatedAt.slice(0, 10))}</lastmod>` : '';
        return `  <url>\n    <loc>${escapeXml(`${origin}/apps/${a.slug}`)}</loc>${lastmod}\n    <changefreq>weekly</changefreq>\n    <priority>0.85</priority>\n  </url>`;
      }),
    ].join('\n');

    res.type('application/xml');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`
    );
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Ensure Multer / upload errors always return clean JSON instead of HTML
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/')) {
      if (err instanceof multer.MulterError) {
        const message =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'File exceeds the maximum allowed upload size.'
            : err.message;
        res.status(400).json({ error: message });
        return;
      }
      const message = err instanceof Error ? err.message : 'Unexpected server error.';
      res.status(500).json({ error: message });
      return;
    }
    next(err);
  });

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`ASH STORE server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ASH STORE server:', err);
  process.exit(1);
});
