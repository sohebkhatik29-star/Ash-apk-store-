import TelegramBotModule from 'node-telegram-bot-api';
import { db } from './db.js';
import { AppItem, AppType, DownloadLink } from '../src/types.js';

// Resolve TelegramBot constructor properly for tsx (ESM) and bundled CJS
const TelegramBot: any = typeof TelegramBotModule === 'function'
  ? TelegramBotModule
  : (TelegramBotModule as any)?.default || TelegramBotModule;
type TelegramBot = any;

interface UploadWizardSession {
  chatId: number;
  userId: number;
  step: 'TITLE' | 'DEVELOPER' | 'TYPE' | 'CATEGORY' | 'STATUS' | 'VERSION' | 'MIN_ANDROID' | 'MOD_FEATURES' | 'ICON' | 'BANNER' | 'CONFIRM';
  fileId: string;
  fileUniqueId: string;
  rawFileName: string;
  fileSizeStr: string;
  fileSizeBytes: number;
  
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
  
  // Extract version if pattern like v1.2.3 or 1.2.3 exists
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
      try {
        botInstance.stopPolling();
      } catch (err) {
        console.error('Error stopping previous bot polling:', err);
      }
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
      try {
        botInstance.stopPolling();
      } catch (err) {
        console.error('Error stopping existing bot:', err);
      }
    }

    const bot = new TelegramBot(token.trim(), { polling: true });
    botInstance = bot;
    currentBotToken = token.trim();

    setupBotHandlers(bot);

    bot.getMe().then((me) => {
      console.log(`🤖 Telegram Bot @${me.username} successfully initialized and polling for APK uploads!`);
    }).catch((err) => {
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
  // START COMMAND
  bot.onText(/\/start/, async (msg) => {
    const chatId = msg.chat.id;
    const userName = msg.from?.first_name || 'Admin';

    userSessions.delete(chatId);

    const welcomeText = `🚀 *Namaste ${userName}! Welcome to AshApk Store Bot* 📱\n\n` +
      `Aap is bot ki madad se **Direct Telegram se APK Website par upload** kar sakte hain!\n\n` +
      `✨ *Kaise use karein:*\n` +
      `1️⃣ Koi bhi **APK file** yahan send karein.\n` +
      `2️⃣ Bot aapse step-by-step App Details (Title, Developer, Category, Version, etc.) pochega.\n` +
      `3️⃣ Har step par aap **[⏭ Skip]** button ya \`/skip\` command use kar sakte hain.\n` +
      `4️⃣ Last me **[✅ YES, Upload]** dabate hi app website par live ho jayega aur aapko direct download link mil jayegi!\n\n` +
      `📌 *Available Commands:*\n` +
      `• /skip - Current step skip karne ke liye\n` +
      `• /cancel - Upload cancel karne ke liye\n` +
      `• /apps - Recently uploaded apps dekhne ke liye\n` +
      `• /myid - Apna Telegram User ID dekhne ke liye`;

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

  // QUICK KEYBOARD TEXT HANDLERS
  bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();

    if (text === '📦 Upload New APK (Send File)') {
      bot.sendMessage(chatId, '📤 *Apni APK file yahan send karein:*\n\nTelegram Document attachment se koi bhi `.apk` ya application file bhej dijiye.', { parse_mode: 'Markdown' });
      return;
    }

    if (text === '📋 View All Apps' || text === '/apps') {
      const apps = db.getData().apps.slice(0, 8);
      let listMsg = `📱 *Latest Apps on AshApk Store:* (${apps.length})\n━━━━━━━━━━━━━━━━━━━━\n`;
      apps.forEach((app, idx) => {
        listMsg += `${idx + 1}. *${app.title}* (${app.version}) - ${app.category}\n   📥 Downloads: ${app.downloads.toLocaleString()} | 💾 ${app.size}\n\n`;
      });
      bot.sendMessage(chatId, listMsg, { parse_mode: 'Markdown' });
      return;
    }

    if (text === 'ℹ️ Bot Info') {
      const settings = db.getData().settings;
      bot.sendMessage(chatId, `ℹ️ *AshApk Store Bot Status*\n\n🌐 Site: ${settings.siteName}\n📂 Total Apps: ${db.getData().apps.length}\n🤖 Engine: AshApk Telegram Stream CDN v2.0\n\nDirect file upload & automatic link generator ready!`, { parse_mode: 'Markdown' });
      return;
    }

    if (text === '🌐 Open Website') {
      const settings = db.getData().settings;
      bot.sendMessage(chatId, `🌐 *AshApk Store Official Website:*\n${settings.telegramUrl || 'https://ash-apk-store.onrender.com'}`, { parse_mode: 'Markdown' });
      return;
    }

    if (text === '/myid') {
      bot.sendMessage(chatId, `🆔 *Your Telegram Info:*\n\nUser ID: \`${msg.from?.id}\`\nChat ID: \`${chatId}\`\nUsername: @${msg.from?.username || 'none'}`, { parse_mode: 'Markdown' });
      return;
    }

    if (text === '/cancel') {
      if (userSessions.has(chatId)) {
        userSessions.delete(chatId);
        bot.sendMessage(chatId, '❌ *Upload process cancel kar diya gaya hai.* Naya APK upload karne ke liye file bhejein.', { parse_mode: 'Markdown' });
      } else {
        bot.sendMessage(chatId, 'Aapka koi active upload session nahi hai. File bhej kar shuru karein.');
      }
      return;
    }

    if (text === '/skip') {
      handleSkipStep(bot, chatId);
      return;
    }
  });

  // DOCUMENT (APK) ATTACHMENT HANDLER
  bot.on('document', async (msg) => {
    const chatId = msg.chat.id;
    const doc = msg.document;

    if (!doc) return;

    const fileName = doc.file_name || `app_${Date.now()}.apk`;
    const fileSize = doc.file_size || 0;
    const fileId = doc.file_id;
    const fileUniqueId = doc.file_unique_id;

    const sizeFormatted = formatBytes(fileSize);
    const { title: guessedTitle, version: guessedVersion } = cleanTitleFromFilename(fileName);

    // Initialize session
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
    };

    userSessions.set(chatId, session);

    const introMsg = `📥 *APK File Received!* 🚀\n━━━━━━━━━━━━━━━━━━━━\n` +
      `📁 *File Name:* \`${fileName}\`\n` +
      `💾 *File Size:* \`${sizeFormatted}\`\n\n` +
      `Ab aaiye step-by-step iski details fill karte hain:\n\n` +
      `👉 *Step 1/10: App ka Title kya rakhna hai?*\n` +
      `(Neeche text type karke bhejein ya [⏭ Skip] dabakar \`${guessedTitle}\` use karein)`;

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

  // TEXT INPUT HANDLER FOR WIZARD STEPS
  bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();

    // Ignore commands or empty
    if (!text || text.startsWith('/') || text.startsWith('📦') || text.startsWith('📋') || text.startsWith('ℹ️') || text.startsWith('🌐')) {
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
          bot.sendMessage(chatId, '⚠️ Kripya valid Image URL bhejein (jaise `https://...`) ya [⏭ Skip] dabayein.', { parse_mode: 'Markdown' });
        }
        break;

      case 'BANNER':
        if (text.startsWith('http://') || text.startsWith('https://')) {
          session.banner = text;
          showConfirmationReview(bot, chatId, session);
        } else {
          bot.sendMessage(chatId, '⚠️ Kripya valid Image URL bhejein ya [⏭ Skip] dabayein.', { parse_mode: 'Markdown' });
        }
        break;
    }
  });

  // PHOTO HANDLER FOR ICON OR BANNER
  bot.on('photo', async (msg) => {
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
        bot.sendMessage(chatId, '✅ App Icon save ho gaya!');
        askBannerStep(bot, chatId, session);
      } else if (session.step === 'BANNER') {
        session.banner = fileLink;
        bot.sendMessage(chatId, '✅ App Banner save ho gaya!');
        showConfirmationReview(bot, chatId, session);
      }
    } catch (err: any) {
      bot.sendMessage(chatId, '⚠️ Photo process karne me dikkat aayi. Kripya URL enter karein ya Skip karein.');
    }
  });

  // INLINE KEYBOARD CALLBACK QUERIES
  bot.on('callback_query', async (query) => {
    const chatId = query.message?.chat.id;
    const data = query.data;

    if (!chatId || !data) return;

    const session = userSessions.get(chatId);

    // Cancel
    if (data === 'cancel_upload') {
      userSessions.delete(chatId);
      bot.answerCallbackQuery(query.id, { text: 'Upload Cancelled' });
      bot.editMessageText('❌ *App upload process cancel kar diya gaya.*', {
        chat_id: chatId,
        message_id: query.message?.message_id,
        parse_mode: 'Markdown',
      });
      return;
    }

    // Skip
    if (data === 'skip_step') {
      bot.answerCallbackQuery(query.id, { text: 'Skipped!' });
      handleSkipStep(bot, chatId);
      return;
    }

    if (!session) {
      bot.answerCallbackQuery(query.id, { text: 'No active upload session' });
      return;
    }

    // Step 3: Type Selection
    if (data.startsWith('type_')) {
      const selectedType = data.replace('type_', '') as AppType;
      session.type = selectedType;
      bot.answerCallbackQuery(query.id, { text: `Selected: ${selectedType}` });
      askCategoryStep(bot, chatId, session);
      return;
    }

    // Step 4: Category Selection
    if (data.startsWith('cat_')) {
      const selectedCat = data.replace('cat_', '');
      session.category = selectedCat;
      bot.answerCallbackQuery(query.id, { text: `Category: ${selectedCat}` });
      askStatusStep(bot, chatId, session);
      return;
    }

    // Step 5: Status Selection
    if (data.startsWith('status_')) {
      const selectedStatus = data.replace('status_', '') as 'published' | 'draft';
      session.status = selectedStatus;
      bot.answerCallbackQuery(query.id, { text: `Status: ${selectedStatus}` });
      askVersionStep(bot, chatId, session);
      return;
    }

    // Step 7: Min Android Selection
    if (data.startsWith('android_')) {
      const selectedAndroid = data.replace('android_', '');
      session.minAndroid = selectedAndroid;
      bot.answerCallbackQuery(query.id, { text: `Android: ${selectedAndroid}` });
      askModFeaturesStep(bot, chatId, session);
      return;
    }

    // Step 11: Final Yes/No Confirmation
    if (data === 'confirm_publish') {
      bot.answerCallbackQuery(query.id, { text: 'Publishing to website...' });
      await publishAppToWebsite(bot, chatId, session, query.message?.message_id);
      return;
    }

    if (data === 'confirm_reject') {
      userSessions.delete(chatId);
      bot.answerCallbackQuery(query.id, { text: 'Cancelled' });
      bot.editMessageText('❌ *Upload cancel kar diya gaya. Website par koi app add nahi kiya gaya.*', {
        chat_id: chatId,
        message_id: query.message?.message_id,
        parse_mode: 'Markdown',
      });
      return;
    }
  });
}

function handleSkipStep(bot: TelegramBot, chatId: number) {
  const session = userSessions.get(chatId);
  if (!session) {
    bot.sendMessage(chatId, 'Koi active session nahi hai. APK file bhej kar start karein.');
    return;
  }

  switch (session.step) {
    case 'TITLE':
      askDeveloperStep(bot, chatId, session);
      break;
    case 'DEVELOPER':
      askTypeStep(bot, chatId, session);
      break;
    case 'TYPE':
      session.type = 'game';
      askCategoryStep(bot, chatId, session);
      break;
    case 'CATEGORY':
      session.category = session.type === 'game' ? 'Action' : 'Tools';
      askStatusStep(bot, chatId, session);
      break;
    case 'STATUS':
      session.status = 'published';
      askVersionStep(bot, chatId, session);
      break;
    case 'VERSION':
      askMinAndroidStep(bot, chatId, session);
      break;
    case 'MIN_ANDROID':
      session.minAndroid = 'Android 6.0+';
      askModFeaturesStep(bot, chatId, session);
      break;
    case 'MOD_FEATURES':
      session.modFeatures = '';
      askIconStep(bot, chatId, session);
      break;
    case 'ICON':
      askBannerStep(bot, chatId, session);
      break;
    case 'BANNER':
      showConfirmationReview(bot, chatId, session);
      break;
    case 'CONFIRM':
      break;
  }
}

function askDeveloperStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'DEVELOPER';
  const msg = `🏢 *Step 2/10: Developer Name kya hai?*\n(e.g., Mojang, Spotify AB, EA, etc.)\n\nNeeche text type karein ya [⏭ Skip] dabayein:`;
  bot.sendMessage(chatId, msg, {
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
  const msg = `🎯 *Step 3/10: Ye Game hai ya App?*\n\nNeeche button par click karein:`;
  bot.sendMessage(chatId, msg, {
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
  const filtered = categories.filter(c => c.type === session.type || c.type === 'both');
  const targetCats = filtered.length > 0 ? filtered : categories;

  const buttons = [];
  for (let i = 0; i < targetCats.length; i += 2) {
    const row = [{ text: targetCats[i].name, callback_data: `cat_${targetCats[i].name}` }];
    if (i + 1 < targetCats.length) {
      row.push({ text: targetCats[i + 1].name, callback_data: `cat_${targetCats[i + 1].name}` });
    }
    buttons.push(row);
  }
  buttons.push([{ text: `⏭ Skip (${targetCats[0]?.name || 'Tools'})`, callback_data: 'skip_step' }]);
  buttons.push([{ text: '❌ Cancel', callback_data: 'cancel_upload' }]);

  const msg = `📂 *Step 4/10: Category select karein (${session.type.toUpperCase()}):*`;
  bot.sendMessage(chatId, msg, {
    parse_mode: 'Markdown',
    reply_markup: { inline_keyboard: buttons }
  });
}

function askStatusStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'STATUS';
  const msg = `🚀 *Step 5/10: Publication Status chunein:*\n\n• *Published:* Direct Website par sabko dikhega\n• *Draft:* Admin panel me save rahega, public nahi hoga`;
  bot.sendMessage(chatId, msg, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🟢 Published (Live)', callback_data: 'status_published' },
          { text: '🟡 Draft (Hidden)', callback_data: 'status_draft' }
        ],
        [{ text: '⏭ Skip (Published)', callback_data: 'skip_step' }]
      ]
    }
  });
}

function askVersionStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'VERSION';
  const currentVersion = session.version || 'v1.0.0';
  const msg = `🏷️ *Step 6/10: App Version kya hai?*\n(e.g., \`v1.26.50\` ya \`v8.9.74\`)\n\nNeeche type karein ya Skip karein:`;
  bot.sendMessage(chatId, msg, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: `⏭ Skip (${currentVersion})`, callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function askMinAndroidStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'MIN_ANDROID';
  const msg = `🤖 *Step 7/10: Minimum Android OS requirement:*\n\nNeeche select karein ya type karein:`;
  bot.sendMessage(chatId, msg, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          { text: 'Android 5.0+', callback_data: 'android_Android 5.0+' },
          { text: 'Android 6.0+', callback_data: 'android_Android 6.0+' }
        ],
        [
          { text: 'Android 7.0+', callback_data: 'android_Android 7.0+' },
          { text: 'Android 8.0+', callback_data: 'android_Android 8.0+' }
        ],
        [
          { text: 'Android 10.0+', callback_data: 'android_Android 10.0+' },
          { text: 'Android 12.0+', callback_data: 'android_Android 12.0+' }
        ],
        [{ text: '⏭ Skip (Android 6.0+)', callback_data: 'skip_step' }]
      ]
    }
  });
}

function askModFeaturesStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'MOD_FEATURES';
  const msg = `✨ *Step 8/10: Mod / Special Features kya hain?*\n(e.g., *Unlimited Money, God Mode, Ad-Free, Pro Unlocked*)\n\nAgar official clean APK hai toh [⏭ Skip] dabayein:`;
  bot.sendMessage(chatId, msg, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '⏭ Skip (Official / No Mod)', callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function askIconStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'ICON';
  const msg = `🖼️ *Step 9/10: App Icon Image bhejein:*\n\n• Koi **Photo** send karein, YA\n• Image ka **URL** type karke bhejein, YA\n• [⏭ Skip] dabakar default icon lagayein.`;
  bot.sendMessage(chatId, msg, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '⏭ Skip (Default Icon)', callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function askBannerStep(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'BANNER';
  const msg = `🎨 *Step 10/10: App Banner / Cover Image bhejein:*\n\n• Koi **Photo** send karein, YA\n• Banner ka **URL** type karein, YA\n• [⏭ Skip] dabakar default banner lagayein.`;
  bot.sendMessage(chatId, msg, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '⏭ Skip (Default Banner)', callback_data: 'skip_step' }],
        [{ text: '❌ Cancel', callback_data: 'cancel_upload' }]
      ]
    }
  });
}

function showConfirmationReview(bot: TelegramBot, chatId: number, session: UploadWizardSession) {
  session.step = 'CONFIRM';

  const preview = `📦 *ASHAPK STORE - FINAL UPLOAD REVIEW* 🚀\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `📱 *Title:* ${session.title}\n` +
    `🏢 *Developer:* ${session.developer}\n` +
    `🎯 *Type:* ${session.type.toUpperCase()} | 📂 *Category:* ${session.category}\n` +
    `🏷️ *Version:* ${session.version}\n` +
    `💾 *Size:* ${session.fileSizeStr}\n` +
    `🤖 *Min OS:* ${session.minAndroid}\n` +
    `✨ *Mod Features:* ${session.modFeatures || 'Official / Clean'}\n` +
    `🚀 *Status:* ${session.status === 'published' ? '🟢 Published (Live)' : '🟡 Draft'}\n` +
    `📁 *Source File:* \`${session.rawFileName}\`\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
    `❓ *Kya aap is app ko website pe upload karna chahte hain?*`;

  bot.sendMessage(chatId, preview, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          { text: '✅ YES, Upload to Website', callback_data: 'confirm_publish' },
          { text: '❌ NO, Cancel', callback_data: 'confirm_reject' }
        ]
      ]
    }
  });
}

async function publishAppToWebsite(bot: TelegramBot, chatId: number, session: UploadWizardSession, messageId?: number) {
  try {
    const slug = slugify(session.title);
    const appId = `app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    // Clean safe filename for download
    const cleanFileName = `${slug}-${session.version}.apk`.replace(/[^a-zA-Z0-9.-]/g, '_');

    // Create Download Link for Telegram Streaming CDN
    const dlLink: DownloadLink = {
      id: `dl_${Date.now()}`,
      title: `DOWNLOAD APK ${session.version} (High Speed)`,
      version: session.version,
      type: session.modFeatures ? 'Mod' : 'Official',
      tag: 'RECOMMENDED',
      size: session.fileSizeStr,
      url: `/api/download/telegram/${session.fileId}/${cleanFileName}`,
      note: session.modFeatures ? `Includes: ${session.modFeatures}` : 'Verified clean APK scan.',
    };

    const newApp: AppItem = {
      id: appId,
      title: session.title,
      slug: slug,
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
        ? `${session.title} ${session.version} APK with ${session.modFeatures}. Download direct high-speed.`
        : `Download latest ${session.title} ${session.version} APK safely on AshApk.`,
      description: `### ABOUT ${session.title.toUpperCase()}\n\nDownload verified **${session.title}** ${session.version} on Android.\n\n### FEATURES:\n- High Speed Direct Download\n- Tested and 100% Virus Free\n- ${session.modFeatures ? `Mod Features: ${session.modFeatures}` : 'Original Official Package'}\n- Compatible with ${session.minAndroid}`,
      changelog: [`Added version ${session.version} release on AshApk Store`],
      downloadLinks: [dlLink],
      status: session.status,
      featured: true,
      badgeText: session.modFeatures ? 'Mod Unlocked' : 'Verified APK',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Save to Database
    const currentData = db.getData();
    // Remove if already exists with same slug
    currentData.apps = currentData.apps.filter(a => a.slug !== slug);
    currentData.apps.unshift(newApp);
    db.save();
    db.logActivity('TELEGRAM_BOT_UPLOAD', `App "${session.title}" (${session.version}) uploaded via Telegram Bot.`, 'TelegramBot');

    userSessions.delete(chatId);

    const successMsg = `🎉 *CONGRATULATIONS! APP IS LIVE!* 🚀\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `📱 *App Name:* ${newApp.title}\n` +
      `🏷️ *Version:* ${newApp.version} | 💾 *Size:* ${newApp.size}\n` +
      `📂 *Category:* ${newApp.category}\n` +
      `🚀 *Status:* ${newApp.status === 'published' ? '🟢 Live on Website' : '🟡 Saved in Draft'}\n\n` +
      `🌐 *Live Website Link:*\n` +
      `https://ash-apk-store.onrender.com/#app/${newApp.slug}\n\n` +
      `📥 *Direct Download Endpoint:*\n` +
      `https://ash-apk-store.onrender.com/api/download/telegram/${session.fileId}/${cleanFileName}\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `Aap agla APK upload karne ke liye seedhe file bhej sakte hain! 📦`;

    if (messageId) {
      try {
        await bot.deleteMessage(chatId, messageId);
      } catch {}
    }

    bot.sendMessage(chatId, successMsg, { parse_mode: 'Markdown' });
  } catch (error: any) {
    console.error('Error publishing app via Telegram bot:', error);
    bot.sendMessage(chatId, `❌ Error publishing app: ${error.message || 'Unknown error'}`);
  }
}
