/**
 * The HTML alia.onl serves for a page. The export is one `index.html` (`web.output: "single"`), so
 * what differs per address — whether it is a page at all, its head, a public page's words — is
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
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=onl.alia.app';
/** What `llms.txt` and the README say Alia is. */
const ABOUT =
  "Alia is Oxy's assistant: it acts for you in your Oxy apps and works in the background. It runs on the web at alia.onl, with an Android app and an iOS app on the way. Your own agents, the gemies, live in Gemies.";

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
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', SOCIAL_IMAGE),
    meta('name', 'twitter:image:alt', SOCIAL_IMAGE_ALT),
  ].join('');
}

const paragraph = (text) => `<p>${escapeHtml(text)}</p>`;
const section = (heading, body) => `<section><h2>${escapeHtml(heading)}</h2>${body}</section>`;
const link = (href, text) => `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`;
/** A section whose heading and paragraph are the app's own strings. */
const feature = (headingKey, ...keys) =>
  section(t(headingKey), keys.map((key) => paragraph(t(key))).join(''));

const memory = () => feature('nav.memory', 'settings.assistant.memory.niloDescription');
const skills = () => feature('skills.title', 'skills.subtitle');
const preferences = () =>
  feature(
    'nav.personalization',
    'settings.aliaLanguage.description',
    'settings.responseLength.description',
    'settings.voicePreference.description',
  );

/**
 * Each public page's words: what stands first (`hero`) and what follows below it. Only what the
 * app itself says, in the strings its screens show, plus `ABOUT`.
 */
const STATIC_PAGES = {
  '/': () => ({
    hero: [
      `<h1>${escapeHtml(t('welcome.intro.headline'))}</h1>`,
      paragraph(t('welcome.intro.subtitle')),
      link('/download', t('subscribe.download.title')),
    ],
    sections: [
      paragraph(ABOUT),
      memory(),
      skills(),
      feature('gemie.connectors.store.title', 'gemie.connectors.store.description'),
      preferences(),
      feature('settings.localModels.title', 'settings.localModels.description'),
    ],
  }),
  '/download': () => ({
    hero: [
      `<h1>${escapeHtml(t('subscribe.download.title'))}</h1>`,
      paragraph(t('subscribe.download.metaDescription')),
      link(PLAY_STORE_URL, t('subscribe.download.googlePlay')),
    ],
    sections: [
      section(
        'iOS',
        paragraph(`${t('subscribe.download.iosTitle')}. ${t('subscribe.download.iosDescription')}`),
      ),
      paragraph(ABOUT),
      paragraph(t('welcome.intro.subtitle')),
      feature(
        'settings.assistant.proactive.emailTitle',
        'settings.assistant.proactive.aliaEmailDescription',
      ),
      memory(),
      skills(),
      preferences(),
      link('/', t('subscribe.download.back')),
    ],
  }),
};

/**
 * A public page's words, readable before (and without) the app: inside `#root`, so React replaces
 * them when it mounts. The first screenful is the hero alone; the rest scrolls below it. The
 * service worker serves this document for other addresses when offline, so the script takes it out
 * anywhere but the page it was written for.
 */
function staticPage(path) {
  const { hero, sections } = STATIC_PAGES[path]();
  const elsewhere =
    path === '/'
      ? "location.pathname!=='/'||location.search"
      : `location.pathname.replace(/\\/+$/,'')!=='${path}'`;
  return `<main id="static-page">
<style>
#static-page{flex:1;overflow-y:auto;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f9f2f6;color:#100d11;text-align:center}
#static-page header{box-sizing:border-box;min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px 28px}
#static-page div{display:flex;flex-direction:column;align-items:center;gap:32px;padding:0 28px 48px}
#static-page h1{margin:0;font-size:36px;line-height:40px;font-weight:300}
#static-page h2{margin:0 0 8px;font-size:20px;font-weight:400}
#static-page p{margin:0;max-width:520px;line-height:1.5;opacity:.7}
#static-page section p+p{margin-top:8px}
#static-page a{color:inherit;font-size:14px}
@media (min-width:768px){#static-page h1{font-size:48px;line-height:48px}}
@media (prefers-color-scheme:dark){#static-page{background:#100d11;color:#f9f2f6}}
</style>
<header>${hero.join('')}</header>
<div>${sections.join('')}</div>
</main>
<script>if(${elsewhere})document.getElementById('static-page').remove()</script>`;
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
  // `/?…` is a sign-in or a link carrying something, not the home page somebody reads.
  if (indexable && (path !== '/' || isBareHome)) {
    html = html.replace('<div id="root"></div>', () => `<div id="root">${staticPage(path)}</div>`);
  }
  return { html, indexable };
}
