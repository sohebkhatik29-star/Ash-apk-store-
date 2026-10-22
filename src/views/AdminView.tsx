import React, { useState, useEffect } from 'react';
import {
  Shield, LayoutDashboard, Grid, Settings, LogOut, Plus, Trash2, Edit2,
  Eye, EyeOff, Loader2, Bot, Menu, X, Home,
} from 'lucide-react';
import { AdminUser, DashboardStats, AppItem, Category, SiteSettings, DownloadLink } from '../types.js';
import {
  adminLogin, adminGetMe, adminGetStats, adminGetApps, adminCreateApp, adminUpdateApp,
  adminDeleteApp, fetchCategories, fetchSettings, adminUpdateSettings,
  adminUploadFile, adminGetTelegramBotStatus, adminRestartTelegramBot, TelegramBotStatus,
} from '../lib/api.js';

interface AdminViewProps {
  onNavigateHome: () => void;
  onSelectApp: (slug: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({ onNavigateHome, onSelectApp }) => {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'apps' | 'telegram-bot' | 'settings'>('dashboard');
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
  const [apkUploadStatus, setApkUploadStatus] = useState('');
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [botStatus, setBotStatus] = useState<TelegramBotStatus | null>(null);
  const [telegramTokenInput, setTelegramTokenInput] = useState('');
  const [botLoading, setBotLoading] = useState(false);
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
      adminGetTelegramBotStatus().then(setBotStatus).catch(() => {});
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
    });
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
      const payload = { ...editingApp, screenshots: cleanSs, downloads: Number(editingApp.downloads) || 0, views: Number(editingApp.views) || 0 };
      if (isCreatingApp) {
        const created = await adminCreateApp(payload);
        setAppsList((prev) => [created, ...prev]);
        showToast(`"${created.title}" created!`);
      } else if (editingApp.id) {
        const updated = await adminUpdateApp(editingApp.id, payload);
        setAppsList((prev) => prev.map((a) => (a.id === editingApp.id ? updated : a)));
        showToast(`"${updated.title}" updated!`);
      }
      setEditingApp(null);
      setIsCreatingApp(false);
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
    setApkUploadStatus(`Uploading ${file.name}...`);
    try {
      const res = await adminUploadFile(file);
      const currentLinks = [...(editingApp.downloadLinks || [])];
      if (currentLinks[linkIndex]) {
        currentLinks[linkIndex] = { ...currentLinks[linkIndex], url: res.url, size: res.size };
      }
      setEditingApp({ ...editingApp, size: res.size, downloadLinks: currentLinks });
      setApkUploadStatus(`Uploaded: ${res.originalName} (${res.size})`);
      showToast(`Uploaded ${res.originalName}`);
    } catch (err: any) {
      showToast('Upload failed: ' + (err.message || ''), 'error');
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
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm"><div className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Published</div><div className="text-2xl font-black text-slate-900 mt-1">{stats.publishedApps ?? appsList.filter(a => a.status === 'published').length}</div></div>
            </div>
            <button onClick={() => switchTab('apps')} className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-bold text-sm cursor-pointer">Manage Apps →</button>
          </div>
        )}

        {activeTab === 'apps' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black text-slate-900">Apps ({appsList.length})</h2>
              <button onClick={handleOpenCreateApp} className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer"><Plus className="w-4 h-4" /> Add App</button>
            </div>
            <input value={appSearch} onChange={(e) => setAppSearch(e.target.value)} placeholder="Search apps..." className="w-full p-3 rounded-xl border border-slate-200 text-sm bg-white" />
            <div className="space-y-2">
              {filteredApps.length === 0 && (
                <div className="p-8 text-center text-slate-400 text-sm bg-white rounded-2xl border border-slate-200">No apps yet. Tap <strong>Add App</strong> or use Telegram bot.</div>
              )}
              {filteredApps.map((app) => (
                <div key={app.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900 truncate">{app.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{app.version} · {app.developer}</div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{(app.downloads || 0).toLocaleString()} dl</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${app.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{app.status}</span>
                        {app.isMod && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">MOD</span>}
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => { setIsCreatingApp(false); setEditingApp({ ...app }); }} className="p-2.5 text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"><Edit2 className="w-4 h-4" /></button>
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
            <div className={`p-4 rounded-2xl text-sm font-bold ${botStatus?.active ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
              {botStatus?.active ? `Connected: @${botStatus.username}` : (botStatus?.message || 'Not connected')}
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Bot Token</label>
              <input value={telegramTokenInput} onChange={(e) => setTelegramTokenInput(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 font-mono text-xs bg-white" placeholder="123456:ABC..." />
            </div>
            <button disabled={botLoading} onClick={async () => {
              if (!siteSettings) return;
              setBotLoading(true);
              try {
                await adminUpdateSettings({ ...siteSettings, telegramBotToken: telegramTokenInput.trim() });
                await adminRestartTelegramBot();
                const s = await adminGetTelegramBotStatus();
                setBotStatus(s);
                showToast(s.active ? 'Bot connected!' : 'Could not connect', s.active ? 'success' : 'error');
              } catch (err: any) {
                showToast(err.message || 'Error', 'error');
              } finally {
                setBotLoading(false);
              }
            }} className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer">
              {botLoading ? 'Connecting...' : 'Save & Connect'}
            </button>
            <p className="text-xs text-slate-500 leading-relaxed">≤20MB files save on server. Larger APKs: paste MediaFire / GoFile direct link when bot asks.</p>
          </div>
        )}

        {activeTab === 'settings' && siteSettings && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-slate-900">Settings</h2>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Site Name</label>
              <input value={siteSettings.siteName || ''} onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 bg-white" />
            </div>
            <button onClick={async () => {
              try {
                const u = await adminUpdateSettings(siteSettings);
                setSiteSettings(u);
                showToast('Settings saved');
              } catch (err: any) {
                showToast(err.message || 'Error', 'error');
              }
            }} className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer">Save Settings</button>
          </div>
        )}
      </main>

      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 flex">
        {navItems.map(({ id, label, Icon }) => (
          <button key={id} onClick={() => switchTab(id)} className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 cursor-pointer ${activeTab === id ? 'text-emerald-600' : 'text-slate-400'}`}>
            <Icon className="w-5 h-5" /><span className="text-[10px] font-bold">{label}</span>
          </button>
        ))}
      </nav>

      {editingApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-start justify-center sm:p-4 overflow-y-auto">
          <form onSubmit={handleSaveApp} className="w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 my-0 sm:my-8 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center sticky top-0 bg-white pb-2 z-10">
              <h3 className="text-lg font-black text-slate-900">{isCreatingApp ? 'Add New App' : 'Edit App'}</h3>
              <button type="button" onClick={() => { setEditingApp(null); setIsCreatingApp(false); }} className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl cursor-pointer text-xl leading-none">✕</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Title *</label>
                <input required value={editingApp.title || ''} onChange={(e) => setEditingApp({ ...editingApp, title: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Developer *</label>
                <input required value={editingApp.developer || ''} onChange={(e) => setEditingApp({ ...editingApp, developer: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Version</label>
                <input value={editingApp.version || ''} onChange={(e) => setEditingApp({ ...editingApp, version: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Size</label>
                <input value={editingApp.size || ''} onChange={(e) => setEditingApp({ ...editingApp, size: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" placeholder="e.g. 85 MB" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Category</label>
                <select value={editingApp.category || ''} onChange={(e) => setEditingApp({ ...editingApp, category: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm bg-white">
                  {categoriesList.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  {categoriesList.length === 0 && <option value="Arcade">Arcade</option>}
                </select>
              </div>
              <div>
                <label className="block font-bold text-sm mb-1 text-slate-700">Min Android</label>
                <input value={editingApp.minAndroid || ''} onChange={(e) => setEditingApp({ ...editingApp, minAndroid: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="text-xs font-extrabold text-emerald-800 uppercase tracking-wide">Manual Stats (website pe dikhega)</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-sm mb-1 text-slate-700">Downloads Count</label>
                  <input type="number" min={0} value={editingApp.downloads ?? 0} onChange={(e) => setEditingApp({ ...editingApp, downloads: Math.max(0, parseInt(e.target.value, 10) || 0) })} className="w-full p-3 rounded-xl border border-slate-200 font-mono text-sm bg-white" />
                  <div className="flex flex-wrap gap-1 mt-2">
                    {[1000, 5000, 10000, 50000, 100000, 500000, 1000000].map((n) => (
                      <button key={n} type="button" onClick={() => setEditingApp({ ...editingApp, downloads: n })} className="px-2 py-1 text-[10px] font-bold rounded-lg bg-white border border-emerald-200 text-emerald-700 cursor-pointer">{n >= 1000000 ? '1M' : n >= 1000 ? `${n / 1000}K` : n}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-sm mb-1 text-slate-700">Views</label>
                  <input type="number" min={0} value={editingApp.views ?? 0} onChange={(e) => setEditingApp({ ...editingApp, views: Math.max(0, parseInt(e.target.value, 10) || 0) })} className="w-full p-3 rounded-xl border border-slate-200 font-mono text-sm bg-white" />
                </div>
                <div>
                  <label className="block font-bold text-sm mb-1 text-slate-700">Rating (0–5)</label>
                  <input type="number" min={0} max={5} step={0.1} value={editingApp.rating ?? 4.5} onChange={(e) => setEditingApp({ ...editingApp, rating: Math.min(5, Math.max(0, parseFloat(e.target.value) || 0)) })} className="w-full p-3 rounded-xl border border-slate-200 font-mono text-sm bg-white" />
                </div>
              </div>
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Icon</label>
              <div className="flex gap-2">
                <input value={editingApp.icon || ''} onChange={(e) => setEditingApp({ ...editingApp, icon: e.target.value })} className="flex-1 p-3 rounded-xl border border-slate-200 text-sm" placeholder="https://... or upload" />
                <label className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer flex items-center ${uploadingIcon ? 'bg-slate-200 text-slate-500' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                  {uploadingIcon ? '...' : 'Gallery'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleUploadIcon} disabled={uploadingIcon} />
                </label>
              </div>
              {editingApp.icon ? <img src={editingApp.icon} alt="" className="mt-2 w-14 h-14 rounded-xl object-cover border border-slate-200" referrerPolicy="no-referrer" /> : null}
            </div>
            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Banner</label>
              <div className="flex gap-2">
                <input value={editingApp.banner || ''} onChange={(e) => setEditingApp({ ...editingApp, banner: e.target.value })} className="flex-1 p-3 rounded-xl border border-slate-200 text-sm" placeholder="https://... or upload" />
                <label className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer flex items-center ${uploadingBanner ? 'bg-slate-200 text-slate-500' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                  {uploadingBanner ? '...' : 'Gallery'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleUploadBanner} disabled={uploadingBanner} />
                </label>
              </div>
              {editingApp.banner ? <img src={editingApp.banner} alt="" className="mt-2 w-full h-20 rounded-xl object-cover border border-slate-200" referrerPolicy="no-referrer" /> : null}
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">MOD Features</label>
              <input value={editingApp.modFeatures || ''} onChange={(e) => setEditingApp({ ...editingApp, modFeatures: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" placeholder="Unlimited coins, God mode..." />
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={!!editingApp.isMod} onChange={(e) => setEditingApp({ ...editingApp, isMod: e.target.checked })} className="rounded text-emerald-600" />Is MOD</label>
              <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={!!editingApp.isEditorChoice} onChange={(e) => setEditingApp({ ...editingApp, isEditorChoice: e.target.checked })} className="rounded text-emerald-600" />Editor Choice</label>
              <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={editingApp.status === 'published'} onChange={(e) => setEditingApp({ ...editingApp, status: e.target.checked ? 'published' : 'draft' })} className="rounded text-emerald-600" />Published</label>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="font-bold text-sm text-slate-700">Screenshots (optional)</label>
                <div className="flex gap-2">
                  <label className={`text-xs font-bold cursor-pointer px-2 py-1 rounded-lg ${uploadingScreenshot ? 'text-slate-400' : 'text-emerald-600 bg-emerald-50 border border-emerald-200'}`}>
                    {uploadingScreenshot ? 'Uploading...' : 'Gallery'}
                    <input type="file" accept="image/*" className="hidden" onChange={handleUploadScreenshot} disabled={uploadingScreenshot} />
                  </label>
                  <button type="button" onClick={() => setEditingApp({ ...editingApp, screenshots: [...(editingApp.screenshots || []), ''] })} className="text-xs font-bold text-emerald-600 cursor-pointer px-2 py-1">+ URL</button>
                </div>
              </div>
              <p className="text-[10px] text-slate-500">Gallery se photo choose karo ya URL paste karo. Khali = site pe gallery nahi</p>
              {(editingApp.screenshots || []).map((url, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  {url && (url.startsWith('http') || url.startsWith('/')) ? (
                    <img src={url} alt="" className="w-12 h-16 rounded-lg object-cover border border-slate-200 shrink-0" referrerPolicy="no-referrer" />
                  ) : null}
                  <input type="url" value={url} onChange={(e) => { const list = [...(editingApp.screenshots || [])]; list[idx] = e.target.value; setEditingApp({ ...editingApp, screenshots: list }); }} placeholder="https://... image URL" className="flex-1 p-2 rounded-xl border border-slate-200 text-xs bg-white" />
                  <button type="button" onClick={() => setEditingApp({ ...editingApp, screenshots: (editingApp.screenshots || []).filter((_, i) => i !== idx) })} className="px-3 text-xs font-bold text-rose-600 cursor-pointer">✕</button>
                </div>
              ))}
              {(editingApp.screenshots || []).length === 0 && (
                <p className="text-xs text-slate-400 italic">No screenshots — gallery hidden on site</p>
              )}
            </div>

            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Short Description</label>
              <textarea rows={2} value={editingApp.shortDescription || ''} onChange={(e) => setEditingApp({ ...editingApp, shortDescription: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
            </div>
            <div>
              <label className="block font-bold text-sm mb-1 text-slate-700">Full Description</label>
              <textarea rows={3} value={editingApp.description || ''} onChange={(e) => setEditingApp({ ...editingApp, description: e.target.value })} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-bold text-sm text-slate-700">Download Links</label>
                <button type="button" onClick={() => {
                  const links = editingApp.downloadLinks || [];
                  setEditingApp({ ...editingApp, downloadLinks: [...links, { id: `dl_${Date.now()}`, title: `DOWNLOAD APK Server ${links.length + 1}`, version: editingApp.version || 'v1.0.0', type: editingApp.isMod ? 'Mod' : 'Official', tag: 'FASTEST', size: editingApp.size || '50 MB', url: '' }] });
                }} className="text-xs font-bold text-emerald-600 cursor-pointer">+ Add Link</button>
              </div>
              {(editingApp.downloadLinks || []).map((link, idx) => (
                <div key={link.id || idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <input value={link.title} onChange={(e) => { const links = [...(editingApp.downloadLinks || [])]; links[idx] = { ...links[idx], title: e.target.value }; setEditingApp({ ...editingApp, downloadLinks: links }); }} placeholder="Link title" className="w-full p-2 rounded-lg border border-slate-200 text-xs bg-white" />
                  <input value={link.url} onChange={(e) => { const links = [...(editingApp.downloadLinks || [])]; links[idx] = { ...links[idx], url: e.target.value }; setEditingApp({ ...editingApp, downloadLinks: links }); }} placeholder="https://... or /uploads/..." className="w-full p-2 rounded-lg border border-slate-200 text-xs bg-white font-mono" />
                  <div className="flex gap-2 items-center">
                    <label className="text-xs font-bold text-emerald-600 cursor-pointer">{uploadingApkIndex === idx ? 'Uploading...' : 'Upload APK'}<input type="file" accept=".apk,.xapk,.apks" className="hidden" onChange={(e) => handleUploadApkFile(e, idx)} disabled={uploadingApkIndex !== null} /></label>
                    <button type="button" onClick={() => setEditingApp({ ...editingApp, downloadLinks: (editingApp.downloadLinks || []).filter((_, i) => i !== idx) })} className="text-xs font-bold text-rose-600 cursor-pointer ml-auto">Remove</button>
                  </div>
                </div>
              ))}
              {apkUploadStatus && <p className="text-xs text-emerald-600 font-bold">{apkUploadStatus}</p>}
            </div>

            <div className="flex gap-2 pt-2 sticky bottom-0 bg-white pb-2">
              <button type="button" onClick={() => { setEditingApp(null); setIsCreatingApp(false); }} className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-sm cursor-pointer">Cancel</button>
              <button type="submit" disabled={appModalLoading} className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm cursor-pointer flex items-center justify-center gap-2">
                {appModalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {appModalLoading ? 'Saving...' : 'Save App'}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-slate-900">Delete app?</h3>
            <p className="text-sm text-slate-600">"{deleteTarget.title}" permanently delete ho jayega.</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-sm cursor-pointer">Cancel</button>
              <button onClick={executeDelete} disabled={deleteLoading} className="flex-1 py-3 rounded-xl bg-rose-600 text-white font-bold text-sm cursor-pointer">{deleteLoading ? '...' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-sm font-bold shadow-lg ${toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
};
