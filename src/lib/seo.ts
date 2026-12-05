import { AppListing } from '../types/marketplace';

interface SeoMeta {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: 'website' | 'article';
  noIndex?: boolean;
  jsonLd?: Record<string, unknown>;
}

function upsertMeta(selector: string, attrName: 'name' | 'property', attrVal: string, content: string) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrVal);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function upsertJsonLd(data?: Record<string, unknown>) {
  const existing = document.getElementById('ash-jsonld');
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.id = 'ash-jsonld';
  script.setAttribute('type', 'application/ld+json');
  script.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applySeoMeta(meta: SeoMeta) {
  const origin = window.location.origin;
  const canonicalUrl = `${origin}${meta.path}`;
  document.title = meta.title;

  upsertMeta('meta[name="description"]', 'name', 'description', meta.description);
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', meta.title);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', meta.description);
  upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMeta('meta[property="og:type"]', 'property', 'og:type', meta.type || 'website');
  upsertMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'ASH STORE');
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', meta.description);

  if (meta.image) {
    const absImage = meta.image.startsWith('http') ? meta.image : `${origin}${meta.image}`;
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', absImage);
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', absImage);
  }

  upsertMeta(
    'meta[name="robots"]',
    'name',
    'robots',
    meta.noIndex ? 'noindex, nofollow' : 'index, follow'
  );

  upsertCanonical(canonicalUrl);
  upsertJsonLd(meta.jsonLd);
}

export function buildAppSeo(app: AppListing): SeoMeta {
  const title = `${app.name} App – Details, Features and Download | ASH STORE`;
  const description = `Discover ${app.name} app details, features, version information, screenshots and authorized download information on ASH STORE.`;
  const origin = window.location.origin;
  const absIcon = app.iconUrl.startsWith('http') ? app.iconUrl : `${origin}${app.iconUrl}`;

  return {
    title,
    description,
    path: `/apps/${app.slug}`,
    image: app.screenshotUrls[0] || app.iconUrl,
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: app.name,
      operatingSystem: app.androidCompatibility || 'Android',
      applicationCategory: app.category,
      softwareVersion: app.version,
      fileSize: app.fileSize,
      author: {
        '@type': 'Organization',
        name: app.developer,
      },
      description: app.shortDescription,
      image: absIcon,
      url: `${origin}/apps/${app.slug}`,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: app.rating.toFixed(1),
        ratingCount: Math.max(1, app.downloadCount),
      },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
  };
}
