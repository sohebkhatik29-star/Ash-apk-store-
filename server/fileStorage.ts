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
