import React, { useState, useEffect } from 'react';
import {
  Shield, LayoutDashboard, Grid, Settings, LogOut, Plus, Trash2, Edit2,
  Eye, EyeOff, Loader2, Bot, Menu, X, Home, Sparkles, Copy, RefreshCw, Send,
} from 'lucide-react';
import { AdminUser, DashboardStats, AppItem, Category, SiteSettings, DownloadLink } from '../types.js';
import {
  adminLogin, adminGetMe, adminGetStats, adminGetApps, adminCreateApp, adminUpdateApp,
  adminDeleteApp, fetchCategories, fetchSettings, adminUpdateSettings,
  adminUploadFile, adminGetUploadCloudStatus, CloudSyncStatus,
  formatBytesDisplay, adminGetTelegramBotStatus, adminRestartTelegramBot, TelegramBotStatus,
  adminGetGptConfig, adminGenerateGptToken, adminRevokeGptToken, GptConfig,
  adminGenerateAppSeo, adminPostAppToTelegram,
} from '../lib/api.js';

interface AdminViewProps {
  onNavigateHome: () => void;
  onSelectApp: (slug: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({ onNavigateHome, onSelectApp }) => {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'apps' | 'telegram-bot' | 'chatgpt' | 'settings'>('dashboard');
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('admin123456');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [appsList, setAppsList] = useState<AppItem[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [appSearch, setAppSearch] = useState('');
  const [editingApp, setEditingApp] = useState<Partial<AppItem> | null>(null);
  const [isCreatingApp, setIsCreatingApp] = useState(false);
  const [appModalLoading, setAppModalLoading] = useState(false);
  const [uploadingApkIndex, setUploadingApkIndex] = useState<number | null>(null);
  const [apkUploadProgress, setApkUploadProgress] = useState<number>(0);
  const [apkUploadStatus, setApkUploadStatus] = useState('');
  const [cloudSyncInfo, setCloudSyncInfo] = useState<(CloudSyncStatus & { filename: string; linkIndex: number }) | null>(null);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [botStatus, setBotStatus] = useState<TelegramBotStatus | null>(null);
  const [telegramTokenInput, setTelegramTokenInput] = useState('');
  const [telegramAdminIdInput, setTelegramAdminIdInput] = useState('5566977478');
  const [telegramApiIdInput, setTelegramApiIdInput] = useState('');
  const [telegramApiHashInput, setTelegramApiHashInput] = useState('');
  const [telegramChannelIdInput, setTelegramChannelIdInput] = useState('');
  const [telegramAutoPostInput, setTelegramAutoPostInput] = useState(true);
  const [testingChannelPost, setTestingChannelPost] = useState(false);
  const [postingToChannelId, setPostingToChannelId] = useState<string | null>(null);
  const [postUpdateToChannel, setPostUpdateToChannel] = useState(false);
  const [botLoading, setBotLoading] = useState(false);
  const [gptConfig, setGptConfig] = useState<GptConfig | null>(null);
  const [gptLoading, setGptLoading] = useState(false);
  const [showGptToken, setShowGptToken] = useState(false);
  const [aiSeoPrompt, setAiSeoPrompt] = useState('');
  const [aiSeoLoading, setAiSeoLoading] = useState(false);
  const [aiSeoError, setAiSeoError] = useState('');
  const [aiSeoNotice, setAiSeoNotice] = useState('');
  const [upgradingAppSeoId, setUpgradingAppSeoId] = useState<string | null>(null);
  const [batchSeoProgress, setBatchSeoProgress] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; title: string } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast((curr) => (curr?.message === message ? null : curr)), 3500);
  };

  useEffect(() => {
    async function checkAuth() {
      const token = localStorage.getItem('liteapk_admin_token');
      if (!token) return;
      try {
        const user = await adminGetMe();
        setAdminUser(user);
        loadAdminData();
      } catch {
        localStorage.removeItem('liteapk_admin_token');
        setAdminUser(null);
      }
    }
    checkAuth();
  }, []);

  useEffect(() => {
    if (!cloudSyncInfo?.filename) return;
    if (cloudSyncInfo.status === 'synced' || cloudSyncInfo.status === 'error') return;

    let cancelled = false;
    const filename = cloudSyncInfo.filename;
    const linkIndex = cloudSyncInfo.linkIndex;

    const poll = async () => {
      try {
        const st = await adminGetUploadCloudStatus(filename);
        if (cancelled) return;
        setCloudSyncInfo({ ...st, filename, linkIndex });
      } catch {
        // ignore transient poll errors
      }
    };

    void poll();
    const timer = setInterval(poll, 1500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [cloudSyncInfo?.filename, cloudSyncInfo?.status, cloudSyncInfo?.linkIndex]);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [statsData, appsData, catsData, setsData] = await Promise.all([
        adminGetStats(), adminGetApps(), fetchCategories(), fetchSettings(),
      ]);
      setStats(statsData);
      setAppsList(appsData);
      setCategoriesList(catsData);
      setSiteSettings(setsData);
      setTelegramTokenInput(setsData.telegramBotToken || '');
      setTelegramAdminIdInput(setsData.telegramAdminChatId || '5566977478');
      setTelegramApiIdInput(setsData.telegramApiId || '');
      setTelegramApiHashInput(setsData.telegramApiHash || '');
      setTelegramChannelIdInput(setsData.telegramChannelId || '');
      setTelegramAutoPostInput(setsData.telegramAutoPost !== false);
      adminGetTelegramBotStatus().then(setBotStatus).catch(() => {});
      adminGetGptConfig().then(setGptConfig).catch(() => {});
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await adminLogin(loginUsername.trim(), loginPassword.trim());
      setAdminUser(res.user);
      loadAdminData();
    } catch (err: any) {
      setLoginError(err.message || 'Login failed');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('liteapk_admin_token');
    setAdminUser(null);
  };

  const handleOpenCreateApp = () => {
    setApkUploadStatus('');
    setCloudSyncInfo(null);
    setAiSeoPrompt('');
    setAiSeoError('');
    setAiSeoNotice('');
    setPostUpdateToChannel(false);
    setIsCreatingApp(true);
    setEditingApp({
      title: '', developer: '', category: categoriesList[0]?.name || 'Arcade',
      type: 'game', version: 'v1.0.0', size: '50 MB', minAndroid: 'Android 7.0+',
      status: 'published', rating: 4.8, totalRatings: 10, icon: '', banner: '',
      modFeatures: '', screenshots: [], downloads: 0, views: 0,
      downloadLinks: [{
        id: `dl_${Date.now()}`, title: 'DOWNLOAD APK Final', version: 'v1.0.0',
        type: 'Official', tag: 'RECOMMENDED', size: '50 MB', url: '',
      }],
      changelog: ['Initial verified release'], isEditorChoice: false, isMod: true,
      isOnline: true, isPaidFree: false, shortDescription: '', description: '',
      seoTitle: '', seoDescription: '', seoTitles: [], seoKeywords: [], hashtags: [],
    });
  };

  const runAutoAiSeo = async (opts?: {
    prompt?: string;
    title?: string;
    version?: string;
    size?: string;
    silentIfEmpty?: boolean;
    preserveUserText?: boolean;
    autoParsedTitle?: string;
  }) => {
    const snap = editingApp;
    if (!snap) return;
    const promptVal = (opts?.prompt ?? aiSeoPrompt).trim();
    const titleVal = (opts?.title ?? snap.title ?? '').trim();
    if (!promptVal && !titleVal) {
      if (!opts?.silentIfEmpty) {
        setAiSeoError('App Title ya AI Search Prompt likho pehle!');
        showToast('App Title ya AI Search Prompt likho pehle!', 'error');
      }
      return;
    }
    setAiSeoLoading(true);
    setAiSeoError('');
    setAiSeoNotice('');
    try {
      const res = await adminGenerateAppSeo({
        prompt: promptVal || titleVal,
        title: titleVal,
        developer: (snap.developer || '').trim(),
        category: snap.category,
        type: snap.type,
        version: (opts?.version ?? snap.version ?? '').trim(),
        size: (opts?.size ?? snap.size ?? '').trim(),
        minAndroid: snap.minAndroid,
        modFeatures: snap.modFeatures,
      });
      setEditingApp((prev) => {
        if (!prev) return prev;
        const keepShort = opts?.preserveUserText && prev.shortDescription?.trim();
        const keepDesc = opts?.preserveUserText && prev.description?.trim();
        const currentTitle = prev.title?.trim() || '';
        const canReplaceTitle = !currentTitle || (opts?.autoParsedTitle && currentTitle === opts.autoParsedTitle);
        return {
          ...prev,
          title: canReplaceTitle ? (res.title || currentTitle) : prev.title,
          developer: prev.developer?.trim() ? prev.developer : res.developer,
          category: res.category || prev.category,
          type: res.type || prev.type,
          version: prev.version && prev.version !== 'v1.0.0' ? prev.version : res.version,
          minAndroid: prev.minAndroid || res.minAndroid,
          packageName: prev.packageName || res.packageName,
          shortDescription: keepShort ? prev.shortDescription : res.shortDescription,
          description: keepDesc ? prev.description : res.description,
          seoTitle: res.seoTitle,
          seoDescription: res.seoDescription,
          seoTitles: res.seoTitles,
          seoKeywords: res.seoKeywords,
          hashtags: res.hashtags,
        };
      });
      const msg = `AI ready: "${res.seoTitle}" + ${res.seoTitles.length} SEO Titles & ${res.hashtags.length} Hashtags added!`;
      setAiSeoNotice(msg);
      showToast(msg);
    } catch (err: any) {
      const errMsg = err?.message || 'AI SEO generation failed';
      setAiSeoError(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setAiSeoLoading(false);
    }
  };

  const handleAiGenerateSeo = async () => {
    await runAutoAiSeo();
  };

  const handleQuickSeoUpgradeApp = async (app: AppItem) => {
    setUpgradingAppSeoId(app.id);
    try {
      const res = await adminGenerateAppSeo({
        prompt: `${app.title} ${app.isMod ? 'mod apk' : 'apk'} download for android`,
        title: app.title,
        developer: app.developer,
        category: app.category,
        type: app.type,
        version: app.version,
        size: app.size,
        minAndroid: app.minAndroid,
        modFeatures: app.modFeatures,
      });
      const updated = await adminUpdateApp(app.id, {
        shortDescription: res.shortDescription,
        description: res.description,
        seoTitle: res.seoTitle,
        seoDescription: res.seoDescription,
        seoTitles: res.seoTitles,
        seoKeywords: res.seoKeywords,
        hashtags: res.hashtags,
      });
      setAppsList((prev) => prev.map((a) => (a.id === app.id ? updated : a)));
      showToast(`"${app.title}" AI SEO upgraded (${res.seoTitles.length} titles)!`);
    } catch (err: any) {
      showToast(err.message || 'AI SEO upgrade failed', 'error');
    } finally {
      setUpgradingAppSeoId(null);
    }
  };

  const handleBatchSeoMissingApps = async () => {
    const targets = appsList.filter((a) => !a.seoTitle || !a.seoTitles || a.seoTitles.length === 0);
    if (targets.length === 0) {
      showToast('Sab apps par pehle se AI SEO laga hua hai!');
      return;
    }
    let done = 0;
    try {
      for (const app of targets) {
        done += 1;
        setBatchSeoProgress(`AI SEO ${done}/${targets.length}: ${app.title}...`);
        const res = await adminGenerateAppSeo({
          prompt: `${app.title} ${app.isMod ? 'mod apk' : 'apk'} download for android`,
          title: app.title,
          developer: app.developer,
          category: app.category,
          type: app.type,
          version: app.version,
          size: app.size,
          minAndroid: app.minAndroid,
          modFeatures: app.modFeatures,
        });
        const updated = await adminUpdateApp(app.id, {
          shortDescription: res.shortDescription,
          description: res.description,
          seoTitle: res.seoTitle,
          seoDescription: res.seoDescription,
          seoTitles: res.seoTitles,
          seoKeywords: res.seoKeywords,
          hashtags: res.hashtags,
        });
        setAppsList((prev) => prev.map((a) => (a.id === app.id ? updated : a)));
      }
      showToast(`${targets.length} apps par AI SEO complete!`);
    } catch (err: any) {
      showToast(err.message || 'Batch AI SEO stopped', 'error');
    } finally {
      setBatchSeoProgress('');
    }
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApp || !editingApp.title || !editingApp.developer) {
      showToast('Title and developer are required.', 'error');
      return;
    }
    setAppModalLoading(true);
    try {
      const cleanSs = (editingApp.screenshots || []).map((s) => String(s || '').trim()).filter((s) => s.startsWith('http') || s.startsWith('/'));
      const payload: Partial<AppItem> & { postToChannel?: boolean } = {
        ...editingApp,
        screenshots: cleanSs,
        downloads: Number(editingApp.downloads) || 0,
        views: Number(editingApp.views) || 0,
        ...(isCreatingApp ? {} : { postToChannel: postUpdateToChannel }),
      };
      if (isCreatingApp) {
        const res = (await adminCreateApp(payload)) as AppItem & { _telegramPost?: any };
        const tg = res._telegramPost;
        const cleanApp = { ...res };
        delete (cleanApp as any)._telegramPost;
        setAppsList((prev) => [cleanApp, ...prev]);
        if (tg?.ok) {
          showToast(`"${cleanApp.title}" created & posted to Telegram (${tg.mode})!`);
        } else if (tg && !tg.skipped && tg.error) {
          showToast(`Created! Telegram error: ${tg.error}`, 'error');
        } else {
          showToast(`"${cleanApp.title}" created!`);
        }
      } else if (editingApp.id) {
        const res = (await adminUpdateApp(editingApp.id, payload)) as AppItem & { _telegramPost?: any };
        const tg = res._telegramPost;
        const cleanApp = { ...res };
        delete (cleanApp as any)._telegramPost;
        setAppsList((prev) => prev.map((a) => (a.id === editingApp.id ? cleanApp : a)));
        if (tg?.ok) {
          showToast(`"${cleanApp.title}" updated & posted to Telegram!`);
        } else if (tg && !tg.skipped && tg.error) {
          showToast(`Updated! Telegram error: ${tg.error}`, 'error');
        } else {
          showToast(`"${cleanApp.title}" updated!`);
        }
      }
      setEditingApp(null);
      setIsCreatingApp(false);
      setPostUpdateToChannel(false);
      setCloudSyncInfo(null);
      loadAdminData();
    } catch (err: any) {
      showToast(err.message || 'Failed to save', 'error');
    } finally {
      setAppModalLoading(false);
    }
  };

  const handleUploadApkFile = async (e: React.ChangeEvent<HTMLInputElement>, linkIndex: number) => {
    const file = e.target.files?.[0];
    if (!file || !editingApp) return;
    setUploadingApkIndex(linkIndex);
    setApkUploadProgress(0);
    setCloudSyncInfo(null);
    setApkUploadStatus(`Uploading ${file.name} (0% • 0 B / ${formatBytesDisplay(file.size)})...`);
    try {
      const res = await adminUploadFile(file, (percent, loaded, total, speedBps) => {
        setApkUploadProgress(percent);
        const speedText = speedBps && speedBps > 0 ? ` • ${formatBytesDisplay(speedBps)}/s` : '';
        setApkUploadStatus(
          percent >= 100
            ? `Finalizing ${file.name}...`
            : `Uploading ${file.name} (${percent}% • ${formatBytesDisplay(loaded)} / ${formatBytesDisplay(total)}${speedText})`
        );
      });
      const baseName = file.name.replace(/\.(apk|xapk|apks|zip|obb)$/i, '');
      const verMatch = baseName.match(/v?(\d+\.\d+(?:\.\d+)?)/i);
      const parsedVersion = verMatch ? (verMatch[0].toLowerCase().startsWith('v') ? verMatch[0] : `v${verMatch[0]}`) : '';
      const parsedTitle = baseName
        .replace(/[-_]/g, ' ')
        .replace(/\b(mod|unlocked|apk|xapk|premium|pro|vip|mega|menu|final|beta|patched|sign|v\d+[\d.]*)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();

      const hadManualTitle = Boolean(editingApp.title?.trim());

      setEditingApp((prev) => {
        if (!prev) return prev;
        const currentLinks = [...(prev.downloadLinks || [])];
        if (currentLinks[linkIndex]) {
          currentLinks[linkIndex] = { ...currentLinks[linkIndex], url: res.url, size: res.size };
        }
        return {
          ...prev,
          title: prev.title?.trim() ? prev.title : parsedTitle || prev.title,
          version: (!prev.version || prev.version === 'v1.0.0') && parsedVersion ? parsedVersion : prev.version,
          size: res.size,
          downloadLinks: currentLinks,
        };
      });
      setApkUploadStatus(`Uploaded: ${res.originalName} (${res.size})`);
      setCloudSyncInfo({
        filename: res.filename,
        linkIndex,
        status: 'syncing',
        percent: 1,
        message: 'Saving to Telegram Cloud...',
        updatedAt: Date.now(),
      });
      showToast(`Uploaded ${res.originalName} (${res.size})`);

      // Automatically trigger AI SEO generation if SEO titles are not yet populated
      if (!editingApp.seoTitles || editingApp.seoTitles.length === 0) {
        const autoTitle = (editingApp.title || parsedTitle || baseName).trim();
        const autoPrompt = `${baseName.replace(/[-_]/g, ' ')} ${editingApp.isMod ? 'mod apk' : 'apk'} download for android`;
        setApkUploadStatus(`Uploaded ${res.originalName} — AI generating SEO titles & description...`);
        await runAutoAiSeo({
          prompt: autoPrompt,
          title: autoTitle,
          version: parsedVersion || editingApp.version,
          size: res.size,
          silentIfEmpty: true,
          preserveUserText: true,
          autoParsedTitle: !hadManualTitle ? (parsedTitle || '') : undefined,
        });
        setApkUploadStatus(`Uploaded: ${res.originalName} (${res.size})`);
      }
    } catch (err: any) {
      showToast('Upload failed: ' + (err.message || ''), 'error');
      setApkUploadStatus('');
      setApkUploadProgress(0);
      setCloudSyncInfo(null);
    } finally {
      setUploadingApkIndex(null);
      e.target.value = '';
    }
  };

  const handleUploadIcon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingApp) return;
    setUploadingIcon(true);
    try {
      const res = await adminUploadFile(file);
      setEditingApp({ ...editingApp, icon: res.url });
      showToast('Icon uploaded!');
    } catch (err: any) {
      showToast('Icon upload failed: ' + (err.message || ''), 'error');
    } finally {
      setUploadingIcon(false);
      e.target.value = '';
    }
  };

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingApp) return;
    setUploadingBanner(true);
    try {
      const res = await adminUploadFile(file);
      setEditingApp({ ...editingApp, banner: res.url });
      showToast('Banner uploaded!');
    } catch (err: any) {
      showToast('Banner upload failed: ' + (err.message || ''), 'error');
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleUploadScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingApp) return;
    setUploadingScreenshot(true);
    try {
      const res = await adminUploadFile(file);
      const list = [...(editingApp.screenshots || []), res.url];
      setEditingApp({ ...editingApp, screenshots: list });
      showToast('Screenshot added!');
    } catch (err: any) {
      showToast('Screenshot upload failed: ' + (err.message || ''), 'error');
    } finally {
      setUploadingScreenshot(false);
      e.target.value = '';
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      if (deleteTarget.type === 'app') {
        await adminDeleteApp(deleteTarget.id);
        setAppsList((prev) => prev.filter((a) => a.id !== deleteTarget.id));
        showToast(`Deleted "${deleteTarget.title}"`);
        loadAdminData();
      }
      setDeleteTarget(null);
    } catch (err: any) {
      showToast(err.message || 'Delete failed', 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const filteredApps = appsList.filter((a) =>
    !appSearch || a.title.toLowerCase().includes(appSearch.toLowerCase()) || a.developer.toLowerCase().includes(appSearch.toLowerCase())
  );

  const switchTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  if (!adminUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white rounded-3xl border border-slate-200 p-6 shadow-lg space-y-4">
          <div className="text-center">
            <Shield className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
            <h1 className="text-xl font-black text-slate-900">Admin Login</h1>
          </div>
          {loginError && <p className="text-sm text-rose-600 bg-rose-50 p-2 rounded-xl">{loginError}</p>}
          <input value={loginUsername} onChange={(e) => setLoginUsername(e.target.value)} placeholder="Username" className="w-full p-3 rounded-xl border border-slate-200" />
          <div className="relative">
            <input type={showLoginPassword ? 'text' : 'password'} value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="Password" className="w-full p-3 rounded-xl border border-slate-200" />
            <button type="button" onClick={() => setShowLoginPassword(!showLoginPassword)} className="absolute right-3 top-3 text-slate-400 cursor-pointer">{showLoginPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>
          </div>
          <button type="submit" disabled={loginLoading} className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl cursor-pointer">{loginLoading ? '...' : 'Login'}</button>
          <button type="button" onClick={onNavigateHome} className="w-full text-sm text-slate-500 cursor-pointer">Back to site</button>
        </form>
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', Icon: LayoutDashboard },
    { id: 'apps' as const, label: 'Apps', Icon: Grid },
    { id: 'telegram-bot' as const, label: 'Bot', Icon: Bot },
    { id: 'chatgpt' as const, label: 'ChatGPT', Icon: Sparkles },
    { id: 'settings' as const, label: 'Settings', Icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-emerald-600" />
          <span className="font-black text-slate-900">Admin</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onNavigateHome} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer" title="View site">
            <Home className="w-5 h-5" />
          </button>
          <button onClick={handleLogout} className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer" title="Logout">
            <LogOut className="w-5 h-5" />
          </button>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer sm:hidden">
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      <div className="hidden sm:flex bg-white border-b border-slate-200 px-4 gap-1 overflow-x-auto">
        {navItems.map(({ id, label, Icon }) => (
          <button key={id} onClick={() => switchTab(id)} className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 cursor-pointer whitespace-nowrap ${activeTab === id ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            <Icon className="w-4 h-4" />{label}
          </button>
        ))}
      </div>

      {mobileMenuOpen && (
        <div className="sm:hidden bg-white border-b border-slate-200 px-2 py-2 space-y-1">
          {navItems.map(({ id, label, Icon }) => (
            <button key={id} onClick={() => switchTab(id)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold cursor-pointer ${activeTab === id ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-50'}`}>
              <Icon className="w-5 h-5" />{label}
            </button>
          ))}
        </div>
      )}

      <main className="flex-1 p-4 sm:p-6 max-w-5xl mx-auto w-full pb-24 sm:pb-6">
        {loading && <div className="text-slate-400 text-sm mb-4">Loading...</div>}

        {activeTab === 'dashboard' && stats && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-slate-900">Dashboard</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm"><div className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Apps</div><div className="text-2xl font-black text-slate-900 mt-1">{stats.totalApps ?? appsList.length}</div></div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm"><div className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Downloads</div><div className="text-2xl font-black text-slate-900 mt-1">{(stats.totalDownloads || 0).toLocaleString()}</div></div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm"><div className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Views</div><div className="text-2xl font-black text-slate-900 mt-1">{(stats.totalViews || 0).toLocaleString()}</div></div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm"><div className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Published</div><div className="text-2xl font-black text-slate-900 mt-1">{(appsList.filter(a => a.status === 'published').length)}</div></div>
            </div>
            <button onClick={() => switchTab('apps')} className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-bold text-sm cursor-pointer">Manage Apps →</button>
          </div>
        )}

        {activeTab === 'apps' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black text-slate-900">Apps ({appsList.length})</h2>
              <div className="flex flex-wrap items-center gap-2">
                {appsList.some((a) => !a.seoTitle || !a.seoTitles || a.seoTitles.length === 0) && (
                  <button
                    type="button"
                    disabled={Boolean(batchSeoProgress)}
                    onClick={handleBatchSeoMissingApps}
                    className="flex items-center gap-1.5 px-3 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-xl text-xs cursor-pointer"
                  >
                    {batchSeoProgress ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-emerald-400" />}
                    {batchSeoProgress || 'AI SEO All'}
                  </button>
                )}
                <button onClick={handleOpenCreateApp} className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer"><Plus className="w-4 h-4" /> Add App</button>
              </div>
            </div>
            <input value={appSearch} onChange={(e) => setAppSearch(e.target.value)} placeholder="Search apps..." className="w-full p-3 rounded-xl border border-slate-200 text-sm bg-white" />
            <div className="space-y-2">
              {filteredApps.length === 0 && (
                <div className="p-8 text-center text-slate-400 text-sm bg-white rounded-2xl border border-slate-200">No apps yet. Tap <strong>Add App</strong> above.</div>
              )}
              {filteredApps.map((app) => (
                <div key={app.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900 truncate">{app.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{app.version} · {app.developer}</div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{(app.downloads || 0).toLocaleString()} dl</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${app.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{app.status}</span>
                        {app.isMod && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">MOD</span>}
                        {(app.seoTitles?.length || 0) > 0 ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                            AI SEO · {app.seoTitles?.length} titles
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600">
                            No AI SEO
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={postingToChannelId === app.id}
                        onClick={async () => {
                          setPostingToChannelId(app.id);
                          try {
                            const res = await adminPostAppToTelegram(app.id, { isUpdate: false });
                            showToast(`Posted to ${res.channelId || 'Telegram Channel'}!`);
                          } catch (err: any) {
                            showToast(err?.message || 'Channel post failed', 'error');
                          } finally {
                            setPostingToChannelId(null);
                          }
                        }}
                        title="Post Banner/Icon + Details to Telegram Channel"
                        className="px-2.5 py-2 text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        {postingToChannelId === app.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span className="hidden sm:inline">TG Post</span>
                      </button>
                      <button
                        type="button"
                        disabled={upgradingAppSeoId === app.id}
                        onClick={() => handleQuickSeoUpgradeApp(app)}
                        title="1-Click AI Generate SEO Titles, Description & Hashtags"
                        className="px-2.5 py-2 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        {upgradingAppSeoId === app.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        <span className="hidden xs:inline sm:inline">AI SEO</span>
                      </button>
                      <button onClick={() => { setIsCreatingApp(false); setPostUpdateToChannel(false); setApkUploadStatus(''); setCloudSyncInfo(null); setAiSeoPrompt(''); setAiSeoError(''); setAiSeoNotice(''); setEditingApp({ ...app }); }} className="p-2.5 text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"><Edit2 className="w-4 h-4" /></button>
                      <button onClick={() => setDeleteTarget({ type: 'app', id: app.id, title: app.title })} className="p-2.5 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'telegram-bot' && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-slate-900">Telegram Bot</h2>
            <div className={`p-3 rounded-xl text-sm font-bold ${(botStatus?.active || botStatus?.connected) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
              {(botStatus?.active || botStatus?.connected)
                ? `Connected as @${botStatus?.username || botStatus?.botUsername || 'bot'} • Admin Locked: ${botStatus?.adminTelegramId || '5566977478'}`
                : 'Not connected'}
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Bot Token</label>
              <input value={telegramTokenInput} onChange={(e) => setTelegramTokenInput(e.target.value)} placeholder="123456:ABC..." className="w-full p-3 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Admin Telegram User ID (Only this ID can use bot)</label>
              <input value={telegramAdminIdInput} onChange={(e) => setTelegramAdminIdInput(e.target.value)} placeholder="5566977478" className="w-full p-3 rounded-xl border border-slate-200" />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Telegram API ID (Optional, for &gt;20MB up to 2GB)</label>
                <input value={telegramApiIdInput} onChange={(e) => setTelegramApiIdInput(e.target.value)} placeholder="12345678" className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Telegram API Hash (Optional)</label>
                <input value={telegramApiHashInput} onChange={(e) => setTelegramApiHashInput(e.target.value)} placeholder="abcdef123456..." className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-slate-900">Telegram Channel Auto-Post</span>
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${botStatus?.channelId ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                  {botStatus?.channelId ? `Channel: ${botStatus.channelId}` : 'Channel Not Set'}
                </span>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Channel Username or Chat ID (Bot must be Admin in this Channel)
                </label>
                <input
                  value={telegramChannelIdInput}
                  onChange={(e) => setTelegramChannelIdInput(e.target.value)}
                  placeholder="@YourChannel or -1001234567890"
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Tip: Make your Bot Admin in your Telegram Channel, or forward any message from that channel to your Bot — ID auto-detect ho jayega.
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={telegramAutoPostInput}
                  onChange={(e) => setTelegramAutoPostInput(e.target.checked)}
                />
                Auto-post Banner/Icon + Title + Short Info + Mod Info + Link on every upload
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                disabled={botLoading}
                onClick={async () => {
                  setBotLoading(true);
                  try {
                    await adminUpdateSettings({
                      ...siteSettings!,
                      telegramBotToken: telegramTokenInput,
                      telegramAdminChatId: telegramAdminIdInput || '5566977478',
                      telegramApiId: telegramApiIdInput,
                      telegramApiHash: telegramApiHashInput,
                      telegramChannelId: telegramChannelIdInput.trim(),
                      telegramAutoPost: telegramAutoPostInput,
                    });
                    const st = await adminRestartTelegramBot();
                    setBotStatus(st);
                    showToast((st.active || st.connected) ? 'Bot & Channel settings saved!' : 'Settings saved. Check token if not connected.');
                    loadAdminData();
                  } catch (err: any) {
                    showToast(err.message || 'Failed', 'error');
                  } finally {
                    setBotLoading(false);
                  }
                }}
                className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl cursor-pointer"
              >
                {botLoading ? 'Saving...' : 'Save & Connect'}
              </button>
              <button
                type="button"
                disabled={testingChannelPost || appsList.length === 0}
                onClick={async () => {
                  const sample = appsList.find((a) => a.status === 'published') || appsList[0];
                  if (!sample) return showToast('Add an app first to test channel posting.', 'error');
                  setTestingChannelPost(true);
                  try {
                    await adminUpdateSettings({
                      ...siteSettings!,
                      telegramBotToken: telegramTokenInput,
                      telegramAdminChatId: telegramAdminIdInput || '5566977478',
                      telegramApiId: telegramApiIdInput,
                      telegramApiHash: telegramApiHashInput,
                      telegramChannelId: telegramChannelIdInput.trim(),
                      telegramAutoPost: telegramAutoPostInput,
                    });
                    const res = await adminPostAppToTelegram(sample.id, { isUpdate: false });
                    showToast(`Test post sent to ${res.channelId}! (${res.mode})`);
                    adminGetTelegramBotStatus().then(setBotStatus).catch(() => {});
                  } catch (err: any) {
                    showToast(err?.message || 'Test channel post failed', 'error');
                  } finally {
                    setTestingChannelPost(false);
                  }
                }}
                className="w-full py-3 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
              >
                {testingChannelPost ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {testingChannelPost ? 'Sending Test...' : 'Send Test Post to Channel'}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Admin ID <strong>5566977478</strong> locked by default. Add API ID + API Hash (or set TELEGRAM_BOT_TOKEN, TELEGRAM_API_ID, TELEGRAM_API_HASH, TELEGRAM_CHANNEL_ID in server env) so the bot auto-downloads APKs up to 2 GB+ and auto-posts every new APK to your Telegram Channel!
            </p>
          </div>
        )}

        {activeTab === 'chatgpt' && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-slate-900">ChatGPT Auto-Publisher</h2>
            <p className="text-xs text-slate-600 bg-white p-3.5 rounded-2xl border border-slate-200 leading-relaxed">
              Connect a <strong>Custom GPT (ChatGPT Plus → Explore GPTs → Create → Actions)</strong> so you can send an APK file (up to 512 MB) or app details in ChatGPT, and ChatGPT will automatically generate the title, developer, version, features, and description and publish it to your site + Telegram Cloud.
              <br />
              <span className="text-amber-700 font-semibold">Note:</span> For APKs larger than 512 MB (up to 3 GB), upload directly in Admin → Apps or via Telegram Bot.
            </p>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-800">1. ChatGPT API Token (Bearer Auth)</span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${gptConfig?.configured ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                  {gptConfig?.configured ? 'Active' : 'Not Generated'}
                </span>
              </div>

              {gptConfig?.token && (
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    type={showGptToken ? 'text' : 'password'}
                    value={gptConfig.token}
                    className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGptToken((v) => !v)}
                    className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    title="Show/Hide Token"
                  >
                    {showGptToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(gptConfig.token);
                      showToast('API Token copied!');
                    }}
                    className="px-3 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={gptLoading}
                  onClick={async () => {
                    setGptLoading(true);
                    try {
                      await adminGenerateGptToken();
                      const fresh = await adminGetGptConfig();
                      setGptConfig(fresh);
                      setShowGptToken(true);
                      showToast('New ChatGPT API Token generated!');
                    } catch (err: any) {
                      showToast(err.message || 'Failed to generate token', 'error');
                    } finally {
                      setGptLoading(false);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {gptConfig?.configured ? 'Regenerate Token' : 'Generate API Token'}
                </button>
                {gptConfig?.configured && (
                  <button
                    type="button"
                    disabled={gptLoading}
                    onClick={async () => {
                      setGptLoading(true);
                      try {
                        await adminRevokeGptToken();
                        const fresh = await adminGetGptConfig();
                        setGptConfig(fresh);
                        showToast('Token revoked');
                      } catch (err: any) {
                        showToast(err.message || 'Failed', 'error');
                      } finally {
                        setGptLoading(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer"
                  >
                    Revoke Token
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
              <div className="text-sm font-bold text-slate-800">2. Custom GPT Action Schema URL (Import from URL)</div>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={gptConfig?.openApiUrl || `${window.location.origin}/api/gpt/openapi.json`}
                  className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const url = gptConfig?.openApiUrl || `${window.location.origin}/api/gpt/openapi.json`;
                    navigator.clipboard.writeText(url);
                    showToast('OpenAPI URL copied!');
                  }}
                  className="px-3 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                ChatGPT → Create GPT → Configure → <strong>Actions → Create new action → Import from URL</strong> → paste this URL, then set <strong>Authentication: API Key (Bearer)</strong> and paste your Token above.
              </p>
            </div>

            {(() => {
              const siteName = siteSettings?.siteName || 'AshApk';
              const gptPrompt = `You are the official publisher assistant for ${siteName} Android APK Store.
When the user sends an APK/XAPK/ZIP file (uploaded in chat) or gives an app name/download link:
1. Call listCategories first to get exact valid category names on ${siteName}.
2. Extract or infer accurate metadata:
   - title (clean app/game name)
   - developer (official studio or publisher)
   - category (exact match from listCategories)
   - type ("game" or "app")
   - version (e.g. "v1.2.3")
   - minAndroid (e.g. "Android 7.0+")
   - packageName (e.g. "com.studio.app")
   - isMod & modFeatures (if modded/unlocked, list key features clearly; otherwise isMod: false)
   - shortDescription (under 155 characters, clean SEO summary)
   - description (well-structured markdown overview + key features)
3. Call publishApp immediately, passing all uploaded files from the user's message inside openaiFileIdRefs so the server ingests the APK/images and backs them up to Telegram Cloud.
4. Reply with the published pageUrl, title, version, and if a jobId is returned, offer to check getPublishStatus for cloud backup confirmation.`;
              return (
                <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-800">3. Ready-to-Paste ChatGPT Instructions (Prompt)</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(gptPrompt);
                        showToast('ChatGPT Prompt copied!');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Prompt
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={10}
                    value={gptPrompt}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs text-slate-700"
                  />
                </div>
              );
            })()}
          </div>
        )}

        {activeTab === 'settings' && siteSettings && (
          <div className="space-y-4 pb-8">
            <h2 className="text-xl font-black text-slate-900">Settings</h2>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Site Name</label>
              <input value={siteSettings.siteName || ''} onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Telegram Channel URL</label>
              <input value={siteSettings.telegramUrl || ''} onChange={(e) => setSiteSettings({ ...siteSettings, telegramUrl: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200" placeholder="https://t.me/..." />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Contact Email</label>
              <input value={siteSettings.contactEmail || ''} onChange={(e) => setSiteSettings({ ...siteSettings, contactEmail: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200" />
            </div>
            <label className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-100 cursor-pointer">
              <input type="checkbox" checked={!!siteSettings.adsEnabled} onChange={(e) => setSiteSettings({ ...siteSettings, adsEnabled: e.target.checked })} />
              <span className="font-bold text-sm text-emerald-800">Enable Ads on website</span>
            </label>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 text-xs text-amber-900 space-y-1">
              <p className="font-bold">How to add ads (Adsterra)</p>
              <p>1. Adsterra → Get Code for Banner 300×250</p>
              <p>2. COPY CODE → paste in boxes below</p>
              <p>3. Enable Ads ON → Save Settings</p>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Header Banner Ad (HTML)</label>
              <p className="text-[10px] text-slate-400 mb-1">Top of home page</p>
              <textarea value={siteSettings.adHeaderHtml || ''} onChange={(e) => setSiteSettings({ ...siteSettings, adHeaderHtml: e.target.value })} rows={4} className="w-full p-3 rounded-xl border border-slate-200 font-mono text-xs" placeholder="Paste Adsterra / any ad script HTML here" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">In-Content Ad (HTML)</label>
              <p className="text-[10px] text-slate-400 mb-1">Home page middle — Banner 300×250 best</p>
              <textarea value={siteSettings.adInContentHtml || ''} onChange={(e) => setSiteSettings({ ...siteSettings, adInContentHtml: e.target.value })} rows={4} className="w-full p-3 rounded-xl border border-slate-200 font-mono text-xs" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Download Section Ad (HTML)</label>
              <p className="text-[10px] text-slate-400 mb-1">Above download buttons on app page</p>
              <textarea value={siteSettings.adDownloadHtml || ''} onChange={(e) => setSiteSettings({ ...siteSettings, adDownloadHtml: e.target.value })} rows={4} className="w-full p-3 rounded-xl border border-slate-200 font-mono text-xs" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Footer Ad (HTML)</label>
              <textarea value={siteSettings.adFooterHtml || ''} onChange={(e) => setSiteSettings({ ...siteSettings, adFooterHtml: e.target.value })} rows={3} className="w-full p-3 rounded-xl border border-slate-200 font-mono text-xs" />
            </div>
            <button
              onClick={async () => {
                try {
                  const updated = await adminUpdateSettings(siteSettings);
                  setSiteSettings(updated);
                  showToast('Settings saved!');
                } catch (err: any) {
                  showToast(err.message || 'Save failed', 'error');
                }
              }}
              className="w-full py-3.5 bg-emerald-600 text-white font-bold rounded-xl cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        )}
      </main>

      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 flex justify-around py-2 pb-safe">
        {navItems.map(({ id, label, Icon }) => (
          <button key={id} onClick={() => switchTab(id)} className={`flex flex-col items-center gap-0.5 px-3 py-1 cursor-pointer ${activeTab === id ? 'text-emerald-600' : 'text-slate-400'}`}>
            <Icon className="w-5 h-5" />
            <span className="text-[10px] font-bold">{label}</span>
          </button>
        ))}
      </nav>

      {editingApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-start justify-center sm:p-4 overflow-y-auto">
          <form onSubmit={handleSaveApp} className="w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 my-0 sm:my-8 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center sticky top-0 bg-white pb-2 z-10">
              <h3 className="text-lg font-black text-slate-900">{isCreatingApp ? 'Add New App' : 'Edit App'}</h3>
              <button type="button" onClick={() => { setEditingApp(null); setIsCreatingApp(false); setCloudSyncInfo(null); }} className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl cursor-pointer text-xl leading-none">✕</button>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  AI Auto-SEO & Description (USA / Global Search)
                </span>
                <span className="text-[10px] font-bold text-emerald-700">Gemini AI</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={aiSeoPrompt}
                  onChange={(e) => setAiSeoPrompt(e.target.value)}
                  placeholder="e.g. Kuku TV MOD APK download for Android premium"
                  className="flex-1 p-2.5 rounded-xl border border-emerald-200 bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={aiSeoLoading}
                  onClick={handleAiGenerateSeo}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {aiSeoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {aiSeoLoading ? 'Generating SEO...' : 'AI Generate SEO & Desc'}
                </button>
              </div>
              <p className="text-[11px] text-emerald-800">
                App details / prompt dalo ya seedha APK upload karo — AI khud-ba-khud USA/Global SEO Title, 50+ search titles, meta description, overview aur hashtags bhar dega (aapka MOD info safe rahega).
              </p>
              {aiSeoNotice && (
                <div className="p-2.5 rounded-xl bg-white border border-emerald-300 text-xs font-bold text-emerald-800">
                  ✅ {aiSeoNotice}
                </div>
              )}
              {aiSeoError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  ⚠️ {aiSeoError}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Title *</label>
                <input required value={editingApp.title || ''} onChange={(e) => setEditingApp({ ...editingApp, title: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Developer *</label>
                <input required value={editingApp.developer || ''} onChange={(e) => setEditingApp({ ...editingApp, developer: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Version</label>
                <input value={editingApp.version || ''} onChange={(e) => setEditingApp({ ...editingApp, version: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Category</label>
                <select value={editingApp.category || ''} onChange={(e) => setEditingApp({ ...editingApp, category: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200">
                  {categoriesList.length === 0 && <option value={editingApp.category || 'Arcade'}>{editingApp.category || 'Arcade'}</option>}
                  {categoriesList.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Type</label>
                <select value={editingApp.type || 'game'} onChange={(e) => setEditingApp({ ...editingApp, type: e.target.value as any })} className="w-full p-3 rounded-xl border border-slate-200">
                  <option value="game">Game</option>
                  <option value="app">App</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Status</label>
                <select value={editingApp.status || 'published'} onChange={(e) => setEditingApp({ ...editingApp, status: e.target.value as any })} className="w-full p-3 rounded-xl border border-slate-200">
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Downloads (manual)</label>
                <input type="number" value={editingApp.downloads ?? 0} onChange={(e) => setEditingApp({ ...editingApp, downloads: Number(e.target.value) || 0 })} className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Size</label>
                <input value={editingApp.size || ''} onChange={(e) => setEditingApp({ ...editingApp, size: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Rating</label>
                <input type="number" step="0.1" min="0" max="5" value={editingApp.rating ?? 4.5} onChange={(e) => setEditingApp({ ...editingApp, rating: Number(e.target.value) || 0 })} className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Min Android</label>
                <input value={editingApp.minAndroid || ''} onChange={(e) => setEditingApp({ ...editingApp, minAndroid: e.target.value })} placeholder="Android 7.0+" className="w-full p-3 rounded-xl border border-slate-200" />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={!!editingApp.isMod} onChange={(e) => setEditingApp({ ...editingApp, isMod: e.target.checked })} /> MOD</label>
              <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={!!editingApp.isEditorChoice} onChange={(e) => setEditingApp({ ...editingApp, isEditorChoice: e.target.checked })} /> Editor Choice</label>
              <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={!!editingApp.isOnline} onChange={(e) => setEditingApp({ ...editingApp, isOnline: e.target.checked })} /> Online</label>
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">MOD Features</label>
              <textarea value={editingApp.modFeatures || ''} onChange={(e) => setEditingApp({ ...editingApp, modFeatures: e.target.value })} rows={2} placeholder="Unlimited coins, No ads, Premium unlocked..." className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Icon URL</label>
              <div className="flex gap-2">
                <input value={editingApp.icon || ''} onChange={(e) => setEditingApp({ ...editingApp, icon: e.target.value })} className="flex-1 p-3 rounded-xl border border-slate-200 text-sm" />
                <label className="px-3 py-2 bg-slate-100 rounded-xl text-xs font-bold cursor-pointer">{uploadingIcon ? '...' : 'Upload'}<input type="file" accept="image/*" className="hidden" onChange={handleUploadIcon} /></label>
              </div>
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Banner URL</label>
              <div className="flex gap-2">
                <input value={editingApp.banner || ''} onChange={(e) => setEditingApp({ ...editingApp, banner: e.target.value })} className="flex-1 p-3 rounded-xl border border-slate-200 text-sm" />
                <label className="px-3 py-2 bg-slate-100 rounded-xl text-xs font-bold cursor-pointer">{uploadingBanner ? '...' : 'Upload'}<input type="file" accept="image/*" className="hidden" onChange={handleUploadBanner} /></label>
              </div>
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Screenshots</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {(editingApp.screenshots || []).map((s, i) => (
                  <div key={i} className="relative">
                    <img src={s} alt="" className="w-16 h-16 object-cover rounded-lg" />
                    <button type="button" onClick={() => setEditingApp({ ...editingApp, screenshots: (editingApp.screenshots || []).filter((_, j) => j !== i) })} className="absolute -top-1 -right-1 bg-rose-500 text-white w-5 h-5 rounded-full text-xs">×</button>
                  </div>
                ))}
              </div>
              <label className="inline-block px-3 py-2 bg-slate-100 rounded-xl text-xs font-bold cursor-pointer">{uploadingScreenshot ? 'Uploading...' : '+ Add from Gallery'}<input type="file" accept="image/*" className="hidden" onChange={handleUploadScreenshot} /></label>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-extrabold text-slate-700">Description &amp; SEO Content</span>
              <button
                type="button"
                disabled={aiSeoLoading}
                onClick={handleAiGenerateSeo}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {aiSeoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {aiSeoLoading ? 'AI Writing...' : 'Auto-Fill Description, 50 SEO Titles & Hashtags'}
              </button>
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Short Description</label>
              <textarea value={editingApp.shortDescription || ''} onChange={(e) => setEditingApp({ ...editingApp, shortDescription: e.target.value })} rows={2} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Description</label>
              <textarea value={editingApp.description || ''} onChange={(e) => setEditingApp({ ...editingApp, description: e.target.value })} rows={4} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">SEO Settings (USA &amp; Global Rank)</h4>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  {(editingApp.seoTitles || []).length} SEO Titles · {(editingApp.hashtags || []).length} Hashtags
                </span>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>SEO Title (Google Search Headline)</span>
                  <span className="text-slate-400">{(editingApp.seoTitle || '').length}/75</span>
                </div>
                <input
                  value={editingApp.seoTitle || ''}
                  onChange={(e) => setEditingApp({ ...editingApp, seoTitle: e.target.value })}
                  placeholder="e.g. Kuku TV MOD APK v3.4.0 Download (Premium Unlocked) - Android"
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>SEO Meta Description</span>
                  <span className="text-slate-400">{(editingApp.seoDescription || '').length}/160</span>
                </div>
                <textarea
                  value={editingApp.seoDescription || ''}
                  onChange={(e) => setEditingApp({ ...editingApp, seoDescription: e.target.value })}
                  rows={2}
                  placeholder="Download latest verified APK safely for Android..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-xs mb-1 text-slate-700">
                  SEO Title &amp; Search Query Variations (1 per line — all ways users search)
                </label>
                <textarea
                  value={(editingApp.seoTitles || []).join('\n')}
                  onChange={(e) =>
                    setEditingApp({
                      ...editingApp,
                      seoTitles: e.target.value.split(/\r?\n/),
                    })
                  }
                  rows={5}
                  placeholder="Kuku TV MOD APK Download for Android&#10;Download Kuku TV Premium Unlocked Latest Version USA..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-xs mb-1 text-slate-700">
                  Hashtags (space or comma separated)
                </label>
                <input
                  value={(editingApp.hashtags || []).join(' ')}
                  onChange={(e) =>
                    setEditingApp({
                      ...editingApp,
                      hashtags: e.target.value.split(/[\s,]+/).filter(Boolean),
                    })
                  }
                  placeholder="#KukuTVModAPK #AndroidAPK #FreeDownload #USAAndroid"
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-xs mb-1 text-slate-700">
                  SEO Keywords (comma separated)
                </label>
                <input
                  value={(editingApp.seoKeywords || []).join(', ')}
                  onChange={(e) =>
                    setEditingApp({
                      ...editingApp,
                      seoKeywords: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  placeholder="kuku tv mod apk, download kuku tv android, kuku tv latest apk usa"
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Download Links</label>
              {(editingApp.downloadLinks || []).map((link, idx) => (
                <div key={link.id || idx} className="p-3 mb-2 rounded-xl border border-slate-200 space-y-2">
                  <input value={link.title || ''} onChange={(e) => {
                    const links = [...(editingApp.downloadLinks || [])];
                    links[idx] = { ...links[idx], title: e.target.value };
                    setEditingApp({ ...editingApp, downloadLinks: links });
                  }} className="w-full p-2 rounded-lg border border-slate-200 text-sm" placeholder="Link title" />
                  <input value={link.url || ''} onChange={(e) => {
                    const links = [...(editingApp.downloadLinks || [])];
                    links[idx] = { ...links[idx], url: e.target.value };
                    setEditingApp({ ...editingApp, downloadLinks: links });
                  }} className="w-full p-2 rounded-lg border border-slate-200 text-sm" placeholder="URL or /uploads/..." />
                  <div className="flex gap-2">
                    <input value={link.size || ''} onChange={(e) => {
                      const links = [...(editingApp.downloadLinks || [])];
                      links[idx] = { ...links[idx], size: e.target.value };
                      setEditingApp({ ...editingApp, downloadLinks: links });
                    }} className="flex-1 p-2 rounded-lg border border-slate-200 text-sm" placeholder="Size" />
                    <label className="px-3 py-2 bg-emerald-100 text-emerald-800 rounded-lg text-xs font-bold cursor-pointer">
                      {uploadingApkIndex === idx ? `${apkUploadProgress}%` : 'Upload APK (Max 3 GB)'}
                      <input type="file" accept=".apk,.xapk,.apks,.zip,.obb" className="hidden" disabled={uploadingApkIndex !== null} onChange={(e) => handleUploadApkFile(e, idx)} />
                    </label>
                  </div>
                  {uploadingApkIndex === idx && (
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-600 transition-all duration-200" style={{ width: `${apkUploadProgress}%` }} />
                    </div>
                  )}
                  {apkUploadStatus && (uploadingApkIndex === idx || uploadingApkIndex === null) && (
                    <p className="text-xs text-slate-600 font-medium">{apkUploadStatus}</p>
                  )}
                  {cloudSyncInfo && cloudSyncInfo.linkIndex === idx && cloudSyncInfo.status !== 'idle' && (
                    <div
                      className={`text-xs font-bold px-2.5 py-1.5 rounded-lg ${
                        cloudSyncInfo.status === 'synced'
                          ? 'bg-emerald-50 text-emerald-700'
                          : cloudSyncInfo.status === 'error'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-sky-50 text-sky-700'
                      }`}
                    >
                      {cloudSyncInfo.status === 'synced'
                        ? `✅ ${cloudSyncInfo.message || 'Saved permanently to Telegram Cloud'}`
                        : cloudSyncInfo.status === 'error'
                          ? `⚠️ ${cloudSyncInfo.message || 'Telegram Cloud sync skipped'}`
                          : `☁️ ${cloudSyncInfo.message || `Saving to Telegram Cloud (${cloudSyncInfo.percent}%)...`}`}
                    </div>
                  )}
                  <button type="button" onClick={() => {
                    const links = (editingApp.downloadLinks || []).filter((_, j) => j !== idx);
                    setEditingApp({ ...editingApp, downloadLinks: links });
                  }} className="text-xs font-bold text-rose-600 cursor-pointer">Remove link</button>
                </div>
              ))}
              <button type="button" onClick={() => {
                const links = [...(editingApp.downloadLinks || [])];
                links.push({
                  id: `dl_${Date.now()}`,
                  title: 'DOWNLOAD APK',
                  version: editingApp.version || 'v1.0.0',
                  type: 'Official',
                  tag: '',
                  size: editingApp.size || '',
                  url: '',
                });
                setEditingApp({ ...editingApp, downloadLinks: links });
              }} className="w-full py-2.5 rounded-xl border-2 border-dashed border-slate-300 text-sm font-bold text-slate-600 hover:border-emerald-400 hover:text-emerald-700 cursor-pointer">
                + Add Download Link
              </button>
            </div>

            {!isCreatingApp && editingApp.status === 'published' && (
              <label className="flex items-center gap-2 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postUpdateToChannel}
                  onChange={(e) => setPostUpdateToChannel(e.target.checked)}
                />
                Also post [UPDATE] card (Banner/Icon + Info + Link) to Telegram Channel
              </label>
            )}

            <button type="submit" disabled={appModalLoading || uploadingApkIndex !== null} className="w-full py-3.5 bg-emerald-600 disabled:opacity-60 text-white font-bold rounded-xl cursor-pointer">
              {appModalLoading ? 'Saving...' : uploadingApkIndex !== null ? `Uploading APK (${apkUploadProgress}%)...` : (isCreatingApp ? 'Create App' : 'Update App')}
            </button>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4">
            <p className="font-bold text-slate-900">Delete "{deleteTarget.title}"?</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-2 rounded-xl border border-slate-200 font-bold cursor-pointer">Cancel</button>
              <button onClick={executeDelete} disabled={deleteLoading} className="flex-1 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer">{deleteLoading ? '...' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-xs font-bold shadow-lg ${toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
};
