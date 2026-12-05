import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  LayoutGrid,
  Inbox,
  LogOut,
  PackagePlus,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { useRouter } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { applySeoMeta } from '../lib/seo';
import {
  checkStarterSeedStatus,
  createAppListing,
  deleteAppListing,
  deleteCategoryById,
  deleteContactMessage,
  fetchAllAppsAdmin,
  fetchCategories,
  fetchContactMessagesAdmin,
  initializeStarterCatalogAdmin,
  isValidSlugFormat,
  saveCategory,
  slugify,
  updateAppListing,
  updateContactMessageStatus,
  uploadFileAsAdmin,
} from '../lib/db';
import {
  AppListing,
  AppListingInput,
  Category,
  ContactMessage,
  DownloadType,
  PublicationStatus,
  VerificationStatus,
} from '../types/marketplace';
import { AppIcon, VerificationLabel } from '../components/AppMedia';
import { AppDetailsView } from './AppDetailsPage';

type AdminTab = 'overview' | 'apps' | 'categories' | 'messages';

function emptyAppForm(defaultCategory: string): AppListingInput {
  return {
    name: '',
    slug: '',
    shortDescription: '',
    description: '',
    iconUrl: '',
    screenshotUrls: [],
    version: '1.0.0',
    fileSize: '',
    category: defaultCategory || 'Tools',
    developer: '',
    downloadUrl: '',
    downloadType: 'apk_storage',
    rating: 4.5,
    androidCompatibility: 'Android 8.0+',
    releaseDate: new Date().toISOString().slice(0, 10),
    privacyPolicyUrl: '',
    publicationStatus: 'draft',
    verificationStatus: 'pending_review',
    isFeatured: false,
    isTrending: false,
    sha256Checksum: '',
    permissionConfirmed: false,
  };
}

export function AdminDashboardPage() {
  const { user, authReady, isAdmin, logoutAdmin, refreshCatalog } = useStore();
  const { navigate } = useRouter();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [adminApps, setAdminApps] = useState<AppListing[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(true);
  const [seedCompleted, setSeedCompleted] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // App Editor State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [formState, setFormState] = useState<AppListingInput>(() => emptyAppForm('Tools'));
  const [screenshotInputUrl, setScreenshotInputUrl] = useState('');
  const [uploadingField, setUploadingField] = useState<'icon' | 'screenshot' | 'apk' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    percent: number;
    loadedMB: string;
    totalMB: string;
  } | null>(null);
  const [copiedApkUrl, setCopiedApkUrl] = useState(false);
  const [savingApp, setSavingApp] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Preview & Delete Confirm Modals
  const [previewApp, setPreviewApp] = useState<AppListing | null>(null);
  const [deleteTargetApp, setDeleteTargetApp] = useState<AppListing | null>(null);
  const [deletingApp, setDeletingApp] = useState(false);

  // Category Form State
  const [catEditingId, setCatEditingId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catDescription, setCatDescription] = useState('');
  const [catSortOrder, setCatSortOrder] = useState(10);
  const [savingCategory, setSavingCategory] = useState(false);
  const [deleteTargetCategory, setDeleteTargetCategory] = useState<Category | null>(null);

  // Filter Apps Table
  const [appFilterStatus, setAppFilterStatus] = useState<'all' | PublicationStatus>('all');
  const [appSearch, setAppSearch] = useState('');

  useEffect(() => {
    applySeoMeta({
      title: 'Admin Dashboard | ASH STORE',
      description: 'ASH STORE protected administration panel.',
      path: '/admin',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    if (authReady && (!user || !isAdmin)) {
      navigate('/admin/login', { replace: true });
    }
  }, [authReady, user, isAdmin, navigate]);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdmin(true);
    try {
      const [allApps, cats, inbox, seeded] = await Promise.all([
        fetchAllAppsAdmin(),
        fetchCategories(),
        fetchContactMessagesAdmin(),
        checkStarterSeedStatus(),
      ]);
      setAdminApps(allApps);
      setAdminCategories(cats);
      setMessages(inbox);
      setSeedCompleted(seeded);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load admin records.',
      });
    } finally {
      setLoadingAdmin(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAdminData();
    }
  }, [authReady, isAdmin, loadAdminData]);

  const stats = useMemo(() => {
    const totalApps = adminApps.length;
    const publishedApps = adminApps.filter((a) => a.publicationStatus === 'published').length;
    const verifiedApps = adminApps.filter((a) => a.verificationStatus === 'verified').length;
    const pendingApps = adminApps.filter((a) => a.verificationStatus === 'pending_review').length;
    const totalDownloads = adminApps.reduce((sum, a) => sum + a.downloadCount, 0);
    const unreadMessages = messages.filter((m) => m.status === 'unread').length;
    return { totalApps, publishedApps, verifiedApps, pendingApps, totalDownloads, unreadMessages };
  }, [adminApps, messages]);

  const filteredAdminApps = useMemo(() => {
    return adminApps.filter((app) => {
      if (appFilterStatus !== 'all' && app.publicationStatus !== appFilterStatus) return false;
      if (appSearch.trim()) {
        const q = appSearch.toLowerCase();
        return (
          app.name.toLowerCase().includes(q) ||
          app.slug.toLowerCase().includes(q) ||
          app.developer.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [adminApps, appFilterStatus, appSearch]);

  const handleInitializeStarterCatalog = async () => {
    setSeeding(true);
    setBannerMessage(null);
    try {
      const res = await initializeStarterCatalogAdmin();
      setBannerMessage({
        type: 'success',
        text: `Starter catalog initialized (${res.categoriesAdded} categories, ${res.appsAdded} apps added including Story TV).`,
      });
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to initialize starter catalog.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const openCreateModal = () => {
    setEditingSlug(null);
    setFormError(null);
    setFormState(emptyAppForm(adminCategories[0]?.name || 'Entertainment'));
    setEditorOpen(true);
  };

  const openEditModal = (app: AppListing) => {
    setEditingSlug(app.slug);
    setFormError(null);
    setFormState({
      name: app.name,
      slug: app.slug,
      shortDescription: app.shortDescription,
      description: app.description,
      iconUrl: app.iconUrl,
      screenshotUrls: [...app.screenshotUrls],
      version: app.version,
      fileSize: app.fileSize,
      category: app.category,
      developer: app.developer,
      downloadUrl: app.downloadUrl,
      downloadType: app.downloadType,
      downloadCount: app.downloadCount,
      rating: app.rating,
      androidCompatibility: app.androidCompatibility,
      releaseDate: app.releaseDate,
      privacyPolicyUrl: app.privacyPolicyUrl,
      publicationStatus: app.publicationStatus,
      verificationStatus: app.verificationStatus,
      isFeatured: app.isFeatured,
      isTrending: app.isTrending,
      sha256Checksum: app.sha256Checksum,
      permissionConfirmed: app.permissionConfirmed,
    });
    setEditorOpen(true);
  };

  const handleUploadAsset = async (
    files: FileList | null,
    uploadType: 'icon' | 'screenshot' | 'apk'
  ) => {
    if (!files || files.length === 0) return;
    setFormError(null);
    setUploadingField(uploadType);

    try {
      if (uploadType === 'screenshot') {
        const uploadedUrls: string[] = [];
        for (const file of Array.from(files)) {
          if (formState.screenshotUrls.length + uploadedUrls.length >= 8) break;
          const result = await uploadFileAsAdmin(file, 'screenshot');
          uploadedUrls.push(result.url);
        }
        setFormState((prev) => ({
          ...prev,
          screenshotUrls: [...prev.screenshotUrls, ...uploadedUrls].slice(0, 8),
        }));
      } else if (uploadType === 'icon') {
        const result = await uploadFileAsAdmin(files[0], 'icon');
        setFormState((prev) => ({ ...prev, iconUrl: result.url }));
      } else if (uploadType === 'apk') {
        const formatProgressSize = (bytes: number) =>
          bytes >= 1024 * 1024 * 1024
            ? `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
            : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
        const result = await uploadFileAsAdmin(files[0], 'apk', (percent, loadedBytes, totalBytes) => {
          setUploadProgress({
            percent,
            loadedMB: formatProgressSize(loadedBytes),
            totalMB: formatProgressSize(totalBytes),
          });
        });
        setFormState((prev) => ({
          ...prev,
          downloadType: 'apk_storage',
          downloadUrl: result.url,
          fileSize: result.sizeFormatted,
          sha256Checksum: result.sha256Checksum,
        }));
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploadingField(null);
      setUploadProgress(null);
    }
  };

  const buildPreviewFromForm = (): AppListing => {
    const cleanSlug = editingSlug || slugify(formState.slug || formState.name) || 'preview-app';
    return {
      appId: cleanSlug,
      slug: cleanSlug,
      name: formState.name || 'Untitled Application',
      shortDescription: formState.shortDescription || 'Short description preview.',
      description: formState.description || 'Full application description preview.',
      iconUrl: formState.iconUrl,
      screenshotUrls: formState.screenshotUrls,
      version: formState.version || '1.0.0',
      fileSize: formState.fileSize || 'Pending',
      category: formState.category || 'Other',
      developer: formState.developer || 'Developer Name',
      downloadUrl: formState.downloadUrl,
      downloadType: formState.downloadType,
      downloadCount: formState.downloadCount || 0,
      rating: formState.rating || 4.5,
      androidCompatibility: formState.androidCompatibility || 'Android 8.0+',
      releaseDate: formState.releaseDate,
      privacyPolicyUrl: formState.privacyPolicyUrl,
      publicationStatus: formState.publicationStatus,
      verificationStatus: formState.verificationStatus,
      isFeatured: formState.isFeatured,
      isTrending: formState.isTrending,
      sha256Checksum: formState.sha256Checksum,
      permissionConfirmed: formState.permissionConfirmed,
      createdBy: user?.uid || 'admin',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const targetSlug = editingSlug || slugify(formState.slug || formState.name);
    if (!isValidSlugFormat(targetSlug)) {
      setFormError('Slug must be 2–100 lowercase letters, numbers, or hyphens (e.g. story-tv).');
      return;
    }
    if (formState.name.trim().length < 2) {
      setFormError('App name must be at least 2 characters.');
      return;
    }
    if (formState.shortDescription.trim().length < 10) {
      setFormError('Short description must be at least 10 characters.');
      return;
    }
    if (formState.description.trim().length < 20) {
      setFormError('Full description must be at least 20 characters.');
      return;
    }
    if (!formState.iconUrl.trim()) {
      setFormError('Please upload an app icon or provide a valid icon URL.');
      return;
    }
    if (!formState.fileSize.trim()) {
      setFormError('Please enter application file size (e.g. 24.5 MB).');
      return;
    }
    if (!formState.developer.trim()) {
      setFormError('Developer name is required.');
      return;
    }
    if (!formState.permissionConfirmed) {
      setFormError(
        'Legal confirmation required: check the permission box to confirm authorized distribution.'
      );
      return;
    }

    setSavingApp(true);
    try {
      if (editingSlug) {
        await updateAppListing(editingSlug, formState);
        setBannerMessage({ type: 'success', text: `Updated "${formState.name}" successfully.` });
      } else {
        await createAppListing({ ...formState, slug: targetSlug });
        setBannerMessage({ type: 'success', text: `Created "${formState.name}" (/apps/${targetSlug}).` });
      }
      setEditorOpen(false);
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save application.');
    } finally {
      setSavingApp(false);
    }
  };

  const handleQuickToggle = async (
    app: AppListing,
    patch: Partial<Pick<AppListingInput, 'isFeatured' | 'isTrending' | 'publicationStatus' | 'verificationStatus'>>
  ) => {
    try {
      await updateAppListing(app.slug, patch);
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update application flag.',
      });
    }
  };

  const handleConfirmDeleteApp = async () => {
    if (!deleteTargetApp) return;
    setDeletingApp(true);
    try {
      await deleteAppListing(deleteTargetApp.slug);
      setBannerMessage({
        type: 'success',
        text: `Deleted "${deleteTargetApp.name}" permanently.`,
      });
      setDeleteTargetApp(null);
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete application.',
      });
    } finally {
      setDeletingApp(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (catName.trim().length < 2) return;
    setSavingCategory(true);
    try {
      await saveCategory({
        id: catEditingId || undefined,
        name: catName,
        description: catDescription,
        sortOrder: catSortOrder,
      });
      setBannerMessage({
        type: 'success',
        text: catEditingId ? `Updated category "${catName}".` : `Created category "${catName}".`,
      });
      setCatEditingId(null);
      setCatName('');
      setCatDescription('');
      setCatSortOrder(adminCategories.length + 1);
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save category.',
      });
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteTargetCategory) return;
    try {
      await deleteCategoryById(deleteTargetCategory.id);
      setDeleteTargetCategory(null);
      setBannerMessage({ type: 'success', text: 'Category removed.' });
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete category.',
      });
    }
  };

  if (!authReady || !user || !isAdmin) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-slate-500">
        Verifying administrator session...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Top Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-teal-700">Protected Console · {user.email}</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
            ASH STORE Administration
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Application
          </button>
          <button
            type="button"
            onClick={async () => {
              await logoutAdmin();
              navigate('/admin/login');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Starter Seed Banner */}
      {!loadingAdmin && (!seedCompleted || adminApps.length === 0) && (
        <div className="bg-teal-50 border border-teal-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-teal-950">
              Initialize Starter Catalog
            </h2>
            <p className="text-sm text-teal-900">
              Populate Firestore with the 11 Android categories and 6 verified starter listings
              (including Story TV, Pulse Notes, LensCraft Studio, and VLC).
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleInitializeStarterCatalog}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 shrink-0 cursor-pointer"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Initializing...' : 'Load Starter Catalog'}
          </button>
        </div>
      )}

      {bannerMessage && (
        <div
          className={`rounded-xl p-4 text-sm flex items-center justify-between gap-3 border ${
            bannerMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="p-1 hover:opacity-70 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl overflow-x-auto">
        {(
          [
            { id: 'overview', label: 'Overview & Stats', icon: BarChart3 },
            { id: 'apps', label: `Applications (${stats.totalApps})`, icon: PackagePlus },
            { id: 'categories', label: `Categories (${adminCategories.length})`, icon: LayoutGrid },
            { id: 'messages', label: `Inbox (${stats.unreadMessages})`, icon: Inbox },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-medium text-slate-500">Total Apps</p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats.totalApps}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {stats.publishedApps} published · {stats.totalApps - stats.publishedApps} unpublished
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-medium text-slate-500">Total Downloads</p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats.totalDownloads.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">Verified click tracking</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-medium text-slate-500">Verified Listings</p>
              <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">
                {stats.verifiedApps}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {stats.pendingApps} pending review
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-medium text-slate-500">Unread Inquiries</p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats.unreadMessages}
              </p>
              <p className="mt-1 text-xs text-slate-500">From Contact Us page</p>
            </div>
          </div>

          {/* Download Breakdown Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Download Statistics by Application
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('apps')}
                className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
              >
                Manage All Apps
              </button>
            </div>
            {adminApps.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No applications recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-6 font-medium">Application</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium">Verification</th>
                      <th className="py-3 px-6 font-medium text-right">Downloads</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...adminApps]
                      .sort((a, b) => b.downloadCount - a.downloadCount)
                      .map((app) => (
                        <tr key={app.slug} className="hover:bg-slate-50/60">
                          <td className="py-3 px-6 font-medium text-slate-900">{app.name}</td>
                          <td className="py-3 px-4 text-slate-600">{app.category}</td>
                          <td className="py-3 px-4 text-slate-600 capitalize">
                            {app.publicationStatus}
                          </td>
                          <td className="py-3 px-4">
                            <VerificationLabel status={app.verificationStatus} />
                          </td>
                          <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-900">
                            {app.downloadCount.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Free-Tier Storage & Bandwidth Limits Disclosure */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              Free-Tier Storage &amp; Bandwidth Limits
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Free hosting and database plans carry finite daily quotas — unlimited free storage is
              never guaranteed. Keep your store lean and fast:
            </p>
            <ul className="text-xs sm:text-sm text-slate-600 space-y-1.5 list-disc pl-5">
              <li>
                <strong>Firestore Enterprise Free Tier:</strong> 50,000 read units and 40,000 write
                units per day (resets midnight Pacific), 1 MiB max per document.
              </li>
              <li>
                <strong>APK &amp; Media Storage:</strong> Uploaded icons/screenshots are capped at
                10 MB and APK packages at 3 GB via 8 MB chunked streaming uploads. Note that free
                container hosts (like Render Free Tier) reset local disk files when sleeping or
                redeploying; for permanent storage without container resets, link official GitHub
                Releases via <em>Official External Link</em>.
              </li>
              <li>
                <strong>Cloudflare Pages Free Tier:</strong> Unlimited static bandwidth for the web
                interface, 500 builds/month, and 25 MB max per static asset file.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* APPS MANAGER TAB */}
      {activeTab === 'apps' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <input
              type="search"
              value={appSearch}
              onChange={(e) => setAppSearch(e.target.value)}
              placeholder="Filter apps by name, slug, or developer..."
              className="w-full sm:max-w-sm px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
            />
            <div className="flex items-center gap-2">
              {(['all', 'published', 'draft', 'archived'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setAppFilterStatus(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    appFilterStatus === status
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {filteredAdminApps.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No applications match this filter. Click &ldquo;Add Application&rdquo; to create one.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-medium">App</th>
                      <th className="py-3 px-3 font-medium">Version / Size</th>
                      <th className="py-3 px-3 font-medium">Publication</th>
                      <th className="py-3 px-3 font-medium">Verification</th>
                      <th className="py-3 px-3 font-medium text-center">Featured</th>
                      <th className="py-3 px-3 font-medium text-center">Trending</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAdminApps.map((app) => (
                      <tr key={app.slug} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <AppIcon src={app.iconUrl} alt={app.name} sizeClass="w-10 h-10" />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate max-w-[180px]">
                                {app.name}
                              </p>
                              <p className="text-xs font-mono text-slate-500 truncate max-w-[180px]">
                                /apps/{app.slug}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          v{app.version} · {app.fileSize}
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={app.publicationStatus}
                            aria-label={`Publication status for ${app.name}`}
                            onChange={(e) =>
                              handleQuickToggle(app, {
                                publicationStatus: e.target.value as PublicationStatus,
                              })
                            }
                            className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
                          >
                            <option value="draft">Draft</option>
                            <option value="published">Published</option>
                            <option value="archived">Archived</option>
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={app.verificationStatus}
                            aria-label={`Verification status for ${app.name}`}
                            onChange={(e) =>
                              handleQuickToggle(app, {
                                verificationStatus: e.target.value as VerificationStatus,
                              })
                            }
                            className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
                          >
                            <option value="pending_review">Pending Review</option>
                            <option value="verified">Verified</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleQuickToggle(app, { isFeatured: !app.isFeatured })}
                            title="Toggle Featured"
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              app.isFeatured
                                ? 'text-amber-600 bg-amber-50'
                                : 'text-slate-300 hover:text-slate-500'
                            }`}
                          >
                            <Star className={`w-4 h-4 ${app.isFeatured ? 'fill-amber-500' : ''}`} />
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleQuickToggle(app, { isTrending: !app.isTrending })}
                            title="Toggle Trending"
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              app.isTrending
                                ? 'text-teal-700 bg-teal-50'
                                : 'text-slate-300 hover:text-slate-500'
                            }`}
                          >
                            <TrendingUp className="w-4 h-4" />
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setPreviewApp(app)}
                              title="Preview App Page"
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-teal-700 cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(app)}
                              title="Edit App"
                              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetApp(app)}
                              title="Delete App"
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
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
            )}
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveCategory}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold text-slate-900">
              {catEditingId ? 'Edit Category' : 'Add Category'}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category Name</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Video Players"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <textarea
                rows={3}
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
                placeholder="Brief category summary..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sort Order</label>
              <input
                type="number"
                min={0}
                max={1000}
                value={catSortOrder}
                onChange={(e) => setCatSortOrder(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingCategory}
                className="flex-1 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {savingCategory ? 'Saving...' : catEditingId ? 'Update Category' : 'Add Category'}
              </button>
              {catEditingId && (
                <button
                  type="button"
                  onClick={() => {
                    setCatEditingId(null);
                    setCatName('');
                    setCatDescription('');
                  }}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 font-display font-bold text-slate-900">
              Existing Categories
            </div>
            {adminCategories.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No categories found yet. Add one on the left or initialize the starter catalog.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {adminCategories.map((cat) => (
                  <li key={cat.id} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900">
                        {cat.name}{' '}
                        <span className="font-mono text-xs text-slate-400 font-normal">
                          #{cat.sortOrder}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{cat.description}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCatEditingId(cat.id);
                          setCatName(cat.name);
                          setCatDescription(cat.description);
                          setCatSortOrder(cat.sortOrder);
                        }}
                        className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title="Edit category"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetCategory(cat)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete category"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* MESSAGES INBOX TAB */}
      {activeTab === 'messages' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 font-display font-bold text-slate-900">
            Visitor Inquiries &amp; Developer Requests
          </div>
          {messages.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No contact messages have been received yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {messages.map((msg) => (
                <li key={msg.id} className="p-6 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-900 text-sm">{msg.subject}</h3>
                      <p className="text-xs text-slate-500">
                        From {msg.name} ({msg.email}) ·{' '}
                        {msg.createdAt ? msg.createdAt.toLocaleString() : 'Just now'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const nextStatus = msg.status === 'unread' ? 'resolved' : 'unread';
                          await updateContactMessageStatus(msg.id, nextStatus);
                          await loadAdminData();
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                          msg.status === 'resolved'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {msg.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteContactMessage(msg.id);
                          await loadAdminData();
                        }}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete message"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-line">{msg.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ADD / EDIT APPLICATION MODAL */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingSlug ? `Edit ${formState.name}` : 'Add New Android Application'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveApp} className="p-6 space-y-6">
              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Basic Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    App Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setFormState((prev) => ({
                        ...prev,
                        name: nextName,
                        slug: editingSlug ? prev.slug : slugify(nextName),
                      }));
                    }}
                    placeholder="Story TV"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    SEO URL Slug * (/apps/slug)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingSlug)}
                    value={formState.slug}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, slug: slugify(e.target.value) }))
                    }
                    placeholder="story-tv"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono disabled:bg-slate-100 focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Developer / Publisher *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.developer}
                    onChange={(e) => setFormState((prev) => ({ ...prev, developer: e.target.value }))}
                    placeholder="StoryFrame Media"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-teal-700"
                  >
                    {adminCategories.length > 0 ? (
                      adminCategories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))
                    ) : (
                      <option value="Entertainment">Entertainment</option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Short Description * (10–200 chars, used in search results &amp; cards)
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={formState.shortDescription}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, shortDescription: e.target.value }))
                  }
                  placeholder="Curated vertical drama series and short films for Android."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full App Description *
                </label>
                <textarea
                  rows={5}
                  required
                  value={formState.description}
                  onChange={(e) => setFormState((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Detailed overview of features, permissions, and official changelog..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
                />
              </div>

              {/* Icon Upload & URL */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <label className="block text-xs font-semibold text-slate-800">
                  App Icon * (Upload PNG/JPG/WebP max 5 MB or paste URL)
                </label>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <AppIcon src={formState.iconUrl} alt="Icon preview" sizeClass="w-16 h-16" />
                  <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingField === 'icon' ? 'Uploading...' : 'Upload Icon File'}
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => handleUploadAsset(e.target.files, 'icon')}
                        />
                      </label>
                      <span className="text-xs text-slate-500">or paste URL below</span>
                    </div>
                    <input
                      type="text"
                      value={formState.iconUrl}
                      onChange={(e) => setFormState((prev) => ({ ...prev, iconUrl: e.target.value }))}
                      placeholder="https://... or /uploads/icons/..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Screenshots Uploader */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Screenshots ({formState.screenshotUrls.length}/8)
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingField === 'screenshot' ? 'Uploading...' : 'Upload Screenshots'}
                    <input
                      type="file"
                      multiple
                      accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleUploadAsset(e.target.files, 'screenshot')}
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={screenshotInputUrl}
                    onChange={(e) => setScreenshotInputUrl(e.target.value)}
                    placeholder="Or paste screenshot URL (https://...)"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!screenshotInputUrl.trim()) return;
                      setFormState((prev) => ({
                        ...prev,
                        screenshotUrls: [...prev.screenshotUrls, screenshotInputUrl.trim()].slice(0, 8),
                      }));
                      setScreenshotInputUrl('');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium hover:bg-slate-100 cursor-pointer"
                  >
                    Add URL
                  </button>
                </div>

                {formState.screenshotUrls.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {formState.screenshotUrls.map((shot, idx) => (
                      <div key={`${shot}-${idx}`} className="relative rounded-lg overflow-hidden border border-slate-200 aspect-video bg-slate-900">
                        <img
                          src={shot}
                          alt={`Screenshot ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFormState((prev) => ({
                              ...prev,
                              screenshotUrls: prev.screenshotUrls.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove screenshot"
                          className="absolute top-1 right-1 p-1 rounded-full bg-slate-950/75 text-white hover:bg-rose-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Technical Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Version *</label>
                  <input
                    type="text"
                    required
                    value={formState.version}
                    onChange={(e) => setFormState((prev) => ({ ...prev, version: e.target.value }))}
                    placeholder="2.4.1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">File Size *</label>
                  <input
                    type="text"
                    required
                    value={formState.fileSize}
                    onChange={(e) => setFormState((prev) => ({ ...prev, fileSize: e.target.value }))}
                    placeholder="34.8 MB"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Android Compatibility
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.androidCompatibility}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, androidCompatibility: e.target.value }))
                    }
                    placeholder="Android 9.0+"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Release Date</label>
                  <input
                    type="date"
                    required
                    value={formState.releaseDate}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, releaseDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>

              {/* APK Upload / Official Download Link */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Authorized Download Package or Official Link
                  </label>
                  <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5">
                    {(
                      [
                        { id: 'apk_storage', label: 'Upload APK' },
                        { id: 'official_link', label: 'Official External Link' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          setFormState((prev) => ({ ...prev, downloadType: mode.id as DownloadType }))
                        }
                        className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                          formState.downloadType === mode.id
                            ? 'bg-teal-700 text-white'
                            : 'text-slate-600'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                {formState.downloadType === 'apk_storage' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingField === 'apk'
                          ? `Uploading APK (${uploadProgress?.percent ?? 0}%)...`
                          : 'Upload Authorized .apk (up to 3 GB)'}
                        <input
                          type="file"
                          accept=".apk,application/vnd.android.package-archive"
                          disabled={uploadingField !== null}
                          className="hidden"
                          onChange={(e) => {
                            handleUploadAsset(e.target.files, 'apk');
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {formState.sha256Checksum && (
                        <span className="text-xs font-mono text-emerald-700">
                          SHA-256 verified: {formState.sha256Checksum.slice(0, 16)}...
                        </span>
                      )}
                    </div>

                    {uploadingField === 'apk' && uploadProgress && (
                      <div className="space-y-1">
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-teal-700 transition-all duration-200"
                            style={{ width: `${uploadProgress.percent}%` }}
                          />
                        </div>
                        <p className="text-xs font-mono text-slate-600 tabular-nums">
                          {uploadProgress.percent}% · {uploadProgress.loadedMB} /{' '}
                          {uploadProgress.totalMB} uploaded
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <input
                  type="text"
                  value={formState.downloadUrl}
                  onChange={(e) => setFormState((prev) => ({ ...prev, downloadUrl: e.target.value }))}
                  placeholder={
                    formState.downloadType === 'apk_storage'
                      ? '/uploads/apks/... (leave blank if package is pending upload)'
                      : 'https://developer-official-site.com/download'
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                />

                {formState.downloadUrl && formState.downloadUrl.startsWith('/uploads/') && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    <span className="truncate font-mono">
                      {window.location.origin}
                      {formState.downloadUrl}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(
                            `${window.location.origin}${formState.downloadUrl}`
                          );
                          setCopiedApkUrl(true);
                          setTimeout(() => setCopiedApkUrl(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-emerald-300 text-emerald-800 font-medium hover:bg-emerald-100 cursor-pointer"
                      >
                        {copiedApkUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedApkUrl ? 'Copied' : 'Copy Link'}
                      </button>
                      <a
                        href={`${formState.downloadUrl}?downloadName=${encodeURIComponent(
                          `${formState.slug || 'app'}-v${formState.version || '1.0'}.apk`
                        )}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-700 text-white font-medium hover:bg-teal-800"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Test Download
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Publication Status
                  </label>
                  <select
                    value={formState.publicationStatus}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        publicationStatus: e.target.value as PublicationStatus,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="draft">Draft (Hidden)</option>
                    <option value="published">Published (Live)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Verification Status
                  </label>
                  <select
                    value={formState.verificationStatus}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        verificationStatus: e.target.value as VerificationStatus,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="pending_review">Pending Review</option>
                    <option value="verified">Verified</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rating (0.0 – 5.0)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={formState.rating}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, rating: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Privacy Policy URL
                  </label>
                  <input
                    type="url"
                    value={formState.privacyPolicyUrl}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, privacyPolicyUrl: e.target.value }))
                    }
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.isFeatured}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, isFeatured: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-teal-700"
                  />
                  Featured on Homepage
                </label>

                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.isTrending}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, isTrending: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-teal-700"
                  />
                  Trending Listing
                </label>
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.permissionConfirmed}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, permissionConfirmed: e.target.checked }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-teal-700"
                />
                <span>
                  I confirm that I hold legal distribution permission or official developer
                  authorization for this application. Pirated, cracked, or unauthorized modified APKs
                  are strictly prohibited.
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewApp(buildPreviewFromForm())}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  Preview App Page
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingApp || uploadingField !== null}
                    className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                  >
                    {savingApp ? 'Saving...' : editingSlug ? 'Save Changes' : 'Save Application'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewApp && (
        <div className="fixed inset-0 z-[60] bg-slate-50 overflow-y-auto">
          <div className="sticky top-0 z-10 bg-slate-900 text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
            <span className="text-xs sm:text-sm font-medium">
              Preview Mode — /apps/{previewApp.slug} ({previewApp.publicationStatus})
            </span>
            <button
              type="button"
              onClick={() => setPreviewApp(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-semibold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Close Preview
            </button>
          </div>
          <AppDetailsView app={previewApp} isPreview />
        </div>
      )}

      {/* DELETE APP CONFIRMATION */}
      {deleteTargetApp && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Delete &ldquo;{deleteTargetApp.name}&rdquo;?
            </h2>
            <p className="text-sm text-slate-600">
              This will permanently remove <span className="font-mono">/apps/{deleteTargetApp.slug}</span>{' '}
              from Firestore. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetApp(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingApp}
                onClick={handleConfirmDeleteApp}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingApp ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CATEGORY CONFIRMATION */}
      {deleteTargetCategory && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Delete Category &ldquo;{deleteTargetCategory.name}&rdquo;?
            </h2>
            <p className="text-sm text-slate-600">
              Existing applications referencing this category will keep their text label until edited.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetCategory(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCategory}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
