import fs from 'fs';
import path from 'path';
import { GridFSBucket } from 'mongodb';
import { db } from './db.js';

export const MAX_GRIDFS_FILE_BYTES = 35 * 1024 * 1024; // 35 MB cap to fit safely inside MongoDB Atlas Free Tier (512 MB)

const restoreLocks = new Map<string, Promise<boolean>>();

function sanitizeFilename(raw: string): string | null {
  const clean = path.basename(String(raw || '').split('?')[0]);
  if (!clean || clean === '.' || clean === '..') return null;
  return clean;
}

function getBucket(): GridFSBucket | null {
  const mongoDb = db.getMongoDb();
  if (!mongoDb) return null;
  return new GridFSBucket(mongoDb, { bucketName: 'uploads' });
}

export async function saveFileToGridFS(filePath: string, rawFilename: string, contentType?: string): Promise<boolean> {
  try {
    const bucket = getBucket();
    const filename = sanitizeFilename(rawFilename);
    if (!bucket || !filename || !fs.existsSync(filePath)) return false;

    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_GRIDFS_FILE_BYTES) {
      return false;
    }

    const existing = await bucket.find({ filename }).toArray();
    for (const fileDoc of existing) {
      await bucket.delete(fileDoc._id).catch(() => {});
    }

    await new Promise<void>((resolve, reject) => {
      const readStream = fs.createReadStream(filePath);
      const uploadStream = bucket.openUploadStream(filename, {
        metadata: {
          contentType: contentType || 'application/octet-stream',
          sizeBytes: stat.size,
          uploadedAt: new Date().toISOString(),
        },
      });
      readStream.on('error', reject);
      uploadStream.on('error', reject);
      uploadStream.on('finish', () => resolve());
      readStream.pipe(uploadStream);
    });

    return true;
  } catch (err: any) {
    console.error('[AshApk] GridFS upload error:', err?.message || err);
    return false;
  }
}

export async function hasFileInGridFS(rawFilename: string): Promise<boolean> {
  try {
    const bucket = getBucket();
    const filename = sanitizeFilename(rawFilename);
    if (!bucket || !filename) return false;
    const found = await bucket.find({ filename }).limit(1).toArray();
    return found.length > 0;
  } catch {
    return false;
  }
}

export async function restoreFileFromGridFS(rawFilename: string, destPath: string): Promise<boolean> {
  const filename = sanitizeFilename(rawFilename);
  if (!filename) return false;

  const existingLock = restoreLocks.get(filename);
  if (existingLock) return existingLock;

  const task = (async () => {
    try {
      if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
        return true;
      }
      const bucket = getBucket();
      if (!bucket) return false;

      const found = await bucket.find({ filename }).sort({ uploadDate: -1 }).limit(1).toArray();
      if (!found.length) return false;

      const dir = path.dirname(destPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const tmpPath = `${destPath}.gridfs.part`;
      await new Promise<void>((resolve, reject) => {
        const dlStream = bucket.openDownloadStream(found[0]._id);
        const writeStream = fs.createWriteStream(tmpPath);
        dlStream.on('error', reject);
        writeStream.on('error', reject);
        writeStream.on('finish', () => {
          writeStream.close();
          resolve();
        });
        dlStream.pipe(writeStream);
      });

      if (fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 0) {
        fs.renameSync(tmpPath, destPath);
        return true;
      }
      fs.rmSync(tmpPath, { force: true });
      return false;
    } catch (err: any) {
      console.error('[AshApk] GridFS restore error:', err?.message || err);
      return false;
    } finally {
      restoreLocks.delete(filename);
    }
  })();

  restoreLocks.set(filename, task);
  return task;
}

function parseGridFsRange(rangeHeader: string | undefined, totalSize: number): {
  status: 200 | 206 | 416;
  start: number;
  end: number;
  isRange: boolean;
} {
  if (!rangeHeader || totalSize <= 0) {
    return { status: 200, start: 0, end: Math.max(0, totalSize - 1), isRange: false };
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    return { status: 200, start: 0, end: Math.max(0, totalSize - 1), isRange: false };
  }
  const rawStart = match[1];
  const rawEnd = match[2];
  let start = 0;
  let end = totalSize - 1;
  if (rawStart === '' && rawEnd !== '') {
    const suffix = parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      return { status: 416, start: 0, end: 0, isRange: true };
    }
    start = Math.max(0, totalSize - suffix);
  } else {
    start = parseInt(rawStart, 10);
    end = rawEnd !== '' ? Math.min(totalSize - 1, parseInt(rawEnd, 10)) : totalSize - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalSize || end < start) {
    return { status: 416, start: 0, end: 0, isRange: true };
  }
  return { status: 206, start, end, isRange: true };
}

export async function streamFileFromGridFS(
  rawFilename: string,
  destPath: string,
  req: { method: string; headers: Record<string, any> },
  res: any,
  downloadFilename: string
): Promise<'sent' | 'not_found'> {
  const filename = sanitizeFilename(rawFilename);
  if (!filename) return 'not_found';

  const bucket = getBucket();
  if (!bucket) return 'not_found';

  const found = await bucket.find({ filename }).sort({ uploadDate: -1 }).limit(1).toArray().catch(() => []);
  if (!found.length) return 'not_found';

  const fileDoc = found[0];
  const totalSize = Number(fileDoc.length || fileDoc.metadata?.sizeBytes || 0);
  if (!Number.isFinite(totalSize) || totalSize <= 0) return 'not_found';

  const ext = path.extname(destPath || downloadFilename).toLowerCase();
  const isPackage = ['.apk', '.xapk', '.apks', '.zip', '.obb'].includes(ext);
  const contentType = isPackage
    ? 'application/vnd.android.package-archive'
    : (fileDoc.metadata?.contentType || 'application/octet-stream');

  const range = parseGridFsRange(String(req.headers.range || ''), totalSize);
  if (range.status === 416) {
    res.setHeader('Content-Range', `bytes */${totalSize}`);
    res.status(416).end();
    return 'sent';
  }

  const chunkLength = range.end - range.start + 1;
  res.setHeader('Content-Type', contentType);
  if (isPackage) {
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Content-Length', String(chunkLength));
  if (range.isRange) {
    res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${totalSize}`);
  }
  res.status(range.status);

  if (req.method === 'HEAD') {
    res.end();
    return 'sent';
  }

  res.flushHeaders?.();

  const shouldCacheToDisk =
    !range.isRange &&
    !fs.existsSync(destPath) &&
    !restoreLocks.has(filename);

  const tmpCachePath = shouldCacheToDisk ? `${destPath}.gridfs.stream.${Date.now()}.part` : null;
  let cacheStream: fs.WriteStream | null = null;
  if (tmpCachePath) {
    const dir = path.dirname(destPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cacheStream = fs.createWriteStream(tmpCachePath);
    cacheStream.on('error', () => {
      try { cacheStream?.destroy(); } catch {}
      cacheStream = null;
      fs.rmSync(tmpCachePath, { force: true });
    });
  }

  await new Promise<void>((resolve) => {
    let clientClosed = false;
    let settled = false;
    let writtenBytes = 0;

    const dlStream = bucket.openDownloadStream(fileDoc._id, {
      start: range.start,
      end: range.end + 1,
    });

    const cleanup = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (cacheStream) {
        const ws = cacheStream;
        cacheStream = null;
        if (ok && writtenBytes === totalSize && tmpCachePath && !fs.existsSync(destPath)) {
          ws.end(() => {
            try {
              if (fs.existsSync(tmpCachePath) && fs.statSync(tmpCachePath).size === totalSize) {
                fs.renameSync(tmpCachePath, destPath);
              } else {
                fs.rmSync(tmpCachePath, { force: true });
              }
            } catch {
              fs.rmSync(tmpCachePath, { force: true });
            }
          });
        } else {
          ws.destroy();
          if (tmpCachePath) fs.rmSync(tmpCachePath, { force: true });
        }
      }
      resolve();
    };

    res.on('close', () => {
      if (!res.writableFinished) {
        clientClosed = true;
        dlStream.destroy();
        cleanup(false);
      }
    });

    dlStream.on('data', (chunk: Buffer) => {
      if (clientClosed) return;
      writtenBytes += chunk.length;
      if (cacheStream && cacheStream.writable) {
        cacheStream.write(chunk);
      }
      const canContinue = res.write(chunk);
      if (!canContinue) {
        dlStream.pause();
        res.once('drain', () => {
          if (!clientClosed) dlStream.resume();
        });
      }
    });

    dlStream.on('end', () => {
      if (!clientClosed && !res.writableEnded) {
        res.end();
      }
      cleanup(!clientClosed);
    });

    dlStream.on('error', (err: any) => {
      console.error('[AshApk] GridFS stream error:', err?.message || err);
      if (!res.writableEnded) {
        res.destroy();
      }
      cleanup(false);
    });
  });

  return 'sent';
}
