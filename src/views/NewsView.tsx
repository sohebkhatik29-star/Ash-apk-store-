import React, { useState, useEffect } from 'react';
import { Newspaper, ChevronRight, ArrowLeft, Eye, Clock, Calendar, Sparkles } from 'lucide-react';
import { NewsArticle } from '../types.js';
import { fetchNews, fetchNewsArticle } from '../lib/api.js';
import { useLanguage } from '../lib/i18n.js';
import { updateClientSeo } from '../lib/seo.js';

interface NewsViewProps {
  articleSlug?: string;
  onNavigate: (view: string, param?: string) => void;
}

export const NewsView: React.FC<NewsViewProps> = ({ articleSlug, onNavigate }) => {
  const { t, language } = useLanguage();
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [currentArticle, setCurrentArticle] = useState<NewsArticle | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (articleSlug) {
          const art = await fetchNewsArticle(articleSlug);
          setCurrentArticle(art);
          updateClientSeo({
            title: `${art.title} - AshApk`,
            description: (art.summary || art.content || '').replace(/\s+/g, ' ').trim().slice(0, 158),
            canonicalPath: `/news_detail/${encodeURIComponent(art.slug)}`,
          });
        } else {
          const list = await fetchNews();
          setArticles(list);
          setCurrentArticle(null);
          updateClientSeo({
            title: 'Android Guides & News - AshApk',
            description: 'Latest Android APK guides, mod updates, and mobile gaming news on AshApk.',
            canonicalPath: '/news',
          });
        }
      } catch (err) {
        console.error('Failed to load news:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [articleSlug]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-400">
        <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="mt-3 text-xs">{t('loading')}</p>
      </div>
    );
  }

  // Article Reader View
  if (currentArticle) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 pb-12">
        <button
          onClick={() => onNavigate('news')}
          className="inline-flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === 'hi' ? 'समाचार संग्रह पर वापस जाएं' : 'Back to News Archive'}</span>
        </button>

        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 overflow-hidden shadow-xs">
          <div className="aspect-video w-full overflow-hidden bg-slate-950">
            <img
              src={currentArticle.image}
              alt={currentArticle.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                {currentArticle.category}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {new Date(currentArticle.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {currentArticle.readTime}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                {currentArticle.views} {language === 'hi' ? 'व्यूज' : 'views'}
              </span>
            </div>

            <h1 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
              {currentArticle.title}
            </h1>

            <div className="flex items-center gap-2 pt-2 pb-4 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
              <span>{language === 'hi' ? 'लेखक:' : 'By'} {currentArticle.author}</span>
            </div>

            <div className="prose dark:prose-invert max-w-none text-sm text-slate-700 dark:text-slate-300 space-y-4 leading-relaxed whitespace-pre-line">
              {currentArticle.content}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // News Archive List View
  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <Newspaper className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          <span>{t('latestNews')}</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {language === 'hi' ? 'एंड्रॉइड मॉड, ट्यूटोरियल और नए अपडेट्स की जानकारी।' : 'Stay informed with Android modding updates, tutorials, and ecosystem news.'}
        </p>
      </div>

      {articles.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 space-y-3">
          <Newspaper className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
            {language === 'hi' ? 'कोई नया समाचार उपलब्ध नहीं है' : 'No News Articles Published Yet'}
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {language === 'hi'
              ? 'एडमिन पैनल से नए आर्टिकल और ट्यूटोरियल प्रकाशित करें।'
              : 'Publish news, updates, or tutorials anytime from the Admin Panel.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
          {articles.map((item) => (
            <article
              key={item.id}
              onClick={() => onNavigate('news_detail', item.slug)}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 overflow-hidden hover:shadow-lg transition-all cursor-pointer group flex flex-col"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src={item.image}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shadow-xs">
                  {item.category}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1">
                    <span>{new Date(item.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    <span>•</span>
                    <span>{item.readTime}</span>
                  </div>
                  <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-3 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <span>{t('readArticle')}</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
