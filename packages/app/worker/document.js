/**
 * The HTML alia.onl serves for a page. The export is one `index.html` (`web.output: "single"`), so
 * what differs per address — whether it is a page at all, its head, a public page's words — is
 * written into that shell here, per request.
 */
import en from '../src/shared/i18n/locales/en.json' with { type: 'json' };
import {
  canonicalPath,
  canonicalUrl,
  DOWNLOAD_SECTIONS,
  ECOSYSTEM_LINKS,
  FOOTER_LINKS,
  HOME_SECTIONS,
  MAKER_URL,
  PLAY_STORE_URL,
  PUBLIC_PAGES,
  pageText,
  SESSION_STORAGE_KEY,
  SITE_URL,
  STATIC_PAGE_ID,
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

/** The one-line definition of Alia, the same as `llms.txt` and the README. */
const DEFINITION =
  "Alia is Oxy's assistant: it acts for you in your Oxy apps and works in the background.";

/**
 * Who Alia is, as the graph every Oxy product declares: Oxy (the same node on every site, named by
 * others only by its `@id`), Alia the brand, its website and its app.
 */
function structuredData() {
  const oxy = { '@id': 'https://oxy.so/#organization' };
  const brand = { '@id': `${SITE_URL}/#organization` };
  const url = `${SITE_URL}/`;
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        ...oxy,
        name: 'Oxy',
        legalName: 'Oxy Platforms, Inc.',
        url: MAKER_URL,
      },
      {
        '@type': ['Organization', 'Brand'],
        ...brand,
        name: 'Alia',
        alternateName: 'Alia by Oxy',
        url,
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
        description: DEFINITION,
        parentOrganization: oxy,
        sameAs: ['https://github.com/OxyHQ/Alia', 'https://oxy.so/apps/alia/'],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: 'Alia',
        url,
        inLanguage: 'en',
        publisher: brand,
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_URL}/#app`,
        name: 'Alia',
        url,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web',
        publisher: oxy,
        brand,
      },
    ],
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
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', SOCIAL_IMAGE),
    meta('name', 'twitter:image:alt', SOCIAL_IMAGE_ALT),
  ].join('');
}

const paragraph = (text) => `<p>${escapeHtml(text)}</p>`;
const link = (href, text) => `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`;

/** A public page's sections, the ones the app draws (`page-sections.tsx`). */
const sections = (list) =>
  list
    .map(({ titleKey, title, bodyKeys }) => {
      const body = bodyKeys.map((key) => paragraph(t(key))).join('');
      const heading = titleKey ? t(titleKey) : title;
      return heading ? `<section><h2>${escapeHtml(heading)}</h2>${body}</section>` : body;
    })
    .join('');

const footer = () =>
  `<footer><p>${escapeHtml(t('about.footer.madeBy'))} ${link(MAKER_URL, 'Oxy')}.</p><nav>${[
    ...FOOTER_LINKS.map(({ labelKey, href }) => link(href, t(labelKey))),
    ...ECOSYSTEM_LINKS.map(({ name, href }) => link(href, name)),
  ].join(' ')}</nav></footer>`;

/**
 * Each public page's words: what stands first (`hero`) and what follows below it. The app's screen
 * at the same address says the same.
 */
const STATIC_PAGES = {
  '/': () => ({
    hero: [
      `<h1>${escapeHtml(t('welcome.intro.headline'))}</h1>`,
      paragraph(t('welcome.intro.subtitle')),
      link('/download', t('subscribe.download.title')),
    ],
    body: sections(HOME_SECTIONS),
    footer: footer(),
  }),
  '/download': () => ({
    hero: [
      `<h1>${escapeHtml(t('subscribe.download.title'))}</h1>`,
      paragraph(t('subscribe.download.metaDescription')),
      link(PLAY_STORE_URL, t('subscribe.download.googlePlay')),
    ],
    body: sections(DOWNLOAD_SECTIONS) + link('/', t('subscribe.download.back')),
  }),
};

/**
 * Where the home page's words stand is where the app's intro puts them (`welcome-intro.tsx`), in
 * its colours: the hero is the window less the chrome, the mark and the two buttons the app adds
 * are room left empty, and from the width the sidebar appears the page starts beside it.
 */
const STATIC_PAGE_CSS = `#${STATIC_PAGE_ID}{position:absolute;top:0;left:0;right:0;z-index:1;box-sizing:border-box;min-height:100%;background:#f8e9ff;color:#261237;text-align:center;font:13px/16px Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
#static-page header{box-sizing:border-box;min-height:calc(100vh - 96px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 28px}
#static-page h1{margin:0;font:300 36px/40px BlomusModernus,Georgia,"Times New Roman",serif}
#static-page[data-path="/"] h1{margin-top:56px}
#static-page p{margin:0}
#static-page a{color:inherit;font-size:14px;line-height:20px;text-decoration:underline}
#static-page header p{max-width:520px;margin-top:12px;color:#533e65}
#static-page header a{margin-top:24px;color:#533e65}
#static-page[data-path="/"] header a{margin-top:108px}
#static-page div{padding:24px 28px 0}
#static-page div>*{display:block;max-width:520px;margin:32px auto 0}
#static-page div>:first-child{margin-top:0}
#static-page h2{margin:0 0 8px;font-size:13px;line-height:18.2px;font-weight:400}
#static-page section p+p{margin-top:8px}
#static-page footer{padding:32px 28px 48px;font-size:14px;line-height:20px}
#static-page nav{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;margin-top:8px}
@media (min-width:768px){#static-page h1{font-size:48px;line-height:48px}}
@media (min-width:1024px){#static-page{padding:12px 12px 0 260px}}
@media (prefers-color-scheme:dark){#static-page{background:#180429;color:#f8e9ff}#static-page header p,#static-page header a{color:#d8bceb}}`;

/**
 * Runs as the page is parsed, before anything is painted. The page goes if it is not the address's
 * own (the service worker keeps one document and serves it offline for any address), or if `/` is
 * opened by a browser with a session, whose screen there is its chat.
 */
const STATIC_PAGE_GUARD = `(()=>{const page=document.getElementById('${STATIC_PAGE_ID}');const path=location.pathname.replace(/\\/+$/,'')||'/';let session=false;try{session=path==='/'&&localStorage.getItem('${SESSION_STORAGE_KEY}')!==null}catch{}if(path!==page.dataset.path||session)page.remove()})()`;

/**
 * A public page's words, on screen from the first paint and without the app. It stands outside
 * `#root`, over the app while that loads, and the screen that paints the same words takes it down.
 */
function staticPage(path) {
  const { hero, body, footer: foot = '' } = STATIC_PAGES[path]();
  return `<main id="${STATIC_PAGE_ID}" data-path="${path}">
<header>${hero.join('')}</header>
<div>${body}</div>
${foot}</main>
<script>${STATIC_PAGE_GUARD}</script>
`;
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

  // `/?…` is a sign-in or a link carrying something, not the home page somebody reads.
  const written = indexable && (path !== '/' || isBareHome);
  if (written) head.push(`<style id="static-page-style">${STATIC_PAGE_CSS}</style>`);
  let html = shell.replace(/<\/head>/i, () => `${head.join('')}</head>`);
  if (title) {
    html = html.replace(/<title>[^<]*<\/title>/i, () => `<title>${escapeHtml(title)}</title>`);
  }
  if (written) {
    html = html.replace('<div id="root"></div>', () => `${staticPage(path)}<div id="root"></div>`);
  }
  return { html, indexable };
}
