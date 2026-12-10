import fs from 'fs';
import path from 'path';
import { MongoClient, Db } from 'mongodb';
import { hashPassword } from './auth.js';
import { AppItem, Category, Banner, NewsArticle, AppComment, SiteSettings, ActivityLog } from '../src/types.js';
import {
  TelegramFileRef,
  TelegramBackupMeta,
  resolveTelegramBotToken,
  resolveTelegramBackupChatId,
  restoreDatabaseFromTelegram,
  syncDatabaseToTelegram,
} from './telegramBackup.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export interface DatabaseSchema {
  adminUsers: Array<{
    id: string;
    username: string;
    email: string;
    passwordHash: string;
    role: 'superadmin' | 'editor';
    createdAt: string;
  }>;
  apps: AppItem[];
  categories: Category[];
  banners: Banner[];
  news: NewsArticle[];
  comments: AppComment[];
  settings: SiteSettings;
  activityLogs: ActivityLog[];
  telegramFiles?: Record<string, TelegramFileRef>;
  telegramBackup?: TelegramBackupMeta;
}

function getInitialData(): DatabaseSchema {
  const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'admin123456';
  const hashedAdminPass = hashPassword(defaultPassword);

  return {
    adminUsers: [
      {
        id: 'user_1',
        username: 'admin',
        email: 'admin@ashapk.com',
        passwordHash: hashedAdminPass,
        role: 'superadmin',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    settings: {
      siteName: 'AshApk',
      tagline: 'Classic & Verified Android APK Store',
      description: 'Download verified Android APKs, classic mods, and mobile games safely with high-speed direct links on AshApk.',
      logoText: 'AshApk',
      telegramUrl: 'https://t.me/+iRnXrNCaWtwwOTE1',
      contactEmail: 'support@ashapk.com',
      downloadTimerSeconds: 4,
      noticeText: 'All APK packages are scanned and verified 100% virus-free on AshApk.',
      showNotice: true,
      allowComments: true,
    },
    categories: [
      { id: 'cat_arcade', name: 'Arcade', slug: 'arcade', type: 'game', icon: 'Gamepad2', order: 1 },
      { id: 'cat_action', name: 'Action', slug: 'action', type: 'game', icon: 'Swords', order: 2 },
      { id: 'cat_adventure', name: 'Adventure', slug: 'adventure', type: 'game', icon: 'Compass', order: 3 },
      { id: 'cat_simulation', name: 'Simulation', slug: 'simulation', type: 'game', icon: 'Cpu', order: 4 },
      { id: 'cat_racing', name: 'Racing', slug: 'racing', type: 'game', icon: 'Car', order: 5 },
      { id: 'cat_sports', name: 'Sports', slug: 'sports', type: 'game', icon: 'Trophy', order: 6 },
      { id: 'cat_rpg', name: 'Role Playing', slug: 'role-playing', type: 'game', icon: 'Shield', order: 7 },
      { id: 'cat_tools', name: 'Tools', slug: 'tools', type: 'app', icon: 'Wrench', order: 8 },
      { id: 'cat_video', name: 'Video Players & Editors', slug: 'video-players', type: 'app', icon: 'Video', order: 9 },
      { id: 'cat_music', name: 'Music & Audio', slug: 'music-audio', type: 'app', icon: 'Music', order: 10 },
      { id: 'cat_social', name: 'Social', slug: 'social', type: 'app', icon: 'Share2', order: 11 },
      { id: 'cat_entertainment', name: 'Entertainment', slug: 'entertainment', type: 'app', icon: 'Tv', order: 12 },
      { id: 'cat_personalization', name: 'Personalization', slug: 'personalization', type: 'app', icon: 'Palette', order: 13 },
      { id: 'cat_finance', name: 'Finance', slug: 'finance', type: 'app', icon: 'Wallet', order: 14 },
    ],
    banners: [
      {
        id: 'banner_store',
        title: 'ASHAPK STORE',
        subtitle: 'All Your Favorites In One Place. Safe, Fast & Classic.',
        appSlug: 'ashapk-store',
        bgGradient: 'from-emerald-500/20 via-teal-500/10 to-green-500/20 border-emerald-500/30',
        image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
        badge: 'Classic Edition',
        active: true,
        order: 1,
      },
      {
        id: 'banner_spotify',
        title: 'Spotify: Music & Podcasts',
        subtitle: 'Find millions of songs, playlists and original podcasts without ads.',
        appSlug: 'spotify-music',
        bgGradient: 'from-rose-500/20 via-orange-500/10 to-amber-500/20 border-rose-500/30',
        image: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
        badge: 'Premium Unlocked',
        active: true,
        order: 2,
      },
      {
        id: 'banner_capcut',
        title: 'CapCut - Video Editor',
        subtitle: 'Effortless video editing, speed ramps, effects & keyframe animations.',
        appSlug: 'capcut-video-editor',
        bgGradient: 'from-blue-500/20 via-indigo-500/10 to-cyan-500/20 border-blue-500/30',
        image: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=600&auto=format&fit=crop&q=80',
        badge: 'Pro Unlocked',
        active: true,
        order: 3,
      },
      {
        id: 'banner_tiktok',
        title: 'TikTok Mod',
        subtitle: 'Region unblocked, ad-free feed, clean watermark-free video downloads.',
        appSlug: 'tiktok-mod',
        bgGradient: 'from-purple-500/20 via-pink-500/10 to-rose-500/20 border-purple-500/30',
        image: 'https://images.unsplash.com/photo-1611162618071-b39a2ec055fb?w=600&auto=format&fit=crop&q=80',
        badge: 'Mod Unlimited',
        active: true,
        order: 4,
      },
    ],
    apps: [
      {
        id: 'app_minecraft',
        title: 'Minecraft',
        slug: 'minecraft-pocket-edition',
        developer: 'Mojang',
        category: 'Arcade',
        type: 'game',
        version: 'v1.26.50.27',
        size: '607M',
        minAndroid: 'Android 8.0+',
        packageName: 'com.mojang.minecraftpe',
        rating: 3.9,
        totalRatings: 1888,
        views: 2740000,
        downloads: 980500,
        isEditorChoice: true,
        isMod: true,
        isOnline: true,
        modFeatures: 'Mega Menu, God Mode, High Weapon Damage, Unlocked All Skins',
        icon: 'https://images.unsplash.com/photo-1627856013091-fed6e4e30025?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Minecraft Mod APK is a sandbox video game. The game allows players to build and explore virtual worlds made of blocks, create and destroy structures, and mine for resources.',
        description: `Minecraft is probably too famous for everyone, right? It is considered the inspiration for many later games. How can a game that doesn't provide any content still be popular? It lies in the fact that this world operates according to the same rules as the real world!

### CREATE AND EXPLORE YOUR VERY OWN WORLD
Infinite worlds await you! Gather wood, mine cobblestone and rare diamonds, craft armor and legendary tools, and build magnificent castles or redstone machines.

### KEY MOD MENU FEATURES:
- **God Mode**: Immortal against monster strikes and lava falls.
- **Mega Menu**: One-hit kill enemies, high weapon durability.
- **Unlocked Premium Content**: Textures, player skins, and world templates unlocked.
- **No License Check**: Play offline or on compatible community servers with ease.`,
        changelog: [
          'Updated to latest bedrock v1.26.50.27 patch',
          'Added Bundles feature in experimental gameplay settings',
          'Fixed crash when entering the Nether portal on ARM64 devices',
          'Improved render distance performance and chunk loading',
        ],
        downloadLinks: [
          {
            id: 'dl_mc_1',
            title: 'DOWNLOAD APK v1.26.10.4 Final - Mod 1',
            version: 'v1.26.10.4',
            type: 'Official',
            tag: '',
            size: '800 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/minecraft-v1.26.10.apk',
            note: 'Note: If you are getting a package parsing error in the final version Android 13/14, install the beta version.',
          },
          {
            id: 'dl_mc_2',
            title: 'DOWNLOAD APK v1.26.45.1 Final - Mod 2',
            version: 'v1.26.45.1',
            type: 'Official',
            tag: 'RECOMMENDED',
            size: '937 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/minecraft-v1.26.45-mod2.apk',
            note: 'Includes Mega Menu, unlocked skins and anti-ban bypass.',
          },
          {
            id: 'dl_mc_3',
            title: 'DOWNLOAD APK Beta v1.26.50.27 - Preview',
            version: 'v1.26.50.27',
            type: 'Beta',
            size: '607 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/minecraft-v1.26.50-beta.apk',
            note: 'Latest testing branch with newest features enabled.',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-31T09:00:00.000Z',
        updatedAt: '2026-08-31T12:00:00.000Z',
      },
      {
        id: 'app_aircombat',
        title: 'GS4: Realistic Air Combat',
        slug: 'gs4-realistic-air-combat',
        developer: 'Blade Games Studio',
        category: 'Action',
        type: 'game',
        version: 'v2.1.8',
        size: '340 MB',
        minAndroid: 'Android 7.0+',
        packageName: 'com.bladegames.gs4combat',
        rating: 4.0,
        totalRatings: 612,
        views: 890000,
        downloads: 245000,
        isEditorChoice: false,
        isMod: true,
        isOnline: true,
        modFeatures: 'Unlimited Missiles, All Jet Fighters Unlocked, Max Speed',
        icon: 'https://images.unsplash.com/photo-1519074069444-1ba4ea16e6f1?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1517976487507-598f49557b44?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1519074069444-1ba4ea16e6f1?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1517976487507-598f49557b44?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Take control of modern 5th generation fighter jets in hyper-realistic dogfights and carrier missions.',
        description: 'Immerse yourself in intense supersonic air battles with authentic aerodynamic models, radar warfare, and tactical weapon systems.',
        changelog: ['Added F-35 Lightning II aircraft', 'Enhanced cloud volumetrics and rain shaders'],
        downloadLinks: [
          {
            id: 'dl_gs4_1',
            title: 'DOWNLOAD APK v2.1.8 Mod (Unlimited Gold)',
            version: 'v2.1.8',
            type: 'Mod',
            tag: 'RECOMMENDED',
            size: '340 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/gs4-mod.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-30T10:00:00.000Z',
        updatedAt: '2026-08-30T10:00:00.000Z',
      },
      {
        id: 'app_lawgivers2',
        title: 'Lawgivers II',
        slug: 'lawgivers-ii',
        developer: 'Somnium Soft',
        category: 'Simulation',
        type: 'game',
        version: 'v1.4.2',
        size: '185 MB',
        minAndroid: 'Android 6.0+',
        packageName: 'com.somniumsoft.lawgivers2',
        rating: 4.2,
        totalRatings: 420,
        views: 450000,
        downloads: 120000,
        isEditorChoice: false,
        isMod: true,
        isOnline: false,
        isPaidFree: true,
        badgeText: 'Unlocked Game',
        modFeatures: 'Full Paid Game Unlocked, Unlimited Campaign Funds',
        icon: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Turn-based political and geopolitical simulation game. Run in elections, propose laws and debate in parliament.',
        description: 'Take your political party into parliament. Approve or dismiss laws, build coalitions, run for president, or shape foreign diplomacy.',
        changelog: ['Added multi-party coalition diplomacy', 'Fixed translation discrepancies'],
        downloadLinks: [
          {
            id: 'dl_law_1',
            title: 'DOWNLOAD APK v1.4.2 (Full Game Unlocked)',
            version: 'v1.4.2',
            type: 'Full',
            tag: 'RECOMMENDED',
            size: '185 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/lawgivers2.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-28T10:00:00.000Z',
        updatedAt: '2026-08-28T10:00:00.000Z',
      },
      {
        id: 'app_thepastwithin',
        title: 'The Past Within',
        slug: 'the-past-within',
        developer: 'Rusty Lake',
        category: 'Adventure',
        type: 'game',
        version: 'v7.3.0',
        size: '345 MB',
        minAndroid: 'Android 7.0+',
        packageName: 'com.rustylake.thepastwithin',
        rating: 3.6,
        totalRatings: 310,
        views: 620000,
        downloads: 180000,
        isEditorChoice: true,
        isMod: false,
        isOnline: true,
        isPaidFree: true,
        badgeText: 'Full Game',
        modFeatures: 'Paid Game Provided for Free, License Checked',
        icon: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'The Past Within is the new co-op experience from Rusty Lake! Communicate with your partner to solve the mysteries surrounding Albert Vanderboom.',
        description: 'Play together with a friend, one in the Past, the other in the Future. Observe and communicate what you see around you to solve the puzzles!',
        changelog: ['Enhanced cooperative cross-play sync', 'Optimized audio spatial engine'],
        downloadLinks: [
          {
            id: 'dl_pw_1',
            title: 'DOWNLOAD APK v7.3.0 (Paid Full Version)',
            version: 'v7.3.0',
            type: 'Full',
            tag: 'RECOMMENDED',
            size: '345 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/thepastwithin.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-25T11:00:00.000Z',
        updatedAt: '2026-08-25T11:00:00.000Z',
      },
      {
        id: 'app_rushrally3',
        title: 'Rush Rally 3',
        slug: 'rush-rally-3',
        developer: 'Brownmonster Limited',
        category: 'Racing',
        type: 'game',
        version: 'v1.149',
        size: '150 MB',
        minAndroid: 'Android 6.0+',
        packageName: 'brownmonster.app.game.rushrally3',
        rating: 3.6,
        totalRatings: 940,
        views: 810000,
        downloads: 290000,
        isEditorChoice: false,
        isMod: true,
        isOnline: false,
        isPaidFree: true,
        badgeText: 'Unlimited Money, Unlocked',
        modFeatures: 'Unlimited Cash, All Cars and Liveries Unlocked, 60fps unlocked',
        icon: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Console quality rally simulation on your mobile! Race at 60fps at night or in rain and snow!',
        description: 'Over 72 new and unique stages each with different surface types including snow, gravel, tarmac, and mud.',
        changelog: ['Added historic Group B rally beasts', 'Ultra graphics preset unlocked for all devices'],
        downloadLinks: [
          {
            id: 'dl_rr_1',
            title: 'DOWNLOAD APK v1.149 (Unlimited Money)',
            version: 'v1.149',
            type: 'Mod',
            tag: 'RECOMMENDED',
            size: '150 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/rushrally3-mod.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-20T14:00:00.000Z',
        updatedAt: '2026-08-20T14:00:00.000Z',
      },
      {
        id: 'app_spotify',
        title: 'Spotify: Music and Podcasts',
        slug: 'spotify-music',
        developer: 'Spotify AB',
        category: 'Music & Audio',
        type: 'app',
        version: 'v8.9.74',
        size: '78 MB',
        minAndroid: 'Android 5.0+',
        packageName: 'com.spotify.music',
        rating: 4.5,
        totalRatings: 3410,
        views: 4890000,
        downloads: 1720000,
        isEditorChoice: true,
        isMod: true,
        isOnline: true,
        modFeatures: 'Unlocked Next Track, Previous Track, Seeking FWD/BWD, Unlocked Extreme Audio, No Audio/Visual Ads',
        icon: 'https://images.unsplash.com/photo-1614680376593-902f749f7ffc?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1614680376593-902f749f7ffc?w=800&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Listen to songs, albums, and playlists from favorite artists on any device with premium features unlocked.',
        description: 'Spotify is a digital music service that gives you access to millions of songs. With our LiteApk mod version, enjoy unlimited skips and pure ad-free audio streaming.',
        changelog: ['Updated to Spotify v8.9.74 codebase', 'Bypassed server restrictions for high fidelity streaming'],
        downloadLinks: [
          {
            id: 'dl_spot_1',
            title: 'DOWNLOAD APK v8.9.74 Final Mod (Premium)',
            version: 'v8.9.74',
            type: 'Mod',
            tag: 'RECOMMENDED',
            size: '78 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/spotify-mod.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-29T10:00:00.000Z',
        updatedAt: '2026-08-29T10:00:00.000Z',
      },
      {
        id: 'app_capcut',
        title: 'CapCut - Video Editor',
        slug: 'capcut-video-editor',
        developer: 'Bytedance Pte. Ltd.',
        category: 'Video Players & Editors',
        type: 'app',
        version: 'v12.4.0',
        size: '135 MB',
        minAndroid: 'Android 6.0+',
        packageName: 'com.lemon.lvoverseas',
        rating: 4.6,
        totalRatings: 2190,
        views: 3100000,
        downloads: 1250000,
        isEditorChoice: true,
        isMod: true,
        isOnline: true,
        modFeatures: 'Pro Features Unlocked, All VIP Filters, No Export Watermark, 4K 60FPS Support',
        icon: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1536240478700-b869070f9279?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Official all-in-one video editor and video maker with music for TikTok, YouTube, and Reels.',
        description: 'CapCut is an easy-to-use video editing app. In addition to its basic features, such as video editing, text, stickers, and music, it offers advanced pro features unlocked.',
        changelog: ['Added AI auto-captions support for 24 languages', 'Unlocked Pro optical flow smooth slow-motion'],
        downloadLinks: [
          {
            id: 'dl_cc_1',
            title: 'DOWNLOAD APK v12.4.0 Pro Unlocked',
            version: 'v12.4.0',
            type: 'Mod',
            tag: 'RECOMMENDED',
            size: '135 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/capcut-pro.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-27T08:00:00.000Z',
        updatedAt: '2026-08-27T08:00:00.000Z',
      },
      {
        id: 'app_tiktok',
        title: 'TikTok',
        slug: 'tiktok-mod',
        developer: 'TikTok Pte. Ltd.',
        category: 'Social',
        type: 'app',
        version: 'v36.2.4',
        size: '110 MB',
        minAndroid: 'Android 5.0+',
        packageName: 'com.zhiliaoapp.musically',
        rating: 4.3,
        totalRatings: 4980,
        views: 6100000,
        downloads: 2400000,
        isEditorChoice: false,
        isMod: true,
        isOnline: true,
        modFeatures: 'Ad-Free Feed, Removed Watermark on Downloads, Region Country Selector Unlocked, Ultra HD Download',
        icon: 'https://images.unsplash.com/photo-1611162618071-b39a2ec055fb?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1611162616475-46b635cb6868?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1611162618071-b39a2ec055fb?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Watch and create viral short videos. Enjoy a global community with no sponsored advertisement interruptions.',
        description: 'TikTok is THE destination for mobile videos. On TikTok, short-form videos are exciting, spontaneous, and genuine. Mod features bypass country blocks and watermarks.',
        changelog: ['Bypassed download limits', 'Country spoof plugin integrated for geo-restricted regions'],
        downloadLinks: [
          {
            id: 'dl_tt_1',
            title: 'DOWNLOAD APK v36.2.4 Mod Clean',
            version: 'v36.2.4',
            type: 'Mod',
            tag: 'RECOMMENDED',
            size: '110 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/tiktok-mod.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-26T12:00:00.000Z',
        updatedAt: '2026-08-26T12:00:00.000Z',
      },
      {
        id: 'app_kukutv',
        title: 'Kuku TV: Short Dramas & Series',
        slug: 'kuku-tv-short-dramas',
        developer: 'Kuku Technologies Private Limited',
        category: 'Entertainment',
        type: 'app',
        version: 'v5.9.4',
        size: '44 MB',
        minAndroid: 'Android 6.0+',
        packageName: 'com.kukufm.drama',
        rating: 4.0,
        totalRatings: 284,
        views: 84000,
        downloads: 32000,
        isEditorChoice: false,
        isMod: true,
        isOnline: true,
        modFeatures: 'VIP Episodes Unlocked, No Ads, Fast Buffer',
        icon: 'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Unlimited mini series, movies & short drama — all in one online streaming app.',
        description: 'Watch thrilling 1-minute romance, revenge, and mystery drama episodes anytime, anywhere.',
        changelog: ['Unlocked coin purchases for all episodes', 'Reduced memory footprint by 20%'],
        downloadLinks: [
          {
            id: 'dl_kuku_1',
            title: 'DOWNLOAD APK v5.9.4 VIP Unlocked',
            version: 'v5.9.4',
            type: 'Mod',
            tag: 'RECOMMENDED',
            size: '44 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/kukutv-mod.apk',
          },
        ],
        status: 'published',
        featured: false,
        createdAt: '2026-07-30T10:00:00.000Z',
        updatedAt: '2026-07-30T10:00:00.000Z',
      },
      {
        id: 'app_vanced',
        title: 'Vanced Tube - Block Video Ads',
        slug: 'vanced-tube',
        developer: 'Vanced Team',
        category: 'Tools',
        type: 'app',
        version: 'v18.02.33',
        size: '52 MB',
        minAndroid: 'Android 5.0+',
        packageName: 'com.vanced.android.youtube',
        rating: 4.2,
        totalRatings: 1840,
        views: 2900000,
        downloads: 1450000,
        isEditorChoice: true,
        isMod: true,
        isOnline: true,
        modFeatures: 'Pure Ad-Free, Background Playback, Picture-in-Picture (PiP), SponsorBlock Integration, AMOLED Black',
        icon: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Enjoy videos with automatic ad skip, background playback with screen locked, and floating mini player.',
        description: 'Vanced Tube allows you to watch millions of videos without annoying pop-ups or mid-roll commercials. Includes full MicroG login support for Google accounts.',
        changelog: ['Fixed buffer stuttering issue on newer Android 14 ROMs', 'Updated SponsorBlock API definitions'],
        downloadLinks: [
          {
            id: 'dl_vt_1',
            title: 'DOWNLOAD APK v18.02.33 Final',
            version: 'v18.02.33',
            type: 'Official',
            tag: 'RECOMMENDED',
            size: '52 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/vancedtube.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-15T09:00:00.000Z',
        updatedAt: '2026-08-15T09:00:00.000Z',
      },
      {
        id: 'app_roblox',
        title: 'Roblox',
        slug: 'roblox',
        developer: 'Roblox Corporation',
        category: 'Adventure',
        type: 'game',
        version: 'v2.640.710',
        size: '170 MB',
        minAndroid: 'Android 6.0+',
        packageName: 'com.roblox.client',
        rating: 4.4,
        totalRatings: 5400,
        views: 5200000,
        downloads: 2100000,
        isEditorChoice: true,
        isMod: true,
        isOnline: true,
        modFeatures: 'Mod Menu, Jump Hack, Fly, Wallhack, Teleport',
        icon: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1563089145-599997674d42?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'Roblox is the ultimate virtual universe that lets you create, share experiences with friends, and be anything you can imagine.',
        description: 'Explore millions of immersive 3D worlds built by a global creator community.',
        changelog: ['Anti-ban security patch for custom shaders', 'Improved physics replication'],
        downloadLinks: [
          {
            id: 'dl_rb_1',
            title: 'DOWNLOAD APK v2.640 Mod Menu',
            version: 'v2.640.710',
            type: 'Mod',
            tag: 'RECOMMENDED',
            size: '170 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/roblox-mod.apk',
          },
        ],
        status: 'published',
        featured: true,
        createdAt: '2026-08-10T11:00:00.000Z',
        updatedAt: '2026-08-10T11:00:00.000Z',
      },
      {
        id: 'app_surgevpn',
        title: 'Surge VPN - Fast & Secure',
        slug: 'surge-vpn-fast-secure',
        developer: 'CyberShield Lab',
        category: 'Tools',
        type: 'app',
        version: 'v3.5.1',
        size: '35 MB',
        minAndroid: 'Android 7.0+',
        packageName: 'com.cybershield.surgevpn',
        rating: 4.6,
        totalRatings: 790,
        views: 640000,
        downloads: 210000,
        isEditorChoice: false,
        isMod: true,
        isOnline: true,
        modFeatures: 'All 85+ Global VIP Locations Unlocked, Unlimited Bandwidth, No Logs',
        icon: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=200&auto=format&fit=crop&q=80',
        banner: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=1200&auto=format&fit=crop&q=80',
        screenshots: [
          'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=800&auto=format&fit=crop&q=80',
        ],
        shortDescription: 'One-click high speed secure proxy connection for streaming, gaming and private web browsing.',
        description: 'Protect your Wi-Fi hotspot and encrypt all internet traffic with military-grade WireGuard protocols.',
        changelog: ['Added Tokyo and Frankfurt 10Gbps dedicated nodes'],
        downloadLinks: [
          {
            id: 'dl_vpn_1',
            title: 'DOWNLOAD APK v3.5.1 VIP Unlocked',
            version: 'v3.5.1',
            type: 'Mod',
            tag: 'RECOMMENDED',
            size: '35 MB',
            url: 'https://github.com/google/liteapk/releases/download/v1.0/surgevpn.apk',
          },
        ],
        status: 'published',
        featured: false,
        createdAt: '2026-08-05T09:00:00.000Z',
        updatedAt: '2026-08-05T09:00:00.000Z',
      },
    ],
    news: [],
    comments: [
      {
        id: 'comm_1',
        appId: 'app_minecraft',
        authorName: 'REDZSTONE-FRAGMENTZ',
        rating: 5,
        content: 'Good mod 👍 works flawlessly on my Galaxy S24 running Android 14. Mega menu is crazy!',
        createdAt: '2026-09-02T15:20:00.000Z',
        likes: 24,
      },
      {
        id: 'comm_2',
        appId: 'app_minecraft',
        authorName: 'MILA!',
        rating: 5,
        content: 'How do I download beta? Just click beta version accordion link, it generated download link in 4 seconds. Very clean site!',
        createdAt: '2026-08-31T18:10:00.000Z',
        likes: 12,
      },
      {
        id: 'comm_3',
        appId: 'app_minecraft',
        authorName: 'Philippe',
        rating: 4,
        content: 'I would love to thank the team for safe downloads without malware or fake redirect spam.',
        createdAt: '2026-08-28T12:00:00.000Z',
        likes: 8,
      },
    ],
    activityLogs: [
      {
        id: 'log_1',
        action: 'SYSTEM_BOOT',
        details: 'LiteApk database initialized with verified catalog.',
        adminUser: 'system',
        timestamp: '2026-09-01T00:00:00.000Z',
      },
    ],
  };
}

interface StoreStateDocument {
  _id: string;
  payload: DatabaseSchema;
  updatedAt: string;
}

class DatabaseManager {
  private data: DatabaseSchema;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private mongoClient: MongoClient | null = null;
  private mongoDb: Db | null = null;
  private mongoWriteQueue: Promise<void> = Promise.resolve();
  private telegramBackupQueue: Promise<TelegramBackupMeta | null> = Promise.resolve(null);
  private telegramBackupTimer: NodeJS.Timeout | null = null;
  private telegramBackupDirty = false;
  private lastTelegramBackupSuccess = false;

  constructor() {
    this.data = getInitialData();
  }

  private mergeWithDefaults(parsed: any): DatabaseSchema {
    const defaults = getInitialData();
    return {
      ...defaults,
      ...parsed,
      settings: { ...defaults.settings, ...(parsed?.settings || {}) },
      telegramFiles: parsed?.telegramFiles && typeof parsed.telegramFiles === 'object' ? parsed.telegramFiles : {},
      telegramBackup: parsed?.telegramBackup || undefined,
    };
  }

  private loadFromLocalDisk(): DatabaseSchema | null {
    try {
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(fileContent);
        return this.mergeWithDefaults(parsed);
      }
    } catch (err) {
      console.warn('Error reading local db.json:', err);
    }
    return null;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const localData = this.loadFromLocalDisk();
      if (localData) {
        this.data = localData;
      }

      const mongoUri = (process.env.MONGODB_URI || '').trim();
      const mongoDbName = (process.env.MONGODB_DB_NAME || 'ashapk').trim() || 'ashapk';

      if (mongoUri) {
        try {
          const client = new MongoClient(mongoUri, {
            serverSelectionTimeoutMS: 8000,
            maxPoolSize: 10,
          });
          await client.connect();
          const dbInstance = client.db(mongoDbName);
          await dbInstance.command({ ping: 1 });
          this.mongoClient = client;
          this.mongoDb = dbInstance;

          const col = dbInstance.collection<StoreStateDocument>('store_state');
          const remoteDoc = await col.findOne({ _id: 'main' });

          if (remoteDoc && remoteDoc.payload) {
            this.data = this.mergeWithDefaults(remoteDoc.payload);
            this.writeLocalDisk();
            console.log(`[AshApk] MongoDB connected (${mongoDbName}): loaded ${this.data.apps.length} apps.`);
          } else {
            const tgRestored = await this.tryRestoreFromTelegram();
            if (tgRestored) {
              console.log(`[AshApk] Seeded MongoDB from Telegram Cloud Backup (${this.data.apps.length} apps).`);
            } else {
              console.log(`[AshApk] MongoDB connected (${mongoDbName}): seeded initial catalog.`);
            }
            await col.updateOne(
              { _id: 'main' },
              { $set: { payload: this.data, updatedAt: new Date().toISOString() } },
              { upsert: true }
            );
          }
        } catch (err: any) {
          console.error('[AshApk] MongoDB connection error (checking Telegram Cloud Backup):', err?.message || err);
        }
      }

      if (!this.mongoDb) {
        const restored = await this.tryRestoreFromTelegram(Boolean(localData));
        if (!restored && !localData) {
          this.writeLocalDisk();
        }
      }

      this.initialized = true;
    })();

    return this.initPromise;
  }

  private async tryRestoreFromTelegram(hasLocalDisk = false): Promise<boolean> {
    const token = resolveTelegramBotToken(this.data.settings.telegramBotToken);
    const chatId = resolveTelegramBackupChatId(this.data.settings.telegramAdminChatId);
    if (!token || !chatId) return false;

    const restored = await restoreDatabaseFromTelegram<DatabaseSchema>(token, chatId);
    if (!restored) return false;

    const localTs = this.data.telegramBackup?.updatedAt
      ? new Date(this.data.telegramBackup.updatedAt).getTime()
      : 0;
    const remoteTs = restored.meta.updatedAt
      ? new Date(restored.meta.updatedAt).getTime()
      : 0;

    if (!hasLocalDisk || remoteTs >= localTs) {
      this.data = this.mergeWithDefaults({
        ...restored.data,
        telegramBackup: restored.meta,
      });
      this.writeLocalDisk();
      this.lastTelegramBackupSuccess = true;
      console.log(
        `[AshApk] Telegram Cloud Backup restored: ${this.data.apps.length} apps, ${Object.keys(this.data.telegramFiles || {}).length} cloud files.`
      );
      return true;
    }
    return false;
  }

  private writeLocalDisk() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpFile = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(this.data, null, 2), 'utf-8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch (err) {
      console.error('Error saving db.json:', err);
    }
  }

  private runTelegramBackupNow(): Promise<TelegramBackupMeta | null> {
    const token = resolveTelegramBotToken(this.data.settings.telegramBotToken);
    const chatId = resolveTelegramBackupChatId(this.data.settings.telegramAdminChatId);
    if (!token || !chatId) {
      return Promise.resolve(null);
    }
    this.telegramBackupDirty = false;
    const snapshot = JSON.parse(JSON.stringify(this.data)) as Record<string, any>;
    const existingMeta = this.data.telegramBackup || null;

    this.telegramBackupQueue = this.telegramBackupQueue
      .then(async () => {
        const nextMeta = await syncDatabaseToTelegram(token, chatId, snapshot, existingMeta);
        if (nextMeta) {
          this.data.telegramBackup = nextMeta;
          this.lastTelegramBackupSuccess = true;
          this.writeLocalDisk();
        }
        return nextMeta;
      })
      .catch((err) => {
        console.error('[AshApk] Telegram backup queue error:', err?.message || err);
        return null;
      });

    return this.telegramBackupQueue;
  }

  private scheduleTelegramBackup() {
    const token = resolveTelegramBotToken(this.data.settings.telegramBotToken);
    const chatId = resolveTelegramBackupChatId(this.data.settings.telegramAdminChatId);
    if (!token || !chatId) return;

    this.telegramBackupDirty = true;
    if (this.telegramBackupTimer) {
      clearTimeout(this.telegramBackupTimer);
    }
    this.telegramBackupTimer = setTimeout(() => {
      this.telegramBackupTimer = null;
      void this.runTelegramBackupNow();
    }, 3000);
  }

  public save(options?: { skipRemoteBackup?: boolean }) {
    this.writeLocalDisk();
    if (this.mongoDb) {
      const snapshot = JSON.parse(JSON.stringify(this.data)) as DatabaseSchema;
      const mongoDbRef = this.mongoDb;
      this.mongoWriteQueue = this.mongoWriteQueue
        .then(async () => {
          await mongoDbRef.collection<StoreStateDocument>('store_state').updateOne(
            { _id: 'main' },
            { $set: { payload: snapshot, updatedAt: new Date().toISOString() } },
            { upsert: true }
          );
        })
        .catch((err) => {
          console.error('[AshApk] MongoDB save error:', err?.message || err);
        });
    }
    if (!options?.skipRemoteBackup) {
      this.scheduleTelegramBackup();
    }
  }

  public async saveAndSync(): Promise<void> {
    this.save({ skipRemoteBackup: true });
    if (this.telegramBackupTimer) {
      clearTimeout(this.telegramBackupTimer);
      this.telegramBackupTimer = null;
    }
    await Promise.all([this.mongoWriteQueue, this.runTelegramBackupNow()]);
  }

  public async forceTelegramBackup(): Promise<{ ok: boolean; appsCount: number; filesCount: number; messageId?: number }> {
    if (this.telegramBackupTimer) {
      clearTimeout(this.telegramBackupTimer);
      this.telegramBackupTimer = null;
    }
    const meta = await this.runTelegramBackupNow();
    return {
      ok: Boolean(meta),
      appsCount: this.data.apps.length,
      filesCount: Object.keys(this.data.telegramFiles || {}).length,
      messageId: meta?.messageId,
    };
  }

  public async flush(): Promise<void> {
    if (this.telegramBackupTimer) {
      clearTimeout(this.telegramBackupTimer);
      this.telegramBackupTimer = null;
    }
    if (this.telegramBackupDirty) {
      await this.runTelegramBackupNow();
    }
    await Promise.all([this.mongoWriteQueue, this.telegramBackupQueue]);
    if (this.mongoClient) {
      await this.mongoClient.close().catch(() => {});
      this.mongoClient = null;
      this.mongoDb = null;
    }
  }

  public registerTelegramFile(rawFilename: string, meta: TelegramFileRef) {
    const clean = path.basename(String(rawFilename || '').split('?')[0]);
    if (!clean || !meta?.fileId) return;
    if (!this.data.telegramFiles) {
      this.data.telegramFiles = {};
    }
    this.data.telegramFiles[clean] = meta;
    this.save();
  }

  public getTelegramFile(rawFilename: string): TelegramFileRef | null {
    const clean = path.basename(String(rawFilename || '').split('?')[0]);
    if (!clean) return null;
    return this.data.telegramFiles?.[clean] || null;
  }

  public getMongoDb(): Db | null {
    return this.mongoDb;
  }

  public isMongoConnected(): boolean {
    return Boolean(this.mongoDb);
  }

  public isTelegramBackupActive(): boolean {
    const token = resolveTelegramBotToken(this.data.settings.telegramBotToken);
    const chatId = resolveTelegramBackupChatId(this.data.settings.telegramAdminChatId);
    return Boolean(token && chatId && (this.lastTelegramBackupSuccess || this.data.telegramBackup?.messageId));
  }

  public getData(): DatabaseSchema {
    return this.data;
  }

  public logActivity(action: string, details: string, adminUser: string) {
    const newLog: ActivityLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      action,
      details,
      adminUser,
      timestamp: new Date().toISOString(),
    };
    this.data.activityLogs.unshift(newLog);
    if (this.data.activityLogs.length > 200) {
      this.data.activityLogs = this.data.activityLogs.slice(0, 200);
    }
    this.save({ skipRemoteBackup: true });
  }
}

export const db = new DatabaseManager();
