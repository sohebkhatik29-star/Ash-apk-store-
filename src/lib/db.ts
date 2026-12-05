import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  AppListing,
  AppListingInput,
  Category,
  ContactMessage,
} from '../types/marketplace';
import { STARTER_APPS, STARTER_CATEGORIES } from './starterCatalog';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

export function isValidSlugFormat(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 2 && slug.length <= 100;
}

export function isSafeHttpOrLocalUrl(url: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('/uploads/') ||
    url.startsWith('/src/assets/')
  );
}

function mapAppDoc(id: string, data: Record<string, unknown>): AppListing {
  return {
    appId: String(data.appId || id),
    name: String(data.name || ''),
    slug: String(data.slug || id),
    shortDescription: String(data.shortDescription || ''),
    description: String(data.description || ''),
    iconUrl: String(data.iconUrl || ''),
    screenshotUrls: Array.isArray(data.screenshotUrls) ? data.screenshotUrls.map(String) : [],
    version: String(data.version || '1.0.0'),
    fileSize: String(data.fileSize || 'N/A'),
    category: String(data.category || 'Other'),
    developer: String(data.developer || ''),
    downloadUrl: String(data.downloadUrl || ''),
    downloadType: data.downloadType === 'official_link' ? 'official_link' : 'apk_storage',
    downloadCount: typeof data.downloadCount === 'number' ? data.downloadCount : 0,
    rating: typeof data.rating === 'number' ? data.rating : 4.5,
    androidCompatibility: String(data.androidCompatibility || 'Android 8.0+'),
    releaseDate: String(data.releaseDate || ''),
    privacyPolicyUrl: String(data.privacyPolicyUrl || ''),
    publicationStatus:
      data.publicationStatus === 'draft' || data.publicationStatus === 'archived'
        ? data.publicationStatus
        : 'published',
    verificationStatus:
      data.verificationStatus === 'verified' || data.verificationStatus === 'rejected'
        ? data.verificationStatus
        : 'pending_review',
    isFeatured: Boolean(data.isFeatured),
    isTrending: Boolean(data.isTrending),
    sha256Checksum: String(data.sha256Checksum || ''),
    permissionConfirmed: Boolean(data.permissionConfirmed),
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapCategoryDoc(id: string, data: Record<string, unknown>): Category {
  return {
    id: String(data.id || id),
    name: String(data.name || ''),
    slug: String(data.slug || id),
    description: String(data.description || ''),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 100,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function checkUserIsAdmin(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (!emailVerified) return false;
  if (email && email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch {
    return false;
  }
}

export async function fetchPublishedApps(): Promise<AppListing[]> {
  const path = 'apps';
  try {
    const q = query(
      collection(db, path),
      where('publicationStatus', '==', 'published'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapAppDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAppsAdmin(): Promise<AppListing[]> {
  const path = 'apps';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapAppDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAppBySlug(slug: string): Promise<AppListing | null> {
  if (!isValidSlugFormat(slug)) return null;
  const path = `apps/${slug}`;
  try {
    const snap = await getDoc(doc(db, 'apps', slug));
    if (!snap.exists()) return null;
    return mapAppDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('Missing or insufficient permissions') || message.includes('permission-denied')) {
      // Unpublished drafts return permission-denied for non-admins -> treat as not found publicly
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function incrementAppDownloadCount(appId: string): Promise<void> {
  const path = `apps/${appId}`;
  try {
    await updateDoc(doc(db, 'apps', appId), {
      downloadCount: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCategories(): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAppListing(input: AppListingInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Administrator sign-in required.');

  const cleanSlug = slugify(input.slug || input.name);
  if (!isValidSlugFormat(cleanSlug)) {
    throw new Error('Slug must contain only lowercase letters, numbers, and hyphens (2-100 chars).');
  }
  if (!input.permissionConfirmed) {
    throw new Error('You must confirm legal distribution permission before saving an app.');
  }

  const ref = doc(db, 'apps', cleanSlug);
  const existingSnap = await getDoc(ref);
  if (existingSnap.exists()) {
    throw new Error(`An app with slug "${cleanSlug}" already exists. Choose a unique slug.`);
  }

  const payload = {
    appId: cleanSlug,
    slug: cleanSlug,
    name: input.name.trim().slice(0, 100),
    shortDescription: input.shortDescription.trim().slice(0, 200),
    description: input.description.trim().slice(0, 8000),
    iconUrl: input.iconUrl.trim().slice(0, 1000),
    screenshotUrls: input.screenshotUrls.filter(Boolean).slice(0, 8),
    version: input.version.trim().slice(0, 32),
    fileSize: input.fileSize.trim().slice(0, 32),
    category: input.category.trim().slice(0, 50),
    developer: input.developer.trim().slice(0, 100),
    downloadUrl: input.downloadUrl.trim().slice(0, 1000),
    downloadType: input.downloadType,
    downloadCount: Math.max(0, Math.floor(Number(input.downloadCount || 0))),
    rating: Math.min(5, Math.max(0, Number(input.rating || 4.5))),
    androidCompatibility: input.androidCompatibility.trim().slice(0, 64),
    releaseDate: input.releaseDate.trim().slice(0, 32),
    privacyPolicyUrl: input.privacyPolicyUrl.trim().slice(0, 1000),
    publicationStatus: input.publicationStatus,
    verificationStatus: input.verificationStatus,
    isFeatured: Boolean(input.isFeatured),
    isTrending: Boolean(input.isTrending),
    sha256Checksum: input.sha256Checksum.trim().slice(0, 128),
    permissionConfirmed: true,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `apps/${cleanSlug}`);
  }
}

export async function updateAppListing(slug: string, input: Partial<AppListingInput>): Promise<void> {
  const path = `apps/${slug}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (input.name !== undefined) updatePayload.name = input.name.trim().slice(0, 100);
  if (input.shortDescription !== undefined) updatePayload.shortDescription = input.shortDescription.trim().slice(0, 200);
  if (input.description !== undefined) updatePayload.description = input.description.trim().slice(0, 8000);
  if (input.iconUrl !== undefined) updatePayload.iconUrl = input.iconUrl.trim().slice(0, 1000);
  if (input.screenshotUrls !== undefined) updatePayload.screenshotUrls = input.screenshotUrls.filter(Boolean).slice(0, 8);
  if (input.version !== undefined) updatePayload.version = input.version.trim().slice(0, 32);
  if (input.fileSize !== undefined) updatePayload.fileSize = input.fileSize.trim().slice(0, 32);
  if (input.category !== undefined) updatePayload.category = input.category.trim().slice(0, 50);
  if (input.developer !== undefined) updatePayload.developer = input.developer.trim().slice(0, 100);
  if (input.downloadUrl !== undefined) updatePayload.downloadUrl = input.downloadUrl.trim().slice(0, 1000);
  if (input.downloadType !== undefined) updatePayload.downloadType = input.downloadType;
  if (input.downloadCount !== undefined) updatePayload.downloadCount = Math.max(0, Math.floor(Number(input.downloadCount)));
  if (input.rating !== undefined) updatePayload.rating = Math.min(5, Math.max(0, Number(input.rating)));
  if (input.androidCompatibility !== undefined) updatePayload.androidCompatibility = input.androidCompatibility.trim().slice(0, 64);
  if (input.releaseDate !== undefined) updatePayload.releaseDate = input.releaseDate.trim().slice(0, 32);
  if (input.privacyPolicyUrl !== undefined) updatePayload.privacyPolicyUrl = input.privacyPolicyUrl.trim().slice(0, 1000);
  if (input.publicationStatus !== undefined) updatePayload.publicationStatus = input.publicationStatus;
  if (input.verificationStatus !== undefined) updatePayload.verificationStatus = input.verificationStatus;
  if (input.isFeatured !== undefined) updatePayload.isFeatured = Boolean(input.isFeatured);
  if (input.isTrending !== undefined) updatePayload.isTrending = Boolean(input.isTrending);
  if (input.sha256Checksum !== undefined) updatePayload.sha256Checksum = input.sha256Checksum.trim().slice(0, 128);
  if (input.permissionConfirmed !== undefined) updatePayload.permissionConfirmed = Boolean(input.permissionConfirmed);

  try {
    await updateDoc(doc(db, 'apps', slug), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAppListing(slug: string): Promise<void> {
  const path = `apps/${slug}`;
  try {
    await deleteDoc(doc(db, 'apps', slug));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCategory(input: {
  id?: string;
  name: string;
  description: string;
  sortOrder: number;
}): Promise<void> {
  const cleanName = input.name.trim().slice(0, 50);
  const targetSlug = input.id || slugify(cleanName);
  if (!isValidSlugFormat(targetSlug)) {
    throw new Error('Category name must produce a valid slug (letters, numbers, hyphens).');
  }
  const ref = doc(db, 'categories', targetSlug);
  const existingSnap = await getDoc(ref);

  try {
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        name: cleanName,
        description: input.description.trim().slice(0, 240),
        sortOrder: Math.min(1000, Math.max(0, Math.floor(input.sortOrder))),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: targetSlug,
        slug: targetSlug,
        name: cleanName,
        description: input.description.trim().slice(0, 240),
        sortOrder: Math.min(1000, Math.max(0, Math.floor(input.sortOrder))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${targetSlug}`);
  }
}

export async function deleteCategoryById(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
  }
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const messageId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `contactMessages/${messageId}`;
  try {
    await setDoc(doc(db, 'contactMessages', messageId), {
      name: input.name.trim().slice(0, 100),
      email: input.email.trim().slice(0, 120),
      subject: input.subject.trim().slice(0, 150),
      message: input.message.trim().slice(0, 2000),
      status: 'unread',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchContactMessagesAdmin(): Promise<ContactMessage[]> {
  const path = 'contactMessages';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: String(data.name || ''),
        email: String(data.email || ''),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        status: data.status === 'resolved' ? 'resolved' : 'unread',
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateContactMessageStatus(id: string, status: 'unread' | 'resolved'): Promise<void> {
  try {
    await updateDoc(doc(db, 'contactMessages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contactMessages/${id}`);
  }
}

export async function deleteContactMessage(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'contactMessages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `contactMessages/${id}`);
  }
}

export async function checkStarterSeedStatus(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'storeMeta', 'seed_v1'));
    return snap.exists() && snap.data()?.initialized === true;
  } catch {
    return false;
  }
}

export async function initializeStarterCatalogAdmin(): Promise<{ appsAdded: number; categoriesAdded: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Administrator sign-in required.');

  const batch = writeBatch(db);
  let categoriesAdded = 0;
  let appsAdded = 0;

  for (const cat of STARTER_CATEGORIES) {
    const catRef = doc(db, 'categories', cat.slug);
    const existingCat = await getDoc(catRef);
    if (!existingCat.exists()) {
      batch.set(catRef, {
        id: cat.slug,
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      categoriesAdded++;
    }
  }

  for (const app of STARTER_APPS) {
    const appRef = doc(db, 'apps', app.slug);
    const existingApp = await getDoc(appRef);
    if (!existingApp.exists()) {
      batch.set(appRef, {
        ...app,
        appId: app.slug,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      appsAdded++;
    }
  }

  batch.set(doc(db, 'storeMeta', 'seed_v1'), {
    initialized: true,
    initializedBy: uid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { appsAdded, categoriesAdded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeMeta/seed_v1');
  }
}

async function parseJsonSafe(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      response.ok
        ? 'Unexpected response from upload server.'
        : `Upload failed (${response.status}): ${text.slice(0, 120) || response.statusText}`
    );
  }
}

export async function uploadFileAsAdmin(
  file: File,
  uploadType: 'icon' | 'screenshot' | 'apk',
  onProgress?: (percent: number, loadedBytes: number, totalBytes: number) => void
): Promise<{ url: string; sizeFormatted: string; sha256Checksum: string }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as an administrator before uploading files.');

  const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB chunks (3 GB = 384 chunks)
  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  onProgress?.(0, 0, file.size);

  let token = await user.getIdToken();
  const initResp = await fetch('/api/upload/init', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      uploadType,
      fileName: file.name,
      fileSize: file.size,
      totalChunks,
    }),
  });
  const initData = await parseJsonSafe(initResp);
  if (!initResp.ok || !initData.uploadId) {
    throw new Error(String(initData.error || 'Could not start file upload.'));
  }

  const uploadId = String(initData.uploadId);

  for (let index = 0; index < totalChunks; index++) {
    const start = index * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const slice = file.slice(start, end);

    if (index > 0 && index % 15 === 0) {
      token = await user.getIdToken();
    }

    let uploaded = false;
    let lastErr: Error | null = null;

    for (let attempt = 0; attempt < 3 && !uploaded; attempt++) {
      try {
        const chunkForm = new FormData();
        chunkForm.append('chunk', slice, file.name);

        const chunkResp = await fetch('/api/upload/chunk', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'x-upload-id': uploadId,
            'x-chunk-index': String(index),
          },
          body: chunkForm,
        });

        if (chunkResp.status === 401) {
          token = await user.getIdToken(true);
          continue;
        }

        const chunkData = await parseJsonSafe(chunkResp);
        if (!chunkResp.ok) {
          throw new Error(String(chunkData.error || `Failed while uploading chunk ${index + 1}.`));
        }
        uploaded = true;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error('Chunk upload interrupted.');
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        }
      }
    }

    if (!uploaded) {
      throw lastErr || new Error(`Upload failed at chunk ${index + 1}.`);
    }

    const percent = Math.min(99, Math.round((end / file.size) * 100));
    onProgress?.(percent, end, file.size);
  }

  token = await user.getIdToken();
  const completeResp = await fetch('/api/upload/complete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ uploadId }),
  });

  const completeData = await parseJsonSafe(completeResp);
  if (!completeResp.ok) {
    throw new Error(String(completeData.error || 'Failed to finalize uploaded file.'));
  }

  onProgress?.(100, file.size, file.size);
  return {
    url: String(completeData.url || ''),
    sizeFormatted: String(completeData.sizeFormatted || ''),
    sha256Checksum: String(completeData.sha256Checksum || ''),
  };
}
