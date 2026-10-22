import React, { useState, useEffect } from 'react';
import {
  Shield, LayoutDashboard, Grid, Settings, LogOut, Plus, Trash2, Edit2,
  Search, Eye, EyeOff, Download, Loader2, Save, Bot, CheckCircle, XCircle,
} from 'lucide-react';
import { AdminUser, DashboardStats, AppItem, Category, Banner, SiteSettings, DownloadLink } from '../types.js';
import {
  adminLogin, adminGetMe, adminGetStats, adminGetApps, adminCreateApp, adminUpdateApp,
  adminDeleteApp, fetchCategories, fetchBanners, fetchSettings, adminUpdateSettings,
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
  const [botStatus, setBotStatus] = useState<TelegramBotStatus | null>(null);
  const [telegramTokenInput, setTelegramTokenInput] = useState('');
  const [botLoading, setBotLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; title: string } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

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

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="w-56 bg-white border-r border-slate-200 p-4 flex flex-col gap-1 shrink-0">
        <div className="font-black text-emerald-600 mb-4 flex items-center gap-2"><Shield className="w-5 h-5" /> Admin</div>
        {([
          ['dashboard', 'Dashboard', LayoutDashboard],
          ['apps', 'Apps', Grid],
          ['telegram-bot', 'Telegram Bot', Bot],
          ['settings', 'Settings', Settings],
        ] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setActiveTab(id)} className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold cursor-pointer ${activeTab === id ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Icon className="w-4 h-4" />{label}
          </button>
        ))}
        <div className="mt-auto pt-4 space-y-1">
          <button onClick={onNavigateHome} className="w-full text-left px-3 py-2 text-sm text-slate-500 cursor-pointer">View Site</button>
          <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-rose-600 cursor-pointer"><LogOut className="w-4 h-4" />Logout</button>
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-auto">
        {loading && <div className="text-slate-400 text-sm mb-4">Loading...</div>}

        {activeTab === 'dashboard' && stats && (
          <div className="space-y-4">
            <h2 className="text-xl font-black">Dashboard</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl bg-white border border-slate-200"><div className="text-xs text-slate-400 font-bold">APPS</div><div className="text-2xl font-black">{stats.totalApps}</div></div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200"><div className="text-xs text-slate-400 font-bold">DOWNLOADS</div><div className="text-2xl font-black">{(stats.totalDownloads || 0).toLocaleString()}</div></div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200"><div className="text-xs text-slate-400 font-bold">VIEWS</div><div className="text-2xl font-black">{(stats.totalViews || 0).toLocaleString()}</div></div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200"><div className="text-xs text-slate-400 font-bold">PUBLISHED</div><div className="text-2xl font-black">{stats.publishedApps ?? appsList.filter(a => a.status === 'published').length}</div></div>
            </div>
          </div>
        )}

        {activeTab === 'apps' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black">Apps ({appsList.length})</h2>
              <button onClick={handleOpenCreateApp} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer"><Plus className="w-4 h-4" /> Add App</button>
            </div>
            <input value={appSearch} onChange={(e) => setAppSearch(e.target.value)} placeholder="Search apps..." className="w-full max-w-xs p-2 rounded-xl border border-slate-200 text-sm" />
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-bold text-slate-500"><tr>
                  <th className="p-3">App</th><th className="p-3">Downloads</th><th className="p-3">Status</th><th className="p-3">Actions</th>
                </tr></thead>
                <tbody>
                  {filteredApps.map((app) => (
                    <tr key={app.id} className="border-t border-slate-100">
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{app.title}</div>
                        <div className="text-xs text-slate-400">{app.version} · {app.developer}</div>
                      </td>
                      <td className="p-3 font-mono">{(app.downloads || 0).toLocaleString()}</td>
                      <td className="p-3"><span className={`text-xs font-bold px-2 py-0.5 rounded-full ${app.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{app.status}</span></td>
                      <td className="p-3 flex gap-1">
                        <button onClick={() => { setIsCreatingApp(false); setEditingApp({ ...app }); }} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"><Edit2 className="w-4 h-4" /></button>
                        <button onClick={() => setDeleteTarget({ type: 'app', id: app.id, title: app.title })} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'telegram-bot' && (
          <div className="space-y-4 max-w-lg">
            <h2 className="text-xl font-black">Telegram Bot</h2>
            <div className={`p-3 rounded-xl text-sm font-bold ${botStatus?.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
              {botStatus?.active ? `Connected: @${botStatus.username}` : (botStatus?.message || 'Not connected')}
            </div>
            <label className="block text-sm font-bold">Bot Token</label>
            <input value={telegramTokenInput} onChange={(e) => setTelegramTokenInput(e.target.value)} className="w-full p-2 rounded-xl border border-slate-200 font-mono text-xs" placeholder="123456:ABC..." />
            <div className="flex gap-2">
              <button
                disabled={botLoading}
                onClick={async () => {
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
                }}
                className="px-4 py-2 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer"
              >
                {botLoading ? '...' : 'Save & Connect'}
              </button>
            </div>
            <p className="text-xs text-slate-500">Bot: ≤20MB files save on server. Larger APKs need MediaFire/GoFile direct link.</p>
          </div>
        )}

        {activeTab === 'settings' && siteSettings && (
          <div className="space-y-4 max-w-lg">
            <h2 className="text-xl font-black">Settings</h2>
            <label className="block text-sm font-bold">Site Name</label>
            <input value={siteSettings.siteName || ''} onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" />
            <button
              onClick={async () => {
                try {
                  const u = await adminUpdateSettings(siteSettings);
                  setSiteSettings(u);
                  showToast('Settings saved');
                } catch (err: any) {
                  showToast(err.message || 'Error', 'error');
                }
              }}
              className="px-4 py-2 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        )}
      </main>

      {editingApp && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveApp} className="w-full max-w-2xl bg-white rounded-3xl p-6 my-8 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-black">{isCreatingApp ? 'Add New App' : 'Edit App'}</h3>
              <button type="button" onClick={() => { setEditingApp(null); setIsCreatingApp(false); }} className="text-slate-400 cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-sm mb-1">Title *</label>
                <input required value={editingApp.title || ''} onChange={(e) => setEditingApp({ ...editingApp, title: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1">Developer *</label>
                <input required value={editingApp.developer || ''} onChange={(e) => setEditingApp({ ...editingApp, developer: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1">Version</label>
                <input value={editingApp.version || ''} onChange={(e) => setEditingApp({ ...editingApp, version: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1">Category</label>
                <select value={editingApp.category || ''} onChange={(e) => setEditingApp({ ...editingApp, category: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200">
                  {categoriesList.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  {categoriesList.length === 0 && <option value="Arcade">Arcade</option>}
                </select>
              </div>
              <div>
                <label className="block font-bold text-sm mb-1">Size</label>
                <input value={editingApp.size || ''} onChange={(e) => setEditingApp({ ...editingApp, size: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1">Min Android</label>
                <input value={editingApp.minAndroid || ''} onChange={(e) => setEditingApp({ ...editingApp, minAndroid: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div>
                <label className="block font-bold text-sm mb-1">Downloads Count</label>
                <input type="number" min={0} value={editingApp.downloads ?? 0} onChange={(e) => setEditingApp({ ...editingApp, downloads: Math.max(0, parseInt(e.target.value, 10) || 0) })} className="w-full p-2 rounded-xl border border-slate-200 font-mono bg-white" placeholder="e.g. 15000" />
                <p className="text-[10px] text-slate-500 mt-1">Website pe dikhne wala number</p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[1000, 5000, 10000, 50000, 100000, 500000, 1000000].map((n) => (
                    <button key={n} type="button" onClick={() => setEditingApp({ ...editingApp, downloads: n })} className="px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-white border border-emerald-200 text-emerald-700 cursor-pointer">
                      {n >= 1000000 ? `${n / 1000000}M` : `${n / 1000}K`}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-bold text-sm mb-1">Views</label>
                <input type="number" min={0} value={editingApp.views ?? 0} onChange={(e) => setEditingApp({ ...editingApp, views: Math.max(0, parseInt(e.target.value, 10) || 0) })} className="w-full p-2 rounded-xl border border-slate-200 font-mono bg-white" />
              </div>
              <div>
                <label className="block font-bold text-sm mb-1">Rating (0-5)</label>
                <input type="number" min={0} max={5} step={0.1} value={editingApp.rating ?? 4.5} onChange={(e) => setEditingApp({ ...editingApp, rating: Math.min(5, Math.max(0, parseFloat(e.target.value) || 0)) })} className="w-full p-2 rounded-xl border border-slate-200 font-mono bg-white" />
              </div>
            </div>

            <div>
              <label className="block font-bold text-sm mb-1">Icon URL</label>
              <input value={editingApp.icon || ''} onChange={(e) => setEditingApp({ ...editingApp, icon: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200 text-xs" placeholder="https://..." />
            </div>
            <div>
              <label className="block font-bold text-sm mb-1">Banner URL</label>
              <input value={editingApp.banner || ''} onChange={(e) => setEditingApp({ ...editingApp, banner: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200 text-xs" placeholder="https://..." />
            </div>

            <div className="space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between">
                <label className="font-bold text-sm">Screenshots (optional)</label>
                <button type="button" onClick={() => setEditingApp({ ...editingApp, screenshots: [...(editingApp.screenshots || []), ''] })} className="text-xs font-bold text-emerald-600 cursor-pointer">+ Add URL</button>
              </div>
              <p className="text-[10px] text-slate-500">Khali chhodo = website pe koi screenshot nahi. Sirf real image URL add karo.</p>
              {(editingApp.screenshots || []).map((url, idx) => (
                <div key={idx} className="flex gap-2">
                  <input type="url" value={url} onChange={(e) => { const list = [...(editingApp.screenshots || [])]; list[idx] = e.target.value; setEditingApp({ ...editingApp, screenshots: list }); }} placeholder="https://... image" className="flex-1 p-2 rounded-xl border border-slate-200 text-xs" />
                  <button type="button" onClick={() => setEditingApp({ ...editingApp, screenshots: (editingApp.screenshots || []).filter((_, i) => i !== idx) })} className="px-2 text-xs font-bold text-rose-600 cursor-pointer">Remove</button>
                </div>
              ))}
              {(editingApp.screenshots || []).length === 0 && <p className="text-xs text-slate-400 italic">No screenshots — gallery hidden</p>}
            </div>

            <div>
              <label className="block font-bold text-sm mb-1">Short Description</label>
              <textarea rows={2} value={editingApp.shortDescription || ''} onChange={(e) => setEditingApp({ ...editingApp, shortDescription: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label className="block font-bold text-sm mb-1">Full Description</label>
              <textarea rows={4} value={editingApp.description || ''} onChange={(e) => setEditingApp({ ...editingApp, description: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label className="block font-bold text-sm mb-1">MOD Features</label>
              <input value={editingApp.modFeatures || ''} onChange={(e) => setEditingApp({ ...editingApp, modFeatures: e.target.value })} className="w-full p-2 rounded-xl border border-slate-200" placeholder="Unlimited money, God mode..." />
            </div>

            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={!!editingApp.isMod} onChange={(e) => setEditingApp({ ...editingApp, isMod: e.target.checked })} /> Is MOD</label>
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={!!editingApp.isEditorChoice} onChange={(e) => setEditingApp({ ...editingApp, isEditorChoice: e.target.checked })} /> Editor Choice</label>
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={editingApp.status === 'published'} onChange={(e) => setEditingApp({ ...editingApp, status: e.target.checked ? 'published' : 'draft' })} /> Published</label>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-sm">Download Links</label>
              {(editingApp.downloadLinks || []).map((link, idx) => (
                <div key={link.id || idx} className="p-3 rounded-xl border border-slate-200 space-y-2">
                  <input value={link.title} onChange={(e) => { const links = [...(editingApp.downloadLinks || [])]; links[idx] = { ...links[idx], title: e.target.value }; setEditingApp({ ...editingApp, downloadLinks: links }); }} className="w-full p-2 rounded-lg border border-slate-200 text-xs" placeholder="Link title" />
                  <input value={link.url} onChange={(e) => { const links = [...(editingApp.downloadLinks || [])]; links[idx] = { ...links[idx], url: e.target.value }; setEditingApp({ ...editingApp, downloadLinks: links }); }} className="w-full p-2 rounded-lg border border-slate-200 text-xs font-mono" placeholder="https://... or /uploads/..." />
                  <div className="flex gap-2 items-center">
                    <label className="text-xs font-bold text-emerald-600 cursor-pointer">
                      Upload APK
                      <input type="file" accept=".apk,.xapk,.apks" className="hidden" onChange={(e) => handleUploadApkFile(e, idx)} />
                    </label>
                    {uploadingApkIndex === idx && <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />}
                  </div>
                </div>
              ))}
              {apkUploadStatus && <p className="text-xs text-emerald-600">{apkUploadStatus}</p>}
              <button type="button" onClick={() => {
                const links = editingApp.downloadLinks || [];
                setEditingApp({
                  ...editingApp,
                  downloadLinks: [...links, { id: `dl_${Date.now()}`, title: `DOWNLOAD APK Server ${links.length + 1}`, version: editingApp.version || 'v1.0.0', type: editingApp.isMod ? 'Mod' : 'Official', tag: 'FASTEST', size: editingApp.size || '50 MB', url: '' }],
                });
              }} className="text-xs font-bold text-emerald-600 cursor-pointer">+ Add download link</button>
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" disabled={appModalLoading} className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl cursor-pointer flex items-center justify-center gap-2">
                {appModalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {isCreatingApp ? 'Create App' : 'Save Changes'}
              </button>
              <button type="button" onClick={() => { setEditingApp(null); setIsCreatingApp(false); }} className="px-4 py-3 border border-slate-200 rounded-xl font-bold text-sm cursor-pointer">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4">
            <p className="font-bold">Delete "{deleteTarget.title}"?</p>
            <div className="flex gap-2">
              <button onClick={executeDelete} disabled={deleteLoading} className="flex-1 py-2 bg-rose-600 text-white font-bold rounded-xl cursor-pointer">{deleteLoading ? '...' : 'Delete'}</button>
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-2 border border-slate-200 rounded-xl font-bold cursor-pointer">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-sm font-bold shadow-lg ${toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
};
