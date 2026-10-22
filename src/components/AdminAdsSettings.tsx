import React from 'react';
import { SiteSettings } from '../types.js';
import { adminUpdateSettings } from '../lib/api.js';

interface Props {
  siteSettings: SiteSettings;
  setSiteSettings: React.Dispatch<React.SetStateAction<SiteSettings | null>>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const AdminAdsSettings: React.FC<Props> = ({ siteSettings, setSiteSettings, showToast }) => {
  const update = (patch: Partial<SiteSettings>) => {
    setSiteSettings((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const save = async () => {
    try {
      const u = await adminUpdateSettings(siteSettings);
      setSiteSettings(u);
      showToast('Settings saved');
    } catch (err: any) {
      showToast(err.message || 'Error saving settings', 'error');
    }
  };

  return (
    <div className="space-y-4 pb-8">
      <h2 className="text-xl font-black text-slate-900">Settings</h2>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Site Name</label>
        <input
          value={siteSettings.siteName || ''}
          onChange={(e) => update({ siteName: e.target.value })}
          className="w-full p-3 rounded-xl border border-slate-200 bg-white"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Telegram Channel URL</label>
        <input
          value={siteSettings.telegramUrl || ''}
          onChange={(e) => update({ telegramUrl: e.target.value })}
          placeholder="https://t.me/yourchannel"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Contact Email</label>
        <input
          value={siteSettings.contactEmail || ''}
          onChange={(e) => update({ contactEmail: e.target.value })}
          placeholder="support@example.com"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
        />
      </div>

      <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
        <input
          type="checkbox"
          id="adsEnabled"
          checked={!!siteSettings.adsEnabled}
          onChange={(e) => update({ adsEnabled: e.target.checked })}
          className="w-5 h-5 accent-emerald-600"
        />
        <label htmlFor="adsEnabled" className="text-sm font-bold text-emerald-800">
          Enable Ads on website
        </label>
      </div>

      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
        <p className="font-bold text-sm">How to add ads (Adsterra)</p>
        <p>1. Adsterra → Get Code for Banner 300×250 or Native</p>
        <p>2. COPY CODE dabao, poora HTML/JS copy karo</p>
        <p>3. Neeche boxes mein paste karo</p>
        <p>4. Enable Ads ON + Save Settings</p>
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Header Banner Ad (HTML)</label>
        <p className="text-[11px] text-slate-400 mb-1">Top of home page (320×50 / responsive)</p>
        <textarea
          rows={4}
          value={siteSettings.adHeaderHtml || ''}
          onChange={(e) => update({ adHeaderHtml: e.target.value })}
          placeholder="Paste Adsterra / PropellerAds code here"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">In-Content Ad (HTML)</label>
        <p className="text-[11px] text-slate-400 mb-1">Between sections on home page — Banner 300×250 best</p>
        <textarea
          rows={4}
          value={siteSettings.adInContentHtml || ''}
          onChange={(e) => update({ adInContentHtml: e.target.value })}
          placeholder="Paste Banner 300x250 code here"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Download Section Ad (HTML)</label>
        <p className="text-[11px] text-slate-400 mb-1">Above download buttons on app detail page</p>
        <textarea
          rows={4}
          value={siteSettings.adDownloadHtml || ''}
          onChange={(e) => update({ adDownloadHtml: e.target.value })}
          placeholder="Paste same or another banner code"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
        />
      </div>

      <div>
        <label className="block text-sm font-bold text-slate-700 mb-1">Footer Ad (HTML)</label>
        <p className="text-[11px] text-slate-400 mb-1">Optional bottom of home</p>
        <textarea
          rows={3}
          value={siteSettings.adFooterHtml || ''}
          onChange={(e) => update({ adFooterHtml: e.target.value })}
          placeholder="Optional"
          className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
        />
      </div>

      <button
        type="button"
        onClick={save}
        className="w-full py-3.5 bg-emerald-600 text-white font-bold rounded-xl text-sm cursor-pointer shadow-sm"
      >
        Save Settings
      </button>
    </div>
  );
};
