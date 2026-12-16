import React from 'react';
import { Send, ShieldCheck } from 'lucide-react';
import { SiteSettings } from '../types.js';
import { useLanguage } from '../lib/i18n.js';
import { AshApkLogo } from './AshApkLogo.js';

interface FooterProps {
  settings?: SiteSettings | null;
  onNavigate: (view: string, param?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ settings, onNavigate }) => {
  const { t } = useLanguage();

  return (
    <footer className="w-full bg-slate-100 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 transition-colors pt-10 pb-20 md:pb-10 mt-12 text-slate-600 dark:text-slate-400 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 mb-8">
          {/* Col 1: Brand info */}
          <div className="space-y-3">
            <AshApkLogo size="md" siteName={settings?.siteName} />
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {settings?.description || 'Your premier source for verified, secure Android Mod APKs, Games, and Utilities without malicious clutter.'}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a
                href={settings?.telegramUrl || 'https://t.me/+iRnXrNCaWtwwOTE1'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('telegramChannel')}</span>
              </a>
            </div>
          </div>

          {/* Col 2: About Us */}
          <div>
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-3">{t('aboutUs')}</h4>
            <ul className="space-y-2">
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate('about');
                    }
                  }}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {t('aboutUs')} {settings?.siteName || 'AshApk'}
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate('faq');
                    }
                  }}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {t('installGuideTitle')}
                </a>
              </li>
              <li>
                <a
                  href="/dmca"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate('dmca');
                    }
                  }}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {t('dmcaNotice')}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${(settings?.contactEmail || 'support@ashapk.com').trim()}`}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                >
                  Contact / Report Broken Link
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: Useful Sections */}
          <div>
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-3">{t('usefulSections')}</h4>
            <ul className="space-y-2">
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate('home');
                    }
                  }}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {t('navHome')}
                </a>
              </li>
              <li>
                <a
                  href="/apps"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate('apps');
                    }
                  }}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {t('navApps')}
                </a>
              </li>
              <li>
                <a
                  href="/games"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate('games');
                    }
                  }}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {t('navGames')}
                </a>
              </li>
              <li>
                <a
                  href="/browse"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate('browse');
                    }
                  }}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  {t('navCategories')}
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Safety & Verification */}
          <div className="space-y-2">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-3">Safety Guarantee</h4>
            <div className="flex items-start gap-2 p-3 rounded-xl bg-white dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">
                {t('safeBadgeNotice')}
              </p>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              AshApk is an independent Android hobbyist portal. All trademarks belong to respective authors.
            </p>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left text-slate-400 text-xs">
          <p>© Copyright 2026 {settings?.siteName || 'AshApk'}. {t('rightsReserved')}</p>
          <div className="flex items-center gap-1">
            <span>Classic Design • High performance & fast downloads</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
