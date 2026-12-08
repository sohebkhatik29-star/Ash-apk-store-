import type { Request } from 'express';
import { db } from './db.js';
import type { AppItem, NewsArticle } from '../src/types.js';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function stripMarkdown(value: unknown): string {
  return String(value ?? '')
    .replace(/[#*_`>\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toAbsoluteUrl(origin: string, rawUrl?: string): string | undefined {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) {
    return `${origin}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function isValidConfiguredOrigin(raw?: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed || trimmed.includes('MY_APP_URL') || trimmed.includes('example.com')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    return null;
  }
  return null;
}

export function resolveRequestOrigin(req: Request): string {
  const rawHost = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : '';
  const rawProto = String(req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim().toLowerCase();
  const safeProto = rawProto === 'https' ? 'https' : 'http';

  const isLocalHost =
    !safeHost ||
    safeHost.startsWith('localhost') ||
    safeHost.startsWith('127.0.0.1') ||
    safeHost.startsWith('0.0.0.0');

  if (!isLocalHost) {
    return `${safeProto}://${safeHost}`;
  }

  const configuredAppUrl = isValidConfiguredOrigin(process.env.APP_URL);
  if (configuredAppUrl) return configuredAppUrl;

  const renderUrl = isValidConfiguredOrigin(process.env.RENDER_EXTERNAL_URL);
  if (renderUrl) return renderUrl;

  if (safeHost && !safeHost.startsWith('0.0.0.0')) {
    return `${safeProto}://${safeHost}`;
  }

  return 'http://localhost:3000';
}

interface ResolvedSeoData {
  title: string;
  description: string;
  canonicalUrl: string;
  siteName: string;
  ogType: 'website' | 'article';
  imageUrl?: string;
  robots: string;
  jsonLd: Record<string, unknown>;
  noscriptHtml: string;
}

function buildAppSeo(appItem: AppItem, origin: string, siteName: string): ResolvedSeoData {
  const modTag = appItem.isMod ? 'MOD APK' : 'APK';
  const firstModFeature =
    appItem.isMod && appItem.modFeatures ? appItem.modFeatures.split(',')[0].trim() : '';
  const featureTag = firstModFeature ? ` (${firstModFeature})` : '';
  const title = `${appItem.title} ${modTag} ${appItem.version}${featureTag} Download - ${siteName}`;

  const cleanSummary = stripMarkdown(appItem.shortDescription || appItem.description || '');
  const fallbackSummary = `Download ${appItem.title} ${appItem.version} ${modTag} free and verified on ${siteName}. Size: ${appItem.size}, requires ${appItem.minAndroid}.`;
  const description = (cleanSummary ? `${cleanSummary} (${appItem.version}, ${appItem.size})` : fallbackSummary).slice(0, 160);

  const canonicalUrl = `${origin}/app/${encodeURIComponent(appItem.slug)}`;
  const imageUrl = toAbsoluteUrl(origin, appItem.banner || appItem.icon);
  const iconUrl = toAbsoluteUrl(origin, appItem.icon);
  const screenshotUrls = (appItem.screenshots || [])
    .map((s) => toAbsoluteUrl(origin, s))
    .filter((u): u is string => Boolean(u))
    .slice(0, 4);

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${appItem.title}${appItem.isMod ? ' MOD APK' : ' APK'}`,
    operatingSystem: 'ANDROID',
    applicationCategory: appItem.type === 'game' ? 'GameApplication' : 'UtilitiesApplication',
    applicationSubCategory: appItem.category || undefined,
    softwareVersion: appItem.version,
    fileSize: appItem.size,
    url: canonicalUrl,
    description,
    author: {
      '@type': 'Organization',
      name: appItem.developer || siteName,
    },
    publisher: {
      '@type': 'Organization',
      name: siteName,
      url: origin,
    },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
  };

  if (imageUrl || iconUrl) {
    jsonLd.image = imageUrl || iconUrl;
  }
  if (screenshotUrls.length > 0) {
    jsonLd.screenshot = screenshotUrls;
  }
  if (appItem.rating > 0) {
    jsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(appItem.rating).toFixed(1),
      ratingCount: Math.max(1, Number(appItem.totalRatings) || 1),
      bestRating: '5',
      worstRating: '1',
    };
  }

  const noscriptHtml = `
    <noscript id="seo-fallback">
      <main style="max-width:760px;margin:24px auto;padding:16px;font-family:sans-serif;color:#0f172a;">
        <h1>${escapeHtml(appItem.title)} ${escapeHtml(modTag)} ${escapeHtml(appItem.version)}</h1>
        <p>${escapeHtml(description)}</p>
        <ul>
          <li>Developer: ${escapeHtml(appItem.developer)}</li>
          <li>Category: ${escapeHtml(appItem.category)}</li>
          <li>Size: ${escapeHtml(appItem.size)}</li>
          <li>Android: ${escapeHtml(appItem.minAndroid)}</li>
        </ul>
        <p><a href="${escapeHtml(origin)}/">Browse more Android APKs on ${escapeHtml(siteName)}</a></p>
      </main>
    </noscript>
  `;

  return {
    title,
    description,
    canonicalUrl,
    siteName,
    ogType: 'website',
    imageUrl: imageUrl || iconUrl,
    robots: 'index, follow',
    jsonLd,
    noscriptHtml,
  };
}

function buildNewsSeo(article: NewsArticle, origin: string, siteName: string): ResolvedSeoData {
  const title = `${article.title} - ${siteName}`;
  const description = stripMarkdown(article.summary || article.content || '').slice(0, 160);
  const canonicalUrl = `${origin}/news_detail/${encodeURIComponent(article.slug)}`;
  const imageUrl = toAbsoluteUrl(origin, article.image);

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description,
    datePublished: article.publishedAt,
    mainEntityOfPage: canonicalUrl,
    author: {
      '@type': 'Person',
      name: article.author || siteName,
    },
    publisher: {
      '@type': 'Organization',
      name: siteName,
      url: origin,
    },
  };
  if (imageUrl) jsonLd.image = imageUrl;

  const noscriptHtml = `
    <noscript id="seo-fallback">
      <main style="max-width:760px;margin:24px auto;padding:16px;font-family:sans-serif;color:#0f172a;">
        <h1>${escapeHtml(article.title)}</h1>
        <p>${escapeHtml(description)}</p>
        <p><a href="${escapeHtml(origin)}/news">All ${escapeHtml(siteName)} News &amp; Guides</a></p>
      </main>
    </noscript>
  `;

  return {
    title,
    description,
    canonicalUrl,
    siteName,
    ogType: 'article',
    imageUrl,
    robots: 'index, follow',
    jsonLd,
    noscriptHtml,
  };
}

function buildDefaultSeo(pathname: string, origin: string): ResolvedSeoData {
  const data = db.getData();
  const settings = data.settings;
  const siteName = settings.siteName || 'AshApk';
  const tagline = settings.tagline || 'Classic & Verified Android APK Store';
  const siteDesc =
    settings.description ||
    'Download verified Android APKs, classic mods, and mobile games safely with high-speed direct links.';

  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const parts = cleanPath.replace(/^\/+/, '').split('/');
  const section = parts[0] || '';

  const sectionTitles: Record<string, { title: string; desc: string; robots?: string }> = {
    games: {
      title: `Android Games & Mod APKs Download - ${siteName}`,
      desc: `Browse top verified Android games and MOD APKs for free on ${siteName}.`,
    },
    apps: {
      title: `Android Apps & Mod APKs Download - ${siteName}`,
      desc: `Download verified Android apps, tools, music & entertainment MOD APKs safely on ${siteName}.`,
    },
    news: {
      title: `Android APK Guides & News - ${siteName}`,
      desc: `Read Android gaming guides, app update notes, and MOD tutorials on ${siteName}.`,
    },
    browse: {
      title: `Browse All Android APKs & Games - ${siteName}`,
      desc: siteDesc,
    },
    collections: {
      title: `Top Android APK Collections - ${siteName}`,
      desc: siteDesc,
    },
    about: {
      title: `About ${siteName} - Verified Android APK Store`,
      desc: siteDesc,
    },
    faq: {
      title: `FAQ - ${siteName}`,
      desc: `Frequently asked questions about downloading and installing Android APKs safely on ${siteName}.`,
    },
    dmca: {
      title: `DMCA Policy - ${siteName}`,
      desc: `Copyright and DMCA takedown policy for ${siteName}.`,
    },
    downloads: {
      title: `My Downloads - ${siteName}`,
      desc: siteDesc,
      robots: 'noindex, nofollow',
    },
    admin: {
      title: `Admin Panel - ${siteName}`,
      desc: siteDesc,
      robots: 'noindex, nofollow',
    },
  };

  const sectionMeta = section ? sectionTitles[section] : undefined;
  const title = sectionMeta ? sectionMeta.title : `${siteName} - ${tagline}`;
  const description = (sectionMeta?.desc || siteDesc).slice(0, 160);
  const robots = sectionMeta?.robots || 'index, follow';
  const canonicalUrl = `${origin}${sectionMeta ? cleanPath : '/'}`;

  const publishedApps = (data.apps || []).filter((a) => a.status === 'published').slice(0, 25);
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteName,
    url: origin,
    description: siteDesc,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${origin}/browse`,
      'query-input': 'required name=search_term_string',
    },
  };

  const linksList = publishedApps
    .map(
      (a) =>
        `<li><a href="${escapeHtml(origin)}/app/${escapeHtml(encodeURIComponent(a.slug))}">${escapeHtml(a.title)} ${escapeHtml(a.version)}${a.isMod ? ' MOD APK' : ' APK'}</a></li>`
    )
    .join('\n');

  const noscriptHtml = `
    <noscript id="seo-fallback">
      <main style="max-width:760px;margin:24px auto;padding:16px;font-family:sans-serif;color:#0f172a;">
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(description)}</p>
        <ul>${linksList}</ul>
      </main>
    </noscript>
  `;

  return {
    title,
    description,
    canonicalUrl,
    siteName,
    ogType: 'website',
    robots,
    jsonLd,
    noscriptHtml,
  };
}

export function resolveSeoForPath(rawPathname: string, origin: string): ResolvedSeoData {
  const data = db.getData();
  const siteName = data.settings.siteName || 'AshApk';
  const cleanPath = rawPathname.split('?')[0].replace(/\/+$/, '') || '/';

  if (cleanPath.startsWith('/app/')) {
    const rawSlug = cleanPath.slice('/app/'.length);
    let decodedSlug = rawSlug;
    try {
      decodedSlug = decodeURIComponent(rawSlug);
    } catch {
      decodedSlug = rawSlug;
    }
    const appItem = data.apps.find((a) => a.slug === decodedSlug || a.id === decodedSlug);
    if (appItem) {
      return buildAppSeo(appItem, origin, siteName);
    }
  }

  if (cleanPath.startsWith('/news_detail/')) {
    const rawSlug = cleanPath.slice('/news_detail/'.length);
    let decodedSlug = rawSlug;
    try {
      decodedSlug = decodeURIComponent(rawSlug);
    } catch {
      decodedSlug = rawSlug;
    }
    const article = data.news.find((n) => n.slug === decodedSlug || n.id === decodedSlug);
    if (article) {
      return buildNewsSeo(article, origin, siteName);
    }
  }

  return buildDefaultSeo(cleanPath, origin);
}

export function injectSeoIntoHtml(html: string, pathname: string, origin: string): string {
  const seo = resolveSeoForPath(pathname, origin);
  const safeTitle = escapeHtml(seo.title);
  const safeDesc = escapeHtml(seo.description);
  const safeCanonical = escapeHtml(seo.canonicalUrl);
  const safeSiteName = escapeHtml(seo.siteName);
  const safeRobots = escapeHtml(seo.robots);

  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  out = out.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  out = out.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${seo.ogType}" />`
  );
  out = out.replace(
    /<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:site_name" content="${safeSiteName}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );

  const imageTags = seo.imageUrl
    ? `\n    <meta property="og:image" content="${escapeHtml(seo.imageUrl)}" />\n    <meta name="twitter:image" content="${escapeHtml(seo.imageUrl)}" />`
    : '';

  const extraHeadTags =
    `\n    <link rel="canonical" href="${safeCanonical}" />` +
    `\n    <meta name="robots" content="${safeRobots}" />` +
    `\n    <meta property="og:url" content="${safeCanonical}" />` +
    imageTags +
    `\n    <script type="application/ld+json">${safeJsonLd(seo.jsonLd)}</script>\n  `;

  out = out.replace('</head>', `${extraHeadTags}</head>`);
  out = out.replace('<div id="root"></div>', `${seo.noscriptHtml}\n    <div id="root"></div>`);
  return out;
}

export function buildRobotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /downloads',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

function formatSitemapDate(raw?: string): string {
  if (!raw) return new Date().toISOString().split('T')[0];
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().split('T')[0];
  }
  return parsed.toISOString().split('T')[0];
}

export function buildSitemapXml(origin: string): string {
  const data = db.getData();
  const urls: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> = [
    { loc: `${origin}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${origin}/games`, changefreq: 'daily', priority: '0.8' },
    { loc: `${origin}/apps`, changefreq: 'daily', priority: '0.8' },
    { loc: `${origin}/news`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${origin}/browse`, changefreq: 'daily', priority: '0.7' },
    { loc: `${origin}/about`, changefreq: 'monthly', priority: '0.4' },
    { loc: `${origin}/faq`, changefreq: 'monthly', priority: '0.4' },
  ];

  const seenLocs = new Set(urls.map((u) => u.loc));

  for (const appItem of data.apps || []) {
    if (appItem.status !== 'published' || !appItem.slug) continue;
    const loc = `${origin}/app/${encodeURIComponent(appItem.slug)}`;
    if (seenLocs.has(loc)) continue;
    seenLocs.add(loc);
    urls.push({
      loc,
      lastmod: formatSitemapDate(appItem.updatedAt || appItem.createdAt),
      changefreq: 'weekly',
      priority: '0.9',
    });
  }

  for (const article of data.news || []) {
    if (!article.slug) continue;
    const loc = `${origin}/news_detail/${encodeURIComponent(article.slug)}`;
    if (seenLocs.has(loc)) continue;
    seenLocs.add(loc);
    urls.push({
      loc,
      lastmod: formatSitemapDate(article.publishedAt),
      changefreq: 'monthly',
      priority: '0.6',
    });
  }

  const entries = urls
    .map((u) => {
      const lastmodTag = u.lastmod ? `<lastmod>${escapeXml(u.lastmod)}</lastmod>` : '';
      return `  <url><loc>${escapeXml(u.loc)}</loc>${lastmodTag}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
