import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ABOUT_SECTIONS, PUBLIC_PAGES, SITE_URL } from '../../src/shared/seo/pages';
import worker from '../index.js';
import { assetServer } from './asset-server';

const env = assetServer({
  '/robots.txt': 'text/plain',
  '/sitemap.xml': 'application/xml',
  '/llms.txt': 'text/plain',
});
const get = (path: string, method = 'GET') =>
  worker.fetch(new Request(`https://alia.onl${path}`, { method }), env);

const publicFile = (name: string) =>
  readFileSync(new URL(`../../public/${name}`, import.meta.url), 'utf8');

const canonicalOf = (html: string) => html.match(/rel="canonical" href="([^"]*)"/)?.[1];
const descriptionOf = (html: string) => html.match(/name="description" content="([^"]*)"/)?.[1];

describe('an address the app has a screen for', () => {
  it.each([
    '/',
    '/?code=abc&state=xyz',
    '/download',
    '/download/',
    '/subscribe',
    '/connectors',
    '/notifications',
    '/settings',
    '/settings/usage?success=true',
    '/settings/connectors?mcp_oauth_state=s&mcp_oauth_code=c',
    '/authorize?app=discord&token=t',
    '/channel-auth',
    '/forgot-password',
    '/reset-password?token=t',
    '/c/0192f0c1-aaaa',
    '/shared/t1',
    '/invite/ABC123',
    '/org-invite/tok.en',
    '/skills/create',
    '/skills/import',
    '/skills/pdf-forms',
    '/skills/edit/66f0',
    '/(app)/settings/usage',
    '/(biglayout)/subscribe',
  ])('answers %s with the app and a 200', async (path) => {
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('etag')).toBeNull();
    expect(await response.text()).toContain('<div id="root">');
  });

  it('answers HEAD the same way, without a body', async () => {
    const response = await get('/c/abc', 'HEAD');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
  });
});

describe('an address the app has no screen for', () => {
  it.each([
    '/zzz-not-a-route-404',
    '/skills',
    '/invite',
    '/c',
    '/c/abc/extra',
    '/settings/nope',
    '/login',
    '/developers/documentation',
  ])('answers %s with a 404 the app can still draw, never listed', async (path) => {
    const response = await get(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const html = await response.text();
    expect(html).toContain('<div id="root">');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('application/ld+json');
  });

  it.each([
    '/nope.png',
    '/sitemap-blog.xml',
    '/.well-known/assetlinks.json',
    '/.well-known/apple-app-site-association',
  ])('answers the missing file %s with a plain 404', async (path) => {
    const response = await get(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain');
  });

  it('leaves the files of the export alone', async () => {
    for (const path of ['/robots.txt', '/sitemap.xml', '/llms.txt']) {
      expect((await get(path)).status, path).toBe(200);
    }
  });
});

describe('the head of a page', () => {
  it('gives every public page its own title, description and canonical', async () => {
    const descriptions = new Set<string>();
    for (const path of Object.keys(PUBLIC_PAGES)) {
      const response = await get(`${path}?utm_source=x`);
      expect(response.headers.get('x-robots-tag'), path).toBeNull();
      const html = await response.text();
      expect(canonicalOf(html), path).toBe(`${SITE_URL}${path}`);
      expect(html).not.toContain('<title>Alia</title>');
      const description = descriptionOf(html);
      expect(description, path).toBeTruthy();
      descriptions.add(description as string);
    }
    expect(descriptions.size).toBe(Object.keys(PUBLIC_PAGES).length);
  });

  it('spells the canonical one way: no group, trailing slash or query', async () => {
    expect(canonicalOf(await (await get('/(biglayout)/download/?a=1')).text())).toBe(
      `${SITE_URL}/download`,
    );
    expect(canonicalOf(await (await get('/c/abc?x=1')).text())).toBe(`${SITE_URL}/c/abc`);
  });

  it('never lists a page that is somebody’s own', async () => {
    for (const path of ['/shared/abc123', '/c/abc', '/invite/ABC', '/settings']) {
      const response = await get(path);
      expect(response.headers.get('x-robots-tag'), path).toBe('noindex, nofollow');
      const html = await response.text();
      expect(html, path).toContain('<meta name="robots" content="noindex, nofollow" />');
      expect(descriptionOf(html), path).toBeUndefined();
    }
  });

  it('declares Oxy, then Alia as its brand, website and app', async () => {
    const html = await (await get('/')).text();
    const json = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1];
    const [oxy, brand, website, app] = JSON.parse(json as string)['@graph'];
    const oxyRef = { '@id': 'https://oxy.so/#organization' };
    const brandRef = { '@id': `${SITE_URL}/#organization` };
    expect(oxy).toEqual({
      '@type': 'Organization',
      ...oxyRef,
      name: 'Oxy',
      legalName: 'Oxy Platforms, Inc.',
      url: 'https://oxy.so/',
    });
    expect(brand).toMatchObject({
      '@type': ['Organization', 'Brand'],
      ...brandRef,
      name: 'Alia',
      alternateName: 'Alia by Oxy',
      parentOrganization: oxyRef,
      sameAs: ['https://github.com/OxyHQ/Alia', 'https://oxy.so/apps/alia/'],
    });
    expect(brand.logo.url).toBe(`${SITE_URL}/icon-512.png`);
    expect(website).toMatchObject({ '@type': 'WebSite', publisher: brandRef });
    expect(app).toMatchObject({
      '@type': 'SoftwareApplication',
      applicationCategory: 'UtilitiesApplication',
      publisher: oxyRef,
      brand: brandRef,
    });
    expect(app).not.toHaveProperty('offers');
    expect(html.indexOf('application/ld+json')).toBeLessThan(html.indexOf('</head>'));
  });

  it('writes a path into the head as text, never as markup', async () => {
    const html = await (await get('/c/$&"><script>')).text();
    expect(html).not.toContain('"><script>');
    expect(canonicalOf(html)).toBe(`${SITE_URL}/c/$&amp;%22%3E%3Cscript%3E`);
  });

  it('hides the prerender with CSS in head before body', async () => {
    const html = await (await get('/')).text();
    // The hide style must appear before <body> and target the prerender element
    const styleIdx = html.indexOf('seo-prerender-hide');
    const bodyIdx = html.indexOf('<body');
    expect(styleIdx).toBeGreaterThan(-1);
    expect(styleIdx).toBeLessThan(bodyIdx);
    expect(html).toContain('#static-page{display:none!important}');
    // The noscript fallback restores the prerender for crawlers without JS
    const noscriptIdx = html.indexOf('<noscript>');
    const noscriptEnd = html.indexOf('</noscript>');
    const noscriptContent = html.slice(noscriptIdx, noscriptEnd);
    expect(noscriptContent).toContain('display:flex!important');
    expect(noscriptContent).toContain('<style>');
  });
});

/** What the Worker wrote inside `#root`, without the styles and the removal script. */
const rootOf = (html: string) =>
  html.match(/<div id="root">(<main id="static-page">[\s\S]*?<\/main>)/)?.[1] ?? '';
const wordsOf = (markup: string) =>
  markup
    .replace(/<style>[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .split(/\s+/)
    .filter((word) => /[a-z]/i.test(word));

describe('the words of a public page', () => {
  it.each(Object.keys(PUBLIC_PAGES))('are written into %s, under one heading', async (path) => {
    const html = await (await get(path)).text();
    expect(wordsOf(rootOf(html)).length).toBeGreaterThanOrEqual(150);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    // A catalogue key that does not resolve would print as `undefined`.
    expect(rootOf(html)).not.toContain('undefined');
  });

  it.each(Object.keys(PUBLIC_PAGES))('link from %s only to pages that answer', async (path) => {
    const root = rootOf(await (await get(path)).text());
    const local = [...root.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]);
    expect(local.length).toBeGreaterThan(0);
    for (const href of local) expect((await get(href)).status, href).toBe(200);
  });

  it("are rendered only inside the public pages' root div", async () => {
    for (const path of Object.keys(PUBLIC_PAGES)) {
      const html = await (await get(path)).text();
      expect(html, path).toContain(`<main id="static-page">`);
    }
  });

  it('open the home page on the intro’s own heading and subtitle', async () => {
    const html = await (await get('/')).text();
    expect(rootOf(html)).toMatch(/<header><h1>Meet Alia<\/h1><p>An assistant that remembers/);
  });

  it('say what Alia is on the home page, one question at a time', async () => {
    const root = rootOf(await (await get('/')).text());
    const headings = [...root.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]);
    expect(headings).toHaveLength(ABOUT_SECTIONS.length);
    for (const heading of headings) expect(heading).toMatch(/\?$/);
    expect(root.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').length).toBeGreaterThanOrEqual(3000);
  });

  it('close the home page on a footer naming Oxy', async () => {
    const footer = rootOf(await (await get('/')).text()).match(/<footer>[\s\S]*<\/footer>/)?.[0];
    expect(footer).toContain('Alia is made by <a href="https://oxy.so/">Oxy</a>.');
    expect([...(footer ?? '').matchAll(/<a href="([^"]*)">([^<]*)<\/a>/g)].slice(1)).toMatchObject([
      { 1: 'https://oxy.so/transparency/legal/privacy/', 2: 'Privacy' },
      { 1: 'https://oxy.so/transparency/legal/terms/', 2: 'Terms' },
      { 1: 'https://github.com/OxyHQ/Alia', 2: 'Source code' },
    ]);
  });

  it('are kept to the public pages', async () => {
    for (const path of ['/shared/abc123', '/c/123', '/?token=sample', '/settings', '/nope']) {
      expect(await (await get(path)).text(), path).not.toContain('<main id="static-page">');
    }
  });
});

describe('the social card', () => {
  it('is kept to the bare root', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain(
      'property="og:image" content="https://alia.onl/og-image-editorial.jpg?v=28a5732f42"',
    );
    const title = 'Alia: the assistant that works across your Oxy apps | Oxy';
    expect(html).toContain(`<title>${title}</title>`);
    expect(html).toContain(`<meta property="og:title" content="${title}" />`);
    expect(html).toContain(`<meta name="twitter:title" content="${title}" />`);
    expect(html).toMatch(/<meta name="twitter:description" content="Meet Alia\. [^"]+" \/>/);
    for (const path of ['/download', '/shared/abc123', '/c/123', '/?token=sample', '/nope']) {
      expect(await (await get(path)).text(), path).not.toContain('og-image-editorial.jpg');
    }
  });
});

describe('the files a crawler reads', () => {
  const pages = Object.keys(PUBLIC_PAGES).map((path) => `${SITE_URL}${path}`);

  it('lists exactly the public pages in the sitemap', () => {
    const listed = [...publicFile('sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(listed).toEqual(pages);
  });

  it('dates every address in the sitemap', () => {
    const dates = [...publicFile('sitemap.xml').matchAll(/<lastmod>([^<]*)<\/lastmod>/g)];
    expect(dates).toHaveLength(pages.length);
    for (const [, date] of dates) expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('lets Google-Extended read every page', () => {
    expect(publicFile('robots.txt')).toMatch(/^User-agent: Google-Extended\nAllow: \/$/m);
  });

  it('turns training crawlers away, and nobody who sends readers', () => {
    const blocked = publicFile('robots.txt')
      .split(/\n\n+/)
      .filter((group) => /^Disallow: \/$/m.test(group))
      .flatMap((group) => [...group.matchAll(/^User-agent: (.+)$/gm)].map((m) => m[1]));
    expect(blocked).toEqual(
      expect.arrayContaining([
        'GPTBot',
        'ClaudeBot',
        'CCBot',
        'Applebot-Extended',
        'Bytespider',
        'meta-externalagent',
      ]),
    );
    for (const agent of [
      '*',
      'Google-Extended',
      'Googlebot',
      'Bingbot',
      'ChatGPT-User',
      'Claude-User',
      'Perplexity-User',
      'Baiduspider',
      'PetalBot',
    ]) {
      expect(blocked, agent).not.toContain(agent);
    }
  });

  it('links exactly the public pages of this site in llms.txt', () => {
    const llms = publicFile('llms.txt');
    expect(llms).toMatch(/^# Alia\n\n> /);
    const linked = [...llms.matchAll(/\]\((https:\/\/alia\.onl[^)]*)\)/g)].map((m) => m[1]);
    expect(linked).toEqual(pages);
  });

  it('names only the sitemap that exists in robots.txt', () => {
    expect(publicFile('robots.txt').match(/^Sitemap: .*$/gm)).toEqual([
      `Sitemap: ${SITE_URL}/sitemap.xml`,
    ]);
  });
});
