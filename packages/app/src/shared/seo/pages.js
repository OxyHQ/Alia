/**
 * What alia.onl says about itself to a crawler, declared once. The Worker writes it into the HTML
 * it serves (`worker/document.js`), the screens keep it as the app navigates (`page-head.tsx`), and
 * `sitemap.xml` and `llms.txt` are held to the same list by `worker/__tests__/seo.test.ts`.
 *
 * Plain JavaScript with no imports: the Worker, Metro and Node all load it as it is.
 */

export const SITE_URL = 'https://alia.onl';

/**
 * What the home page says about Alia under its first screen, one question per section, in the
 * order both the Worker's HTML and the signed-out screen (`about-alia.tsx`) print them. The words
 * are `about.sections.<id>` in the catalogues.
 */
export const ABOUT_SECTIONS = [
  'what',
  'tasks',
  'memory',
  'tools',
  'models',
  'voice',
  'audience',
  'platforms',
  'signIn',
  'gemies',
  'code',
];

/** The footer: who makes Alia, and where its terms and code are. */
export const MAKER_URL = 'https://oxy.so/';
/** @type {{ labelKey: string, href: `https://${string}` }[]} */
export const FOOTER_LINKS = [
  { labelKey: 'about.footer.privacy', href: 'https://oxy.so/transparency/legal/privacy/' },
  { labelKey: 'about.footer.terms', href: 'https://oxy.so/transparency/legal/terms/' },
  { labelKey: 'about.footer.source', href: 'https://github.com/OxyHQ/Alia' },
];

/**
 * Every public, indexable page, by its path. Any other route of the app is somebody's own (an
 * account screen, a link carrying a token) and is served `noindex`. The words are catalogue keys,
 * so the server (English) and the screen (the reader's language) say the same thing.
 */
export const PUBLIC_PAGES = {
  '/': {
    title: (t) => t('about.pageTitle'),
    descriptionKeys: ['welcome.intro.headline', 'welcome.intro.subtitle'],
  },
  '/download': {
    title: (t) => t('subscribe.download.pageTitle'),
    descriptionKeys: ['subscribe.download.metaDescription'],
  },
};

/** The title and description of a public page, in the language of `t`. */
export function pageText(path, t) {
  const page = PUBLIC_PAGES[path];
  return {
    title: page.title(t),
    description: page.descriptionKeys.map((key) => t(key)).join('. '),
  };
}

/** The one spelling of a path: no route groups (`/(app)` is not part of an address), no trailing slash. */
export function canonicalPath(pathname) {
  return pathname.replace(/\/\([^/]*\)(?=\/|$)/g, '').replace(/\/+$/, '') || '/';
}

/** The address a page answers to: our own origin and the path, never the query. */
export function canonicalUrl(pathname) {
  return `${SITE_URL}${canonicalPath(pathname)}`;
}
