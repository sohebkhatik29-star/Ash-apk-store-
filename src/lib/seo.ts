export interface ClientSeoOptions {
  title: string;
  description?: string;
  keywords?: string[];
  canonicalPath?: string;
  robots?: string;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function updateClientSeo({ title, description, keywords, canonicalPath, robots }: ClientSeoOptions) {
  if (typeof document === 'undefined') return;

  document.title = title;
  upsertMeta('property', 'og:title', title);
  upsertMeta('name', 'twitter:title', title);

  if (description) {
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:description', description);
    upsertMeta('name', 'twitter:description', description);
  }

  if (keywords && keywords.length > 0) {
    upsertMeta('name', 'keywords', keywords.join(', '));
  }

  if (canonicalPath && typeof window !== 'undefined') {
    const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const canonicalUrl = `${window.location.origin}${cleanPath}`;
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);
    upsertMeta('property', 'og:url', canonicalUrl);
  }

  if (robots) {
    upsertMeta('name', 'robots', robots);
  } else {
    const robotsEl = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (robotsEl) robotsEl.setAttribute('content', 'index, follow');
  }
}
