import React, { useState, useEffect } from 'react';
import {
  Shield,
  LayoutDashboard,
  Grid,
  FolderTree,
  Image as ImageIcon,
  Settings,
  History,
  Lock,
  LogOut,
  Plus,
  Trash2,
  Edit2,
  Search,
  Eye,
  EyeOff,
  Download,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Save,
  ChevronRight,
  ExternalLink,
  Sparkles,
  Upload,
  Link as LinkIcon,
  FileCode,
  FileCheck,
  Loader2,
  Share2,
  Copy,
  Bot,
  Send,
  Smartphone,
  MessageSquare,
  Check,
  DollarSign,
  Globe,
  Radio,
} from 'lucide-react';
import {
  AdminUser,
  DashboardStats,
  AppItem,
  Category,
  Banner,
  SiteSettings,
  ActivityLog,
  DownloadLink,
} from '../types.js';
import {
  adminLogin,
  adminGetMe,
  adminGetStats,
  adminGetApps,
  adminCreateApp,
  adminUpdateApp,
  adminDeleteApp,
  adminCreateCategory,
  adminUpdateCategory,
  adminDeleteCategory,
  fetchCategories,
  fetchBanners,
  adminCreateBanner,
  adminUpdateBanner,
  adminDeleteBanner,
  fetchSettings,
  adminUpdateSettings,
  adminUpdateProfile,
  adminUploadFile,
  adminGetTelegramBotStatus,
  adminRestartTelegramBot,
  TelegramBotStatus,
  API_BASE,
} from '../lib/api.js';

interface AdminViewProps {
  onNavigateHome: () => void;
  onSelectApp: (slug: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({ onNavigateHome, onSelectApp }) => {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'apps' | 'categories' | 'banners' | 'telegram-bot' | 'ads' | 'settings' | 'logs' | 'profile'>('dashboard');

  // Telegram Bot State
  const [botStatus, setBotStatus] = useState<TelegramBotStatus | null>(null);
  const [botLoading, setBotLoading] = useState(false);
  const [telegramTokenInput, setTelegramTokenInput] = useState('');
  const [botRestartMsg, setBotRestartMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Login form state
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('admin123456');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Data state
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [appsList, setAppsList] = useState<AppItem[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [bannersList, setBannersList] = useState<Banner[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(false);

  // App search & filter in table
  const [appSearch, setAppSearch] = useState('');
  const [appCategoryFilter, setAppCategoryFilter] = useState('all');

  // App Edit/Add modal state
  const [editingApp, setEditingApp] = useState<Partial<AppItem> | null>(null);
  const [isCreatingApp, setIsCreatingApp] = useState(false);
  const [appModalLoading, setAppModalLoading] = useState(false);

  // File Upload states
  const [uploadingApkIndex, setUploadingApkIndex] = useState<number | null>(null);
  const [apkUploadStatus, setApkUploadStatus] = useState('');
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  // Category Edit/Add modal state
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Banner Edit/Add modal state
  const [editingBanner, setEditingBanner] = useState<Partial<Banner> | null>(null);
  const [isCreatingBanner, setIsCreatingBanner] = useState(false);

  // Profile password state
  const [profileEmail, setProfileEmail] = useState('');
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // In-app Delete Target state & executor (replaces broken window.confirm in iframes)
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'app' | 'category' | 'banner';
    id: string;
    title: string;
  } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // In-app Toast message system (replaces blocked window.alert in iframes)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3500);
  };

  // Check existing session
  useEffect(() => {
    async function checkAuth() {
      const token = localStorage.getItem('liteapk_admin_token');
      if (!token) return;

      try {
        const user = await adminGetMe();
        setAdminUser(user);
        setProfileEmail(user.email);
        loadAdminData();
      } catch (err) {
        localStorage.removeItem('liteapk_admin_token');
        setAdminUser(null);
      }
    }
    checkAuth();
  }, []);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [statsData, appsData, catsData, bannersData, setsData] = await Promise.all([
        adminGetStats(),
        adminGetApps(),
        fetchCategories(),
        fetchBanners(),
        fetchSettings(),
      ]);
      setStats(statsData);
      setAppsList(appsData);
      setCategoriesList(catsData);
      setBannersList(bannersData);
      setSiteSettings(setsData);
      setTelegramTokenInput(setsData.telegramBotToken || '');
      setActivityLogs(statsData.recentLogs || []);

      adminGetTelegramBotStatus().then(setBotStatus).catch(() => {});
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTelegramBotSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteSettings) return;
    setBotLoading(true);
    setBotRestartMsg(null);
    try {
      const updated = await adminUpdateSettings({
        ...siteSettings,
        telegramBotToken: telegramTokenInput.trim(),
      });
      setSiteSettings(updated);
      showToast('Telegram Bot token saved successfully!');
      
      const status = await adminRestartTelegramBot();
      const newStatus = await adminGetTelegramBotStatus();
      setBotStatus(newStatus);
      setBotRestartMsg({
        type: newStatus.active ? 'success' : 'error',
        text: newStatus.active ? `Connected! Bot username: @${newStatus.username}` : (newStatus.message || 'Could not connect bot.'),
      });
    } catch (err: any) {
      setBotRestartMsg({ type: 'error', text: err.message || 'Failed to save bot settings' });
      showToast(err.message || 'Failed to save bot settings', 'error');
    } finally {
      setBotLoading(false);
    }
  };

  const handleTestTelegramBot = async () => {
    setBotLoading(true);
    try {
      const res = await adminRestartTelegramBot();
      const status = await adminGetTelegramBotStatus();
      setBotStatus(status);
      showToast(status.active ? `Bot Connected: @${status.username}` : (status.message || 'Failed to connect'), status.active ? 'success' : 'error');
    } catch (err: any) {
      showToast(err.message || 'Error testing bot', 'error');
    } finally {
      setBotLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await adminLogin(loginUsername.trim(), loginPassword.trim());
      setAdminUser(res.user);
      setProfileEmail(res.user.email);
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

  // App Actions
  const handleTogglePublish = async (app: AppItem) => {
    try {
      const newStatus = app.status === 'published' ? 'draft' : 'published';
      const updated = await adminUpdateApp(app.id, { status: newStatus });
      setAppsList((prev) => prev.map((a) => (a.id === app.id ? updated : a)));
      showToast(`App "${app.title}" is now ${newStatus}`);
    } catch (err: any) {
      showToast('Error updating status: ' + err.message, 'error');
    }
  };

  const handlePromptDeleteApp = (app: AppItem) => {
    setDeleteTarget({
      type: 'app',
      id: app.id,
      title: app.title,
    });
  };

  const handlePromptDeleteCategory = (cat: Category) => {
    setDeleteTarget({
      type: 'category',
      id: cat.id,
      title: cat.name,
    });
  };

  const handlePromptDeleteBanner = (banner: Banner) => {
    setDeleteTarget({
      type: 'banner',
      id: banner.id,
      title: banner.title,
    });
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      if (deleteTarget.type === 'app') {
        await adminDeleteApp(deleteTarget.id);
        setAppsList((prev) => prev.filter((a) => a.id !== deleteTarget.id));
        showToast(`App "${deleteTarget.title}" permanently deleted`, 'success');
        loadAdminData(); // Refresh counts and dashboard
      } else if (deleteTarget.type === 'category') {
        await adminDeleteCategory(deleteTarget.id);
        setCategoriesList((prev) => prev.filter((c) => c.id !== deleteTarget.id));
        showToast(`Category "${deleteTarget.title}" deleted`, 'success');
      } else if (deleteTarget.type === 'banner') {
        await adminDeleteBanner(deleteTarget.id);
        setBannersList((prev) => prev.filter((b) => b.id !== deleteTarget.id));
        showToast(`Banner "${deleteTarget.title}" deleted`, 'success');
      }
      setDeleteTarget(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete', 'error');
    } finally {
      setDeleteLoading(false);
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
      if (isCreatingApp) {
        const created = await adminCreateApp(editingApp);
        setAppsList((prev) => [created, ...prev]);
        showToast(`"${created.title}" created successfully!`, 'success');
      } else if (editingApp.id) {
        const updated = await adminUpdateApp(editingApp.id, editingApp);
        setAppsList((prev) => prev.map((a) => (a.id === editingApp.id ? updated : a)));
        showToast(`"${updated.title}" updated successfully!`, 'success');
      }
      setEditingApp(null);
      setIsCreatingApp(false);
      setApkUploadStatus('');
      loadAdminData(); // Refresh stats
    } catch (err: any) {
      showToast(err.message || 'Failed to save app', 'error');
    } finally {
      setAppModalLoading(false);
    }
  };

  // Upload Handlers for APK, Icons, Banners
  const handleUploadApkFile = async (e: React.ChangeEvent<HTMLInputElement>, linkIndex: number) => {
    const file = e.target.files?.[0];
    if (!file || !editingApp) return;

    setUploadingApkIndex(linkIndex);
    setApkUploadStatus(`Uploading ${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)...`);
    try {
      const res = await adminUploadFile(file);
      const currentLinks = [...(editingApp.downloadLinks || [])];
      if (currentLinks[linkIndex]) {
        currentLinks[linkIndex] = {
          ...currentLinks[linkIndex],
          url: res.url,
          size: res.size,
        };
      } else {
        currentLinks.push({
          id: `dl_${Date.now()}`,
          title: `DOWNLOAD APK ${editingApp.version || 'v1.0.0'} Final`,
          version: editingApp.version || 'v1.0.0',
          type: editingApp.isMod ? 'Mod' : 'Official',
          tag: 'RECOMMENDED',
          size: res.size,
          url: res.url,
        });
      }
      setEditingApp({
        ...editingApp,
        size: res.size,
        downloadLinks: currentLinks,
      });
      setApkUploadStatus(`✅ Uploaded: ${res.originalName} (${res.size})`);
      showToast(`Uploaded ${res.originalName} (${res.size})`, 'success');
    } catch (err: any) {
      showToast('Upload failed: ' + (err.message || 'Unknown error'), 'error');
      setApkUploadStatus('');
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
      showToast('App icon uploaded successfully!', 'success');
    } catch (err: any) {
      showToast('Icon upload failed: ' + err.message, 'error');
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
      showToast('App banner uploaded successfully!', 'success');
    } catch (err: any) {
      showToast('Banner upload failed: ' + err.message, 'error');
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleAddDownloadLink = () => {
    if (!editingApp) return;
    const currentLinks = editingApp.downloadLinks || [];
    const newLink: DownloadLink = {
      id: `dl_${Date.now()}`,
      title: `DOWNLOAD APK Server ${currentLinks.length + 1}`,
      version: editingApp.version || 'v1.0.0',
      type: editingApp.isMod ? 'Mod' : 'Official',
      tag: currentLinks.length === 0 ? 'RECOMMENDED' : 'FASTEST',
      size: editingApp.size || '50 MB',
      url: '',
    };
    setEditingApp({
      ...editingApp,
      downloadLinks: [...currentLinks, newLink],
    });
  };

  const handleRemoveDownloadLink = (index: number) => {
    if (!editingApp) return;
    const currentLinks = [...(editingApp.downloadLinks || [])];
    currentLinks.splice(index, 1);
    setEditingApp({
      ...editingApp,
      downloadLinks: currentLinks,
    });
  };

  const handleUpdateDownloadLink = (index: number, field: keyof DownloadLink, value: any) => {
    if (!editingApp) return;
    const currentLinks = [...(editingApp.downloadLinks || [])];
    if (currentLinks[index]) {
      currentLinks[index] = {
        ...currentLinks[index],
        [field]: value,
      };
      setEditingApp({
        ...editingApp,
        downloadLinks: currentLinks,
      });
    }
  };

  const handleCopyShareLink = (app: AppItem) => {
    const shareUrl = `${window.location.origin}/?app=${app.slug}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl)
        .then(() => {
          showToast(`Share link copied: ${app.title}`, 'success');
        })
        .catch(() => {
          showToast(`Link copied: ${shareUrl}`, 'success');
        });
    } else {
      showToast(`Link: ${shareUrl}`, 'success');
    }
  };

  const handleOpenCreateApp = () => {
    setApkUploadStatus('');
    setEditingApp({
      title: '',
      developer: '',
      category: categoriesList[0]?.name || 'Arcade',
      type: 'game',
      version: 'v1.0.0',
      size: '50 MB',
      minAndroid: 'Android 7.0+',
      status: 'published',
      rating: 4.8,
      totalRatings: 10,
      icon: '',
      banner: '',
      modFeatures: '',
      screenshots: [
        'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
      ],
      downloadLinks: [
        {
          id: `dl_${Date.now()}`,
          title: 'DOWNLOAD APK Final',
          version: 'v1.0.0',
          type: 'Official',
          tag: 'RECOMMENDED',
          size: '50 MB',
          url: '',
        },
      ],
      changelog: ['Initial verified release'],
      isEditorChoice: false,
      isMod: true,
      isOnline: true,
      isPaidFree: false,
      shortDescription: '',
      description: '',
    });
    setIsCreatingApp(true);
  };

  // Category Actions
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory?.name) return;
    try {
      if (isCreatingCategory) {
        const created = await adminCreateCategory(editingCategory);
        setCategoriesList((prev) => [...prev, created]);
        showToast(`Category "${created.name}" created!`, 'success');
      } else if (editingCategory.id) {
        const updated = await adminUpdateCategory(editingCategory.id, editingCategory);
        setCategoriesList((prev) => prev.map((c) => (c.id === editingCategory.id ? updated : c)));
        showToast(`Category "${updated.name}" updated!`, 'success');
      }
      setEditingCategory(null);
      setIsCreatingCategory(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to save category', 'error');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const cat = categoriesList.find((c) => c.id === id);
    if (cat) {
      handlePromptDeleteCategory(cat);
    }
  };

  // Banner Actions
  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBanner?.title) return;
    try {
      if (isCreatingBanner) {
        const created = await adminCreateBanner(editingBanner);
        setBannersList((prev) => [...prev, created]);
        showToast(`Banner "${created.title}" created!`, 'success');
      } else if (editingBanner.id) {
        const updated = await adminUpdateBanner(editingBanner.id, editingBanner);
        setBannersList((prev) => prev.map((b) => (b.id === editingBanner.id ? updated : b)));
        showToast(`Banner "${updated.title}" updated!`, 'success');
      }
      setEditingBanner(null);
      setIsCreatingBanner(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to save banner', 'error');
    }
  };

  const handleDeleteBanner = async (id: string) => {
    const banner = bannersList.find((b) => b.id === id);
    if (banner) {
      handlePromptDeleteBanner(banner);
    }
  };

  // Settings save
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteSettings) return;
    try {
      const updated = await adminUpdateSettings(siteSettings);
      setSiteSettings(updated);
      showToast('Site configuration updated successfully!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update settings', 'error');
    }
  };

  // Profile save
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    try {
      await adminUpdateProfile({
        email: profileEmail,
        currentPassword: currentPass,
        newPassword: newPass,
      });
      setProfileMsg({ type: 'success', text: 'Password & profile updated successfully!' });
      setCurrentPass('');
      setNewPass('');
    } catch (err: any) {
      setProfileMsg({ type: 'error', text: err.message || 'Failed to update password' });
    }
  };

  // Filtered Apps list for table
  const filteredApps = appsList.filter((app) => {
    const matchesSearch =
      !appSearch.trim() ||
      app.title.toLowerCase().includes(appSearch.toLowerCase()) ||
      app.developer.toLowerCase().includes(appSearch.toLowerCase());
    const matchesCategory =
      appCategoryFilter === 'all' ||
      app.category.toLowerCase() === appCategoryFilter.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  // ----------------------------------------------------
  // UN-AUTHENTICATED: LOGIN SCREEN
  // ----------------------------------------------------
  if (!adminUser) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 flex items-center justify-center text-white mx-auto shadow-md">
              <Shield className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Admin Portal
            </h1>
            <p className="text-xs text-slate-500">
              Sign in to manage apps, categories, banners, and store configuration.
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Username or Email
              </label>
              <input
                id="admin-login-username"
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold outline-hidden focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold outline-hidden focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  tabIndex={-1}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              id="admin-login-submit"
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-md transition-colors cursor-pointer"
            >
              {loginLoading ? 'Authenticating...' : 'Sign In as Administrator'}
            </button>
          </form>

          {/* Quick Demo Credentials Reminder with 1-Tap Auto-fill */}
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-emerald-800 dark:text-emerald-300">Admin Login Credentials:</span>
              <button
                type="button"
                onClick={() => {
                  setLoginUsername('admin');
                  setLoginPassword('admin123456');
                  setLoginError('');
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-xs cursor-pointer transition-colors"
              >
                ⚡ 1-Tap Auto Fill
              </button>
            </div>
            <div className="space-y-1 text-slate-600 dark:text-slate-300">
              <p>Username: <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">admin</span></p>
              <p>Password: <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">admin123456</span></p>
            </div>
          </div>

          <div className="text-center">
            <button
              onClick={onNavigateHome}
              className="text-xs font-semibold text-slate-400 hover:text-emerald-500 cursor-pointer"
            >
              ← Back to AshApk Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // AUTHENTICATED: DASHBOARD
  // ----------------------------------------------------
  return (
    <div className="space-y-6 pb-12">
      {/* Top Admin Header Bar */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600 flex items-center justify-center text-white font-bold shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              Control Panel
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Logged in as <span className="font-bold text-emerald-600">{adminUser.username}</span> ({adminUser.role})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onNavigateHome}
            className="px-3 py-2 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Storefront</span>
          </button>

          <button
            onClick={loadAdminData}
            className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            title="Refresh Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={handleLogout}
            className="px-3 py-2 text-xs font-bold rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none border-b border-slate-200 dark:border-slate-800">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'apps', label: `Apps (${appsList.length})`, icon: Grid },
          { id: 'categories', label: `Categories (${categoriesList.length})`, icon: FolderTree },
          { id: 'banners', label: `Banners (${bannersList.length})`, icon: ImageIcon },
          { id: 'telegram-bot', label: '🤖 Telegram Bot', icon: Bot },
          { id: 'ads', label: '💰 Ads (Adsterra)', icon: DollarSign },
          { id: 'settings', label: 'Site Settings', icon: Settings },
          { id: 'logs', label: 'Activity Logs', icon: History },
          { id: 'profile', label: 'Admin Profile', icon: Lock },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-2.5 text-xs font-bold rounded-xl flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------------- TAB: DASHBOARD ---------------- */}
      {activeTab === 'dashboard' && stats && (
        <div className="space-y-6">
          {/* Quick Stat Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Total Applications</span>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {stats.totalApps + stats.totalGames}
              </p>
              <div className="flex gap-2 text-[10px] text-slate-400 mt-1">
                <span>{stats.totalGames} Games</span>
                <span>•</span>
                <span>{stats.totalApps} Apps</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Total Downloads</span>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                {stats.totalDownloads.toLocaleString()}
              </p>
              <span className="text-[10px] text-slate-400 mt-1 block">Live package clicks</span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Catalogue Views</span>
              <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
                {(stats.totalViews / 1000000).toFixed(2)}M
              </p>
              <span className="text-[10px] text-slate-400 mt-1 block">Total page visits</span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-400 uppercase">Categories & Guides</span>
              <p className="text-2xl font-black text-amber-500 mt-1">
                {stats.totalCategories}
              </p>
              <span className="text-[10px] text-slate-400 mt-1 block">{stats.totalNews} guides published</span>
            </div>
          </div>

          {/* Quick Action Shortcuts */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleOpenCreateApp}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Application</span>
            </button>

            <button
              onClick={() => {
                setEditingCategory({ name: '', type: 'game', order: categoriesList.length + 1 });
                setIsCreatingCategory(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Category</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>Store Settings</span>
            </button>
          </div>

          {/* Recent Uploads Table */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">Recent Uploads</h3>
              <button
                onClick={() => setActiveTab('apps')}
                className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
              >
                View all apps →
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3.5">App / Package</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Version</th>
                    <th className="p-3.5">Downloads</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stats.recentUploads.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="p-3.5 flex items-center gap-3">
                        <img
                          src={app.icon}
                          alt={app.title}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-xl object-cover shrink-0"
                        />
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{app.title}</p>
                          <p className="text-[11px] text-slate-400">{app.developer}</p>
                        </div>
                      </td>
                      <td className="p-3.5 text-slate-600 dark:text-slate-300 font-medium">{app.category}</td>
                      <td className="p-3.5 font-mono text-slate-600 dark:text-slate-300">{app.version}</td>
                      <td className="p-3.5 font-bold text-emerald-600 dark:text-emerald-400">
                        {app.downloads.toLocaleString()}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            app.status === 'published'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => onSelectApp(app.slug)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                            title="Preview on site"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingApp(app);
                              setIsCreatingApp(false);
                            }}
                            className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handlePromptDeleteApp(app)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB: APPS MANAGEMENT ---------------- */}
      {activeTab === 'apps' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Search & Category Filter */}
            <div className="flex flex-1 items-center gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter by title or developer..."
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs outline-hidden focus:border-emerald-500"
                />
              </div>

              <select
                value={appCategoryFilter}
                onChange={(e) => setAppCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-hidden cursor-pointer"
              >
                <option value="all">All Categories</option>
                {categoriesList.map((c) => (
                  <option key={c.id} value={c.name.toLowerCase()}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleOpenCreateApp}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add New App</span>
            </button>
          </div>

          {/* Mobile Apps List (Cards for phone screens matching video UX) */}
          <div className="block md:hidden space-y-3">
            {filteredApps.map((app) => (
              <div
                key={app.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={app.icon}
                    alt={app.title}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-2xl object-cover border border-slate-100 dark:border-slate-800 shrink-0 shadow-xs"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{app.title}</h4>
                      {app.isMod && (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600">
                          MOD
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{app.developer}</p>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{app.category}</span>
                      <span>•</span>
                      <span className="font-mono">{app.version}</span>
                      <span>•</span>
                      <span>{app.size}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-500 font-bold text-xs">★ {app.rating}</span>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {app.downloads.toLocaleString()} dl
                    </span>
                    <button
                      onClick={() => handleTogglePublish(app)}
                      className={`ml-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                        app.status === 'published'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {app.status === 'published' ? 'Published' : 'Draft'}
                    </button>
                  </div>

                  {/* Touch-Friendly Action Buttons for Mobile */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleCopyShareLink(app)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer transition-colors"
                      title="Copy Share Link"
                      aria-label="Copy Share Link"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onSelectApp(app.slug)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer transition-colors"
                      title="View App"
                      aria-label="View App"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setApkUploadStatus('');
                        setEditingApp({
                          ...app,
                          downloadLinks: app.downloadLinks && app.downloadLinks.length > 0
                            ? app.downloadLinks
                            : [
                                {
                                  id: `dl_${Date.now()}`,
                                  title: `DOWNLOAD APK ${app.version || 'v1.0.0'}`,
                                  version: app.version || 'v1.0.0',
                                  type: app.isMod ? 'Mod' : 'Official',
                                  tag: 'RECOMMENDED',
                                  size: app.size || '50 MB',
                                  url: '',
                                },
                              ],
                        });
                        setIsCreatingApp(false);
                      }}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer transition-colors"
                      title="Edit App"
                      aria-label="Edit App"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handlePromptDeleteApp(app)}
                      className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer transition-colors"
                      title="Delete App"
                      aria-label="Delete App"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {filteredApps.length === 0 && (
              <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 text-slate-400">
                Koi application nahi mila.
              </div>
            )}
          </div>

          {/* Apps Table (Hidden on small mobile, visible on tablet & desktop) */}
          <div className="hidden md:block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-400 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3.5">App / Developer</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Version & Size</th>
                    <th className="p-3.5">Downloads</th>
                    <th className="p-3.5">Rating</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredApps.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="p-3.5 flex items-center gap-3">
                        <img
                          src={app.icon}
                          alt={app.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl object-cover shrink-0"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 dark:text-white">{app.title}</span>
                            {app.isMod && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-600">
                                MOD
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">{app.developer}</p>
                        </div>
                      </td>
                      <td className="p-3.5 text-slate-600 dark:text-slate-300 font-medium">
                        {app.category} ({app.type})
                      </td>
                      <td className="p-3.5 text-slate-600 dark:text-slate-300">
                        <span className="font-mono font-bold block">{app.version}</span>
                        <span className="text-[11px] text-slate-400">{app.size}</span>
                      </td>
                      <td className="p-3.5 font-bold text-emerald-600 dark:text-emerald-400">
                        {app.downloads.toLocaleString()}
                      </td>
                      <td className="p-3.5 text-amber-500 font-bold">★ {app.rating}</td>
                      <td className="p-3.5">
                        <button
                          onClick={() => handleTogglePublish(app)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                            app.status === 'published'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {app.status}
                        </button>
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleCopyShareLink(app)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                            title="Copy Share Link"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onSelectApp(app.slug)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                            title="View App Page"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setApkUploadStatus('');
                              setEditingApp({
                                ...app,
                                downloadLinks: app.downloadLinks && app.downloadLinks.length > 0
                                  ? app.downloadLinks
                                  : [
                                      {
                                        id: `dl_${Date.now()}`,
                                        title: `DOWNLOAD APK ${app.version || 'v1.0.0'}`,
                                        version: app.version || 'v1.0.0',
                                        type: app.isMod ? 'Mod' : 'Official',
                                        tag: 'RECOMMENDED',
                                        size: app.size || '50 MB',
                                        url: '',
                                      },
                                    ],
                              });
                              setIsCreatingApp(false);
                            }}
                            className="p-1.5 text-slate-400 hover:text-blue-600 cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handlePromptDeleteApp(app)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB: CATEGORIES ---------------- */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
              Taxonomy Categories ({categoriesList.length})
            </h3>
            <button
              onClick={() => {
                setEditingCategory({ name: '', type: 'game', icon: 'Folder', order: categoriesList.length + 1 });
                setIsCreatingCategory(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Category</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {categoriesList.map((cat) => (
              <div
                key={cat.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
              >
                <div>
                  <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100">{cat.name}</h4>
                  <p className="text-[11px] text-slate-400">
                    Slug: {cat.slug} • Type: <span className="font-semibold text-emerald-600 capitalize">{cat.type}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setEditingCategory(cat);
                      setIsCreatingCategory(false);
                    }}
                    className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------------- TAB: BANNERS ---------------- */}
      {activeTab === 'banners' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
              "Indispensable On Your Phone" Banners ({bannersList.length})
            </h3>
            <button
              onClick={() => {
                setEditingBanner({
                  title: '',
                  subtitle: '',
                  appSlug: '',
                  bgGradient: 'from-emerald-500/20 via-teal-500/10 to-green-500/20 border-emerald-500/30',
                  image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
                  badge: 'Featured',
                  active: true,
                  order: bannersList.length + 1,
                });
                setIsCreatingBanner(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Banner</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {bannersList.map((banner) => (
              <div
                key={banner.id}
                className={`p-4 rounded-2xl bg-gradient-to-br ${banner.bgGradient} border flex items-center justify-between gap-3`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={banner.image}
                    alt={banner.title}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover shadow-xs shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/80 text-emerald-700 dark:text-emerald-300">
                      {banner.badge}
                    </span>
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white mt-1 truncate">
                      {banner.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">{banner.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      setEditingBanner(banner);
                      setIsCreatingBanner(false);
                    }}
                    className="p-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteBanner(banner.id)}
                    className="p-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------------- TAB: TELEGRAM BOT AUTO-UPLOADER ---------------- */}
      {activeTab === 'telegram-bot' && (
        <div className="space-y-6 max-w-4xl">
          {/* Bot Live Status Header Card */}
          <div className="p-6 rounded-3xl bg-linear-to-br from-blue-600/10 via-indigo-600/5 to-cyan-500/10 border border-blue-500/20 shadow-xs">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shrink-0">
                  <Bot className="w-8 h-8" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">
                      Telegram Bot Auto APK Uploader
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider flex items-center gap-1 ${
                        botStatus?.active
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${botStatus?.active ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                      {botStatus?.active ? 'Connected & Active' : 'Setup Required'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    Send APK files to your Telegram Bot. The bot prompts you step-by-step with interactive buttons and publishes the app to the website automatically!
                  </p>
                </div>
              </div>

              {botStatus?.active && botStatus.username && (
                <a
                  href={`https://t.me/${botStatus.username}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-2 transition-colors shrink-0 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Open @{botStatus.username}</span>
                </a>
              )}
            </div>

            {botRestartMsg && (
              <div
                className={`mt-4 p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                  botRestartMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200 border border-emerald-500/20'
                    : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200 border border-rose-500/20'
                }`}
              >
                {botRestartMsg.type === 'success' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                <span>{botRestartMsg.text}</span>
              </div>
            )}
          </div>

          {/* Token Configuration Card */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">Bot Credentials & Connection</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">Enter your Bot Token generated from @BotFather on Telegram.</p>
              </div>
              <button
                type="button"
                onClick={handleTestTelegramBot}
                disabled={botLoading}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {botLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>Test & Reconnect</span>
              </button>
            </div>

            <form onSubmit={handleSaveTelegramBotSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Telegram Bot API Token <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="e.g. 7123456789:AAHq_Abc123xyz..."
                    value={telegramTokenInput}
                    onChange={(e) => setTelegramTokenInput(e.target.value)}
                    className="w-full font-mono p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Telegram par <strong>@BotFather</strong> ko <code>/newbot</code> command bhej kar apna token banayein.
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={botLoading}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black flex items-center gap-2 cursor-pointer transition-colors shadow-xs disabled:opacity-50"
                >
                  {botLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Save Token & Connect Bot</span>
                </button>
              </div>
            </form>
          </div>

          {/* Interactive Step-by-Step Guide Card */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs">
            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <span>📖 Bot se APK Kaise Upload Karein (Step-by-Step)</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5">
                <span className="font-bold text-blue-600 dark:text-blue-400">Step 1: APK Send Karein</span>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Apne Telegram Bot ko koi bhi <code>.apk</code> file document ke roop me bhej dijiye. Bot size aur file name khud detect kar lega.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5">
                <span className="font-bold text-blue-600 dark:text-blue-400">Step 2: App Details & Buttons</span>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Bot aapse Title, Developer Name, Type (<strong>Game</strong> / <strong>App</strong>), Category, Status, Version aur Min Android requirement pochega.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5">
                <span className="font-bold text-emerald-600 dark:text-emerald-400">Step 3: ⏭ Skip Command Support</span>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Agar kisi step ko fill nahi karna, toh screen par diye gaye <strong>[⏭ Skip]</strong> button ya <code>/skip</code> command se aage badh sakte hain.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5">
                <span className="font-bold text-emerald-600 dark:text-emerald-400">Step 4: [✅ YES] se Live Website Publish</span>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Aakhri me bot summary dikhayega. <strong>[✅ YES, Upload]</strong> dabate hi app website par live ho jayega aur direct download link generate ho jayegi!
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-200">Useful Bot Commands</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <code>/start</code> • <code>/skip</code> • <code>/cancel</code> • <code>/apps</code> • <code>/myid</code>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">
                Auto CDN Active
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB: SITE SETTINGS ---------------- */}
      {activeTab === 'settings' && siteSettings && (
        <form onSubmit={handleSaveSettings} className="max-w-2xl bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Storefront Configuration</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Brand Name</label>
              <input
                type="text"
                value={siteSettings.siteName}
                onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Logo Text</label>
              <input
                type="text"
                value={siteSettings.logoText}
                onChange={(e) => setSiteSettings({ ...siteSettings, logoText: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tagline</label>
            <input
              type="text"
              value={siteSettings.tagline}
              onChange={(e) => setSiteSettings({ ...siteSettings, tagline: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Meta Description</label>
            <textarea
              rows={2}
              value={siteSettings.description}
              onChange={(e) => setSiteSettings({ ...siteSettings, description: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Telegram Community URL</label>
              <input
                type="text"
                value={siteSettings.telegramUrl}
                onChange={(e) => setSiteSettings({ ...siteSettings, telegramUrl: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Contact Email</label>
              <input
                type="email"
                value={siteSettings.contactEmail}
                onChange={(e) => setSiteSettings({ ...siteSettings, contactEmail: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Download Countdown Timer (Seconds)
            </label>
            <input
              type="number"
              min={1}
              max={15}
              value={siteSettings.downloadTimerSeconds}
              onChange={(e) => setSiteSettings({ ...siteSettings, downloadTimerSeconds: Number(e.target.value) })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Global Notice Banner
            </label>
            <input
              type="text"
              value={siteSettings.noticeText}
              onChange={(e) => setSiteSettings({ ...siteSettings, noticeText: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
            <div className="flex items-center gap-2 mt-2">
              <input
                type="checkbox"
                id="show-notice-check"
                checked={siteSettings.showNotice}
                onChange={(e) => setSiteSettings({ ...siteSettings, showNotice: e.target.checked })}
                className="rounded text-emerald-600 cursor-pointer"
              />
              <label htmlFor="show-notice-check" className="text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                Show global safety notice on homepage
              </label>
            </div>
          </div>

          {/* Adsterra Ads quick section inside Site Settings */}
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="font-extrabold text-xs text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <span>💰</span> Adsterra & Monetization Ads Settings
              </span>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                Website par Adsterra popunders, banners, aur download timer ads manage karein.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('ads')}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shrink-0 cursor-pointer transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <span>Manage Ads Codes</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md cursor-pointer transition-colors"
          >
            Save Storefront Settings
          </button>
        </form>
      )}

      {/* ---------------- TAB: ADSTERRA & BANNER ADS ---------------- */}
      {activeTab === 'ads' && siteSettings && (
        <form onSubmit={handleSaveSettings} className="max-w-3xl bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                  💰
                </span>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Adsterra & Monetization Ads Settings
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Adsterra ya kisi bhi Ad Network ka code copy karke niche paste karein. Codes website par automatically live ho jayenge.
              </p>
            </div>

            {/* Master Toggle */}
            <div className="flex items-center gap-3 p-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={siteSettings.enableAds || false}
                  onChange={(e) => setSiteSettings({ ...siteSettings, enableAds: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
              <div className="text-right">
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                  {siteSettings.enableAds ? 'Ads Active' : 'Ads Paused'}
                </span>
                <span className="text-[10px] text-slate-400">
                  {siteSettings.enableAds ? 'Serving Live' : 'Not displaying'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Adsterra Help Guide */}
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 text-xs space-y-2 text-amber-900 dark:text-amber-200">
            <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>Adsterra Codes Kaise Lagayein:</span>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-amber-800/90 dark:text-amber-300/90">
              <li>Adsterra.com login karke <strong>Websites</strong> section me jayein.</li>
              <li>Apni website par click karke <strong>Add Unit</strong> se <strong>Popunder</strong>, <strong>Social Bar</strong> ya <strong>Banner (728x90, 300x250)</strong> choose karein.</li>
              <li>Unit approve hone ke baad <strong>Get Code</strong> dabayein aur pura code copy karein.</li>
              <li>Niche diye gaye sahi box me paste karke <strong>Save Ads Settings</strong> daba dein!</li>
            </ol>
          </div>

          {/* Placement 1: Popunder / Head code */}
          <div className="space-y-1.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>1. Global Popunder / Social Bar Script (Direct Head/Body Script)</span>
              </label>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-semibold">
                Highest CPM
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Adsterra Popunder, In-Page Push ya Social Bar ka script code yahan daalein. Ye website ke background me bina UI ko disturb kiye run hoga.
            </p>
            <textarea
              rows={3}
              value={siteSettings.adsterraPopunderCode || ''}
              onChange={(e) => setSiteSettings({ ...siteSettings, adsterraPopunderCode: e.target.value })}
              placeholder="<script type='text/javascript' src='//plxxxxxxxx.highperformanceformat.com/.../invoke.js'></script>"
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-hidden focus:border-emerald-500"
            />
          </div>

          {/* Placement 2: Header / Top Banner */}
          <div className="space-y-1.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>2. Top Header Banner Code (728x90, 468x60 ya 320x50 Mobile)</span>
              </label>
              <span className="text-[10px] text-slate-400 font-mono">Navbar ke theek niche</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Adsterra Banner Unit ka script/iframe code yahan paste karein. Ye website ke har page par upar header me show hoga.
            </p>
            <textarea
              rows={4}
              value={siteSettings.adsterraHeaderBannerCode || ''}
              onChange={(e) => setSiteSettings({ ...siteSettings, adsterraHeaderBannerCode: e.target.value })}
              placeholder="<script type='text/javascript'> atOptions = { 'key' : '...', 'format' : 'iframe', 'height' : 90, 'width' : 728, ... }; </script> <script src='//.../invoke.js'></script>"
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-hidden focus:border-emerald-500"
            />
          </div>

          {/* Placement 3: In-Content / Middle Banner */}
          <div className="space-y-1.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Grid className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>3. In-Content / Middle Banner Code (300x250 Medium Rectangle ya Native Banner)</span>
              </label>
              <span className="text-[10px] text-slate-400 font-mono">Home & Detail page par</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Homepage par sections ke beech me aur app detail page par content ke beech me display hoga.
            </p>
            <textarea
              rows={4}
              value={siteSettings.adsterraInContentBannerCode || ''}
              onChange={(e) => setSiteSettings({ ...siteSettings, adsterraInContentBannerCode: e.target.value })}
              placeholder="<script type='text/javascript'> atOptions = { 'key' : '...', 'format' : 'iframe', 'height' : 250, 'width' : 300, ... }; </script> <script src='//.../invoke.js'></script>"
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-hidden focus:border-emerald-500"
            />
          </div>

          {/* Placement 4: Download Page / Timer Countdown Banner */}
          <div className="space-y-1.5 p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>4. Download Page / Timer Countdown Ad Code (High CTR Area)</span>
              </label>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-600 text-white font-bold">
                Max Clicks
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Jab user kisi game ya app ko download karne ke liye click karega, countdown timer ke doran ye ad modal me sabse prominent jagah par dikhegi.
            </p>
            <textarea
              rows={4}
              value={siteSettings.adsterraDownloadBannerCode || ''}
              onChange={(e) => setSiteSettings({ ...siteSettings, adsterraDownloadBannerCode: e.target.value })}
              placeholder="<script type='text/javascript'> atOptions = { 'key' : '...', 'format' : 'iframe', 'height' : 250, 'width' : 300, ... }; </script> <script src='//.../invoke.js'></script>"
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-xs font-mono outline-hidden focus:border-emerald-500"
            />
          </div>

          {/* Placement 5: Footer / Bottom Banner */}
          <div className="space-y-1.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <LayoutDashboard className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                <span>5. Footer / Bottom Banner Code (728x90, 468x60 ya 320x50)</span>
              </label>
              <span className="text-[10px] text-slate-400 font-mono">Footer ke upar</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Website ke footer ke theek upar show hoga.
            </p>
            <textarea
              rows={4}
              value={siteSettings.adsterraFooterBannerCode || ''}
              onChange={(e) => setSiteSettings({ ...siteSettings, adsterraFooterBannerCode: e.target.value })}
              placeholder="<script type='text/javascript'> atOptions = { 'key' : '...', 'format' : 'iframe', 'height' : 90, 'width' : 728, ... }; </script> <script src='//.../invoke.js'></script>"
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-hidden focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs text-slate-400">
              * Note: Adsterra codes save karne ke baad direct live chalte hain.
            </span>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md cursor-pointer transition-colors flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Save Adsterra Ads Settings</span>
            </button>
          </div>
        </form>
      )}

      {/* ---------------- TAB: ACTIVITY LOGS ---------------- */}
      {activeTab === 'logs' && (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xs">
          <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
            System & Security Audit Trail
          </h3>
          <div className="space-y-2">
            {activityLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                      [{log.action}]
                    </span>
                    <span className="text-slate-800 dark:text-slate-200 font-medium">{log.details}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Admin: {log.adminUser}</span>
                </div>
                <span className="text-[11px] text-slate-400 font-mono shrink-0 ml-3">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------------- TAB: ADMIN PROFILE ---------------- */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-md bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Admin Security & Password</h3>

          {profileMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold ${
                profileMsg.type === 'success'
                  ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
              }`}
            >
              {profileMsg.text}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
            <input
              type="email"
              value={profileEmail}
              onChange={(e) => setProfileEmail(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Current Password</label>
            <input
              type="password"
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              placeholder="Required to change password"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">New Password</label>
            <input
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Min 6 characters"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md cursor-pointer transition-colors"
          >
            Update Profile
          </button>
        </form>
      )}

      {/* ---------------- MODAL: ADD / EDIT APP ---------------- */}
      {editingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm text-slate-900 dark:text-white">
                  {isCreatingApp ? 'Add New Application' : `Edit App: ${editingApp.title}`}
                </h3>
                {editingApp.slug && (
                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(editingApp as AppItem)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    title="Copy Public Share Link"
                  >
                    <Share2 className="w-3 h-3" />
                    <span>Copy Share Link</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditingApp(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveApp} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={editingApp.title || ''}
                    onChange={(e) => setEditingApp({ ...editingApp, title: e.target.value })}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Developer *</label>
                  <input
                    type="text"
                    required
                    value={editingApp.developer || ''}
                    onChange={(e) => setEditingApp({ ...editingApp, developer: e.target.value })}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                  <select
                    value={editingApp.category || 'Arcade'}
                    onChange={(e) => setEditingApp({ ...editingApp, category: e.target.value })}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {categoriesList.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Type</label>
                  <select
                    value={editingApp.type || 'game'}
                    onChange={(e) => setEditingApp({ ...editingApp, type: e.target.value as any })}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="game">Game</option>
                    <option value="app">App</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                  <select
                    value={editingApp.status || 'published'}
                    onChange={(e) => setEditingApp({ ...editingApp, status: e.target.value as any })}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Version</label>
                  <input
                    type="text"
                    value={editingApp.version || 'v1.0.0'}
                    onChange={(e) => setEditingApp({ ...editingApp, version: e.target.value })}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Size</label>
                  <input
                    type="text"
                    value={editingApp.size || '50 MB'}
                    onChange={(e) => setEditingApp({ ...editingApp, size: e.target.value })}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Min Android OS</label>
                  <input
                    type="text"
                    value={editingApp.minAndroid || 'Android 7.0+'}
                    onChange={(e) => setEditingApp({ ...editingApp, minAndroid: e.target.value })}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              {/* Icon & Banner with Direct File Upload & URL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">App Icon (आइकॉन)</label>
                    <label className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 cursor-pointer flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingIcon ? 'Uploading...' : 'Upload Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingIcon}
                        onChange={handleUploadIcon}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    {editingApp.icon ? (
                      <img
                        src={editingApp.icon}
                        alt="Icon preview"
                        className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                        <ImageIcon className="w-4 h-4" />
                      </div>
                    )}
                    <input
                      type="text"
                      value={editingApp.icon || ''}
                      onChange={(e) => setEditingApp({ ...editingApp, icon: e.target.value })}
                      placeholder="https://... or click Upload Image"
                      className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Banner Cover (बैनर)</label>
                    <label className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 cursor-pointer flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingBanner ? 'Uploading...' : 'Upload Banner'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingBanner}
                        onChange={handleUploadBanner}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    {editingApp.banner ? (
                      <img
                        src={editingApp.banner}
                        alt="Banner preview"
                        className="w-14 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                        <ImageIcon className="w-4 h-4" />
                      </div>
                    )}
                    <input
                      type="text"
                      value={editingApp.banner || ''}
                      onChange={(e) => setEditingApp({ ...editingApp, banner: e.target.value })}
                      placeholder="https://... or click Upload Banner"
                      className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* APK File & Download Links Section */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border-2 border-emerald-500/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        APK फ़ाइल अपलोड और डाउनलोड लिंक
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Phone/PC se direct APK फ़ाइल अपलोड करें या Google Drive/Mediafire का लिंक डालें
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddDownloadLink}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Server Link</span>
                  </button>
                </div>

                {apkUploadStatus && (
                  <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
                    {uploadingApkIndex !== null ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0 text-emerald-600" />
                    ) : (
                      <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
                    )}
                    <span>{apkUploadStatus}</span>
                  </div>
                )}

                {/* Download links list */}
                <div className="space-y-3">
                  {(editingApp.downloadLinks || []).map((link, idx) => (
                    <div
                      key={link.id || idx}
                      className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px]">
                            {idx + 1}
                          </span>
                          <span>Download Server ({link.type || 'Official'})</span>
                        </span>
                        {(editingApp.downloadLinks || []).length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDownloadLink(idx)}
                            className="text-rose-500 hover:text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      {/* Direct APK File Upload Box */}
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-emerald-400 dark:border-emerald-600/60 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="text-left w-full sm:w-auto">
                          <p className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <FileCode className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>फ़ोन या कंप्यूटर से APK फ़ाइल चुनें:</span>
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {link.url?.startsWith('/uploads/') ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-mono">
                                ✅ Uploaded: {link.url.split('/').pop()} ({link.size})
                              </span>
                            ) : (
                              'Direct APK, XAPK, ZIP फ़ाइल अपलोड करें (Max 300 MB)'
                            )}
                          </p>
                        </div>

                        <label className="w-full sm:w-auto shrink-0">
                          <div className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-colors">
                            {uploadingApkIndex === idx ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Uploading APK...</span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4" />
                                <span>{link.url?.startsWith('/uploads/') ? 'Replace APK File' : 'Upload APK File'}</span>
                              </>
                            )}
                          </div>
                          <input
                            type="file"
                            accept=".apk,.xapk,.zip,.apks"
                            disabled={uploadingApkIndex !== null}
                            onChange={(e) => handleUploadApkFile(e, idx)}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {/* Download Link URL (either uploaded path or external link) */}
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 text-[11px]">
                          Download URL (File path ya Google Drive / Mediafire Link) *
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            required
                            value={link.url || ''}
                            onChange={(e) => handleUpdateDownloadLink(idx, 'url', e.target.value)}
                            placeholder="e.g. /uploads/... or https://mediafire.com/... or https://drive.google.com/..."
                            className="w-full px-3 py-2 pr-20 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                          />
                          {link.url && (
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-emerald-600 font-bold hover:underline flex items-center gap-1"
                            >
                              <span>Test Link</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Link Details Row */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                        <div>
                          <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                            Button Label / Title
                          </label>
                          <input
                            type="text"
                            value={link.title || ''}
                            onChange={(e) => handleUpdateDownloadLink(idx, 'title', e.target.value)}
                            placeholder="e.g. DOWNLOAD APK Final"
                            className="w-full p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                            File Size
                          </label>
                          <input
                            type="text"
                            value={link.size || ''}
                            onChange={(e) => handleUpdateDownloadLink(idx, 'size', e.target.value)}
                            placeholder="e.g. 50 MB"
                            className="w-full p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                            Tag / Badge
                          </label>
                          <select
                            value={link.tag || 'RECOMMENDED'}
                            onChange={(e) => handleUpdateDownloadLink(idx, 'tag', e.target.value)}
                            className="w-full p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                          >
                            <option value="RECOMMENDED">RECOMMENDED</option>
                            <option value="FASTEST">FASTEST</option>
                            <option value="MIRROR">MIRROR</option>
                            <option value="OBB">OBB DATA</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}

                  {(editingApp.downloadLinks || []).length === 0 && (
                    <div className="text-center py-4 text-slate-400">
                      <p>Koi download link nahi hai.</p>
                      <button
                        type="button"
                        onClick={handleAddDownloadLink}
                        className="mt-2 text-xs font-bold text-emerald-600 hover:underline"
                      >
                        + Add Download Link
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">MOD Features Description</label>
                <input
                  type="text"
                  value={editingApp.modFeatures || ''}
                  onChange={(e) => setEditingApp({ ...editingApp, modFeatures: e.target.value })}
                  placeholder="e.g. Mega Menu, God Mode, Unlocked All Skins"
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-4 py-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingApp.isMod || false}
                    onChange={(e) => setEditingApp({ ...editingApp, isMod: e.target.checked })}
                    className="rounded text-emerald-600"
                  />
                  <span>Is MOD APK</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingApp.isEditorChoice || false}
                    onChange={(e) => setEditingApp({ ...editingApp, isEditorChoice: e.target.checked })}
                    className="rounded text-emerald-600"
                  />
                  <span>Editor's Choice</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingApp.isOnline !== false}
                    onChange={(e) => setEditingApp({ ...editingApp, isOnline: e.target.checked })}
                    className="rounded text-emerald-600"
                  />
                  <span>Online Game</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingApp.isPaidFree || false}
                    onChange={(e) => setEditingApp({ ...editingApp, isPaidFree: e.target.checked })}
                    className="rounded text-emerald-600"
                  />
                  <span>Paid for you (Unlocked)</span>
                </label>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Short Description</label>
                <textarea
                  rows={2}
                  value={editingApp.shortDescription || ''}
                  onChange={(e) => setEditingApp({ ...editingApp, shortDescription: e.target.value })}
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Full Description</label>
                <textarea
                  rows={4}
                  value={editingApp.description || ''}
                  onChange={(e) => setEditingApp({ ...editingApp, description: e.target.value })}
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingApp(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={appModalLoading}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black"
                >
                  {appModalLoading ? 'Saving...' : 'Save App'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- MODAL: ADD / EDIT CATEGORY ---------------- */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {isCreatingCategory ? 'New Category' : 'Edit Category'}
            </h3>
            <form onSubmit={handleSaveCategory} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={editingCategory.name || ''}
                  onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Type</label>
                <select
                  value={editingCategory.type || 'game'}
                  onChange={(e) => setEditingCategory({ ...editingCategory, type: e.target.value as any })}
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="game">Game</option>
                  <option value="app">App</option>
                  <option value="both">Both</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- MODAL: ADD / EDIT BANNER ---------------- */}
      {editingBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {isCreatingBanner ? 'New Featured Banner' : 'Edit Banner'}
            </h3>
            <form onSubmit={handleSaveBanner} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={editingBanner.title || ''}
                  onChange={(e) => setEditingBanner({ ...editingBanner, title: e.target.value })}
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Subtitle</label>
                <input
                  type="text"
                  value={editingBanner.subtitle || ''}
                  onChange={(e) => setEditingBanner({ ...editingBanner, subtitle: e.target.value })}
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Target App Slug</label>
                <input
                  type="text"
                  value={editingBanner.appSlug || ''}
                  onChange={(e) => setEditingBanner({ ...editingBanner, appSlug: e.target.value })}
                  placeholder="e.g. minecraft-pocket-edition"
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Badge Text</label>
                <input
                  type="text"
                  value={editingBanner.badge || 'Official Client'}
                  onChange={(e) => setEditingBanner({ ...editingBanner, badge: e.target.value })}
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Image URL</label>
                <input
                  type="text"
                  value={editingBanner.image || ''}
                  onChange={(e) => setEditingBanner({ ...editingBanner, image: e.target.value })}
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBanner(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ---------------- IN-APP DELETE CONFIRMATION MODAL ---------------- */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center shadow-inner">
              <Trash2 className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Delete {deleteTarget.type === 'app' ? 'Application' : deleteTarget.type === 'category' ? 'Category' : 'Banner'}?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Are you sure you want to permanently delete <strong className="text-slate-800 dark:text-slate-200">"{deleteTarget.title}"</strong>?
                This action cannot be undone.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteLoading}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDelete}
                disabled={deleteLoading}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/30 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {deleteLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Delete Now</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- FLOATING TOAST NOTIFICATION ---------------- */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl shadow-2xl border flex items-center gap-2.5 text-xs font-bold transition-all animate-in fade-in slide-in-from-top-4 duration-200 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100">
          {toast.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};
