import React from 'react';
import { SiteSettings } from '../types.js';
import { adminUpdateSettings } from '../lib/api.js';

interface Props {
  siteSettings: SiteSettings;
  setSiteSettings: (s: SiteSettings) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const AdminAdsSettings: React.FC<Props> = ({ siteSettings, setSiteSettings, showToast }) => {
  const save = async () => {
    try {
      const u = await adminUpdateSettings(siteSettings);
      setSiteSettings(u);
      showToast('Settings saved');
    } catch (err: any) {
      showToast(err.message || 'Error', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-black text-slate-900">Settings</h2>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Site Name</label>
        <input
          value={siteSettings.siteName || ''}
          onChange={(e) => setSiteSettings({ ...siteSettings, siteName: e.target.value })}
          className="w-full p-3 rounded-xl border border-slate-200 bg-white"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Telegram Channel URL</label>
        <input
          value={siteSettings.telegramUrl || ''}
          onChange={(e) => setSiteSettings({ ...siteSettings, telegramUrl: e.target.value })}
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Contact Email</label>
        <input
          value={siteSettings.contactEmail || ''}
          onChange={(e) => setSiteSettings({ ...siteSettings, contactEmail: e.target.value })}
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
        />
      </div>

      <div className="flex items-center gap-2 pt-2">
        <input
          type="checkbox"
          id="adsEnabled"
          checked={!!siteSettings.adsEnabled}
          onChange={(e) => setSiteSettings({ ...siteSettings, adsEnabled: e.target.checked })}
          className="w-4 h-4"
        />
        <label htmlFor="adsEnabled" className="text-sm font-bold text-slate-700">
          Enable Ads
        </label>
      </div>

      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
        <p className="font-bold">How to add ads</p>
        <p>1. Sign up on Adsterra / PropellerAds / Monetag (AdSense often rejects APK sites)</p>
        <p>2. Create a banner unit (320×50 or responsive)</p>
        <p>3. Copy the HTML/JS code and paste in the boxes below</p>
        <p>4. Turn on Enable Ads and Save</p>
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Header Banner Ad (HTML)</label>
        <textarea
          rows={4}
          value={siteSettings.adHeaderHtml || ''}
          onChange={(e) => setSiteSettings({ ...siteSettings, adHeaderHtml: e.target.value })}
          placeholder="Paste ad network HTML / script here"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">In-Content Ad (HTML)</label>
        <textarea
          rows={4}
          value={siteSettings.adInContentHtml || ''}
          onChange={(e) => setSiteSettings({ ...siteSettings, adInContentHtml: e.target.value })}
          placeholder="Shows between sections on home page"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Download Section Ad (HTML)</label>
        <textarea
          rows={4}
          value={siteSettings.adDownloadHtml || ''}
          onChange={(e) => setSiteSettings({ ...siteSettings, adDownloadHtml: e.target.value })}
          placeholder="Shows above download buttons on app page"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Footer Ad (HTML)</label>
        <textarea
          rows={3}
          value={siteSettings.adFooterHtml || ''}
          onChange={(e) => setSiteSettings({ ...siteSettings, adFooterHtml: e.target.value })}
          placeholder="Optional bottom ad on home"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
        />
      </div>

      <button
        type="button"
        onClick={save}
        className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer"
      >
        Save Settings
      </button>
    </div>
  );
};
