import TelegramBotModule from 'node-telegram-bot-api';
import fs from 'fs';
import path from 'path';
import https from 'https';
import http from 'http';
import { db } from './db.js';
import { AppItem, AppType, DownloadLink } from '../src/types.js';

const TELEGRAM_BOT_MAX_DOWNLOAD = 20 * 1024 * 1024;
const TelegramBot: any = typeof TelegramBotModule === 'function' ? TelegramBotModule : (TelegramBotModule as any)?.default || TelegramBotModule;
type TelegramBot = any;

interface UploadWizardSession {
  chatId: number;
  userId: number;
  step: 'TITLE' | 'DEVELOPER' | 'TYPE' | 'CATEGORY' | 'STATUS' | 'VERSION' | 'MIN_ANDROID' | 'MOD_FEATURES' | 'ICON' | 'BANNER' | 'EXTERNAL_URL' | 'CONFIRM';
  fileId: string;
  fileUniqueId: string;
  rawFileName: string;
  fileSizeStr: string;
  fileSizeBytes: number;
  externalUrl: string;
  localUploadUrl: string;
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
  shortDescription: string;
  description: string;
}

const userSessions = new Map<number, UploadWizardSession>();
let botInstance: TelegramBot | null = null;
let currentBotToken: string | null = null;

function slugify(text: string): string {
  return text.toString().toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\w-]+/g, '').replace(/--+/g, '-').replace(/^-+/, '').replace(/-+$/, '') || `app-${Date.now()}`;
}
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
function cleanTitleFromFilename(filename: string): { title: string; version?: string } {
  let clean = filename.replace(/\.(apk|xapk|apks|zip)$/i, '');
  const versionMatch = clean.match(/v?(\d+\.\d+(\.\d+)?(\.[a-zA-Z0-9]+)?)/i);
  const version = versionMatch ? (versionMatch[0].startsWith('v') ? versionMatch[0] : `v${versionMatch[0]}`) : undefined;
  clean = clean.replace(/[-_]/g, ' ').replace(/\b(mod|unlocked|apk|premium|pro|vip|mega|menu|final|beta|patched|v\d+[\d\.]*)\b/gi, '').replace(/\s+/g, ' ').trim();
  return { title: clean || filename.replace(/\.(apk|xapk|apks)$/i, ''), version };
}

export function initTelegramBot(): { success: boolean; message: string; botUser?: string } {
  const settings = db.getData().settings;
  const token = process.env.TELEGRAM_BOT_TOKEN || settings.telegramBotToken;
  if (!token || token.trim() === '') {
    if (botInstance) { try { botInstance.stopPolling(); } catch {} botInstance = null; currentBotToken = null; }
    return { success: false, message: 'No Telegram bot token configured.' };
  }
  if (botInstance && currentBotToken === token) return { success: true, message: 'Telegram Bot already running.' };
  try {
    if (botInstance) { try { botInstance.stopPolling(); } catch {} }
    const bot = new TelegramBot(token.trim(), { polling: true });
    botInstance = bot;
    currentBotToken = token.trim();
    setupBotHandlers(bot);
    bot.getMe().then((me: any) => console.log(`Bot @${me.username} ready`)).catch(() => {});
    return { success: true, message: 'Telegram Bot initialized!' };
  } catch (error: any) {
    return { success: false, message: error.message || 'Failed to start bot' };
  }
}

export function getTelegramBot(): TelegramBot | null { return botInstance; }

function setupBotHandlers(bot: TelegramBot) {
  bot.onText(/\/start/, async (msg: any) => {
    const chatId = msg.chat.id;
    userSessions.delete(chatId);
    bot.sendMessage(chatId, `Welcome! Send an APK to upload.\n\n≤20MB auto-saved. >20MB needs MediaFire/GoFile link at the end.\n\n/skip /cancel /apps`, { parse_mode: 'Markdown' });
  });

  bot.on('document', async (msg: any) => {
    const chatId = msg.chat.id;
    const doc = msg.document;
    if (!doc) return;
    const fileName = doc.file_name || `app_${Date.now()}.apk`;
    const fileSize = doc.file_size || 0;
    const sizeFormatted = formatBytes(fileSize);
    const { title: guessedTitle, version: guessedVersion } = cleanTitleFromFilename(fileName);
    const session: UploadWizardSession = {
      chatId, userId: msg.from?.id || 0, step: 'TITLE',
      fileId: doc.file_id, fileUniqueId: doc.file_unique_id, rawFileName: fileName,
      fileSizeStr: sizeFormatted, fileSizeBytes: fileSize,
      title: guessedTitle, developer: 'AshApk Verified', type: 'game', category: 'Arcade',
      status: 'published', version: guessedVersion || 'v1.0.0', minAndroid: 'Android 6.0+',
      modFeatures: '', icon: '', banner: '', shortDescription: '', description: '',
      externalUrl: '', localUploadUrl: '',
    };
    userSessions.set(chatId, session);
    const note = fileSize > TELEGRAM_BOT_MAX_DOWNLOAD
      ? `\nLarge file: paste MediaFire/GoFile link at the end.`
      : `\nUnder 20MB: will save to server.`;
    bot.sendMessage(chatId, `APK received: ${fileName} (${sizeFormatted})${note}\n\nStep 1: Title? (or Skip for ${guessedTitle})`, {
      reply_markup: { inline_keyboard: [[{ text: `Skip (${guessedTitle})`, callback_data: 'skip_step' }], [{ text: 'Cancel', callback_data: 'cancel_upload' }]] }
    });
  });

  bot.on('message', async (msg: any) => {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();
    if (!text || text.startsWith('/')) return;
    const session = userSessions.get(chatId);
    if (!session) return;
    if (session.step === 'TITLE') { session.title = text; session.step = 'DEVELOPER'; bot.sendMessage(chatId, 'Step 2: Developer name?'); }
    else if (session.step === 'DEVELOPER') { session.developer = text; session.step = 'VERSION'; bot.sendMessage(chatId, 'Step 3: Version?'); }
    else if (session.step === 'VERSION') { session.version = text.startsWith('v') ? text : `v${text}`; session.step = 'EXTERNAL_URL'; afterBannerStep(bot, chatId, session); }
    else if (session.step === 'EXTERNAL_URL') {
      if (text.startsWith('http')) { session.externalUrl = text.trim(); showConfirmationReview(bot, chatId, session); }
      else bot.sendMessage(chatId, 'Paste https:// direct download URL');
    }
  });

  bot.on('callback_query', async (query: any) => {
    const chatId = query.message?.chat.id;
    const data = query.data;
    if (!chatId || !data) return;
    const session = userSessions.get(chatId);
    if (data === 'cancel_upload') { userSessions.delete(chatId); bot.answerCallbackQuery(query.id); bot.sendMessage(chatId, 'Cancelled.'); return; }
    if (data === 'skip_step' && session) {
      bot.answerCallbackQuery(query.id);
      if (session.step === 'TITLE') { session.step = 'DEVELOPER'; bot.sendMessage(chatId, 'Step 2: Developer?'); }
      else if (session.step === 'DEVELOPER') { session.step = 'VERSION'; bot.sendMessage(chatId, 'Step 3: Version?'); }
      else if (session.step === 'VERSION') { afterBannerStep(bot, chatId, session); }
      return;
    }
    if (data === 'confirm_publish' && session) {
      bot.answerCallbackQuery(query.id);
      await publishAppToWebsite(bot, chatId, session);
    }
    if (data === 'confirm_reject') { userSessions.delete(chatId); bot.answerCallbackQuery(query.id); bot.sendMessage(chatId, 'Cancelled.'); }
  });
}

function afterBannerStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  if (session.fileSizeBytes > TELEGRAM_BOT_MAX_DOWNLOAD && !session.externalUrl) {
    session.step = 'EXTERNAL_URL';
    bot.sendMessage(chatId, `File is ${session.fileSizeStr} (>20MB).\nPaste MediaFire / GoFile / Pixeldrain direct link:`);
    return;
  }
  showConfirmationReview(bot, chatId, session);
}

function showConfirmationReview(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'CONFIRM';
  bot.sendMessage(chatId, `Review:\n${session.title} ${session.version}\n${session.developer}\n${session.fileSizeStr}\n\nUpload?`, {
    reply_markup: { inline_keyboard: [[{ text: 'YES Upload', callback_data: 'confirm_publish' }, { text: 'Cancel', callback_data: 'confirm_reject' }]] }
  });
}

async function downloadTelegramFileToServer(bot: TelegramBot, fileId: string, destFileName: string): Promise<string | null> {
  try {
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const destPath = path.join(uploadsDir, destFileName);
    const fileLink: string = await bot.getFileLink(fileId);
    await new Promise<void>((resolve, reject) => {
      const client = fileLink.startsWith('https') ? https : http;
      const fileStream = fs.createWriteStream(destPath);
      client.get(fileLink, (response) => {
        if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          const loc = response.headers.location;
          (loc.startsWith('https') ? https : http).get(loc, (res2) => { res2.pipe(fileStream); fileStream.on('finish', () => { fileStream.close(); resolve(); }); }).on('error', reject);
          return;
        }
        response.pipe(fileStream);
        fileStream.on('finish', () => { fileStream.close(); resolve(); });
      }).on('error', reject);
    });
    if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) return `/uploads/${destFileName}`;
    return null;
  } catch { return null; }
}

async function publishAppToWebsite(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  try {
    const slug = slugify(session.title);
    const cleanFileName = `${slug}-${session.version}.apk`.replace(/[^a-zA-Z0-9.-]/g, '_');
    let downloadUrl = '';
    if (session.externalUrl?.startsWith('http')) downloadUrl = session.externalUrl.trim();
    else if (session.fileSizeBytes <= TELEGRAM_BOT_MAX_DOWNLOAD) {
      bot.sendMessage(chatId, 'Downloading to server...');
      downloadUrl = (await downloadTelegramFileToServer(bot, session.fileId, `${Date.now()}-${cleanFileName}`)) || `/api/download/telegram/${session.fileId}/${cleanFileName}`;
    } else {
      bot.sendMessage(chatId, 'Need external link for large file.');
      return;
    }
    const dlLink: DownloadLink = {
      id: `dl_${Date.now()}`, title: `DOWNLOAD APK ${session.version}`, version: session.version,
      type: session.modFeatures ? 'Mod' : 'Official', tag: 'RECOMMENDED', size: session.fileSizeStr, url: downloadUrl,
    };
    const newApp: AppItem = {
      id: `app_${Date.now()}`, title: session.title, slug, developer: session.developer,
      category: session.category, type: session.type, version: session.version, size: session.fileSizeStr,
      minAndroid: session.minAndroid, packageName: `com.${slug.replace(/-/g, '.')}`,
      rating: 4.5, totalRatings: 0, views: 0, downloads: 0,
      isEditorChoice: false, isMod: !!session.modFeatures, isOnline: true, modFeatures: session.modFeatures,
      icon: session.icon || '', banner: session.banner || '',
      screenshots: [],
      shortDescription: session.title, description: session.title,
      changelog: [`Added ${session.version}`], downloadLinks: [dlLink],
      status: session.status, featured: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    const data = db.getData();
    data.apps = data.apps.filter((a: any) => a.slug !== slug);
    data.apps.unshift(newApp);
    db.save();
    userSessions.delete(chatId);
    bot.sendMessage(chatId, `LIVE! ${newApp.title}\nhttps://ash-apk-store.onrender.com/#/app/${newApp.slug}`);
  } catch (e: any) {
    bot.sendMessage(chatId, `Error: ${e.message}`);
  }
}
