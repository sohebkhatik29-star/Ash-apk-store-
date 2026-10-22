import TelegramBotModule from 'node-telegram-bot-api';
import fs from 'fs';
import path from 'path';
import https from 'https';
import http from 'http';
import { db } from './db.js';
import { AppItem, AppType, DownloadLink } from '../src/types.js';

/** Telegram Bot API can only download files up to 20 MB via getFile. */
const TELEGRAM_BOT_MAX_DOWNLOAD = 20 * 1024 * 1024;

// Resolve TelegramBot constructor properly for tsx (ESM) and bundled CJS
const TelegramBot: any = typeof TelegramBotModule === 'function'
  ? TelegramBotModule
  : (TelegramBotModule as any)?.default || TelegramBotModule;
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
  /** Direct CDN link required when file > 20MB (Telegram Bot API limit) */
  externalUrl: string;
  /** Local path after successful bot download (≤20MB) */
  localUploadUrl: string;
  
  // App data being drafted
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
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '') || `app-${Date.now()}`;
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
  clean = clean
    .replace(/[-_]/g, ' ')
    .replace(/\b(mod|unlocked|apk|premium|pro|vip|mega|menu|final|beta|patched|v\d+[\d\.]*)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    title: clean || filename.replace(/\.(apk|xapk|apks)$/i, ''),
    version,
  };
}

export function initTelegramBot(): { success: boolean; message: string; botUser?: string } {
  const settings = db.getData().settings;
  const token = process.env.TELEGRAM_BOT_TOKEN || settings.telegramBotToken;

  if (!token || token.trim() === '') {
    if (botInstance) {
      try { botInstance.stopPolling(); } catch (err) { console.error('Error stopping previous bot polling:', err); }
      botInstance = null;
      currentBotToken = null;
    }
    return { success: false, message: 'No Telegram bot token configured. Set it in Admin Panel -> Settings or TELEGRAM_BOT_TOKEN env variable.' };
  }

  if (botInstance && currentBotToken === token) {
    return { success: true, message: 'Telegram Bot is already running and active.' };
  }

  try {
    if (botInstance) {
      try { botInstance.stopPolling(); } catch (err) { console.error('Error stopping existing bot:', err); }
    }

    const bot = new TelegramBot(token.trim(), { polling: true });
    botInstance = bot;
    currentBotToken = token.trim();
    setupBotHandlers(bot);

    bot.getMe().then((me: any) => {
      console.log(`🤖 Telegram Bot @${me.username} successfully initialized and polling for APK uploads!`);
    }).catch((err: any) => {
      console.error('Failed to getMe on telegram bot:', err.message);
    });

    return { success: true, message: 'Telegram Bot initialized successfully!' };
  } catch (error: any) {
    console.error('Telegram bot init error:', error);
    return { success: false, message: error.message || 'Failed to start Telegram Bot' };
  }
}

export function getTelegramBot(): TelegramBot | null {
  return botInstance;
}

function setupBotHandlers(bot: TelegramBot) {
  bot.onText(/\/start/, async (msg: any) => {
    const chatId = msg.chat.id;
    const userName = msg.from?.first_name || 'Admin';
    userSessions.delete(chatId);

    const welcomeText =
      `🚀 *Welcome ${userName}! AshApk Store Bot* 📱\n\n` +
      `Upload APKs to the website from Telegram.\n\n` +
      `✨ *How to use:*\n` +
      `① Send any *APK file* here.\n` +
      `② Answer steps (Title, Developer, Category...).\n` +
      `③ Use *Skip* or /skip anytime.\n` +
      `④ Confirm → app goes live.\n\n` +
      `⚠️ *File size rules:*\n` +
      `• ≤ 20 MB → bot downloads file to website server\n` +
      `• > 20 MB (up to 2 GB) → you must paste MediaFire/GoFile direct link\n` +
      `(Telegram allows *sending* 2 GB, but Bot API can only *download* 20 MB)\n\n` +
      `Commands: /skip /cancel /apps /myid`;

    bot.sendMessage(chatId, welcomeText, {
      parse_mode: 'Markdown',
      reply_markup: {
        keyboard: [
          [{ text: '📦 Upload New APK (Send File)' }, { text: '📋 View All Apps' }],
          [{ text: 'ℹ️ Bot Info' }, { text: '🌐 Open Website' }]
        ],
        resize_keyboard: true,
      },
    });
  });

  bot.on('message', async (msg: any) => {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();

    if (text === '📦 Upload New APK (Send File)') {
      bot.sendMessage(chatId, '📤 *Send your APK file here* as a Document (.apk / .xapk).', { parse_mode: 'Markdown' });
      return;
    }

    if (text === '📋 View All Apps' || text === '/apps') {
      const apps = db.getData().apps.slice(0, 8);
      let listMsg = `📱 *Latest Apps:* (${apps.length})\n━━━━━━━━━━━━━━━━━━━━\n`;
      apps.forEach((app: any, idx: number) => {
        listMsg += `${idx + 1}. *${app.title}* (${app.version}) - ${app.category}\n   📥 ${app.downloads.toLocaleString()} | 💾 ${app.size}\n\n`;
      });
      bot.sendMessage(chatId, listMsg, { parse_mode: 'Markdown' });
      return;
    }

    if (text === 'ℹ️ Bot Info') {
      const settings = db.getData().settings;
      bot.sendMessage(chatId, `ℹ️ *AshApk Bot*\n\nSite: ${settings.siteName}\nApps: ${db.getData().apps.length}\nLimit: auto-save ≤20MB, external link for larger files.`, { parse_mode: 'Markdown' });
      return;
    }

    if (text === '🌐 Open Website') {
      bot.sendMessage(chatId, `🌐 https://ash-apk-store.onrender.com`, { parse_mode: 'Markdown' });
      return;
    }

    if (text === '/myid') {
      bot.sendMessage(chatId, `🆔 User ID: \`${msg.from?.id}\`\nChat ID: \`${chatId}\``, { parse_mode: 'Markdown' });
      return;
    }

    if (text === '/cancel') {
      if (userSessions.has(chatId)) {
        userSessions.delete(chatId);
        bot.sendMessage(chatId, '❌ Upload cancelled. Send a new APK to start again.');
      } else {
        bot.sendMessage(chatId, 'No active upload session.');
      }
      return;
    }

    if (text === '/skip') {
      handleSkipStep(bot, chatId);
      return;
    }
  });

  bot.on('document', async (msg: any) => {
    const chatId = msg.chat.id;
    const doc = msg.document;
    if (!doc) return;

    const fileName = doc.file_name || `app_${Date.now()}.apk`;
    const fileSize = doc.file_size || 0;
    const fileId = doc.file_id;
    const fileUniqueId = doc.file_unique_id;
    const sizeFormatted = formatBytes(fileSize);
    const { title: guessedTitle, version: guessedVersion } = cleanTitleFromFilename(fileName);

    const session: UploadWizardSession = {
      chatId,
      userId: msg.from?.id || 0,
      step: 'TITLE',
      fileId,
      fileUniqueId,
      rawFileName: fileName,
      fileSizeStr: sizeFormatted,
      fileSizeBytes: fileSize,
      title: guessedTitle,
      developer: 'AshApk Verified',
      type: 'game',
      category: 'Arcade',
      status: 'published',
      version: guessedVersion || 'v1.0.0',
      minAndroid: 'Android 6.0+',
      modFeatures: 'Mod Unlocked, Ad-Free',
      icon: 'https://images.unsplash.com/photo-1627856013091-fed6e4e30025?w=200&auto=format&fit=crop&q=80',
      banner: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80',
      shortDescription: '',
      description: '',
      externalUrl: '',
      localUploadUrl: '',
    };

    userSessions.set(chatId, session);

    const isLarge = fileSize > TELEGRAM_BOT_MAX_DOWNLOAD;
    const sizeNote = isLarge
      ? `\n⚠️ *Large file (${sizeFormatted}):* At the end you must paste a *direct download link* (MediaFire / GoFile / Pixeldrain).\n`
      : `\n✅ Under 20 MB — bot will download it to the website server automatically.\n`;

    const introMsg =
      `📥 *APK Received!*\n━━━━━━━━━━━━━━━━━━━━\n` +
      `📁 *File:* \`${fileName}\`\n` +
      `💾 *Size:* \`${sizeFormatted}\`\n` +
      sizeNote +
      `\n👉 *Step 1: App Title?*\n(Type title or Skip for \`${guessedTitle}\`)`;

    bot.sendMessage(chatId, introMsg, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: `⏭ Skip (${guessedTitle})`, callback_data: 'skip_step' }],
          [{ text: '❌ Cancel Upload', callback_data: 'cancel_upload' }]
        ]
      }
    });
  });

  bot.on('message', async (msg: any) => {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();
    if (!text || text.startsWith('/') || text.startsWith('📦') || text.startsWith('📋') || text.startsWith('ℹ') || text.startsWith('🌐')) {
      return;
    }

    const session = userSessions.get(chatId);
    if (!session) return;

    switch (session.step) {
      case 'TITLE':
        session.title = text;
        askDeveloperStep(bot, chatId, session);
        break;
      case 'DEVELOPER':
        session.developer = text;
        askTypeStep(bot, chatId, session);
        break;
      case 'VERSION':
        session.version = text.startsWith('v') ? text : `v${text}`;
        askMinAndroidStep(bot, chatId, session);
        break;
      case 'MOD_FEATURES':
        session.modFeatures = text;
        askIconStep(bot, chatId, session);
        break;
      case 'ICON':
        if (text.startsWith('http://') || text.startsWith('https://')) {
          session.icon = text;
          askBannerStep(bot, chatId, session);
        } else {
          bot.sendMessage(chatId, '⚠️ Send a valid image URL or tap Skip.');
        }
        break;
      case 'BANNER':
        if (text.startsWith('http://') || text.startsWith('https://')) {
          session.banner = text;
          afterBannerStep(bot, chatId, session);
        } else {
          bot.sendMessage(chatId, '⚠️ Send a valid image URL or tap Skip.');
        }
        break;
      case 'EXTERNAL_URL':
        if (text.startsWith('http://') || text.startsWith('https://')) {
          session.externalUrl = text.trim();
          showConfirmationReview(bot, chatId, session);
        } else {
          bot.sendMessage(chatId, '⚠️ Paste a full https:// direct download URL (MediaFire, GoFile, Pixeldrain...).');
        }
        break;
    }
  });

  bot.on('photo', async (msg: any) => {
    const chatId = msg.chat.id;
    const session = userSessions.get(chatId);
    if (!session) return;
    const photos = msg.photo;
    if (!photos || photos.length === 0) return;
    const bestPhoto = photos[photos.length - 1];
    try {
      const fileLink = await bot.getFileLink(bestPhoto.file_id);
      if (session.step === 'ICON') {
        session.icon = fileLink;
        bot.sendMessage(chatId, '✅ App icon saved!');
        askBannerStep(bot, chatId, session);
      } else if (session.step === 'BANNER') {
        session.banner = fileLink;
        bot.sendMessage(chatId, '✅ App banner saved!');
        afterBannerStep(bot, chatId, session);
      }
    } catch {
      bot.sendMessage(chatId, '⚠️ Could not process photo. Send URL or Skip.');
    }
  });

  bot.on('callback_query', async (query: any) => {
    const chatId = query.message?.chat.id;
    const data = query.data;
    if (!chatId || !data) return;
    const session = userSessions.get(chatId);

    if (data === 'cancel_upload') {
      userSessions.delete(chatId);
      bot.answerCallbackQuery(query.id, { text: 'Cancelled' });
      bot.editMessageText('❌ Upload cancelled.', {
        chat_id: chatId,
        message_id: query.message?.message_id,
      });
      return;
    }

    if (data === 'skip_step') {
      bot.answerCallbackQuery(query.id, { text: 'Skipped' });
      handleSkipStep(bot, chatId);
      return;
    }

    if (!session) {
      bot.answerCallbackQuery(query.id, { text: 'No active session' });
      return;
    }

    if (data.startsWith('type_')) {
      session.type = data.replace('type_', '') as AppType;
      bot.answerCallbackQuery(query.id, { text: `Type: ${session.type}` });
      askCategoryStep(bot, chatId, session);
      return;
    }

    if (data.startsWith('cat_')) {
      session.category = data.replace('cat_', '');
      bot.answerCallbackQuery(query.id, { text: session.category });
      askStatusStep(bot, chatId, session);
      return;
    }

    if (data.startsWith('status_')) {
      session.status = data.replace('status_', '') as 'published' | 'draft';
      bot.answerCallbackQuery(query.id, { text: session.status });
      askVersionStep(bot, chatId, session);
      return;
    }

    if (data.startsWith('android_')) {
      session.minAndroid = data.replace('android_', '');
      bot.answerCallbackQuery(query.id, { text: session.minAndroid });
      askModFeaturesStep(bot, chatId, session);
      return;
    }

    if (data === 'confirm_publish') {
      bot.answerCallbackQuery(query.id, { text: 'Publishing...' });
      await publishAppToWebsite(bot, chatId, session, query.message?.message_id);
      return;
    }

    if (data === 'confirm_reject') {
      userSessions.delete(chatId);
      bot.answerCallbackQuery(query.id, { text: 'Cancelled' });
      bot.editMessageText('❌ Upload cancelled.', {
        chat_id: chatId,
        message_id: query.message?.message_id,
      });
      return;
    }
  });
}

function handleSkipStep(bot: TelegramBot, chatId: number) {
  const session = userSessions.get(chatId);
  if (!session) {
    bot.sendMessage(chatId, 'No active session. Send an APK to start.');
    return;
  }
  switch (session.step) {
    case 'TITLE': askDeveloperStep(bot, chatId, session); break;
    case 'DEVELOPER': askTypeStep(bot, chatId, session); break;
    case 'TYPE': session.type = 'game'; askCategoryStep(bot, chatId, session); break;
    case 'CATEGORY': session.category = session.type === 'game' ? 'Action' : 'Tools'; askStatusStep(bot, chatId, session); break;
    case 'STATUS': session.status = 'published'; askVersionStep(bot, chatId, session); break;
    case 'VERSION': askMinAndroidStep(bot, chatId, session); break;
    case 'MIN_ANDROID': session.minAndroid = 'Android 6.0+'; askModFeaturesStep(bot, chatId, session); break;
    case 'MOD_FEATURES': session.modFeatures = ''; askIconStep(bot, chatId, session); break;
    case 'ICON': askBannerStep(bot, chatId, session); break;
    case 'BANNER': afterBannerStep(bot, chatId, session); break;
    case 'EXTERNAL_URL':
      bot.sendMessage(chatId, '⚠️ Large APK needs a direct download URL. Paste MediaFire/GoFile link, or /cancel.');
      break;
    case 'CONFIRM': break;
  }
}

function askDeveloperStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'DEVELOPER';
  bot.sendMessage(chatId, `🏢 *Step 2: Developer name?*\n(e.g. Mojang, Spotify) or Skip`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '⏭ Skip (AshApk Verified)', callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function askTypeStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'TYPE';
  bot.sendMessage(chatId, `🎯 *Step 3: Game or App?*`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🎮 Game', callback_data: 'type_game' },
          { text: '📱 App', callback_data: 'type_app' }
        ],
        [{ text: '⏭ Skip (Game)', callback_data: 'skip_step' }]
      ]
    }
  });
}

function askCategoryStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'CATEGORY';
  const categories = db.getData().categories;
  const filtered = categories.filter((c: any) => c.type === session.type || c.type === 'both');
  const targetCats = filtered.length > 0 ? filtered : categories;
  const buttons: any[] = [];
  for (let i = 0; i < targetCats.length; i += 2) {
    const row = [{ text: targetCats[i].name, callback_data: `cat_${targetCats[i].name}` }];
    if (i + 1 < targetCats.length) {
      row.push({ text: targetCats[i + 1].name, callback_data: `cat_${targetCats[i + 1].name}` });
    }
    buttons.push(row);
  }
  buttons.push([{ text: `⏭ Skip (${targetCats[0]?.name || 'Tools'})`, callback_data: 'skip_step' }]);
  buttons.push([{ text: '❌ Cancel', callback_data: 'cancel_upload' }]);
  bot.sendMessage(chatId, `📂 *Step 4: Category (${session.type})*`, {
    parse_mode: 'Markdown',
    reply_markup: { inline_keyboard: buttons }
  });
}

function askStatusStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'STATUS';
  bot.sendMessage(chatId, `🔵 *Step 5: Publish now or Draft?*`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🟢 Publish (Live)', callback_data: 'status_published' },
          { text: '🟡 Draft', callback_data: 'status_draft' }
        ],
        [{ text: '⏭ Skip (Publish)', callback_data: 'skip_step' }]
      ]
    }
  });
}

function askVersionStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'VERSION';
  bot.sendMessage(chatId, `🏷️ *Step 6: Version?* (current: ${session.version})`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: `⏭ Skip (${session.version})`, callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function askMinAndroidStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'MIN_ANDROID';
  bot.sendMessage(chatId, `🤖 *Step 7: Minimum Android?*`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          { text: 'Android 5.0+', callback_data: 'android_Android 5.0+' },
          { text: 'Android 6.0+', callback_data: 'android_Android 6.0+' }
        ],
        [
          { text: 'Android 8.0+', callback_data: 'android_Android 8.0+' },
          { text: 'Android 10+', callback_data: 'android_Android 10+' }
        ],
        [{ text: '⏭ Skip (6.0+)', callback_data: 'skip_step' }]
      ]
    }
  });
}

function askModFeaturesStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'MOD_FEATURES';
  bot.sendMessage(chatId, `✨ *Step 8: MOD features?*\n(e.g. Unlimited money, Ad-free) or Skip`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '⏭ Skip (Official / none)', callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function askIconStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'ICON';
  bot.sendMessage(chatId, `🖼️ *Step 9: App icon* — send photo or image URL`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '⏭ Skip (default icon)', callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function askBannerStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'BANNER';
  bot.sendMessage(chatId, `🎨 *Step 10: Banner* — send photo or image URL`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '⏭ Skip (default banner)', callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function afterBannerStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  if (session.fileSizeBytes > TELEGRAM_BOT_MAX_DOWNLOAD && !session.externalUrl) {
    session.step = 'EXTERNAL_URL';
    const msg =
      `🔗 *Direct Download Link Required*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `Your APK is *${session.fileSizeStr}* (over Telegram Bot 20 MB limit).\n\n` +
      `Telegram lets users *send* up to 2 GB, but bots can only *download* files ≤ 20 MB.\n\n` +
      `Please:\n` +
      `1. Upload this same APK to MediaFire / GoFile / Pixeldrain / Google Drive\n` +
      `2. Copy the *direct download* link\n` +
      `3. Paste it here`;
    bot.sendMessage(chatId, msg, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [[{ text: '❌ Cancel Upload', callback_data: 'cancel_upload' }]],
      },
    });
    return;
  }
  showConfirmationReview(bot, chatId, session);
}

function showConfirmationReview(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'CONFIRM';
  const linkLine = session.externalUrl
    ? `🔗 *CDN:* ${session.externalUrl.slice(0, 60)}...\n`
    : session.fileSizeBytes <= TELEGRAM_BOT_MAX_DOWNLOAD
      ? `💾 Will save on website server (≤20 MB)\n`
      : '';
  const preview =
    `📦 *FINAL REVIEW*\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `📱 *Title:* ${session.title}\n` +
    `🏢 *Developer:* ${session.developer}\n` +
    `🎯 *Type:* ${session.type} | 📂 ${session.category}\n` +
    `🏷️ *Version:* ${session.version} | 💾 ${session.fileSizeStr}\n` +
    `✨ *Mod:* ${session.modFeatures || 'Official'}\n` +
    `🚀 *Status:* ${session.status}\n` +
    linkLine +
    `\nUpload this app to the website?`;
  bot.sendMessage(chatId, preview, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [[
        { text: '✅ YES, Upload', callback_data: 'confirm_publish' },
        { text: '❌ Cancel', callback_data: 'confirm_reject' }
      ]]
    }
  });
}

async function downloadTelegramFileToServer(
  bot: TelegramBot,
  fileId: string,
  destFileName: string
): Promise<string | null> {
  try {
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const destPath = path.join(uploadsDir, destFileName);
    const fileLink: string = await bot.getFileLink(fileId);

    await new Promise<void>((resolve, reject) => {
      const client = fileLink.startsWith('https') ? https : http;
      const fileStream = fs.createWriteStream(destPath);
      client
        .get(fileLink, (response) => {
          if (response.statusCode && response.statusCode >= 400) {
            reject(new Error(`HTTP ${response.statusCode} from Telegram`));
            return;
          }
          if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
            const loc = response.headers.location;
            const c2 = loc.startsWith('https') ? https : http;
            c2.get(loc, (res2) => {
              res2.pipe(fileStream);
              fileStream.on('finish', () => { fileStream.close(); resolve(); });
            }).on('error', reject);
            return;
          }
          response.pipe(fileStream);
          fileStream.on('finish', () => { fileStream.close(); resolve(); });
        })
        .on('error', reject);
    });

    if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
      console.log(`[TelegramBot] Saved APK ${destPath} (${fs.statSync(destPath).size} bytes)`);
      return `/uploads/${destFileName}`;
    }
    return null;
  } catch (err: any) {
    console.error('[TelegramBot] download failed:', err?.message || err);
    return null;
  }
}

async function publishAppToWebsite(bot: TelegramBot, chatId: number, session: UploadWizardSession, messageId?: number) {
  try {
    const slug = slugify(session.title);
    const appId = `app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const cleanFileName = `${slug}-${session.version}.apk`.replace(/[^a-zA-Z0-9.-]/g, '_');

    bot.sendMessage(chatId, '⏳ *Publishing...* preparing download link.', { parse_mode: 'Markdown' });

    let downloadUrl = '';
    let downloadNote = 'Verified clean APK scan.';

    if (session.externalUrl && (session.externalUrl.startsWith('http://') || session.externalUrl.startsWith('https://'))) {
      downloadUrl = session.externalUrl.trim();
      downloadNote = 'External high-speed mirror (MediaFire/GoFile/CDN).';
    } else if (session.fileSizeBytes > 0 && session.fileSizeBytes <= TELEGRAM_BOT_MAX_DOWNLOAD) {
      bot.sendMessage(chatId, '⬇️ Downloading APK from Telegram to website server...');
      const localUrl = await downloadTelegramFileToServer(bot, session.fileId, `${Date.now()}-${cleanFileName}`);
      if (localUrl) {
        downloadUrl = localUrl;
        session.localUploadUrl = localUrl;
        downloadNote = 'Hosted on AshApk server (from Telegram).';
      } else {
        downloadUrl = `/api/download/telegram/${session.fileId}/${cleanFileName}`;
        downloadNote = 'Telegram stream fallback.';
      }
    } else if (session.fileSizeBytes > TELEGRAM_BOT_MAX_DOWNLOAD) {
      bot.sendMessage(
        chatId,
        `❌ *Cannot publish:* File is ${session.fileSizeStr}.\nTelegram Bot API cannot download >20 MB.\nPaste a MediaFire/GoFile link when asked, or /cancel.`,
        { parse_mode: 'Markdown' }
      );
      return;
    } else {
      downloadUrl = `/api/download/telegram/${session.fileId}/${cleanFileName}`;
    }

    const dlLink: DownloadLink = {
      id: `dl_${Date.now()}`,
      title: `DOWNLOAD APK ${session.version} (High Speed)`,
      version: session.version,
      type: session.modFeatures ? 'Mod' : 'Official',
      tag: 'RECOMMENDED',
      size: session.fileSizeStr,
      url: downloadUrl,
      note: session.modFeatures ? `Includes: ${session.modFeatures}` : downloadNote,
    };

    const newApp: AppItem = {
      id: appId,
      title: session.title,
      slug,
      developer: session.developer,
      category: session.category,
      type: session.type,
      version: session.version,
      size: session.fileSizeStr,
      minAndroid: session.minAndroid,
      packageName: `com.${slug.replace(/-/g, '.')}`,
      rating: 4.5,
      totalRatings: 1,
      views: 1,
      downloads: 0,
      isEditorChoice: true,
      isMod: !!session.modFeatures,
      isOnline: true,
      modFeatures: session.modFeatures,
      icon: session.icon,
      banner: session.banner,
      screenshots: [session.banner, session.icon],
      shortDescription: session.modFeatures
        ? `${session.title} ${session.version} APK with ${session.modFeatures}.`
        : `Download latest ${session.title} ${session.version} APK safely on AshApk.`,
      description: `### ABOUT ${session.title.toUpperCase()}\n\nDownload verified **${session.title}** ${session.version}.\n\n### FEATURES:\n- High Speed Direct Download\n- Virus Free\n- ${session.modFeatures ? `Mod: ${session.modFeatures}` : 'Official Package'}\n- ${session.minAndroid}`,
      changelog: [`Added version ${session.version} on AshApk Store`],
      downloadLinks: [dlLink],
      status: session.status,
      featured: true,
      badgeText: session.modFeatures ? 'Mod Unlocked' : 'Verified APK',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const currentData = db.getData();
    currentData.apps = currentData.apps.filter((a: any) => a.slug !== slug);
    currentData.apps.unshift(newApp);
    db.save();
    db.logActivity('TELEGRAM_BOT_UPLOAD', `App "${session.title}" (${session.version}) via Telegram Bot.`, 'TelegramBot');

    userSessions.delete(chatId);

    const successMsg =
      `🎉 *APP IS LIVE!*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📱 *${newApp.title}* ${newApp.version} | ${newApp.size}\n` +
      `🔗 Download ready on website\n` +
      `🌐 https://ash-apk-store.onrender.com/#/app/${newApp.slug}\n\n` +
      (session.fileSizeBytes > TELEGRAM_BOT_MAX_DOWNLOAD
        ? `💡 Keep your external CDN link online.\n`
        : `💡 ≤20 MB saved on server (use external CDN for permanent storage after Render redeploys).\n`) +
      `Send another APK anytime.`;

    if (messageId) {
      try { await bot.deleteMessage(chatId, messageId); } catch {}
    }
    bot.sendMessage(chatId, successMsg, { parse_mode: 'Markdown' });
  } catch (error: any) {
    console.error('Error publishing app via Telegram bot:', error);
    bot.sendMessage(chatId, `❌ Error: ${error.message || 'Unknown error'}`);
  }
}
