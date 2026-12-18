import TelegramBotModule from 'node-telegram-bot-api';
import { Api, TelegramClient } from 'telegram';
import { StringSession } from 'telegram/sessions/index.js';
import fs from 'fs';
import path from 'path';
import https from 'https';
import http from 'http';
import crypto from 'crypto';
import { db } from './db.js';
import { saveFileToGridFS, restoreFileFromGridFS } from './fileStorage.js';
import {
  TelegramFilePart,
  TelegramFileRef,
  getTelegramDirectFileUrl,
  mirrorFileToTelegramChat,
  resolveTelegramBackupChatId,
  resolveTelegramBotToken,
} from './telegramBackup.js';
import { AppItem, AppType, DownloadLink } from '../src/types.js';
import { generateAppSeoWithGemini, AiSeoResult } from './aiSeo.js';

const TELEGRAM_BOT_MAX_DOWNLOAD = 20 * 1024 * 1024;
const DEFAULT_ADMIN_TELEGRAM_ID = '5566977478';
const TelegramBot: any =
  typeof TelegramBotModule === 'function'
    ? TelegramBotModule
    : (TelegramBotModule as any)?.default || TelegramBotModule;

type WizardStep =
  | 'UPLOADING'
  | 'TITLE'
  | 'DEVELOPER'
  | 'TYPE'
  | 'CATEGORY'
  | 'VERSION'
  | 'MIN_ANDROID'
  | 'MOD_FEATURES'
  | 'DESCRIPTION'
  | 'ICON'
  | 'BANNER'
  | 'SCREENSHOTS'
  | 'STATUS'
  | 'EXTERNAL_URL'
  | 'CONFIRM';

interface UploadWizardSession {
  chatId: number;
  userId: number;
  messageId: number;
  step: WizardStep;
  fileId: string;
  fileUniqueId: string;
  rawFileName: string;
  fileSizeStr: string;
  fileSizeBytes: number;
  localUploadUrl: string;
  externalUrl: string;
  title: string;
  developer: string;
  type: AppType;
  category: string;
  status: 'published' | 'draft';
  version: string;
  minAndroid: string;
  modFeatures: string;
  icon: string;
  banner: string;
  screenshots: string[];
  screenshotPromptMsgId?: number;
  screenshotTimer?: NodeJS.Timeout;
  shortDescription: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  seoTitles: string[];
  seoKeywords: string[];
  hashtags: string[];
}

const userSessions = new Map<number, UploadWizardSession>();
const lastAiDrafts = new Map<number, AiSeoResult>();
let botInstance: any = null;
let currentBotToken: string | null = null;
let botMeta: { username?: string; firstName?: string; botId?: number } = {};
let lastBotError = '';
let botInitPromise: Promise<{ success: boolean; message: string; botUser?: string }> | null = null;

let mtprotoClient: TelegramClient | null = null;
let mtprotoKey = '';
let mtprotoConnecting: Promise<TelegramClient | null> | null = null;
const telegramRecoverLocks = new Map<string, Promise<boolean>>();
const activeStreamCacheFiles = new Set<string>();

function getSiteOrigin(): string {
  const appUrl =
    process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : '';
  const raw =
    appUrl ||
    process.env.RENDER_EXTERNAL_URL ||
    'https://ash-apk-store-2hfs.onrender.com';
  return raw.replace(/\/+$/, '');
}

const recentChannelPosts = new Map<string, number>();

export function normalizeTelegramChannelTarget(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';

  // Private channel post link: https://t.me/c/1234567890/5 -> -1001234567890
  const privatePostMatch = s.match(/(?:https?:\/\/)?t\.me\/c\/(\d+)(?:\/\d+)?/i);
  if (privatePostMatch) {
    return `-100${privatePostMatch[1]}`;
  }

  // Invite links cannot be used directly with Bot API sendPhoto/sendMessage
  if (/(?:https?:\/\/)?t\.me\/(?:\+|joinchat\/)/i.test(s)) {
    return '';
  }

  // Public channel link: https://t.me/channelname -> @channelname
  const publicUrlMatch = s.match(/(?:https?:\/\/)?t\.me\/([a-zA-Z0-9_]{4,})(?:\/\d+)?\/?$/i);
  if (publicUrlMatch) {
    return `@${publicUrlMatch[1]}`;
  }

  if (/^-?\d+$/.test(s)) {
    return s;
  }
  if (s.startsWith('@')) {
    return s;
  }
  if (/^[a-zA-Z][a-zA-Z0-9_]{3,}$/.test(s)) {
    return `@${s}`;
  }
  return s;
}

export function resolveTelegramAnnouncementChannelId(override?: string): string {
  if (override) {
    const norm = normalizeTelegramChannelTarget(override);
    if (norm) return norm;
  }
  const settings = db.getData().settings;
  const candidates = [
    process.env.TELEGRAM_CHANNEL_ID,
    settings.telegramChannelId,
    settings.telegramStorageChannelId,
    settings.telegramUrl,
  ];
  for (const c of candidates) {
    const norm = normalizeTelegramChannelTarget(c);
    if (norm) return norm;
  }
  return '';
}

function escapeTelegramHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toTelegramHashtag(raw: string, fallback: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join('');
  return `#${cleaned || fallback}`;
}

function detectApkFormatLabel(appItem: AppItem): string {
  const link = appItem.downloadLinks?.[0];
  const probe = `${link?.storedFilename || ''} ${link?.url || ''} ${link?.title || ''}`.toLowerCase();
  if (probe.includes('.xapk') || probe.includes('xapk')) return 'XAPK FILE';
  if (probe.includes('.apks') || probe.includes('apks')) return 'APKS FILE';
  if (probe.includes('.zip') || probe.includes('zip')) return 'ZIP FILE';
  if (probe.includes('.obb') || probe.includes('obb')) return 'APK + OBB';
  return 'APK FILE';
}

function trimWordsClean(raw: string, maxChars: number): string {
  const cleaned = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length <= maxChars) return cleaned;
  const slice = cleaned.slice(0, maxChars);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxChars * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:\-–]+$/, '').trim()}...`;
}

function extractCompactModHighlights(rawMod: string, isMod: boolean): string[] {
  const stripped = String(rawMod || '')
    // Drop trailing "Note: ..." / "Disclaimer: ..." blocks
    .replace(/\b(note|disclaimer)\s*:[\s\S]*$/i, '')
    .trim();

  const rawItems = stripped
    .split(/\r?\n+|[•|]+/)
    .map((line) =>
      line
        // Strip leading bullets, heart/sparkle/check emojis
        .replace(/^[\s•\-*▸►🔹🔸✔✅☑️❤️💗💖✨🔥⚡💎📌👉📲🎮🎵]+/gu, '')
        // Drop parenthetical noise like "(if available)", "(if verified)"
        .replace(/\((?:if\s+[^)]+|verified|supported|available)\)/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((line) => {
      if (!line || line.length < 3) return false;
      if (/:$/.test(line)) return false; // skip section headings like "YouTube Music Mod Features:"
      if (/^(mod\s*features?|features?|highlights?|note|disclaimer)\b/i.test(line) && line.length < 40) return false;
      if (/only advertise features/i.test(line)) return false;
      return true;
    });

  // Expand single comma-separated line into neat concise highlights if needed
  const expanded =
    rawItems.length === 1 && rawItems[0].includes(',')
      ? rawItems[0].split(',').map((s) => s.trim()).filter((s) => s.length >= 3)
      : rawItems;

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of expanded) {
    const clean = trimWordsClean(item.replace(/[❤️💗💖✨🔥⚡✅💎📌👉]+$/gu, '').trim(), 42);
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      unique.push(clean);
    }
    if (unique.length >= 3) break;
  }

  if (unique.length === 0 && isMod) {
    unique.push('Premium / MOD Unlocked');
  }
  return unique;
}

function buildTelegramChannelCaption(
  appItem: AppItem,
  origin: string,
  opts?: { isUpdate?: boolean }
): string {
  const badgeEmoji = opts?.isUpdate ? '🔄' : '🆕';
  const badgeText = opts?.isUpdate ? 'UPDATE' : 'NEW';
  const title = escapeTelegramHtml(trimWordsClean(appItem.title.trim(), 56));
  const publisherTag = escapeTelegramHtml(toTelegramHashtag(appItem.developer || 'AshApk', 'AshApk'));
  const version = escapeTelegramHtml(String(appItem.version || '1.0.0').replace(/^v+/i, '').trim() || '1.0.0');
  const formatLabel = detectApkFormatLabel(appItem);
  const sizeLabel = String(appItem.size || appItem.downloadLinks?.[0]?.size || '').trim();
  const typeTag = appItem.type === 'app' ? '#App' : '#Game';
  const catTag = toTelegramHashtag(appItem.category || 'Android', 'Android');
  const appPageUrl = `${origin.replace(/\/+$/, '')}/app/${encodeURIComponent(appItem.slug)}`;

  const modHighlights = extractCompactModHighlights(appItem.modFeatures || '', Boolean(appItem.isMod));
  const rawShort = trimWordsClean(String(appItem.shortDescription || ''), 85);
  const includeShort = Boolean(
    modHighlights.length === 0 &&
      rawShort &&
      rawShort.toLowerCase() !== appItem.title.trim().toLowerCase()
  );

  const lines: string[] = [
    `${badgeEmoji} <b>[${badgeText}]</b> • <b>${title}</b> ✅`,
    '',
    `📱 <b>App:</b> ${title}`,
    `👤 <b>Publisher:</b> ${publisherTag}`,
    `🏷 <b>Version:</b> <code>v${version}</code>${sizeLabel ? `  •  📦 <b>${escapeTelegramHtml(sizeLabel)}</b>` : ''}`,
    `🗂 <b>Category:</b> ${typeTag} ${catTag}  •  <b>${formatLabel}</b>`,
  ];

  if (modHighlights.length > 0) {
    lines.push('');
    lines.push('⚡ <b>Mod Info:</b>');
    lines.push(
      `<blockquote>${modHighlights.map((m) => `✅ ${escapeTelegramHtml(m)}`).join('\n')}</blockquote>`
    );
  } else if (includeShort) {
    lines.push('');
    lines.push(`✨ <i>${escapeTelegramHtml(rawShort)}</i>`);
  }

  lines.push('');
  lines.push('⬇️ <b>Download Fast:</b>');
  lines.push(`👉 ${escapeTelegramHtml(appPageUrl)}`);

  return lines.join('\n');
}

async function resolveLocalImagePathForTelegram(rawUrl: string): Promise<string | null> {
  const clean = String(rawUrl || '').split('?')[0].trim();
  if (!clean.startsWith('/uploads/') && !clean.startsWith('uploads/')) {
    return null;
  }
  const filename = path.basename(clean);
  if (!filename) return null;
  const destPath = path.join(getUploadsDir(), filename);
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
    return destPath;
  }
  const fromGrid = await restoreFileFromGridFS(filename, destPath).catch(() => false);
  if (fromGrid && fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
    return destPath;
  }
  const tgMeta = db.getTelegramFile(filename);
  if (tgMeta) {
    const fromTg = await recoverTelegramFileToDisk(tgMeta, destPath).catch(() => false);
    if (fromTg && fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
      return destPath;
    }
  }
  return null;
}

async function callTelegramBotApi(
  token: string,
  method: string,
  payload: FormData | Record<string, any>,
  timeoutMs = 20000
): Promise<{ ok: boolean; result?: any; description?: string }> {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const init: RequestInit = {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
  };
  if (payload instanceof FormData) {
    init.body = payload;
  } else {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(payload);
  }
  try {
    const res = await fetch(url, init);
    const parsed = (await res.json().catch(() => null)) as any;
    if (!parsed) return { ok: false, description: `HTTP ${res.status}` };
    return {
      ok: Boolean(parsed.ok),
      result: parsed.result,
      description: parsed.description,
    };
  } catch (err: any) {
    return { ok: false, description: err?.message || 'Telegram request failed' };
  }
}

function isFatalTelegramChatError(description?: string): boolean {
  const msg = String(description || '').toLowerCase();
  return (
    msg.includes('chat not found') ||
    msg.includes('bot is not a member') ||
    msg.includes('not enough rights') ||
    msg.includes('bot was kicked') ||
    msg.includes('chat_write_forbidden') ||
    msg.includes('need administrator rights') ||
    msg.includes('peer_id_invalid') ||
    msg.includes('unauthorized')
  );
}

export async function postAppAnnouncementToTelegramChannel(
  appItem: AppItem,
  opts?: { origin?: string; isUpdate?: boolean; force?: boolean; overrideChannelId?: string }
): Promise<{
  ok: boolean;
  skipped?: boolean;
  mode?: 'photo-banner' | 'photo-icon' | 'text';
  channelId?: string;
  messageId?: number;
  error?: string;
}> {
  const settings = db.getData().settings;
  if (!opts?.force && settings.telegramAutoPost === false) {
    return { ok: false, skipped: true, error: 'Telegram channel auto-post is disabled in settings.' };
  }
  if (!opts?.force && appItem.status !== 'published') {
    return { ok: false, skipped: true, error: 'App is saved as draft.' };
  }

  const token = resolveTelegramBotToken(settings.telegramBotToken);
  if (!token) {
    return { ok: false, skipped: true, error: 'Telegram Bot Token is not configured.' };
  }

  const channelId = resolveTelegramAnnouncementChannelId(opts?.overrideChannelId);
  if (!channelId) {
    return {
      ok: false,
      skipped: true,
      error: 'Telegram Channel ID not configured (set Channel @username or -100... ID in Admin → Bot).',
    };
  }

  const dedupeKey = `${channelId}:${appItem.id}`;
  const now = Date.now();
  if (!opts?.force && !opts?.isUpdate) {
    const prevAt = recentChannelPosts.get(dedupeKey);
    if (prevAt && now - prevAt < 30_000) {
      return { ok: false, skipped: true, error: 'Recently posted to channel.' };
    }
  }
  recentChannelPosts.set(dedupeKey, now);

  const origin = (opts?.origin || getSiteOrigin()).replace(/\/+$/, '');
  const caption = buildTelegramChannelCaption(appItem, origin, { isUpdate: opts?.isUpdate });
  const appPageUrl = `${origin}/app/${encodeURIComponent(appItem.slug)}`;
  const replyMarkup =
    /^https:\/\/[^/]+/i.test(appPageUrl) && !/localhost|127\.0\.0\.1/i.test(appPageUrl)
      ? { inline_keyboard: [[{ text: '⬇️ Download Fast', url: appPageUrl }]] }
      : undefined;

  const mediaCandidates: Array<{ url: string; mode: 'photo-banner' | 'photo-icon' }> = [];
  const bannerUrl = String(appItem.banner || '').trim();
  const iconUrl = String(appItem.icon || '').trim();
  if (bannerUrl) {
    mediaCandidates.push({ url: bannerUrl, mode: 'photo-banner' });
  }
  if (iconUrl && iconUrl !== bannerUrl) {
    mediaCandidates.push({ url: iconUrl, mode: 'photo-icon' });
  }

  let lastError = '';

  const trySendRemoteOrProxyPhoto = async (
    imageUrl: string,
    mode: 'photo-banner' | 'photo-icon'
  ): Promise<{ ok: boolean; fatal?: boolean; messageId?: number; error?: string }> => {
    const directRes = await callTelegramBotApi(token, 'sendPhoto', {
      chat_id: channelId,
      photo: imageUrl,
      caption,
      parse_mode: 'HTML',
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
    if (directRes.ok && directRes.result?.message_id) {
      return { ok: true, messageId: Number(directRes.result.message_id) };
    }
    const errDesc = directRes.description || 'Remote URL photo rejected by Telegram';
    if (isFatalTelegramChatError(errDesc)) {
      return { ok: false, fatal: true, error: errDesc };
    }

    try {
      const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(8000) });
      if (imgRes.ok) {
        const arrBuf = await imgRes.arrayBuffer();
        if (arrBuf.byteLength > 0 && arrBuf.byteLength <= 8 * 1024 * 1024) {
          const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
          const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
          const form = new FormData();
          form.append('chat_id', channelId);
          form.append('photo', new Blob([arrBuf], { type: contentType }), `cover.${ext}`);
          form.append('caption', caption);
          form.append('parse_mode', 'HTML');
          if (replyMarkup) form.append('reply_markup', JSON.stringify(replyMarkup));

          const uploadRes = await callTelegramBotApi(token, 'sendPhoto', form, 25000);
          if (uploadRes.ok && uploadRes.result?.message_id) {
            return { ok: true, messageId: Number(uploadRes.result.message_id) };
          }
          if (isFatalTelegramChatError(uploadRes.description)) {
            return { ok: false, fatal: true, error: uploadRes.description };
          }
          return { ok: false, error: uploadRes.description || errDesc };
        }
      }
    } catch {
      // fall through
    }
    return { ok: false, error: errDesc };
  };

  for (const candidate of mediaCandidates) {
    const rawUrl = candidate.url;
    const isWebp = /\.webp(\?|$)/i.test(rawUrl);

    // 1. Local uploaded asset (/uploads/...) — skip raw WebP send because Telegram sendPhoto often rejects WebP
    if ((rawUrl.startsWith('/uploads/') || rawUrl.startsWith('uploads/')) && !isWebp) {
      const localPath = await resolveLocalImagePathForTelegram(rawUrl);
      if (localPath) {
        try {
          const buf = await fs.promises.readFile(localPath);
          const ext = path.extname(localPath).toLowerCase() || '.jpg';
          const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
          const form = new FormData();
          form.append('chat_id', channelId);
          form.append('photo', new Blob([buf], { type: mime }), path.basename(localPath));
          form.append('caption', caption);
          form.append('parse_mode', 'HTML');
          if (replyMarkup) form.append('reply_markup', JSON.stringify(replyMarkup));

          const res = await callTelegramBotApi(token, 'sendPhoto', form, 25000);
          if (res.ok && res.result?.message_id) {
            db.logActivity(
              'TELEGRAM_CHANNEL_POST',
              `Posted ${appItem.title} (${candidate.mode}) to ${channelId}`,
              'telegram-channel'
            );
            return {
              ok: true,
              mode: candidate.mode,
              channelId,
              messageId: Number(res.result.message_id),
            };
          }
          lastError = res.description || 'Failed to send local photo to Telegram channel';
          if (isFatalTelegramChatError(lastError)) {
            return { ok: false, channelId, error: lastError };
          }
        } catch (err: any) {
          lastError = err?.message || 'Failed reading local image';
        }
      }
    }

    // 2. For WebP images (or public http URLs), convert WebP -> JPEG via wsrv.nl if publicly reachable, else send URL
    const absUrl = rawUrl.startsWith('/') ? `${origin}${rawUrl}` : rawUrl;
    if (absUrl.startsWith('http://') || absUrl.startsWith('https://')) {
      if (isWebp && !absUrl.includes('localhost') && !absUrl.includes('127.0.0.1')) {
        const jpgProxyUrl = `https://wsrv.nl/?url=${encodeURIComponent(absUrl)}&output=jpg`;
        const webpAttempt = await trySendRemoteOrProxyPhoto(jpgProxyUrl, candidate.mode);
        if (webpAttempt.ok && webpAttempt.messageId) {
          db.logActivity(
            'TELEGRAM_CHANNEL_POST',
            `Posted ${appItem.title} (${candidate.mode}) to ${channelId}`,
            'telegram-channel'
          );
          return {
            ok: true,
            mode: candidate.mode,
            channelId,
            messageId: webpAttempt.messageId,
          };
        }
        if (webpAttempt.fatal) {
          return { ok: false, channelId, error: webpAttempt.error };
        }
        lastError = webpAttempt.error || lastError;
      } else if (!isWebp) {
        const remoteAttempt = await trySendRemoteOrProxyPhoto(absUrl, candidate.mode);
        if (remoteAttempt.ok && remoteAttempt.messageId) {
          db.logActivity(
            'TELEGRAM_CHANNEL_POST',
            `Posted ${appItem.title} (${candidate.mode}) to ${channelId}`,
            'telegram-channel'
          );
          return {
            ok: true,
            mode: candidate.mode,
            channelId,
            messageId: remoteAttempt.messageId,
          };
        }
        if (remoteAttempt.fatal) {
          return { ok: false, channelId, error: remoteAttempt.error };
        }
        lastError = remoteAttempt.error || lastError;
      }
    }
  }

  // 3. Text-only fallback if neither banner nor icon could be attached
  const msgRes = await callTelegramBotApi(token, 'sendMessage', {
    chat_id: channelId,
    text: caption,
    parse_mode: 'HTML',
    disable_web_page_preview: false,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
  if (msgRes.ok && msgRes.result?.message_id) {
    db.logActivity('TELEGRAM_CHANNEL_POST', `Posted ${appItem.title} (text) to ${channelId}`, 'telegram-channel');
    return {
      ok: true,
      mode: 'text',
      channelId,
      messageId: Number(msgRes.result.message_id),
    };
  }

  return {
    ok: false,
    channelId,
    error: msgRes.description || lastError || 'Failed to post announcement to Telegram channel.',
  };
}

function getAllowedAdminIds(): Set<string> {
  const settings = db.getData().settings;
  const raw = [
    DEFAULT_ADMIN_TELEGRAM_ID,
    process.env.TELEGRAM_ADMIN_ID || '',
    settings.telegramAdminChatId || '',
  ]
    .join(',')
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set(raw);
}

function isAuthorizedTelegramUser(userId?: number | string): boolean {
  if (!userId) return false;
  return getAllowedAdminIds().has(String(userId).trim());
}

function getMtprotoCreds(): { apiId: number; apiHash: string } | null {
  const settings = db.getData().settings;
  const rawId = (process.env.TELEGRAM_API_ID || settings.telegramApiId || '').trim();
  const rawHash = (process.env.TELEGRAM_API_HASH || settings.telegramApiHash || '').trim();
  const apiId = Number(rawId);
  if (
    !Number.isInteger(apiId) ||
    apiId <= 0 ||
    !rawHash ||
    rawHash.startsWith('MY_')
  ) {
    return null;
  }
  return { apiId, apiHash: rawHash };
}

function slugify(text: string): string {
  return (
    text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^\w-]+/g, '')
      .replace(/--+/g, '-')
      .replace(/^-+/, '')
      .replace(/-+$/, '') || `app-${Date.now()}`
  );
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 KB/s';
  if (bytesPerSec < 1024 * 1024) return `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
  return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
}

function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '--';
  const s = Math.ceil(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${s % 60}s`;
}

function makeProgressBar(percent: number): string {
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = Math.round((clamped / 100) * 10);
  return `[${'■'.repeat(filled)}${'□'.repeat(10 - filled)}]`;
}

function cleanTitleFromFilename(filename: string): { title: string; version?: string } {
  let clean = filename.replace(/\.(apk|xapk|apks|zip|obb)$/i, '');
  const versionMatch = clean.match(/v?(\d+\.\d+(\.\d+)?(\.[a-zA-Z0-9]+)?)/i);
  const version = versionMatch
    ? versionMatch[0].toLowerCase().startsWith('v')
      ? versionMatch[0]
      : `v${versionMatch[0]}`
    : undefined;
  clean = clean
    .replace(/[-_]/g, ' ')
    .replace(/\b(mod|unlocked|apk|xapk|premium|pro|vip|mega|menu|final|beta|patched|sign|v\d+[\d.]*)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { title: clean || filename.replace(/\.(apk|xapk|apks|zip|obb)$/i, ''), version };
}

function getUploadsDir(): string {
  const dir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function safeEditMessage(bot: any, chatId: number, messageId: number, text: string, extra?: any) {
  try {
    await bot.editMessageText(text, { chat_id: chatId, message_id: messageId, ...extra });
  } catch {
    // Ignore "message is not modified" / rate-limit transient errors
  }
}

async function ensureMtprotoClient(botToken: string): Promise<TelegramClient | null> {
  const creds = getMtprotoCreds();
  if (!creds) return null;
  const key = `${creds.apiId}:${creds.apiHash}:${botToken}`;
  if (mtprotoClient && mtprotoKey === key && mtprotoClient.connected) {
    return mtprotoClient;
  }
  if (mtprotoConnecting) {
    return mtprotoConnecting;
  }
  mtprotoConnecting = (async () => {
    try {
      if (mtprotoClient) {
        await mtprotoClient.disconnect().catch(() => {});
      }
      const savedSession = (db.getData().settings.telegramMtprotoSession || '').trim();
      const client = new TelegramClient(new StringSession(savedSession), creds.apiId, creds.apiHash, {
        connectionRetries: 5,
      });
      client.setLogLevel('none' as any);
      await client.start({ botAuthToken: botToken });
      const newSessionStr = (client.session as StringSession).save();
      if (newSessionStr && newSessionStr !== savedSession) {
        db.getData().settings.telegramMtprotoSession = newSessionStr;
        db.save();
      }
      mtprotoClient = client;
      mtprotoKey = key;
      return client;
    } catch (err: any) {
      console.error('[TelegramBot] MTProto start failed:', err?.message || err);
      return null;
    } finally {
      mtprotoConnecting = null;
    }
  })();
  return mtprotoConnecting;
}

async function downloadViaUrlToFile(
  fileUrl: string,
  destPath: string,
  totalSizeHint: number,
  onProgress?: (downloaded: number, total: number, speedBps: number) => void
): Promise<boolean> {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const failAndCleanup = () => {
      try {
        fs.rmSync(destPath, { force: true });
      } catch {}
      resolve(false);
    };
    const visit = (url: string, redirects = 0) => {
      if (redirects > 5) return failAndCleanup();
      const client = url.startsWith('https') ? https : http;
      client
        .get(url, (res) => {
          if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.resume();
            return visit(res.headers.location, redirects + 1);
          }
          if (!res.statusCode || res.statusCode >= 400) {
            res.resume();
            return failAndCleanup();
          }
          const headerLen = Number(res.headers['content-length'] || 0);
          const total = headerLen || totalSizeHint || 0;
          let downloaded = 0;
          const stream = fs.createWriteStream(destPath);
          res.on('data', (chunk: Buffer) => {
            downloaded += chunk.length;
            const elapsed = Math.max(0.1, (Date.now() - startTime) / 1000);
            onProgress?.(downloaded, total, downloaded / elapsed);
          });
          res.on('error', () => {
            stream.destroy();
            failAndCleanup();
          });
          res.pipe(stream);
          stream.on('finish', () => {
            stream.close();
            const ok = fs.existsSync(destPath) && fs.statSync(destPath).size > 0;
            if (!ok) return failAndCleanup();
            resolve(true);
          });
          stream.on('error', () => {
            stream.destroy();
            failAndCleanup();
          });
        })
        .on('error', failAndCleanup);
    };
    visit(fileUrl);
  });
}

async function downloadImageFromTelegram(
  bot: any,
  fileId: string,
  prefix: string,
  chatId?: number | string,
  messageId?: number
): Promise<string | null> {
  try {
    const fileLink: string = await bot.getFileLink(fileId);
    const ext = path.extname(fileLink.split('?')[0]).toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    const destName = `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${safeExt}`;
    const destPath = path.join(getUploadsDir(), destName);
    const ok = await downloadViaUrlToFile(fileLink, destPath, 0);
    if (ok) {
      db.registerTelegramFile(destName, { fileId, chatId, messageId });
      await saveFileToGridFS(destPath, destName, `image/${safeExt.replace('.', '')}`);
      return `/uploads/${destName}`;
    }
    return null;
  } catch {
    return null;
  }
}

const MAX_TG_MTPROTO_SINGLE_BYTES = 1850 * 1024 * 1024; // 1.85 GB safe cap under Telegram 2000 MB bot limit

export interface CloudSyncState {
  status: 'idle' | 'syncing' | 'synced' | 'error';
  percent: number;
  message: string;
  updatedAt: number;
}

const cloudSyncStates = new Map<string, CloudSyncState>();

export function getCloudSyncStatus(rawFilename: string): CloudSyncState {
  const filename = path.basename(String(rawFilename || '').split('?')[0]);
  if (!filename) {
    return { status: 'idle', percent: 0, message: '', updatedAt: Date.now() };
  }
  const existing = cloudSyncStates.get(filename);
  if (existing) return existing;
  if (db.getTelegramFile(filename)) {
    return { status: 'synced', percent: 100, message: 'Saved to Telegram Cloud', updatedAt: Date.now() };
  }
  return { status: 'idle', percent: 0, message: '', updatedAt: Date.now() };
}

function setCloudSyncState(filename: string, status: CloudSyncState['status'], percent: number, message: string) {
  cloudSyncStates.set(filename, { status, percent, message, updatedAt: Date.now() });
}

function toMtprotoPeer(chatId?: number | string): any {
  if (chatId === undefined || chatId === null) return undefined;
  const s = String(chatId).trim();
  if (!s) return undefined;
  if (/^-?\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isSafeInteger(n)) return n;
  }
  return s;
}

async function copyFileSlice(srcPath: string, start: number, endExclusive: number, destPath: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const readStream = fs.createReadStream(srcPath, {
      start,
      end: Math.max(start, endExclusive - 1),
      highWaterMark: 1024 * 1024,
    });
    const writeStream = fs.createWriteStream(destPath, { highWaterMark: 1024 * 1024 });
    readStream.on('error', reject);
    writeStream.on('error', reject);
    writeStream.on('finish', () => resolve());
    readStream.pipe(writeStream);
  });
}

async function appendFileToTarget(partPath: string, targetPath: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const readStream = fs.createReadStream(partPath, { highWaterMark: 1024 * 1024 });
    const writeStream = fs.createWriteStream(targetPath, { flags: 'a', highWaterMark: 1024 * 1024 });
    readStream.on('error', reject);
    writeStream.on('error', reject);
    writeStream.on('finish', () => resolve());
    readStream.pipe(writeStream);
  });
}

const MTPROTO_CHUNK_SIZE = 512 * 1024;
const MTPROTO_STREAM_WORKERS = 3;

function toJsSize(rawSize: any): number {
  if (rawSize === undefined || rawSize === null) return 0;
  if (typeof rawSize?.toJSNumber === 'function') return Number(rawSize.toJSNumber());
  return Number(rawSize || 0);
}

function makeOffsetBigInt(docSize: any, byteOffset: number): any {
  if (docSize && typeof docSize.minus === 'function' && typeof docSize.plus === 'function') {
    return docSize.minus(docSize).plus(byteOffset);
  }
  return byteOffset;
}

async function fetchMtprotoMessage(
  client: TelegramClient,
  chatId: number | string | undefined,
  messageId: number
): Promise<any | null> {
  const peer = toMtprotoPeer(chatId);
  let messages = await client
    .getMessages(peer !== undefined ? peer : undefined, { ids: [messageId] })
    .catch(() => [] as any[]);
  if (!messages?.[0]?.media && peer !== undefined) {
    messages = await client.getMessages(undefined as any, { ids: [messageId] }).catch(() => [] as any[]);
  }
  const tgMsg = messages?.[0];
  return tgMsg?.media ? tgMsg : null;
}

function extractDocumentMeta(tgMsg: any): {
  doc: any;
  dcId: number;
  size: number;
  rawSize: any;
  location: Api.InputDocumentFileLocation;
} | null {
  const doc = tgMsg?.media?.document || (tgMsg?.media instanceof Api.Document ? tgMsg.media : null);
  if (!doc || !doc.id || !doc.accessHash || !doc.fileReference) return null;
  const size = toJsSize(doc.size);
  return {
    doc,
    dcId: Number(doc.dcId || 1),
    size,
    rawSize: doc.size,
    location: new Api.InputDocumentFileLocation({
      id: doc.id,
      accessHash: doc.accessHash,
      fileReference: doc.fileReference,
      thumbSize: '',
    }),
  };
}

async function streamMtprotoDocumentRange(opts: {
  client: TelegramClient;
  chatId: number | string | undefined;
  messageId: number;
  initialMsg?: any;
  segStart: number;
  segEnd: number;
  isAborted: () => boolean;
  onChunk: (buf: Buffer) => Promise<void>;
}): Promise<boolean> {
  const { client, chatId, messageId, segStart, segEnd, isAborted, onChunk } = opts;
  let currentMsg = opts.initialMsg || (await fetchMtprotoMessage(client, chatId, messageId));
  let docMeta = extractDocumentMeta(currentMsg);
  if (!docMeta || docMeta.size <= 0) return false;

  let currentDcId = docMeta.dcId;
  let currentLocation = docMeta.location;
  let rawSize = docMeta.rawSize;

  const firstChunkIdx = Math.floor(segStart / MTPROTO_CHUNK_SIZE);
  const lastChunkIdx = Math.floor(segEnd / MTPROTO_CHUNK_SIZE);
  const chunkPromises = new Map<number, Promise<Buffer>>();
  let prefetchIdx = firstChunkIdx;

  const fetchChunk = async (chunkIdx: number): Promise<Buffer> => {
    const offset = makeOffsetBigInt(rawSize, chunkIdx * MTPROTO_CHUNK_SIZE);
    let lastErr: any = null;
    for (let attempt = 1; attempt <= 4; attempt++) {
      if (isAborted()) throw new Error('ABORTED');
      try {
        const sender = await client.getSender(currentDcId);
        const result: any = await client.invokeWithSender(
          new Api.upload.GetFile({
            location: currentLocation,
            offset,
            limit: MTPROTO_CHUNK_SIZE,
          }),
          sender
        );
        if (result instanceof Api.upload.FileCdnRedirect) {
          throw new Error('CDN redirect unsupported in direct getFile');
        }
        const bytes = result?.bytes;
        return Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes || []);
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.errorMessage || err?.message || '');
        if (typeof err?.newDc === 'number' && err.newDc > 0) {
          currentDcId = err.newDc;
          continue;
        }
        const migrateMatch = /FILE_MIGRATE_(\d+)/i.exec(msg);
        if (migrateMatch) {
          currentDcId = Number(migrateMatch[1]);
          continue;
        }
        if (msg.includes('FILE_REFERENCE') || msg.includes('FILEREF_UPGRADE')) {
          const refreshed = await fetchMtprotoMessage(client, chatId, messageId);
          const refreshedMeta = extractDocumentMeta(refreshed);
          if (refreshedMeta) {
            currentLocation = refreshedMeta.location;
            currentDcId = refreshedMeta.dcId;
            rawSize = refreshedMeta.rawSize;
            continue;
          }
        }
        await new Promise((r) => setTimeout(r, 350 * attempt));
      }
    }
    throw lastErr || new Error('MTProto GetFile failed');
  };

  try {
    for (let idx = firstChunkIdx; idx <= lastChunkIdx; idx++) {
      if (isAborted()) return false;
      while (
        prefetchIdx <= lastChunkIdx &&
        prefetchIdx < idx + MTPROTO_STREAM_WORKERS &&
        !isAborted()
      ) {
        if (!chunkPromises.has(prefetchIdx)) {
          const p = fetchChunk(prefetchIdx);
          // Prevent unhandled rejection if connection aborts before awaiting
          p.catch(() => {});
          chunkPromises.set(prefetchIdx, p);
        }
        prefetchIdx++;
      }

      const activePromise = chunkPromises.get(idx) || fetchChunk(idx);
      chunkPromises.delete(idx);
      const rawBuf = await activePromise;
      if (isAborted()) return false;

      const chunkByteStart = idx * MTPROTO_CHUNK_SIZE;
      const sliceFrom = Math.max(0, segStart - chunkByteStart);
      const sliceTo = Math.min(rawBuf.length, segEnd - chunkByteStart + 1);
      if (sliceTo > sliceFrom) {
        const piece =
          sliceFrom === 0 && sliceTo === rawBuf.length
            ? rawBuf
            : rawBuf.subarray(sliceFrom, sliceTo);
        await onChunk(piece);
      }

      if (rawBuf.length < MTPROTO_CHUNK_SIZE) {
        break;
      }
    }
    return !isAborted();
  } finally {
    chunkPromises.clear();
  }
}

async function downloadMtprotoMessageToFile(
  client: TelegramClient,
  chatId: number | string | undefined,
  messageId: number,
  outputPath: string
): Promise<boolean> {
  const tgMsg = await fetchMtprotoMessage(client, chatId, messageId);
  if (!tgMsg?.media) return false;
  const docMeta = extractDocumentMeta(tgMsg);
  if (docMeta && docMeta.size > 0) {
    const ws = fs.createWriteStream(outputPath, { highWaterMark: 1024 * 1024 });
    let aborted = false;
    try {
      const ok = await streamMtprotoDocumentRange({
        client,
        chatId,
        messageId,
        initialMsg: tgMsg,
        segStart: 0,
        segEnd: docMeta.size - 1,
        isAborted: () => aborted,
        onChunk: async (buf) => {
          if (!ws.write(buf)) {
            await new Promise<void>((resolve, reject) => {
              const onDrain = () => { cleanup(); resolve(); };
              const onErr = (e: Error) => { cleanup(); reject(e); };
              const cleanup = () => {
                ws.off('drain', onDrain);
                ws.off('error', onErr);
              };
              ws.once('drain', onDrain);
              ws.once('error', onErr);
            });
          }
        },
      });
      await new Promise<void>((resolve) => ws.end(() => resolve()));
      return ok && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0;
    } catch {
      aborted = true;
      ws.destroy();
      fs.rmSync(outputPath, { force: true });
      return false;
    }
  }
  await client.downloadMedia(tgMsg, { outputFile: outputPath });
  return fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0;
}

function attachTelegramMetaToExistingApps(filename: string, ref: TelegramFileRef) {
  const data = db.getData();
  let modified = false;
  for (const appItem of data.apps || []) {
    for (const link of appItem.downloadLinks || []) {
      const linkBase = link.url ? path.basename(String(link.url).split('?')[0]) : '';
      if (link.storedFilename === filename || linkBase === filename) {
        link.storedFilename = filename;
        link.telegramFileId = ref.fileId;
        link.telegramChatId = ref.chatId;
        link.telegramMessageId = ref.messageId;
        modified = true;
      }
    }
  }
  if (modified) {
    db.save({ skipRemoteBackup: true });
  }
}

export async function mirrorUploadToTelegramCloud(
  filePath: string,
  rawFilename: string,
  caption?: string
): Promise<TelegramFileRef | null> {
  const filename = path.basename(String(rawFilename || '').split('?')[0]);
  if (!filename) return null;

  const settings = db.getData().settings;
  const token = resolveTelegramBotToken(settings.telegramBotToken);
  const chatId = resolveTelegramBackupChatId(settings.telegramAdminChatId);
  if (!token || !chatId) {
    setCloudSyncState(filename, 'error', 0, 'Telegram Bot token/admin ID missing');
    return null;
  }

  const stat = await fs.promises.stat(filePath).catch(() => null);
  if (!stat || !stat.isFile() || stat.size <= 0) {
    setCloudSyncState(filename, 'error', 0, 'Uploaded file not found on disk');
    return null;
  }

  setCloudSyncState(filename, 'syncing', 1, `Syncing ${formatBytes(stat.size)} to Telegram Cloud...`);

  try {
    let ref: TelegramFileRef | null = null;

    // 1. Files <= 48 MB use fast HTTP Bot API upload
    if (stat.size <= 48 * 1024 * 1024) {
      ref = await mirrorFileToTelegramChat(token, chatId, filePath, filename, caption);
    }

    // 2. Large files > 48 MB (or if Bot API failed) use GramJS MTProto streaming (up to 3 GB)
    if (!ref) {
      const client = await ensureMtprotoClient(token);
      if (!client) {
        setCloudSyncState(
          filename,
          'error',
          0,
          'Add TELEGRAM_API_ID & TELEGRAM_API_HASH for >48MB cloud backup'
        );
        return null;
      }

      const peer = toMtprotoPeer(chatId);
      if (stat.size <= MAX_TG_MTPROTO_SINGLE_BYTES) {
        let lastPct = -1;
        const sent: any = await client.sendFile(peer, {
          file: filePath,
          forceDocument: true,
          silent: true,
          workers: 4,
          caption: caption || `☁️ ${filename} (${formatBytes(stat.size)})`,
          progressCallback: (progress: number) => {
            const pct = Math.min(99, Math.max(1, Math.round(Number(progress || 0) * 100)));
            if (pct !== lastPct) {
              lastPct = pct;
              setCloudSyncState(
                filename,
                'syncing',
                pct,
                `Saving to Telegram Cloud (${pct}%)...`
              );
            }
          },
        });
        const msgId = Number(sent?.id || 0);
        if (msgId > 0) {
          ref = {
            fileId: 'mtproto',
            chatId,
            messageId: msgId,
          };
        }
      } else {
        // Auto-split 1.85 GB - 3 GB files into <= 1.85 GB Telegram MTProto parts
        const partCount = Math.ceil(stat.size / MAX_TG_MTPROTO_SINGLE_BYTES);
        const parts: TelegramFilePart[] = [];
        for (let p = 0; p < partCount; p++) {
          const start = p * MAX_TG_MTPROTO_SINGLE_BYTES;
          const end = Math.min(stat.size, start + MAX_TG_MTPROTO_SINGLE_BYTES);
          const partSize = end - start;
          const partPath = `${filePath}.tgpart${p}`;
          try {
            await copyFileSlice(filePath, start, end, partPath);
            const sent: any = await client.sendFile(peer, {
              file: partPath,
              forceDocument: true,
              silent: true,
              workers: 4,
              caption: `☁️ ${filename} [Part ${p + 1}/${partCount} • ${formatBytes(partSize)}]`,
              progressCallback: (progress: number) => {
                const overall = Math.min(
                  99,
                  Math.max(1, Math.round(((p + Number(progress || 0)) / partCount) * 100))
                );
                setCloudSyncState(
                  filename,
                  'syncing',
                  overall,
                  `Saving Part ${p + 1}/${partCount} to Telegram Cloud (${overall}%)...`
                );
              },
            });
            const msgId = Number(sent?.id || 0);
            if (msgId <= 0) {
              throw new Error(`Telegram upload failed on part ${p + 1}`);
            }
            parts.push({ chatId, messageId: msgId, size: partSize });
          } finally {
            await fs.promises.rm(partPath, { force: true }).catch(() => {});
          }
        }
        if (parts.length === partCount) {
          ref = {
            fileId: 'mtproto-multipart',
            chatId,
            messageId: parts[0].messageId,
            parts,
          };
        }
      }
    }

    if (!ref) {
      setCloudSyncState(filename, 'error', 0, 'Telegram Cloud upload failed');
      return null;
    }

    db.registerTelegramFile(filename, ref);
    attachTelegramMetaToExistingApps(filename, ref);
    await db.forceTelegramBackup();
    setCloudSyncState(filename, 'synced', 100, 'Saved permanently to Telegram Cloud');
    return ref;
  } catch (err: any) {
    console.error('[TelegramBot] Large cloud mirror error:', err?.message || err);
    setCloudSyncState(filename, 'error', 0, err?.message || 'Cloud sync failed');
    return null;
  }
}

export async function recoverTelegramFileToDisk(
  meta: TelegramFileRef | { fileId?: string; chatId?: number | string; messageId?: number; parts?: TelegramFilePart[] },
  destPath: string
): Promise<boolean> {
  const filename = path.basename(destPath);
  const existingLock = telegramRecoverLocks.get(filename);
  if (existingLock) return existingLock;

  const task = (async () => {
    const tmpPath = `${destPath}.tg.part`;
    try {
      if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) return true;
      const dir = path.dirname(destPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      if (!botInstance) {
        await initTelegramBot();
      }
      const bot = botInstance;
      const token = currentBotToken || resolveTelegramBotToken(db.getData().settings.telegramBotToken);

      let recovered = false;

      // Multi-part recovery (> 1.85 GB up to 3 GB files)
      if (meta.parts && meta.parts.length > 0 && token) {
        const client = await ensureMtprotoClient(token);
        if (client) {
          try {
            await fs.promises.rm(tmpPath, { force: true }).catch(() => {});
            let allOk = true;
            for (let i = 0; i < meta.parts.length; i++) {
              const part = meta.parts[i];
              const partTmp = `${tmpPath}.dl${i}`;
              try {
                const ok = await downloadMtprotoMessageToFile(
                  client,
                  part.chatId ?? meta.chatId,
                  part.messageId,
                  partTmp
                );
                if (!ok) {
                  allOk = false;
                  break;
                }
                await appendFileToTarget(partTmp, tmpPath);
              } finally {
                await fs.promises.rm(partTmp, { force: true }).catch(() => {});
              }
            }
            recovered = allOk && fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 0;
          } catch (err: any) {
            console.error('[TelegramBot] Multi-part recovery error:', err?.message || err);
            recovered = false;
          }
        }
      }

      // Standard Bot API file download (files <= 20 MB)
      const isMtprotoPlaceholder =
        meta.fileId === 'mtproto' || meta.fileId === 'mtproto-multipart';
      if (!recovered && meta.fileId && !isMtprotoPlaceholder) {
        if (bot) {
          try {
            const fileLink: string = await bot.getFileLink(meta.fileId);
            recovered = await downloadViaUrlToFile(fileLink, tmpPath, 0);
          } catch {
            recovered = false;
          }
        }
        if (!recovered && token) {
          const directUrl = await getTelegramDirectFileUrl(token, meta.fileId);
          if (directUrl) {
            recovered = await downloadViaUrlToFile(directUrl, tmpPath, 0);
          }
        }
      }

      // Single-part MTProto download (20 MB .. 1.85 GB files)
      if (!recovered && token && meta.messageId) {
        const client = await ensureMtprotoClient(token);
        if (client) {
          try {
            recovered = await downloadMtprotoMessageToFile(client, meta.chatId, meta.messageId, tmpPath);
          } catch (err: any) {
            console.error('[TelegramBot] Recovery MTProto error:', err?.message || err);
            recovered = false;
          }
        }
      }

      if (recovered && fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 0) {
        fs.renameSync(tmpPath, destPath);
        const ext = path.extname(filename).toLowerCase();
        const mime =
          ext === '.png'
            ? 'image/png'
            : ext === '.webp'
              ? 'image/webp'
              : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : 'application/vnd.android.package-archive';
        void saveFileToGridFS(destPath, filename, mime);
        return true;
      }
      fs.rmSync(tmpPath, { force: true });
      return false;
    } catch {
      try {
        fs.rmSync(tmpPath, { force: true });
      } catch {}
      return false;
    } finally {
      telegramRecoverLocks.delete(filename);
    }
  })();

  telegramRecoverLocks.set(filename, task);
  return task;
}

function parseHttpByteRange(rangeHeader: string | undefined, totalSize: number): {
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

function applyPackageStreamHeaders(
  res: any,
  destPath: string,
  downloadFilename: string,
  totalSize: number,
  range: { status: 200 | 206 | 416; start: number; end: number; isRange: boolean }
) {
  const ext = path.extname(destPath || downloadFilename).toLowerCase();
  const isPackage = ['.apk', '.xapk', '.apks', '.zip', '.obb'].includes(ext);
  if (isPackage) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
  } else if (ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp') {
    res.setHeader('Content-Type', `image/${ext === '.jpg' ? 'jpeg' : ext.slice(1)}`);
  } else {
    res.setHeader('Content-Type', 'application/octet-stream');
  }
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  if (totalSize > 0) {
    res.setHeader('Content-Length', String(range.end - range.start + 1));
    if (range.isRange) {
      res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${totalSize}`);
    }
  }
  res.status(range.status);
}

async function writeChunkToHttpAndCache(
  buf: Buffer,
  res: any,
  cacheStream: fs.WriteStream | null,
  isAborted: () => boolean
): Promise<void> {
  if (isAborted()) return;
  if (cacheStream && cacheStream.writable) {
    cacheStream.write(buf);
  }
  if (!res.write(buf)) {
    await new Promise<void>((resolve) => {
      if (isAborted() || res.writableEnded) return resolve();
      const onDrain = () => { cleanup(); resolve(); };
      const onClose = () => { cleanup(); resolve(); };
      const cleanup = () => {
        res.off('drain', onDrain);
        res.off('close', onClose);
      };
      res.once('drain', onDrain);
      res.once('close', onClose);
    });
  }
}

export async function streamTelegramFileToResponse(
  meta: TelegramFileRef | { fileId?: string; chatId?: number | string; messageId?: number; parts?: TelegramFilePart[] },
  destPath: string,
  req: { method: string; headers: Record<string, any> },
  res: any,
  downloadFilename: string
): Promise<'sent' | 'not_found'> {
  const filename = path.basename(destPath);
  if (!botInstance) {
    await initTelegramBot();
  }
  const bot = botInstance;
  const token = currentBotToken || resolveTelegramBotToken(db.getData().settings.telegramBotToken);
  const rangeHeader = String(req.headers.range || '');
  const isMtprotoPlaceholder =
    meta.fileId === 'mtproto' || meta.fileId === 'mtproto-multipart';

  let clientAborted = false;
  res.on('close', () => {
    if (!res.writableFinished) {
      clientAborted = true;
    }
  });

  // 1. Multi-part MTProto (> 1.85 GB) immediate stream
  if (meta.parts && meta.parts.length > 0 && token) {
    const client = await ensureMtprotoClient(token);
    if (client) {
      const partInfos: Array<{
        chatId: number | string | undefined;
        messageId: number;
        msg: any;
        size: number;
        startByte: number;
        endByte: number;
      }> = [];
      let cursor = 0;
      let partsValid = true;
      for (const part of meta.parts) {
        const msg = await fetchMtprotoMessage(client, part.chatId ?? meta.chatId, part.messageId);
        const docMeta = extractDocumentMeta(msg);
        const pSize = docMeta?.size || Number(part.size || 0);
        if (!msg || pSize <= 0) {
          partsValid = false;
          break;
        }
        partInfos.push({
          chatId: part.chatId ?? meta.chatId,
          messageId: part.messageId,
          msg,
          size: pSize,
          startByte: cursor,
          endByte: cursor + pSize - 1,
        });
        cursor += pSize;
      }

      if (partsValid && cursor > 0) {
        const totalSize = cursor;
        const range = parseHttpByteRange(rangeHeader, totalSize);
        if (range.status === 416) {
          res.setHeader('Content-Range', `bytes */${totalSize}`);
          res.status(416).end();
          return 'sent';
        }
        applyPackageStreamHeaders(res, destPath, downloadFilename, totalSize, range);
        if (req.method === 'HEAD') {
          res.end();
          return 'sent';
        }
        res.flushHeaders?.();

        const shouldCache =
          !range.isRange &&
          !fs.existsSync(destPath) &&
          !telegramRecoverLocks.has(filename) &&
          !activeStreamCacheFiles.has(filename);
        const tmpCachePath = shouldCache ? `${destPath}.stream.${Date.now()}.part` : null;
        let cacheStream: fs.WriteStream | null = null;
        if (tmpCachePath) {
          activeStreamCacheFiles.add(filename);
          const dir = path.dirname(destPath);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          cacheStream = fs.createWriteStream(tmpCachePath, { highWaterMark: 1024 * 1024 });
          cacheStream.on('error', () => {
            try { cacheStream?.destroy(); } catch {}
            cacheStream = null;
            fs.rmSync(tmpCachePath, { force: true });
          });
        }

        let writtenBytes = 0;
        let ok = true;
        try {
          for (const part of partInfos) {
            if (clientAborted) { ok = false; break; }
            if (part.endByte < range.start || part.startByte > range.end) continue;
            const localStart = Math.max(0, range.start - part.startByte);
            const localEnd = Math.min(part.size - 1, range.end - part.startByte);
            const partOk = await streamMtprotoDocumentRange({
              client,
              chatId: part.chatId,
              messageId: part.messageId,
              initialMsg: part.msg,
              segStart: localStart,
              segEnd: localEnd,
              isAborted: () => clientAborted,
              onChunk: async (buf) => {
                writtenBytes += buf.length;
                await writeChunkToHttpAndCache(buf, res, cacheStream, () => clientAborted);
              },
            });
            if (!partOk) {
              ok = false;
              break;
            }
          }
          if (ok && !clientAborted && !res.writableEnded) {
            res.end();
          } else if (!res.writableEnded) {
            res.destroy();
          }
        } catch (err: any) {
          ok = false;
          console.error('[TelegramBot] Multi-part stream error:', err?.message || err);
          if (!res.writableEnded) res.destroy();
        } finally {
          if (tmpCachePath) activeStreamCacheFiles.delete(filename);
          if (cacheStream) {
            const ws = cacheStream;
            cacheStream = null;
            if (ok && !clientAborted && writtenBytes === totalSize && tmpCachePath && !fs.existsSync(destPath)) {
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
        }
        return 'sent';
      }
    }
  }

  // 2. Standard Bot API <= 20 MB immediate stream
  if (meta.fileId && !isMtprotoPlaceholder) {
    let directUrl = '';
    if (bot) {
      directUrl = await bot.getFileLink(meta.fileId).catch(() => '');
    }
    if (!directUrl && token) {
      directUrl = (await getTelegramDirectFileUrl(token, meta.fileId).catch(() => '')) || '';
    }
    if (directUrl) {
      try {
        const upstream = await fetch(directUrl, rangeHeader ? { headers: { Range: rangeHeader } } : undefined);
        if (upstream.ok && (upstream.body || req.method === 'HEAD')) {
          const upstreamLen = Number(upstream.headers.get('content-length') || 0);
          const ext = path.extname(destPath || downloadFilename).toLowerCase();
          const isPackage = ['.apk', '.xapk', '.apks', '.zip', '.obb'].includes(ext);
          res.setHeader('Content-Type', isPackage ? 'application/vnd.android.package-archive' : (upstream.headers.get('content-type') || 'application/octet-stream'));
          if (isPackage) {
            res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
            res.setHeader('X-Content-Type-Options', 'nosniff');
          }
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          if (upstreamLen > 0) res.setHeader('Content-Length', String(upstreamLen));
          const upstreamCR = upstream.headers.get('content-range');
          if (upstreamCR) res.setHeader('Content-Range', upstreamCR);
          res.status(upstream.status === 206 ? 206 : 200);

          if (req.method === 'HEAD') {
            await upstream.body?.cancel().catch(() => {});
            res.end();
            return 'sent';
          }
          res.flushHeaders?.();

          const shouldCache =
            upstream.status === 200 &&
            !rangeHeader &&
            !fs.existsSync(destPath) &&
            !telegramRecoverLocks.has(filename) &&
            !activeStreamCacheFiles.has(filename);
          const tmpCachePath = shouldCache ? `${destPath}.stream.${Date.now()}.part` : null;
          let cacheStream: fs.WriteStream | null = null;
          if (tmpCachePath) {
            activeStreamCacheFiles.add(filename);
            const dir = path.dirname(destPath);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            cacheStream = fs.createWriteStream(tmpCachePath);
          }

          let writtenBytes = 0;
          let ok = true;
          const reader = upstream.body!.getReader();
          try {
            while (!clientAborted) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value && value.length > 0) {
                const buf = Buffer.from(value);
                writtenBytes += buf.length;
                await writeChunkToHttpAndCache(buf, res, cacheStream, () => clientAborted);
              }
            }
            if (!clientAborted && !res.writableEnded) {
              res.end();
            } else {
              ok = false;
              await reader.cancel().catch(() => {});
              if (!res.writableEnded) res.destroy();
            }
          } catch {
            ok = false;
            await reader.cancel().catch(() => {});
            if (!res.writableEnded) res.destroy();
          } finally {
            if (tmpCachePath) activeStreamCacheFiles.delete(filename);
            if (cacheStream) {
              const ws = cacheStream;
              cacheStream = null;
              if (ok && writtenBytes > 0 && (upstreamLen === 0 || writtenBytes === upstreamLen) && tmpCachePath && !fs.existsSync(destPath)) {
                ws.end(() => {
                  try {
                    if (fs.existsSync(tmpCachePath) && fs.statSync(tmpCachePath).size > 0) {
                      fs.renameSync(tmpCachePath, destPath);
                      void saveFileToGridFS(destPath, filename, isPackage ? 'application/vnd.android.package-archive' : 'application/octet-stream');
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
          }
          return 'sent';
        }
      } catch (err: any) {
        console.error('[TelegramBot] Bot API stream fallback to MTProto:', err?.message || err);
      }
    }
  }

  // 3. Single-part MTProto (20 MB .. 1.85 GB) immediate stream
  if (token && meta.messageId) {
    const client = await ensureMtprotoClient(token);
    if (client) {
      const tgMsg = await fetchMtprotoMessage(client, meta.chatId, meta.messageId);
      const docMeta = extractDocumentMeta(tgMsg);
      if (tgMsg && docMeta && docMeta.size > 0) {
        const totalSize = docMeta.size;
        const range = parseHttpByteRange(rangeHeader, totalSize);
        if (range.status === 416) {
          res.setHeader('Content-Range', `bytes */${totalSize}`);
          res.status(416).end();
          return 'sent';
        }
        applyPackageStreamHeaders(res, destPath, downloadFilename, totalSize, range);
        if (req.method === 'HEAD') {
          res.end();
          return 'sent';
        }
        res.flushHeaders?.();

        const shouldCache =
          !range.isRange &&
          !fs.existsSync(destPath) &&
          !telegramRecoverLocks.has(filename) &&
          !activeStreamCacheFiles.has(filename);
        const tmpCachePath = shouldCache ? `${destPath}.stream.${Date.now()}.part` : null;
        let cacheStream: fs.WriteStream | null = null;
        if (tmpCachePath) {
          activeStreamCacheFiles.add(filename);
          const dir = path.dirname(destPath);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          cacheStream = fs.createWriteStream(tmpCachePath, { highWaterMark: 1024 * 1024 });
          cacheStream.on('error', () => {
            try { cacheStream?.destroy(); } catch {}
            cacheStream = null;
            fs.rmSync(tmpCachePath, { force: true });
          });
        }

        let writtenBytes = 0;
        let ok = true;
        try {
          ok = await streamMtprotoDocumentRange({
            client,
            chatId: meta.chatId,
            messageId: meta.messageId,
            initialMsg: tgMsg,
            segStart: range.start,
            segEnd: range.end,
            isAborted: () => clientAborted,
            onChunk: async (buf) => {
              writtenBytes += buf.length;
              await writeChunkToHttpAndCache(buf, res, cacheStream, () => clientAborted);
            },
          });
          if (ok && !clientAborted && !res.writableEnded) {
            res.end();
          } else if (!res.writableEnded) {
            res.destroy();
          }
        } catch (err: any) {
          ok = false;
          console.error('[TelegramBot] Single-part stream error:', err?.message || err);
          if (!res.writableEnded) res.destroy();
        } finally {
          if (tmpCachePath) activeStreamCacheFiles.delete(filename);
          if (cacheStream) {
            const ws = cacheStream;
            cacheStream = null;
            if (ok && !clientAborted && writtenBytes === totalSize && tmpCachePath && !fs.existsSync(destPath)) {
              ws.end(() => {
                try {
                  if (fs.existsSync(tmpCachePath) && fs.statSync(tmpCachePath).size === totalSize) {
                    fs.renameSync(tmpCachePath, destPath);
                    void saveFileToGridFS(destPath, filename, 'application/vnd.android.package-archive');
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
        }
        return 'sent';
      }
    }
  }

  return 'not_found';
}

async function stopActiveBotInstance() {
  if (!botInstance) return;
  const prev = botInstance;
  botInstance = null;
  currentBotToken = null;
  botMeta = {};
  try {
    await prev.stopPolling();
  } catch {
    // ignore stopPolling errors
  }
}

export async function initTelegramBot(): Promise<{ success: boolean; message: string; botUser?: string }> {
  if (botInitPromise) {
    return botInitPromise;
  }

  botInitPromise = (async () => {
    const settings = db.getData().settings;
    const candidateTokens = Array.from(
      new Set(
        [process.env.TELEGRAM_BOT_TOKEN, settings.telegramBotToken]
          .map((t) => String(t || '').trim())
          .filter((t) => /^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(t) && !t.startsWith('MY_'))
      )
    );

    if (candidateTokens.length === 0) {
      await stopActiveBotInstance();
      lastBotError = '';
      return { success: false, message: 'No valid Telegram bot token configured.' };
    }

    if (botInstance && currentBotToken && candidateTokens.includes(currentBotToken) && botMeta.botId) {
      return {
        success: true,
        message: 'Telegram Bot already running.',
        botUser: botMeta.username,
      };
    }

    await stopActiveBotInstance();
    lastBotError = '';

    for (const token of candidateTokens) {
      const bot = new TelegramBot(token, { polling: false });
      bot.on('polling_error', (err: any) => {
        const msg = String(err?.message || err || '');
        if (msg.includes('409 Conflict')) return;
        if (msg.includes('404') || msg.includes('401') || msg.includes('Unauthorized') || msg.includes('Not Found')) {
          lastBotError = 'Invalid or revoked Telegram bot token. Please update your Bot Token.';
          console.warn('[AshApk] Telegram polling stopped:', lastBotError);
          if (botInstance === bot) {
            void stopActiveBotInstance();
          } else {
            void bot.stopPolling().catch(() => {});
          }
          return;
        }
        console.warn('[AshApk] Telegram polling warning:', msg);
      });

      try {
        const me = await bot.getMe();
        if (!me?.id) {
          throw new Error('Failed to verify Telegram bot identity');
        }
        botMeta = { username: me.username, firstName: me.first_name, botId: me.id };
        botInstance = bot;
        currentBotToken = token;
        lastBotError = '';
        setupBotHandlers(bot, token);
        await bot.startPolling();
        console.log(
          `[AshApk] Telegram Bot @${me.username} ready (Admin ID locked: ${Array.from(getAllowedAdminIds()).join(', ')})`
        );
        return {
          success: true,
          message: `Connected as @${me.username}`,
          botUser: me.username,
        };
      } catch (err: any) {
        const errMsg = String(err?.message || err || 'Failed to verify bot token');
        try {
          await bot.stopPolling();
        } catch {}
        if (errMsg.includes('404') || errMsg.includes('401') || errMsg.includes('Unauthorized') || errMsg.includes('Not Found')) {
          lastBotError = 'Invalid or revoked Telegram bot token (404/401). Please generate a new token from @BotFather.';
        } else {
          lastBotError = errMsg;
        }
        console.warn('[AshApk] Skipping invalid/unreachable Telegram bot token:', lastBotError);
      }
    }

    return {
      success: false,
      message: lastBotError || 'Failed to connect Telegram Bot.',
    };
  })().finally(() => {
    botInitPromise = null;
  });

  return botInitPromise;
}

export function getTelegramBot(): any {
  return botInstance;
}

export function getTelegramBotStatusInfo() {
  const settings = db.getData().settings;
  const token = resolveTelegramBotToken(settings.telegramBotToken);
  const active = Boolean(botInstance && botMeta.botId && token);
  const creds = getMtprotoCreds();
  const channelId = resolveTelegramAnnouncementChannelId();
  return {
    configured: Boolean(token),
    active,
    connected: active,
    username: botMeta.username,
    botUsername: botMeta.username,
    firstName: botMeta.firstName,
    botId: botMeta.botId,
    mtprotoConfigured: Boolean(creds),
    adminTelegramId: Array.from(getAllowedAdminIds()).join(', '),
    channelId,
    autoPostEnabled: settings.telegramAutoPost !== false,
    message: active
      ? `Connected as @${botMeta.username || 'bot'}`
      : lastBotError
        ? lastBotError
        : token
          ? 'Token saved, bot disconnected.'
          : 'Bot token not configured.',
  };
}

function promptNextStep(bot: any, chatId: number, session: UploadWizardSession) {
  switch (session.step) {
    case 'TITLE':
      return bot.sendMessage(
        chatId,
        `📱 *Step 1/12: App Name*\nApp ka naam likh kar bhejein:`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: `⏭️ Skip (${session.title})`, callback_data: 'skip_step' }],
              [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
            ],
          },
        }
      );

    case 'DEVELOPER':
      return bot.sendMessage(
        chatId,
        `👨‍💻 *Step 2/12: Developer Name*\nDeveloper ka naam bhejein:`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: `⏭️ Skip (${session.developer})`, callback_data: 'skip_step' }],
              [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
            ],
          },
        }
      );

    case 'TYPE':
      return bot.sendMessage(chatId, `🎯 *Step 3/12: Type Chunein*`, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '🎮 Game', callback_data: 'set_type:game' },
              { text: '📱 App', callback_data: 'set_type:app' },
            ],
            [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
          ],
        },
      });

    case 'CATEGORY': {
      const cats = db.getData().categories || [];
      const rows: any[][] = [];
      for (let i = 0; i < cats.length; i += 2) {
        const row = [{ text: cats[i].name, callback_data: `set_cat:${cats[i].name.slice(0, 40)}` }];
        if (cats[i + 1]) {
          row.push({ text: cats[i + 1].name, callback_data: `set_cat:${cats[i + 1].name.slice(0, 40)}` });
        }
        rows.push(row);
      }
      rows.push([{ text: '❌ Cancel', callback_data: 'cancel_upload' }]);
      return bot.sendMessage(chatId, `📂 *Step 4/12: Category Chunein* (ya naam type karein):`, {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: rows },
      });
    }

    case 'VERSION':
      return bot.sendMessage(chatId, `🏷️ *Step 5/12: Version*\nVersion likhein (e.g. v2.1.0):`, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [{ text: `⏭️ Skip (${session.version})`, callback_data: 'skip_step' }],
            [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
          ],
        },
      });

    case 'MIN_ANDROID':
      return bot.sendMessage(chatId, `🤖 *Step 6/12: Min Android Version*\nSelect karein ya type karein:`, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              { text: 'Android 6.0+', callback_data: 'set_android:Android 6.0+' },
              { text: 'Android 7.0+', callback_data: 'set_android:Android 7.0+' },
            ],
            [
              { text: 'Android 8.0+', callback_data: 'set_android:Android 8.0+' },
              { text: 'Android 10.0+', callback_data: 'set_android:Android 10.0+' },
            ],
            [{ text: '⏭️ Skip (Android 7.0+)', callback_data: 'skip_step' }],
          ],
        },
      });

    case 'MOD_FEATURES':
      return bot.sendMessage(
        chatId,
        `⚡ *Step 7/12: MOD Features*\nMOD features likhein (e.g. Premium Unlocked, No Ads):`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⏭️ Skip (Official / No Mod)', callback_data: 'skip_step' }],
              [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
            ],
          },
        }
      );

    case 'DESCRIPTION':
      return bot.sendMessage(
        chatId,
        `📝 *Step 8/12: AI SEO, Titles & Description*\n` +
          `Apna description likh kar bhejein, ya niche *🤖 AI Generate* button dabayein — AI aapke *${session.title}* aur MOD features ke hisab se **USA/Global SEO Title, 50+ Search Variations, Hashtags aur Full Description** bana dega:`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: '🤖 AI Generate Full SEO + Desc + Hashtags', callback_data: 'ai_generate_seo' }],
              [{ text: '⏭️ Skip (Basic)', callback_data: 'skip_step' }],
              [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
            ],
          },
        }
      );

    case 'ICON':
      return bot.sendMessage(
        chatId,
        `🖼️ *Step 9/12: App Icon Photo*\nApp ka Icon photo bhejein (seedha Photo, Image file, ya https:// URL):`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⏭️ Skip Icon', callback_data: 'skip_step' }],
              [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
            ],
          },
        }
      );

    case 'BANNER':
      return bot.sendMessage(
        chatId,
        `🎨 *Step 10/12: App Banner Photo*\nApp ka Banner photo bhejein (Photo, Image file, ya https:// URL):`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⏭️ Skip Banner', callback_data: 'skip_step' }],
              [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
            ],
          },
        }
      );

    case 'SCREENSHOTS':
      return bot
        .sendMessage(
          chatId,
          `📸 *Step 11/12: App Screenshots*\nEk sath 1 ya multiple Screenshots (photos) bhejein!\n\nAbhi tak saved: *${session.screenshots.length}*`,
          {
            parse_mode: 'Markdown',
            reply_markup: {
              inline_keyboard: [
                [{ text: `✅ Done Screenshots (${session.screenshots.length})`, callback_data: 'done_screenshots' }],
                [{ text: '⏭️ Skip Screenshots', callback_data: 'skip_step' }],
              ],
            },
          }
        )
        .then((sent: any) => {
          session.screenshotPromptMsgId = sent?.message_id;
        });

    case 'STATUS':
      return bot.sendMessage(chatId, `📢 *Step 12/12: Publication Status*`, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '🚀 Publish Now', callback_data: 'set_status:published' },
              { text: '📝 Save as Draft', callback_data: 'set_status:draft' },
            ],
            [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
          ],
        },
      });

    case 'EXTERNAL_URL':
      return bot.sendMessage(
        chatId,
        `🔗 *Download Link Required*\nYeh APK (${session.fileSizeStr}) server par auto-download nahi ho paya. Kripya Direct download link paste karein:`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cancel_upload' }]],
          },
        }
      );

    case 'CONFIRM':
      return showConfirmationReview(bot, chatId, session);
  }
}

function advanceAfterStatus(bot: any, chatId: number, session: UploadWizardSession) {
  if (!session.localUploadUrl && !session.externalUrl) {
    session.step = 'EXTERNAL_URL';
  } else {
    session.step = 'CONFIRM';
  }
  promptNextStep(bot, chatId, session);
}

function showConfirmationReview(bot: any, chatId: number, session: UploadWizardSession) {
  session.step = 'CONFIRM';
  const summary = [
    `📋 *FINAL REVIEW — PUBLISH TO WEBSITE*`,
    `━━━━━━━━━━━━━━━━━━`,
    `📱 *App:* ${session.title}`,
    `👨‍💻 *Developer:* ${session.developer}`,
    `🎯 *Type:* ${session.type.toUpperCase()} | 📂 *Category:* ${session.category}`,
    `🏷️ *Version:* ${session.version} | 📦 *Size:* ${session.fileSizeStr}`,
    `🤖 *Min OS:* ${session.minAndroid}`,
    `⚡ *MOD:* ${session.modFeatures || 'Official'}`,
    `🔍 *SEO Title:* ${session.seoTitle ? '✅ ' + session.seoTitle.slice(0, 60) : '⚠️ Default'}`,
    `🏷️ *SEO Variations:* ${session.seoTitles.length} titles | #️⃣ *Hashtags:* ${session.hashtags.length}`,
    `🖼️ *Icon:* ${session.icon ? '✅ Added' : '❌ None'} | 🎨 *Banner:* ${session.banner ? '✅ Added' : '❌ None'}`,
    `📸 *Screenshots:* ${session.screenshots.length}`,
    `🌐 *Website File:* ${session.localUploadUrl ? '✅ Uploaded on Website' : session.externalUrl || '—'}`,
    `📢 *Status:* ${session.status.toUpperCase()}`,
  ].join('\n');

  bot.sendMessage(chatId, summary, {
    parse_mode: 'Markdown',
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        [{ text: '✅ YES, Publish to Website', callback_data: 'confirm_publish' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }],
      ],
    },
  });
}

function setupBotHandlers(bot: any, botToken: string) {
  bot.onText(/\/start/, async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied! Yeh bot sirf AshApk Admin ke liye locked hai.');
    }
    const chatId = msg.chat.id;
    userSessions.delete(chatId);
    const creds = getMtprotoCreds();
    const channelId = resolveTelegramAnnouncementChannelId();
    bot.sendMessage(
      chatId,
      `👋 *AshApk Admin Bot Ready!*\n\n` +
        `🔒 Admin ID Verified: \`${msg.from.id}\`\n` +
        `📢 Auto-Post Channel: ${channelId ? `\`${channelId}\`` : '⚠️ Not Set (tap /setchannel)'}\n` +
        `⚡ Auto Large File (2GB+): ${creds ? '✅ MTProto Active' : '⚠️ Standard 20MB (Add API ID/Hash in Admin → Bot for >20MB)'}\n\n` +
        `📤 *Kaise use karein:*\n` +
        `1) Seedha koi bhi *.apk / .xapk / .zip* file bhejein — bot details maangega aur *Step 8* me 1-click *🤖 AI Generate Full SEO* se USA/Global SEO Title, 50+ search variations, description aur hashtags bana dega!\n` +
        `2) Ya turant SEO banwane ke liye bhejein: \`/ai kuku tv mod apk download for android\`\n` +
        `3) Purane app ka SEO upgrade karne ke liye: \`/seo_update App Name\`\n` +
        `4) Channel auto-post set karne ke liye: \`/setchannel @YourChannel\` ya channel ki post yahan forward karein\n\n` +
        `Commands: /ai | /seo_update | /setchannel | /apps | /backup | /sync_images | /skip | /cancel`,
      { parse_mode: 'Markdown' }
    );
  });

  bot.onText(/\/(?:ai|seo)(?:\s+([\s\S]+))?/, async (msg: any, match: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied!');
    }
    const chatId = msg.chat.id;
    const rawPrompt = String(match?.[1] || '').trim();
    if (!rawPrompt) {
      return bot.sendMessage(
        chatId,
        `🤖 *AI SEO Generator*\n\nExample bhejein:\n\`/ai kuku tv mod apk download for android premium unlocked\`\n\nYa APK upload karte waqt Step 8 me *🤖 AI Generate Full SEO* button dabayein!`,
        { parse_mode: 'Markdown' }
      );
    }

    const waitMsg = await bot.sendMessage(
      chatId,
      `🧠 *Gemini AI SEO bana raha hai...*\nQuery: \`${rawPrompt.slice(0, 100)}\``,
      { parse_mode: 'Markdown' }
    );

    try {
      const data = db.getData();
      const cats = (data.categories || []).map((c) => c.name);
      const activeSession = userSessions.get(chatId);
      const seo = await generateAppSeoWithGemini({
        prompt: rawPrompt,
        modFeatures: activeSession?.modFeatures || undefined,
        categoriesList: cats,
        siteName: data.settings.siteName || 'AshApk',
      });
      lastAiDrafts.set(chatId, seo);

      const sampleTitles = seo.seoTitles
        .slice(0, 8)
        .map((t, i) => `${i + 1}. ${t}`)
        .join('\n');
      const tagsPreview = seo.hashtags.slice(0, 12).join(' ');

      const replyText =
        `✅ *AI USA/GLOBAL SEO READY!*\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `📱 *App:* ${seo.title} (${seo.version})\n` +
        `📂 *Category:* ${seo.category} | 👨‍💻 ${seo.developer}\n\n` +
        `🎯 *SEO Title:*\n${seo.seoTitle}\n\n` +
        `📝 *SEO Description:*\n${seo.seoDescription}\n\n` +
        `🔍 *Top Search Titles (${seo.seoTitles.length} generated):*\n${sampleTitles}\n\n` +
        `#️⃣ *Hashtags (${seo.hashtags.length}):*\n${tagsPreview}`;

      const keyboard: any[][] = [];
      if (activeSession) {
        keyboard.push([{ text: '⚡ Apply AI SEO to Current Upload', callback_data: 'apply_last_ai' }]);
      }
      keyboard.push([{ text: '🚀 Save as Website Draft / Publish', callback_data: 'ai_save_draft' }]);

      await safeEditMessage(bot, chatId, waitMsg.message_id, replyText.slice(0, 3900), {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: keyboard },
      });
    } catch (err: any) {
      await safeEditMessage(
        bot,
        chatId,
        waitMsg.message_id,
        `❌ *AI SEO Error:* ${err?.message || 'Failed to generate SEO'}`
      );
    }
  });

  bot.onText(/\/seo_update(?:\s+([\s\S]+))?/, async (msg: any, match: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied!');
    }
    const chatId = msg.chat.id;
    const query = String(match?.[1] || '').trim().toLowerCase();
    if (!query) {
      return bot.sendMessage(
        chatId,
        'Usage: `/seo_update Kuku TV` — website par maujood app ka SEO, 50+ titles aur hashtags AI se upgrade karega.',
        { parse_mode: 'Markdown' }
      );
    }

    const data = db.getData();
    const targetApp = data.apps.find(
      (a) =>
        a.slug.toLowerCase() === query ||
        a.title.toLowerCase() === query ||
        a.title.toLowerCase().includes(query)
    );
    if (!targetApp) {
      return bot.sendMessage(chatId, `❌ Website par "${query}" naam ka koi app nahi mila.`);
    }

    const waitMsg = await bot.sendMessage(
      chatId,
      `🧠 *${targetApp.title}* ke liye USA/Global SEO upgrade ho raha hai...`,
      { parse_mode: 'Markdown' }
    );

    try {
      const seo = await generateAppSeoWithGemini({
        title: targetApp.title,
        developer: targetApp.developer,
        category: targetApp.category,
        type: targetApp.type,
        version: targetApp.version,
        size: targetApp.size,
        minAndroid: targetApp.minAndroid,
        modFeatures: targetApp.modFeatures,
        categoriesList: (data.categories || []).map((c) => c.name),
        siteName: data.settings.siteName || 'AshApk',
      });

      targetApp.seoTitle = seo.seoTitle;
      targetApp.seoDescription = seo.seoDescription;
      targetApp.shortDescription = seo.shortDescription;
      targetApp.description = seo.description;
      targetApp.seoTitles = seo.seoTitles;
      targetApp.seoKeywords = seo.seoKeywords;
      targetApp.hashtags = seo.hashtags;
      targetApp.updatedAt = new Date().toISOString();

      await db.saveAndSync();
      db.logActivity('AI_SEO_UPDATE', `AI SEO upgraded via Telegram: ${targetApp.title}`, `tg:${msg.from?.id}`);

      const appPageUrl = `${getSiteOrigin()}/app/${encodeURIComponent(targetApp.slug)}`;
      await safeEditMessage(
        bot,
        chatId,
        waitMsg.message_id,
        `✅ *SEO UPGRADED ON WEBSITE!*\n` +
          `━━━━━━━━━━━━━━━━━━\n` +
          `📱 *App:* ${targetApp.title}\n` +
          `🎯 *SEO Title:* ${seo.seoTitle}\n` +
          `🔍 *Search Variations:* ${seo.seoTitles.length} titles\n` +
          `#️⃣ *Hashtags:* ${seo.hashtags.length} tags\n` +
          `🔗 *Link:* ${appPageUrl}`,
        { parse_mode: 'Markdown', disable_web_page_preview: true }
      );
    } catch (err: any) {
      await safeEditMessage(
        bot,
        chatId,
        waitMsg.message_id,
        `❌ *AI SEO Error:* ${err?.message || 'Failed to update app SEO'}`
      );
    }
  });

  bot.onText(/\/backup/, async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied!');
    }
    const status = await db.forceTelegramBackup();
    if (status.ok) {
      bot.sendMessage(
        msg.chat.id,
        `☁️ *Telegram Cloud Backup Updated!*\n━━━━━━━━━━━━━━━━━━\n📱 Saved Apps: *${status.appsCount}*\n🖼️ Cloud Files Indexed: *${status.filesCount}*\n📌 Pinned Message ID: \`${status.messageId}\`\n\nAb bina MongoDB ke bhi Render reset hone par data & files automatically wapas aa jayenge! (Is pinned backup message ko delete/unpin na karein.)`,
        { parse_mode: 'Markdown' }
      );
    } else {
      bot.sendMessage(msg.chat.id, '❌ Telegram Cloud Backup failed. Check bot token & permissions.');
    }
  });

  bot.onText(/\/sync_images/, async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied!');
    }
    const data = db.getData();
    const token = resolveTelegramBotToken(data.settings.telegramBotToken);
    const backupChatId = resolveTelegramBackupChatId(data.settings.telegramAdminChatId) || String(msg.chat.id);
    const uploadsDir = getUploadsDir();

    const candidateUrls = new Set<string>();
    for (const appItem of data.apps || []) {
      if (appItem.icon) candidateUrls.add(appItem.icon);
      if (appItem.banner) candidateUrls.add(appItem.banner);
      for (const s of appItem.screenshots || []) {
        if (s) candidateUrls.add(s);
      }
    }

    const toSync: string[] = [];
    for (const rawUrl of candidateUrls) {
      const clean = String(rawUrl || '').split('?')[0].trim();
      if (!clean.startsWith('/uploads/')) continue;
      const filename = path.basename(clean);
      if (!filename || db.getTelegramFile(filename)) continue;
      toSync.push(filename);
    }

    if (toSync.length === 0) {
      await db.forceTelegramBackup();
      return bot.sendMessage(msg.chat.id, '✅ Saari images pehle se Telegram Cloud mein synced hain!');
    }

    const progress = await bot.sendMessage(
      msg.chat.id,
      `☁️ *Purani ${toSync.length} images ko Telegram Cloud mein sync kar rahe hain...*`,
      { parse_mode: 'Markdown' }
    );

    let syncedCount = 0;
    for (const filename of toSync) {
      const destPath = path.join(uploadsDir, filename);
      if (!fs.existsSync(destPath)) {
        await restoreFileFromGridFS(filename, destPath).catch(() => false);
      }
      if (!fs.existsSync(destPath)) continue;
      const ref = await mirrorFileToTelegramChat(token, backupChatId, destPath, filename);
      if (ref) {
        db.registerTelegramFile(filename, ref);
        syncedCount += 1;
      }
    }

    const backupStatus = await db.forceTelegramBackup();
    await safeEditMessage(
      bot,
      msg.chat.id,
      progress.message_id,
      `✅ *Image Cloud Sync Complete!*\nSynced: *${syncedCount}/${toSync.length}* images\nTotal Cloud Files: *${backupStatus.filesCount}*\n\nAb MongoDB ke bina bhi purani saari images & APKs safe rahenge!`,
      { parse_mode: 'Markdown' }
    );
  });

  bot.onText(/\/apps/, async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied!');
    }
    const apps = db.getData().apps.slice(0, 10);
    if (!apps.length) {
      return bot.sendMessage(msg.chat.id, 'Abhi website par koi app nahi hai.');
    }
    const origin = getSiteOrigin();
    const lines = apps.map(
      (a, idx) => `${idx + 1}. *${a.title}* (${a.version} • ${a.size}) — ${origin}/app/${a.slug}`
    );
    bot.sendMessage(msg.chat.id, `📱 *Recent Website Apps:*\n\n${lines.join('\n')}`, {
      parse_mode: 'Markdown',
      disable_web_page_preview: true,
    });
  });

  bot.onText(/\/setchannel(?:\s+([\s\S]+))?/, async (msg: any, match: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied!');
    }
    const rawTarget = String(match?.[1] || '').trim();
    if (!rawTarget) {
      const current = resolveTelegramAnnouncementChannelId();
      return bot.sendMessage(
        msg.chat.id,
        `📢 *Telegram Auto-Post Channel*\nCurrent: \`${current || 'Not Set'}\`\n\nSet karne ke liye bhejein:\n\`/setchannel @YourChannelUsername\`\nya private channel ke liye:\n\`/setchannel -1001234567890\`\n\nYa apne channel ki koi bhi post yahan Bot ko **Forward** kar dein (Bot us channel ka Admin hona chahiye)!`,
        { parse_mode: 'Markdown' }
      );
    }
    const normalized = normalizeTelegramChannelTarget(rawTarget);
    if (!normalized) {
      return bot.sendMessage(
        msg.chat.id,
        '⚠️ Invite link (`t.me/+...`) se bot directly post nahi kar sakta. Kripya channel ka `@username`, `-100...` ID, ya channel post link `t.me/c/...` bhejein (ya channel se ek message yahan Forward karein).'
      );
    }
    const settings = db.getData().settings;
    settings.telegramChannelId = normalized;
    settings.telegramAutoPost = true;
    await db.saveAndSync();
    return bot.sendMessage(
      msg.chat.id,
      `✅ *Auto-Post Channel Saved:* \`${normalized}\`\nAb jab bhi aap website, Bot ya ChatGPT se koi APK publish karoge, uska Banner/Icon + Title + Short Info + Mod Info + Link apne aap is channel par post ho jayega!`,
      { parse_mode: 'Markdown' }
    );
  });

  bot.on('my_chat_member', async (update: any) => {
    try {
      const chat = update?.chat;
      const newStatus = update?.new_chat_member?.status;
      if (chat?.type === 'channel' && (newStatus === 'administrator' || newStatus === 'creator')) {
        const channelId = String(chat.username ? `@${chat.username}` : chat.id);
        const actorId = update?.from?.id;
        const notifyTarget = isAuthorizedTelegramUser(actorId)
          ? actorId
          : Array.from(getAllowedAdminIds())[0];
        if (notifyTarget) {
          await bot.sendMessage(
            notifyTarget,
            `📢 *Channel Detected:* ${chat.title || channelId}\nID: \`${channelId}\`\n\nIs channel par har APK upload ko auto-post karne ke liye button dabayein 👇`,
            {
              parse_mode: 'Markdown',
              reply_markup: {
                inline_keyboard: [[{ text: '✅ Set as Auto-Post Channel', callback_data: `use_channel:${channelId}` }]],
              },
            }
          );
        }
      }
    } catch {
      // ignore notification errors
    }
  });

  bot.onText(/\/cancel/, async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) return;
    userSessions.delete(msg.chat.id);
    bot.sendMessage(msg.chat.id, '❌ Current upload cancelled.');
  });

  bot.onText(/\/skip/, async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) return;
    const session = userSessions.get(msg.chat.id);
    if (!session) return bot.sendMessage(msg.chat.id, 'Koi active upload nahi chal raha.');
    handleStepSkip(bot, msg.chat.id, session);
  });

  bot.on('photo', async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied!');
    }
    const chatId = msg.chat.id;
    const session = userSessions.get(chatId);
    if (!session) return;

    const photos = msg.photo || [];
    const best = photos[photos.length - 1];
    if (!best?.file_id) return;

    await handleIncomingImage(bot, chatId, session, best.file_id, msg.message_id);
  });

  bot.on('document', async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      return bot.sendMessage(msg.chat.id, '⛔ Access Denied! Yeh bot sirf AshApk Admin ke liye locked hai.');
    }
    const chatId = msg.chat.id;
    const doc = msg.document;
    if (!doc) return;

    const sessionExisting = userSessions.get(chatId);
    const mime = String(doc.mime_type || '').toLowerCase();
    const fileName = doc.file_name || `app_${Date.now()}.apk`;
    const ext = path.extname(fileName).toLowerCase();

    // If admin is currently on ICON / BANNER / SCREENSHOTS and sends an image as a Document
    if (
      sessionExisting &&
      ['ICON', 'BANNER', 'SCREENSHOTS'].includes(sessionExisting.step) &&
      (mime.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext))
    ) {
      await handleIncomingImage(bot, chatId, sessionExisting, doc.file_id, msg.message_id);
      return;
    }

    const fileSize = Number(doc.file_size || 0);
    const sizeFormatted = formatBytes(fileSize);
    const { title: guessedTitle, version: guessedVersion } = cleanTitleFromFilename(fileName);

    const statusMsg = await bot.sendMessage(
      chatId,
      `⏳ *PROCESSING...*\n━━━━━━━━━━━━━━━━━━\n📁 File: \`${fileName}\`\n📦 Size: ${sizeFormatted}\n🔄 Status: Initializing download...`,
      { parse_mode: 'Markdown' }
    );

    const session: UploadWizardSession = {
      chatId,
      userId: msg.from?.id || 0,
      messageId: msg.message_id,
      step: 'UPLOADING',
      fileId: doc.file_id,
      fileUniqueId: doc.file_unique_id,
      rawFileName: fileName,
      fileSizeStr: sizeFormatted,
      fileSizeBytes: fileSize,
      localUploadUrl: '',
      externalUrl: '',
      title: guessedTitle,
      developer: 'AshApk Verified',
      type: 'game',
      category: db.getData().categories[0]?.name || 'Arcade',
      status: 'published',
      version: guessedVersion || 'v1.0.0',
      minAndroid: 'Android 7.0+',
      modFeatures: '',
      icon: '',
      banner: '',
      screenshots: [],
      shortDescription: '',
      description: '',
      seoTitle: '',
      seoDescription: '',
      seoTitles: [],
      seoKeywords: [],
      hashtags: [],
    };
    userSessions.set(chatId, session);

    const safeFileName = `${Date.now()}-${slugify(guessedTitle)}${ext || '.apk'}`;
    const destPath = path.join(getUploadsDir(), safeFileName);
    let lastUiUpdate = 0;
    let downloadedOk = false;

    const updateProgressCard = async (phase: string, doneBytes: number, totalBytes: number, speedBps: number) => {
      const now = Date.now();
      if (now - lastUiUpdate < 1800) return;
      lastUiUpdate = now;
      const pct = totalBytes > 0 ? Math.min(99.9, (doneBytes / totalBytes) * 100) : 0;
      const eta = speedBps > 0 && totalBytes > doneBytes ? (totalBytes - doneBytes) / speedBps : -1;
      await safeEditMessage(
        bot,
        chatId,
        statusMsg.message_id,
        `${phase}\n━━━━━━━━━━━━━━━━━━\n📁 File: \`${fileName}\`\n📦 Size: ${sizeFormatted}\n📊 Bar: ${makeProgressBar(pct)}\n📈 Done: ${pct.toFixed(1)}%\n⚡ Speed: ${formatSpeed(speedBps)} | ⏱️ ETI: ${formatEta(eta)}`,
        { parse_mode: 'Markdown' }
      );
    };

    try {
      if (fileSize <= TELEGRAM_BOT_MAX_DOWNLOAD) {
        const fileLink: string = await bot.getFileLink(doc.file_id);
        downloadedOk = await downloadViaUrlToFile(fileLink, destPath, fileSize, (done, total, speed) => {
          void updateProgressCard('⬇️ *UPLOADING TO WEBSITE...*', done, total, speed);
        });
      } else {
        // Use MTProto client when TELEGRAM_API_ID + HASH are configured (supports 2GB+ directly to website)
        const client = await ensureMtprotoClient(botToken);
        if (client) {
          const dlStart = Date.now();
          try {
            let messages = await client
              .getMessages(undefined as any, { ids: [msg.message_id] })
              .catch(() => [] as any[]);
            if (!messages?.[0]?.media) {
              const targetPeer = msg.chat?.username || chatId;
              messages = await client.getMessages(targetPeer, { ids: [msg.message_id] }).catch(() => [] as any[]);
            }
            const tgMsg = messages?.[0];
            if (tgMsg?.media) {
              await client.downloadMedia(tgMsg, {
                outputFile: destPath,
                progressCallback: (received: any, total: any) => {
                  const recNum = Number(received || 0);
                  const totNum = Number(total || fileSize || 1);
                  const elapsed = Math.max(0.1, (Date.now() - dlStart) / 1000);
                  void updateProgressCard('⬇️ *UPLOADING TO WEBSITE...*', recNum, totNum, recNum / elapsed);
                },
              });
              downloadedOk = fs.existsSync(destPath) && fs.statSync(destPath).size > 0;
            }
          } catch (mtErr: any) {
            console.error('[TelegramBot] MTProto download error:', mtErr?.message || mtErr);
          }
        }
        // Fallback try Bot API link (if user runs custom local Bot API server)
        if (!downloadedOk) {
          try {
            const fileLink: string = await bot.getFileLink(doc.file_id);
            downloadedOk = await downloadViaUrlToFile(fileLink, destPath, fileSize, (done, total, speed) => {
              void updateProgressCard('⬇️ *UPLOADING TO WEBSITE...*', done, total, speed);
            });
          } catch {
            downloadedOk = false;
          }
        }
      }

      if (downloadedOk) {
        const actualSize = fs.statSync(destPath).size;
        session.fileSizeBytes = actualSize;
        session.fileSizeStr = formatBytes(actualSize);
        session.localUploadUrl = `/uploads/${safeFileName}`;
        void saveFileToGridFS(destPath, safeFileName, mime || 'application/vnd.android.package-archive');

        const siteDirectLink = `${getSiteOrigin()}${session.localUploadUrl}`;
        await safeEditMessage(
          bot,
          chatId,
          statusMsg.message_id,
          `✅ *WEBSITE UPLOAD COMPLETE!*\n━━━━━━━━━━━━━━━━━━\n📁 File: \`${fileName}\`\n📦 Size: ${session.fileSizeStr}\n🌐 Website Link: ${siteDirectLink}\n\nAb ek-ek karke App ki details bhejein 👇`,
          { parse_mode: 'Markdown', disable_web_page_preview: true }
        );
      } else {
        try {
          fs.rmSync(destPath, { force: true });
        } catch {}
        await safeEditMessage(
          bot,
          chatId,
          statusMsg.message_id,
          `⚠️ *File > 20 MB (${sizeFormatted})*\n━━━━━━━━━━━━━━━━━━\nStandard Bot API 20 MB se badi file direct download nahi kar sakta jab tak *API ID & API Hash* set na ho.\n\nKoi baat nahi—pehle App ki saari details bhejein, aakhir me direct download link paste kar dena 👇`,
          { parse_mode: 'Markdown' }
        );
      }
    } catch (err: any) {
      await safeEditMessage(
        bot,
        chatId,
        statusMsg.message_id,
        `⚠️ Upload warning: ${err?.message || 'Error'}\nApp details step shuru kar rahe hain 👇`
      );
    }

    session.step = 'TITLE';
    promptNextStep(bot, chatId, session);
  });

  bot.on('message', async (msg: any) => {
    if (!isAuthorizedTelegramUser(msg.from?.id)) {
      if (msg.text && !msg.text.startsWith('/')) {
        bot.sendMessage(msg.chat.id, '⛔ Access Denied! Yeh bot sirf AshApk Admin ke liye locked hai.');
      }
      return;
    }

    const fwdChat = msg.forward_from_chat || msg.forward_origin?.chat;
    if (fwdChat?.type === 'channel' && fwdChat?.id) {
      const detectedId = String(fwdChat.username ? `@${fwdChat.username}` : fwdChat.id);
      await bot.sendMessage(
        msg.chat.id,
        `📢 *Channel Detected from Forward:* ${fwdChat.title || detectedId}\nID: \`${detectedId}\`\n\nAuto-post channel set karne ke liye tap karein 👇`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [[{ text: '✅ Set as Auto-Post Channel', callback_data: `use_channel:${detectedId}` }]],
          },
        }
      );
      return;
    }

    const chatId = msg.chat.id;
    const text = msg.text?.trim();
    if (!text || text.startsWith('/')) return;

    const session = userSessions.get(chatId);
    if (!session || session.step === 'UPLOADING') return;

    switch (session.step) {
      case 'TITLE':
        session.title = text;
        session.step = 'DEVELOPER';
        return promptNextStep(bot, chatId, session);

      case 'DEVELOPER':
        session.developer = text;
        session.step = 'TYPE';
        return promptNextStep(bot, chatId, session);

      case 'CATEGORY':
        session.category = text;
        session.step = 'VERSION';
        return promptNextStep(bot, chatId, session);

      case 'VERSION':
        session.version = text.toLowerCase().startsWith('v') ? text : `v${text}`;
        session.step = 'MIN_ANDROID';
        return promptNextStep(bot, chatId, session);

      case 'MIN_ANDROID':
        session.minAndroid = text;
        session.step = 'MOD_FEATURES';
        return promptNextStep(bot, chatId, session);

      case 'MOD_FEATURES':
        session.modFeatures = text;
        session.step = 'DESCRIPTION';
        return promptNextStep(bot, chatId, session);

      case 'DESCRIPTION':
        session.description = text;
        session.shortDescription = text.slice(0, 140);
        session.step = 'ICON';
        return promptNextStep(bot, chatId, session);

      case 'ICON':
        if (text.startsWith('http://') || text.startsWith('https://')) {
          session.icon = text;
          session.step = 'BANNER';
          return promptNextStep(bot, chatId, session);
        }
        return bot.sendMessage(chatId, 'Kripya valid Photo bhejein, https:// image URL bhejein, ya Skip dabayein.');

      case 'BANNER':
        if (text.startsWith('http://') || text.startsWith('https://')) {
          session.banner = text;
          session.step = 'SCREENSHOTS';
          return promptNextStep(bot, chatId, session);
        }
        return bot.sendMessage(chatId, 'Kripya valid Banner Photo bhejein, https:// image URL bhejein, ya Skip dabayein.');

      case 'SCREENSHOTS':
        if (text.startsWith('http://') || text.startsWith('https://')) {
          session.screenshots.push(text);
          return bot.sendMessage(
            chatId,
            `📸 Screenshot URL added (${session.screenshots.length}). Aur bhejein ya Done dabayein:`,
            {
              reply_markup: {
                inline_keyboard: [[{ text: `✅ Done Screenshots (${session.screenshots.length})`, callback_data: 'done_screenshots' }]],
              },
            }
          );
        }
        return bot.sendMessage(chatId, 'Screenshots (photos) bhejein ya "✅ Done Screenshots" dabayein.');

      case 'EXTERNAL_URL':
        if (text.startsWith('http://') || text.startsWith('https://')) {
          session.externalUrl = text;
          session.step = 'CONFIRM';
          return promptNextStep(bot, chatId, session);
        }
        return bot.sendMessage(chatId, 'Kripya valid `https://` direct download link bhejein.');
    }
  });

  bot.on('callback_query', async (query: any) => {
    if (!isAuthorizedTelegramUser(query.from?.id)) {
      return bot.answerCallbackQuery(query.id, { text: '⛔ Unauthorized!', show_alert: true });
    }

    const chatId = query.message?.chat.id;
    const data = String(query.data || '');
    if (!chatId || !data) return;

    const session = userSessions.get(chatId);
    await bot.answerCallbackQuery(query.id).catch(() => {});

    if (data.startsWith('use_channel:')) {
      const targetId = normalizeTelegramChannelTarget(data.slice('use_channel:'.length));
      if (!targetId) {
        return bot.sendMessage(chatId, '❌ Invalid channel ID.');
      }
      const settings = db.getData().settings;
      settings.telegramChannelId = targetId;
      settings.telegramAutoPost = true;
      await db.saveAndSync();
      return bot.sendMessage(
        chatId,
        `✅ *Auto-Post Channel Activated:* \`${targetId}\`\nAb har naya APK publish hote hi is channel par automatically Banner/Icon + Details ke sath post ho jayega!`,
        { parse_mode: 'Markdown' }
      );
    }

    if (data === 'ai_save_draft') {
      const draft = lastAiDrafts.get(chatId);
      if (!draft) {
        return bot.sendMessage(chatId, '⚠️ Pehle `/ai App Name` bhejein.', { parse_mode: 'Markdown' });
      }
      const slug = slugify(draft.title);
      const existing = db.getData().apps.find((a) => a.slug === slug);
      if (existing) {
        existing.seoTitle = draft.seoTitle;
        existing.seoDescription = draft.seoDescription;
        existing.shortDescription = draft.shortDescription;
        existing.description = draft.description;
        existing.seoTitles = draft.seoTitles;
        existing.seoKeywords = draft.seoKeywords;
        existing.hashtags = draft.hashtags;
        existing.updatedAt = new Date().toISOString();
        await db.saveAndSync();
        return bot.sendMessage(
          chatId,
          `✅ Existing app *${existing.title}* par naya AI SEO apply ho gaya!\n🔗 ${getSiteOrigin()}/app/${encodeURIComponent(existing.slug)}`,
          { parse_mode: 'Markdown', disable_web_page_preview: true }
        );
      }
      const draftApp: AppItem = {
        id: `app_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        title: draft.title,
        slug,
        developer: draft.developer,
        category: draft.category,
        type: draft.type,
        version: draft.version,
        size: 'Pending APK',
        minAndroid: draft.minAndroid,
        packageName: draft.packageName,
        rating: 4.8,
        totalRatings: 1,
        views: 0,
        downloads: 0,
        isEditorChoice: false,
        isMod: true,
        isOnline: true,
        modFeatures: '',
        icon: '',
        banner: '',
        screenshots: [],
        shortDescription: draft.shortDescription,
        description: draft.description,
        changelog: [`Added ${draft.version}`],
        downloadLinks: [],
        status: 'draft',
        featured: false,
        seoTitle: draft.seoTitle,
        seoDescription: draft.seoDescription,
        seoTitles: draft.seoTitles,
        seoKeywords: draft.seoKeywords,
        hashtags: draft.hashtags,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.getData().apps.unshift(draftApp);
      await db.saveAndSync();
      return bot.sendMessage(
        chatId,
        `📝 *Draft Saved on Website!* (${draftApp.title})\nAdmin Panel → Apps me APK & Icon add karke Publish kar sakte hain, ya seedha yahan APK file bhej dein!`,
        { parse_mode: 'Markdown' }
      );
    }

    if (data === 'apply_last_ai' && session) {
      const draft = lastAiDrafts.get(chatId);
      if (!draft) {
        return bot.sendMessage(chatId, '⚠️ Koi AI draft nahi mila.');
      }
      session.title = draft.title;
      session.developer = draft.developer;
      session.category = draft.category;
      session.type = draft.type;
      session.version = draft.version;
      session.minAndroid = draft.minAndroid;
      session.seoTitle = draft.seoTitle;
      session.seoDescription = draft.seoDescription;
      session.shortDescription = draft.shortDescription;
      session.description = draft.description;
      session.seoTitles = draft.seoTitles;
      session.seoKeywords = draft.seoKeywords;
      session.hashtags = draft.hashtags;
      session.step = 'ICON';
      await bot.sendMessage(
        chatId,
        `✅ *AI SEO Applied!* (${draft.seoTitles.length} search titles + ${draft.hashtags.length} hashtags)\nAb App ka Icon photo bhejein 👇`,
        { parse_mode: 'Markdown' }
      );
      return promptNextStep(bot, chatId, session);
    }

    if (data === 'cancel_upload') {
      userSessions.delete(chatId);
      return bot.sendMessage(chatId, '❌ Upload cancelled.');
    }

    if (!session) return;

    if (data === 'ai_generate_seo') {
      const waitMsg = await bot.sendMessage(
        chatId,
        `🧠 *Gemini AI* "${session.title}" ke liye USA/Global SEO Title, 50+ Search Variations, Description aur Hashtags bana raha hai...`,
        { parse_mode: 'Markdown' }
      );
      try {
        const siteData = db.getData();
        const seo = await generateAppSeoWithGemini({
          title: session.title,
          developer: session.developer,
          category: session.category,
          type: session.type,
          version: session.version,
          size: session.fileSizeStr,
          minAndroid: session.minAndroid,
          modFeatures: session.modFeatures,
          categoriesList: (siteData.categories || []).map((c) => c.name),
          siteName: siteData.settings.siteName || 'AshApk',
        });
        session.seoTitle = seo.seoTitle;
        session.seoDescription = seo.seoDescription;
        session.shortDescription = seo.shortDescription;
        session.description = seo.description;
        session.seoTitles = seo.seoTitles;
        session.seoKeywords = seo.seoKeywords;
        session.hashtags = seo.hashtags;

        await safeEditMessage(
          bot,
          chatId,
          waitMsg.message_id,
          `✅ *AI SEO GENERATED!*\n` +
            `🎯 *Title:* ${seo.seoTitle}\n` +
            `📝 *Meta:* ${seo.seoDescription}\n` +
            `🔍 *Search Titles:* ${seo.seoTitles.length} variations\n` +
            `#️⃣ *Hashtags:* ${seo.hashtags.slice(0, 8).join(' ')} ...`,
          { parse_mode: 'Markdown' }
        );
        session.step = 'ICON';
        return promptNextStep(bot, chatId, session);
      } catch (err: any) {
        await safeEditMessage(
          bot,
          chatId,
          waitMsg.message_id,
          `❌ *AI Error:* ${err?.message || 'Could not generate SEO'}\n\nAap manually description type kar sakte hain ya Skip dabayein.`
        );
        return;
      }
    }

    if (data === 'skip_step') {
      return handleStepSkip(bot, chatId, session);
    }
    if (data.startsWith('set_type:')) {
      session.type = data.split(':')[1] === 'app' ? 'app' : 'game';
      session.step = 'CATEGORY';
      return promptNextStep(bot, chatId, session);
    }
    if (data.startsWith('set_cat:')) {
      session.category = data.slice('set_cat:'.length);
      session.step = 'VERSION';
      return promptNextStep(bot, chatId, session);
    }
    if (data.startsWith('set_android:')) {
      session.minAndroid = data.slice('set_android:'.length);
      session.step = 'MOD_FEATURES';
      return promptNextStep(bot, chatId, session);
    }
    if (data === 'done_screenshots') {
      if (session.screenshotTimer) clearTimeout(session.screenshotTimer);
      session.step = 'STATUS';
      return promptNextStep(bot, chatId, session);
    }
    if (data.startsWith('set_status:')) {
      session.status = data.split(':')[1] === 'draft' ? 'draft' : 'published';
      return advanceAfterStatus(bot, chatId, session);
    }
    if (data === 'confirm_publish') {
      return publishAppToWebsite(bot, chatId, session);
    }
  });
}

async function handleIncomingImage(
  bot: any,
  chatId: number,
  session: UploadWizardSession,
  fileId: string,
  messageId?: number
) {
  if (session.step === 'ICON') {
    const saved = await downloadImageFromTelegram(bot, fileId, 'icon', chatId, messageId);
    if (saved) session.icon = saved;
    session.step = 'BANNER';
    return promptNextStep(bot, chatId, session);
  }
  if (session.step === 'BANNER') {
    const saved = await downloadImageFromTelegram(bot, fileId, 'banner', chatId, messageId);
    if (saved) session.banner = saved;
    session.step = 'SCREENSHOTS';
    return promptNextStep(bot, chatId, session);
  }
  if (session.step === 'SCREENSHOTS') {
    const saved = await downloadImageFromTelegram(bot, fileId, 'ss', chatId, messageId);
    if (saved && session.screenshots.length < 15) {
      session.screenshots.push(saved);
    }
    if (session.screenshotTimer) clearTimeout(session.screenshotTimer);
    session.screenshotTimer = setTimeout(() => {
      const count = session.screenshots.length;
      const text = `📸 *Screenshots saved: ${count}*\nAur photos bhejein ya niche button dabayein:`;
      const markup = {
        inline_keyboard: [[{ text: `✅ Done Screenshots (${count})`, callback_data: 'done_screenshots' }]],
      };
      if (session.screenshotPromptMsgId) {
        void safeEditMessage(bot, chatId, session.screenshotPromptMsgId, text, {
          parse_mode: 'Markdown',
          reply_markup: markup,
        });
      } else {
        bot.sendMessage(chatId, text, { parse_mode: 'Markdown', reply_markup: markup });
      }
    }, 850);
  }
}

function handleStepSkip(bot: any, chatId: number, session: UploadWizardSession) {
  switch (session.step) {
    case 'TITLE':
      session.step = 'DEVELOPER';
      return promptNextStep(bot, chatId, session);
    case 'DEVELOPER':
      session.step = 'TYPE';
      return promptNextStep(bot, chatId, session);
    case 'TYPE':
      session.step = 'CATEGORY';
      return promptNextStep(bot, chatId, session);
    case 'CATEGORY':
      session.step = 'VERSION';
      return promptNextStep(bot, chatId, session);
    case 'VERSION':
      session.step = 'MIN_ANDROID';
      return promptNextStep(bot, chatId, session);
    case 'MIN_ANDROID':
      session.step = 'MOD_FEATURES';
      return promptNextStep(bot, chatId, session);
    case 'MOD_FEATURES':
      session.modFeatures = '';
      session.step = 'DESCRIPTION';
      return promptNextStep(bot, chatId, session);
    case 'DESCRIPTION':
      session.shortDescription = `${session.title} ${session.version} Android APK`;
      session.description = `${session.title} (${session.version}) by ${session.developer}. Size: ${session.fileSizeStr}.`;
      session.step = 'ICON';
      return promptNextStep(bot, chatId, session);
    case 'ICON':
      session.step = 'BANNER';
      return promptNextStep(bot, chatId, session);
    case 'BANNER':
      session.step = 'SCREENSHOTS';
      return promptNextStep(bot, chatId, session);
    case 'SCREENSHOTS':
      session.step = 'STATUS';
      return promptNextStep(bot, chatId, session);
    case 'STATUS':
      return advanceAfterStatus(bot, chatId, session);
  }
}

async function publishAppToWebsite(bot: any, chatId: number, session: UploadWizardSession) {
  try {
    const slug = slugify(session.title);
    const links: DownloadLink[] = [];

    if (session.localUploadUrl) {
      const storedFilename = path.basename(session.localUploadUrl);
      db.registerTelegramFile(storedFilename, {
        fileId: session.fileId,
        chatId: session.chatId,
        messageId: session.messageId,
      });
      links.push({
        id: `dl_${Date.now()}_1`,
        title: `DOWNLOAD APK ${session.version}`,
        version: session.version,
        type: session.modFeatures ? 'Mod' : 'Official',
        tag: 'RECOMMENDED',
        size: session.fileSizeStr,
        url: session.localUploadUrl,
        storedFilename,
        telegramFileId: session.fileId,
        telegramChatId: session.chatId,
        telegramMessageId: session.messageId,
      });
    }
    if (session.externalUrl) {
      links.push({
        id: `dl_${Date.now()}_2`,
        title: `DIRECT DOWNLOAD ${session.version}`,
        version: session.version,
        type: session.modFeatures ? 'Mod' : 'Official',
        tag: 'RECOMMENDED',
        size: session.fileSizeStr,
        url: session.externalUrl,
      });
    }

    if (links.length === 0) {
      return bot.sendMessage(chatId, '❌ Koi valid download link nahi mila.');
    }

    const newApp: AppItem = {
      id: `app_${Date.now()}`,
      title: session.title,
      slug,
      developer: session.developer,
      category: session.category,
      type: session.type,
      version: session.version,
      size: session.fileSizeStr,
      minAndroid: session.minAndroid,
      packageName: `com.${slug.replace(/-/g, '.')}`,
      rating: 4.8,
      totalRatings: 1,
      views: 0,
      downloads: 0,
      isEditorChoice: false,
      isMod: Boolean(session.modFeatures),
      isOnline: true,
      modFeatures: session.modFeatures,
      icon: session.icon || '',
      banner: session.banner || session.icon || '',
      screenshots: session.screenshots,
      shortDescription: session.shortDescription || session.title,
      description: session.description || session.title,
      changelog: [`Added ${session.version}`],
      downloadLinks: links,
      status: session.status,
      featured: true,
      seoTitle: session.seoTitle || undefined,
      seoDescription: session.seoDescription || undefined,
      seoTitles: session.seoTitles.length > 0 ? session.seoTitles : undefined,
      seoKeywords: session.seoKeywords.length > 0 ? session.seoKeywords : undefined,
      hashtags: session.hashtags.length > 0 ? session.hashtags : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const data = db.getData();
    const isUpdate = data.apps.some((a: any) => a.slug === slug);
    data.apps = data.apps.filter((a: any) => a.slug !== slug);
    data.apps.unshift(newApp);
    db.save();
    db.logActivity('TELEGRAM_UPLOAD', `Published via Bot: ${newApp.title} (${newApp.size})`, `tg:${session.userId}`);
    userSessions.delete(chatId);

    const origin = getSiteOrigin();
    let channelNote = '';
    if (newApp.status === 'published') {
      const chRes = await postAppAnnouncementToTelegramChannel(newApp, { origin, isUpdate });
      if (chRes.ok) {
        channelNote = `\n📢 *Telegram Channel:* ✅ Auto-Posted (${chRes.channelId})`;
      } else if (chRes.skipped) {
        channelNote = `\n📢 *Telegram Channel:* ⚠️ Not set (/setchannel se set karein)`;
      } else {
        channelNote = `\n📢 *Telegram Channel:* ⚠️ ${chRes.error}`;
      }
    }

    const appPageUrl = `${origin}/app/${newApp.slug}`;
    bot.sendMessage(
      chatId,
      `🎉 *LIVE ON WEBSITE!*\n━━━━━━━━━━━━━━━━━━\n📱 *App:* ${newApp.title}\n👨‍💻 *Developer:* ${newApp.developer}\n📂 *Category:* ${newApp.category}\n📦 *Size:* ${newApp.size}\n📸 *Screenshots:* ${newApp.screenshots.length}\n🔍 *SEO Titles:* ${newApp.seoTitles?.length || 0} | #️⃣ *Hashtags:* ${newApp.hashtags?.length || 0}${channelNote}\n🔗 *Link:* ${appPageUrl}`,
      {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
        reply_markup: {
          inline_keyboard: [[{ text: '🌐 Open App Page', url: appPageUrl }]],
        },
      }
    );
  } catch (e: any) {
    bot.sendMessage(chatId, `❌ Error publishing app: ${e?.message || 'Unknown error'}`);
  }
}
