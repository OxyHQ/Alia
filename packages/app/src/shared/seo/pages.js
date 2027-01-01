/**
 * What alia.onl says about itself to a crawler, declared once. The Worker writes it into the HTML
 * it serves (`worker/document.js`), the screens keep it as the app navigates (`page-head.tsx`), and
 * `sitemap.xml` and `llms.txt` are held to the same list by `worker/__tests__/seo.test.ts`.
 *
 * Plain JavaScript with no imports: the Worker, Metro and Node all load it as it is.
 */

export const SITE_URL = 'https://alia.onl';

/** A section of a public page: its heading, if it has one, and its paragraphs. */
/** @typedef {{ titleKey?: string, title?: string, bodyKeys: string[] }} PageSection */

/**
 * What the home page says about Alia under its first screen, one question per section. The words
 * are `about.sections.<id>` in the catalogues.
 *
 * @type {PageSection[]}
 */
export const HOME_SECTIONS = [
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
].map((id) => ({
  titleKey: `about.sections.${id}.title`,
  bodyKeys: [`about.sections.${id}.body`],
}));

/** What `/download` says under its panel. @type {PageSection[]} */
export const DOWNLOAD_SECTIONS = [
  { title: 'iOS', bodyKeys: ['subscribe.download.iosTitle', 'subscribe.download.iosDescription'] },
  { bodyKeys: ['about.summary'] },
  { bodyKeys: ['welcome.intro.subtitle'] },
  {
    titleKey: 'settings.assistant.proactive.emailTitle',
    bodyKeys: ['settings.assistant.proactive.aliaEmailDescription'],
  },
  { titleKey: 'nav.memory', bodyKeys: ['settings.assistant.memory.niloDescription'] },
  { titleKey: 'skills.title', bodyKeys: ['skills.subtitle'] },
  {
    titleKey: 'nav.personalization',
    bodyKeys: [
      'settings.aliaLanguage.description',
      'settings.responseLength.description',
      'settings.voicePreference.description',
    ],
  },
];

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=onl.alia.app';

/**
 * The page the Worker writes for a public address, outside the app's own `#root`. The screen that
 * paints the same words takes it down (`static-page.ts`).
 */
export const STATIC_PAGE_ID = 'static-page';

/**
 * Where Oxy keeps a browser's session (`AUTH_STATE_STORAGE_KEY` of `@oxy.so/core`, which this
 * module cannot import): with one, `/` is the person's chat and not the public page.
 */
export const SESSION_STORAGE_KEY = 'oxy.auth.v1';

/** The footer: who makes Alia, and where its terms and code are. */
export const MAKER_URL = 'https://oxy.so/';
/**
 * Oxy's Consumer Health Data Privacy policy (Washington My Health My Data Act, Nevada SB370): a
 * link of its own, beside the Privacy Policy and never folded into it.
 */
export const HEALTH_PRIVACY_URL = 'https://oxy.so/transparency/legal/health-privacy/';

/** @type {{ labelKey: string, href: `https://${string}` }[]} */
export const FOOTER_LINKS = [
  { labelKey: 'about.footer.privacy', href: 'https://oxy.so/transparency/legal/privacy/' },
  { labelKey: 'about.footer.healthPrivacy', href: HEALTH_PRIVACY_URL },
  { labelKey: 'about.footer.terms', href: 'https://oxy.so/transparency/legal/terms/' },
  { labelKey: 'about.footer.source', href: 'https://github.com/OxyHQ/Alia' },
];

/**
 * The rest of the Oxy ecosystem the footer points to. A name is the same in every language, so it
 * is not a catalogue key (like `Oxy` beside `about.footer.madeBy`). Each is a plain, followed link:
 * the Worker writes it into the HTML and the app draws it after hydration, both without `rel`.
 *
 * @type {{ name: string, href: `https://${string}` }[]}
 */
export const ECOSYSTEM_LINKS = [{ name: 'Mention', href: 'https://mention.org/' }];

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
