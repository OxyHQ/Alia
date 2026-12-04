/**
 * The HTML alia.onl serves for a page. The export is one `index.html` (`web.output: "single"`), so
 * what differs per address — whether it is a page at all, its head, the home page's words — is
 * written into that shell here, per request.
 */
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import {
  canonicalPath,
  canonicalUrl,
  PUBLIC_PAGES,
  pageText,
  SITE_URL,
} from '../src/shared/seo/pages.js';
import patterns from './app-routes.generated.json' with { type: 'json' };

/** Expo Router's own matchers for `app/` (`scripts/generate-app-routes.mjs`). */
const APP_ROUTES = patterns.map((pattern) => new RegExp(pattern));

export function isAppRoute(pathname) {
  return APP_ROUTES.some((route) => route.test(pathname));
}

/** The English catalogue: the server has no reader's language to follow. */
const t = (key) => key.split('.').reduce((node, part) => node[part], en);

const SOCIAL_IMAGE = `${SITE_URL}/og-image-editorial.jpg?v=28a5732f42`;
const SOCIAL_IMAGE_ALT = 'A person holds the large purple, flower-shaped Alia logo.';

const escapeHtml = (value) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const meta = (attribute, name, content) =>
  `<meta ${attribute}="${name}" content="${escapeHtml(content)}" />`;

function structuredData() {
  const organization = {
    '@type': 'Organization',
    '@id': 'https://oxy.so/#organization',
    name: 'Oxy',
    url: 'https://oxy.so',
  };
  const website = {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: 'Alia',
    url: `${SITE_URL}/`,
    description: pageText('/', t).description,
    publisher: { '@id': organization['@id'] },
  };
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [organization, website],
  });
  return `<script type="application/ld+json">${json.replace(/</g, '\\u003c')}</script>`;
}

/** The card a shared link to the bare home page unfurls into. */
function socialCard({ title, description }) {
  return [
    meta('property', 'og:type', 'website'),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', `${SITE_URL}/`),
    meta('property', 'og:image', SOCIAL_IMAGE),
    meta('property', 'og:image:type', 'image/jpeg'),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', SOCIAL_IMAGE_ALT),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:image', SOCIAL_IMAGE),
    meta('name', 'twitter:image:alt', SOCIAL_IMAGE_ALT),
  ].join('');
}

/**
 * The home page's own words, readable before (and without) the app: inside `#root`, so React
 * replaces it when it mounts. The service worker serves this document for other addresses when
 * offline, so the script takes it out anywhere but the bare home page.
 */
function staticHome() {
  return `<main id="static-home">
<style>
#static-home{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px 28px;text-align:center;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f9f2f6;color:#100d11}
#static-home h1{margin:0;font-size:36px;line-height:40px;font-weight:300}
#static-home p{margin:0;max-width:520px;line-height:1.5;opacity:.7}
#static-home a{margin-top:12px;color:inherit;font-size:14px}
@media (min-width:768px){#static-home h1{font-size:48px;line-height:48px}}
@media (prefers-color-scheme:dark){#static-home{background:#100d11;color:#f9f2f6}}
</style>
<h1>${escapeHtml(t('welcome.intro.headline'))}</h1>
<p>${escapeHtml(t('welcome.intro.subtitle'))}</p>
<a href="/download">${escapeHtml(t('subscribe.download.title'))}</a>
</main>
<script>if(location.pathname!=='/'||location.search)document.getElementById('static-home').remove()</script>`;
}

/**
 * The shell as the page at `url`. `found` says whether the app has a screen for it; `indexable`
 * in the answer says whether a search engine may list it.
 */
export function renderDocument(shell, url, found) {
  const path = canonicalPath(url.pathname);
  const indexable = found && Object.hasOwn(PUBLIC_PAGES, path);
  const isBareHome = url.pathname === '/' && !url.search;
  const head = [];
  let title;

  if (!found) {
    title = t('dialogs.notFound.pageTitle');
  } else {
    // `data-rh` hands the tag to the app's head manager (`page-head.tsx`).
    head.push(`<link data-rh="true" rel="canonical" href="${escapeHtml(canonicalUrl(path))}" />`);
    head.push(structuredData());
  }
  if (indexable) {
    const text = pageText(path, t);
    title = text.title;
    head.push(
      `<meta data-rh="true" name="description" content="${escapeHtml(text.description)}" />`,
    );
    if (isBareHome) head.push(socialCard(text));
  } else {
    head.push(meta('name', 'robots', 'noindex, nofollow'));
  }

  let html = shell.replace(/<\/head>/i, () => `${head.join('')}</head>`);
  if (title) {
    html = html.replace(/<title>[^<]*<\/title>/i, () => `<title>${escapeHtml(title)}</title>`);
  }
  if (isBareHome) {
    html = html.replace('<div id="root"></div>', () => `<div id="root">${staticHome()}</div>`);
  }
  return { html, indexable };
}
