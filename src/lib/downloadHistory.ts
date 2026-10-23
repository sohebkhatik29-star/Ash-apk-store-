/** Client-side download history (no login required). */

export interface DownloadedAppEntry {
  id: string;
  slug: string;
  title: string;
  version: string;
  icon?: string;
  developer?: string;
  size?: string;
  rating?: number;
  isMod?: boolean;
  downloadedAt: number; // unix ms
}

const STORAGE_KEY = 'ashapk_download_history';
const MAX_ENTRIES = 100;

export function getDownloadHistory(): DownloadedAppEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as DownloadedAppEntry[];
  } catch {
    return [];
  }
}

export function addToDownloadHistory(entry: Omit<DownloadedAppEntry, 'downloadedAt'> & { downloadedAt?: number }): void {
  try {
    const list = getDownloadHistory();
    // Remove existing same app (keep latest on top)
    const filtered = list.filter((e) => e.slug !== entry.slug && e.id !== entry.id);
    const next: DownloadedAppEntry = {
      ...entry,
      downloadedAt: entry.downloadedAt || Date.now(),
    };
    filtered.unshift(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered.slice(0, MAX_ENTRIES)));
  } catch (err) {
    console.error('Failed to save download history:', err);
  }
}

export function removeFromDownloadHistory(slug: string): void {
  try {
    const list = getDownloadHistory().filter((e) => e.slug !== slug);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function clearDownloadHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
